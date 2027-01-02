// streamly-backend: build the API's golden image and roll it out.
//
//   (default)            checks -> package -> Packer + Ansible -> new AMI
//                        -> publish to SSM -> rolling instance refresh -> smoke test
//   ROLLBACK_TO_AMI=ami-.. skip the build, point SSM back to that AMI and roll out
//
// If the platform stack isn't up (no ASG), the image is built and published only;
// the next platform apply starts instances from it.

def assumeRole(String role, int seconds = 3600) {
  withCredentials([
    string(credentialsId: 'aws-access-key-id', variable: 'AWS_ACCESS_KEY_ID'),
    string(credentialsId: 'aws-secret-access-key', variable: 'AWS_SECRET_ACCESS_KEY'),
  ]) {
    sh "bash jenkins/scripts/assume-role.sh ${role} ${seconds}"
  }
  env.AWS_PROFILE = 'ci'
}

def ssmGet(String name) {
  return sh(script: "aws ssm get-parameter --name ${name} --query Parameter.Value --output text 2>/dev/null || true",
            returnStdout: true).trim()
}

pipeline {
  agent { label 'tools' }

  parameters {
    string(name: 'ROLLBACK_TO_AMI', defaultValue: '', description: 'Optional: an existing streamly-api AMI id to roll back to (skips the build)')
  }

  options {
    timestamps()
    ansiColor('xterm')
    disableConcurrentBuilds()
    timeout(time: 90, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    AWS_REGION         = 'ap-south-1'
    AWS_DEFAULT_REGION = 'ap-south-1'
    PROJECT            = 'streamly'
    ENVIRONMENT        = 'dev'
    AMI_PARAM          = '/streamly/dev/api/ami_id'
    PACKER_NO_COLOR    = '1'
  }

  stages {
    stage('Setup') {
      steps {
        script {
          env.AWS_SHARED_CREDENTIALS_FILE = "${env.WORKSPACE}/.aws-ci/credentials"
          env.GIT_SHA = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
          env.ROLLBACK = params.ROLLBACK_TO_AMI?.trim() ? 'true' : 'false'
          currentBuild.displayName = env.ROLLBACK == 'true' ? "#${env.BUILD_NUMBER} rollback ${params.ROLLBACK_TO_AMI}" : "#${env.BUILD_NUMBER} ${env.GIT_SHA}"
        }
      }
    }

    stage('Checks') {
      when { environment name: 'ROLLBACK', value: 'false' }
      parallel {
        stage('API') {
          steps {
            dir('server') {
              sh 'npm ci --no-fund'
              sh 'for f in $(git ls-files "*.js"); do node --check "$f"; done' // syntax check every file
              sh 'npm audit --omit=dev --audit-level=critical' // block only on critical CVEs
              // Full API test against a real PostgreSQL (ci-postgres in
              // infra/jenkins/docker-compose.yml), wiped first.
              withEnv(['DATABASE_URL=postgresql://ci:ci@ci-postgres:5432/streamly_test']) {
                sh 'npx prisma migrate reset --force'
                sh 'npm test'
              }
            }
          }
        }
        stage('ansible-lint') {
          steps { dir('infra/ansible') { sh 'ansible-lint playbooks/api-image.yml' } }
        }
        stage('packer validate') {
          steps {
            sh 'packer fmt -check infra/packer'
            sh 'packer init infra/packer'
            sh 'packer validate -var git_sha=check -var app_archive=/dev/null infra/packer'
          }
        }
      }
    }

    stage('Package') {
      when { environment name: 'ROLLBACK', value: 'false' }
      steps {
        // Only committed source: no .env, no node_modules, nothing from this workspace.
        sh 'mkdir -p build && git archive --format=tar.gz -o build/server.tar.gz HEAD:server'
        sh 'tar -tzf build/server.tar.gz | head -20'
      }
    }

    stage('AWS credentials') {
      steps { script { assumeRole('streamly-ci-backend', 7200) } }
    }

    stage('Build image') {
      when { environment name: 'ROLLBACK', value: 'false' }
      steps {
        sh "packer build -var git_sha=${env.GIT_SHA} -var app_archive=${env.WORKSPACE}/build/server.tar.gz infra/packer"
        script {
          def manifest = readJSON file: 'packer-manifest.json'
          env.AMI_ID = manifest.builds[-1].artifact_id.split(':')[1] // "ap-south-1:ami-..."
          echo "Built ${env.AMI_ID}"
        }
        archiveArtifacts artifacts: 'packer-manifest.json', fingerprint: true
      }
    }

    stage('Select rollback image') {
      when { environment name: 'ROLLBACK', value: 'true' }
      steps {
        script {
          def ami = params.ROLLBACK_TO_AMI.trim()
          def project = sh(script: "aws ec2 describe-images --image-ids ${ami} --query \"Images[0].Tags[?Key=='Project'].Value | [0]\" --output text",
                           returnStdout: true).trim()
          if (project != 'streamly') { error("${ami} is not a streamly image") }
          env.AMI_ID = ami
        }
      }
    }

    stage('Publish AMI id') {
      steps {
        script { env.PREVIOUS_AMI = ssmGet(env.AMI_PARAM) }
        sh '''
          aws ssm put-parameter --name "$AMI_PARAM" --value "$AMI_ID" \
            --type String --data-type aws:ec2:image --overwrite --query Version --output text
        '''
        echo "SSM ${env.AMI_PARAM}: ${env.PREVIOUS_AMI ?: '(none)'} -> ${env.AMI_ID}"
      }
    }

    stage('Rolling deploy') {
      steps {
        script {
          env.ASG_NAME = ssmGet('/streamly/dev/deploy/asg_name')
          env.APP_URL = ssmGet('/streamly/dev/deploy/app_url')
          if (!env.ASG_NAME) {
            echo 'Platform stack is not running: image published, nothing to roll out.'
          } else {
            try {
              sh 'bash jenkins/scripts/rollout.sh "$ASG_NAME"'
            } catch (err) {
              // The refresh failed and was cancelled, so the old servers still run
              // the previous image. Point SSM back at it too, or any new server
              // (scale-out, replacement) would start from the broken image (INC-019).
              if (env.PREVIOUS_AMI && env.PREVIOUS_AMI != env.AMI_ID) {
                sh '''
                  aws ssm put-parameter --name "$AMI_PARAM" --value "$PREVIOUS_AMI" \
                    --type String --data-type aws:ec2:image --overwrite --query Version --output text
                '''
                echo "Rollout failed: SSM ${env.AMI_PARAM} restored to ${env.PREVIOUS_AMI}"
              }
              throw err
            }
          }
        }
      }
    }

    stage('Smoke test') {
      when { expression { env.ASG_NAME } }
      steps { sh 'bash jenkins/scripts/smoke-test.sh "$APP_URL" api' }
    }

    stage('Prune old images') {
      when { environment name: 'ROLLBACK', value: 'false' }
      steps { sh 'bash jenkins/scripts/prune-amis.sh 3' } // keep 3 for rollbacks + the live one
    }
  }

  post {
    failure {
      echo "To roll back: run streamly-backend with ROLLBACK_TO_AMI=${env.PREVIOUS_AMI ?: '<previous ami>'}"
    }
    always {
      sh 'rm -rf .aws-ci build'
    }
  }
}
