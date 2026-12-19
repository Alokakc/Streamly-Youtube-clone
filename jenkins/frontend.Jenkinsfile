// streamly-frontend: build the React app and publish it to the web bucket.
// CloudFront serves it; no cache invalidation is needed because index.html is
// no-cache and every asset has a content hash in its name.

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

  options {
    timestamps()
    ansiColor('xterm')
    disableConcurrentBuilds()
    timeout(time: 30, unit: 'MINUTES')
    buildDiscarder(logRotator(numToKeepStr: '30'))
  }

  environment {
    AWS_REGION         = 'ap-south-1'
    AWS_DEFAULT_REGION = 'ap-south-1'
  }

  stages {
    stage('Setup') {
      steps {
        script {
          env.AWS_SHARED_CREDENTIALS_FILE = "${env.WORKSPACE}/.aws-ci/credentials"
          env.GIT_SHA = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
          currentBuild.displayName = "#${env.BUILD_NUMBER} ${env.GIT_SHA}"
        }
      }
    }

    stage('Install & lint') {
      steps {
        dir('client') {
          sh 'npm ci --no-fund'
          sh 'npm run lint'
          sh 'npm audit --omit=dev --audit-level=critical'
        }
      }
    }

    stage('AWS credentials') {
      steps { script { assumeRole('streamly-ci-frontend') } }
    }

    stage('Build') {
      steps {
        script {
          env.WEB_BUCKET = ssmGet('/streamly/dev/deploy/web_bucket')
          env.APP_URL = ssmGet('/streamly/dev/deploy/app_url')
          if (!env.WEB_BUCKET) { error('No /streamly/dev/deploy/web_bucket: apply the platform stack first') }
        }
        dir('client') {
          // The Firebase web key is public by design (it ends up in the bundle anyway),
          // but it's kept out of git and read from SSM at build time.
          // set +x: Jenkins echoes every command; keep the key's value out of the log.
          sh '''
            set +x
            VITE_API_KEY="$(aws ssm get-parameter --name /streamly/dev/web/VITE_API_KEY --query Parameter.Value --output text)"
            export VITE_API_KEY
            echo "VITE_API_KEY loaded from SSM (${#VITE_API_KEY} chars)"
            npm run build
          '''
        }
      }
    }

    stage('Publish') {
      steps { sh 'bash jenkins/scripts/upload-frontend.sh client/dist "$WEB_BUCKET"' }
    }

    stage('Smoke test') {
      steps { sh 'bash jenkins/scripts/smoke-test.sh "$APP_URL" web' }
    }
  }

  post {
    always { sh 'rm -rf .aws-ci' }
  }
}
