// streamly-infra: Terraform for the dev environment.
//
//   STACK=platform    network, NAT, ALB, ASG, CloudFront (costs money per hour)
//   STACK=foundation  buckets, NAT IP, local-dev user (long-lived, ~free)
//   ACTION=plan       show what would change (default: safe)
//   ACTION=apply      plan -> manual approval -> apply exactly that plan
//   ACTION=destroy    destroy plan -> typed confirmation + approval -> destroy

def assumeRole(String role, int seconds = 3600) {
  withCredentials([
    string(credentialsId: 'aws-access-key-id', variable: 'AWS_ACCESS_KEY_ID'),
    string(credentialsId: 'aws-secret-access-key', variable: 'AWS_SECRET_ACCESS_KEY'),
  ]) {
    sh "bash jenkins/scripts/assume-role.sh ${role} ${seconds}"
  }
  env.AWS_PROFILE = 'ci'
}

pipeline {
  agent { label 'tools' }

  parameters {
    choice(name: 'STACK', choices: ['platform', 'foundation'], description: 'Which Terraform stack')
    choice(name: 'ACTION', choices: ['plan', 'apply', 'destroy'], description: 'plan is always safe')
    string(name: 'CONFIRM_DESTROY', defaultValue: '', description: 'For destroy only: type streamly-dev-<STACK>')
  }

  options {
    timestamps()
    ansiColor('xterm')
    disableConcurrentBuilds() // Terraform state is locked anyway; this keeps the queue sane
    timeout(time: 2, unit: 'HOURS')
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    AWS_REGION         = 'ap-south-1'
    AWS_DEFAULT_REGION = 'ap-south-1'
    PROJECT            = 'streamly'
    ENVIRONMENT        = 'dev'
    TF_IN_AUTOMATION   = '1'
    TF_INPUT           = '0'
    STACK_DIR          = "infra/terraform/envs/dev/${params.STACK}"
  }

  stages {
    stage('Guard') {
      steps {
        script {
          env.AWS_SHARED_CREDENTIALS_FILE = "${env.WORKSPACE}/.aws-ci/credentials"
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${params.ACTION} ${params.STACK}"
          if (params.ACTION == 'destroy' && params.CONFIRM_DESTROY != "streamly-dev-${params.STACK}") {
            error("Destroy needs CONFIRM_DESTROY = streamly-dev-${params.STACK}")
          }
        }
      }
    }

    stage('Static checks') {
      parallel {
        stage('fmt') {
          steps { sh 'terraform fmt -check -recursive -diff infra/terraform' }
        }
        stage('tflint') {
          steps {
            sh '''
              cd infra/terraform
              tflint --init
              tflint --recursive --format compact
            '''
          }
        }
        stage('checkov') {
          steps {
            // Reported, not blocking yet: accepted findings are documented in
            // docs/ARCHITECTURE.md (trade-offs) and will become skip-annotations.
            sh 'checkov -d infra/terraform --framework terraform --quiet --compact --soft-fail -o cli -o junitxml --output-file-path console,checkov-results.xml'
          }
          post { always { junit allowEmptyResults: true, skipMarkingBuildUnstable: true, testResults: 'checkov-results.xml' } }
        }
      }
    }

    stage('AWS credentials') {
      steps { script { assumeRole('streamly-ci-infra', 7200) } }
    }

    stage('Init & validate') {
      steps {
        dir(env.STACK_DIR) {
          sh 'terraform init -input=false'
          sh 'terraform validate'
        }
      }
    }

    stage('Preflight') {
      when { expression { params.STACK == 'platform' && params.ACTION == 'apply' } }
      steps { sh 'bash jenkins/scripts/preflight-platform.sh' }
    }

    stage('Plan') {
      steps {
        dir(env.STACK_DIR) {
          script {
            def flag = params.ACTION == 'destroy' ? '-destroy' : ''
            sh "terraform plan ${flag} -input=false -out=tfplan"
            sh 'terraform show -no-color tfplan > plan.txt'
          }
        }
        archiveArtifacts artifacts: "${env.STACK_DIR}/plan.txt", fingerprint: true
      }
    }

    stage('Approval') {
      when { expression { params.ACTION in ['apply', 'destroy'] } }
      steps {
        timeout(time: 30, unit: 'MINUTES') {
          input message: "${params.ACTION.toUpperCase()} the ${params.STACK} stack with this plan? (see plan.txt in the build artifacts)",
                ok: "Yes, ${params.ACTION}"
        }
      }
    }

    stage('Apply') {
      when { expression { params.ACTION in ['apply', 'destroy'] } }
      steps {
        dir(env.STACK_DIR) {
          sh 'terraform apply -input=false tfplan' // exactly the approved plan, nothing else
        }
      }
    }

    stage('Outputs') {
      when { expression { params.ACTION == 'apply' } }
      steps {
        dir(env.STACK_DIR) { sh 'terraform output' }
      }
    }

    stage('Final cleanup (foundation destroy)') {
      when { expression { params.ACTION == 'destroy' && params.STACK == 'foundation' } }
      steps {
        // Not managed by Terraform: golden AMIs (Packer) and secrets (put-app-secrets.sh)
        sh 'bash jenkins/scripts/prune-amis.sh --all'
        sh '''
          aws ssm delete-parameters --names \
            /streamly/dev/app/MONGO /streamly/dev/app/ACCESS_TOKEN_SECRET /streamly/dev/web/VITE_API_KEY \
            --query 'DeletedParameters' --output text || true
        '''
      }
    }

    stage('Leftover check') {
      when { expression { params.ACTION == 'destroy' } }
      steps { sh "bash jenkins/scripts/check-leftovers.sh ${params.STACK}" }
    }
  }

  post {
    always {
      sh 'rm -rf .aws-ci' // short-lived credentials never outlive the build
    }
  }
}
