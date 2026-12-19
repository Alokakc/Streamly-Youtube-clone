// streamly-release: the whole environment from zero, in the only order that works:
//
//   1. streamly-backend   golden AMI exists before any instance can start
//   2. streamly-infra     platform apply (asks for approval inside that job)
//   3. streamly-frontend  needs the web bucket + CloudFront URL from step 2
//   4. end-to-end smoke test through CloudFront
//
// Each step is its own job with its own least-privilege AWS role.

pipeline {
  agent { label 'tools' }

  options {
    timestamps()
    disableConcurrentBuilds()
    timeout(time: 3, unit: 'HOURS')
  }

  stages {
    stage('1. Backend image') {
      steps { build job: 'streamly-backend', wait: true }
    }

    stage('2. Platform') {
      steps {
        build job: 'streamly-infra', wait: true, parameters: [
          string(name: 'STACK', value: 'platform'),
          string(name: 'ACTION', value: 'apply'),
        ]
      }
    }

    stage('3. Frontend') {
      steps { build job: 'streamly-frontend', wait: true }
    }
  }

  post {
    success {
      echo 'Released. The app URL is in the streamly-infra build output (app_url).'
    }
  }
}
