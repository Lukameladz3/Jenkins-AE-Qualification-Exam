// =============================================================================
//  KP2 - TRANSFERRING ARTIFACTS BETWEEN BUILDS  (job 1: PRODUCER)
//  Job name in Jenkins: "pw-producer"
//
//  The producer ARCHIVES files. Another job ("pw-consumer", file 05b) copies them with
//  the Copy Artifact plugin.
//
//  Ways to pass files:
//    archiveArtifacts + copyArtifacts  -> between DIFFERENT JOBS/BUILDS (stored on controller)
//    stash / unstash                   -> between stages/agents of the SAME build (deleted after build)
//    external storage (S3, Nexus, Artifactory) -> big files / long term
// =============================================================================
pipeline {
    agent any

    options {
        // REQUIRED when Jenkins security is on: allow job "pw-consumer" to copy our artifacts
        copyArtifactPermission('pw-consumer')
        buildDiscarder(logRotator(numToKeepStr: '10', artifactNumToKeepStr: '5'))
    }

    environment { CI = 'true' }

    stages {
        stage('Test') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium'
            }
        }
        stage('Create build info file') {
            steps {
                // writeFile = create a file from the pipeline ("save file")
                writeFile file: 'reports/build-info.txt',
                          text: "job=${env.JOB_NAME}\nbuild=${env.BUILD_NUMBER}\ncommit=${env.GIT_COMMIT}\n"
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'reports/**/*',
                             fingerprint: true,        // track which build produced / used the file
                             allowEmptyArchive: true
        }
        success {
            // Option: producer starts the consumer and tells it which build to take from
            build job: 'pw-consumer', wait: false, parameters: [
                string(name: 'UPSTREAM_BUILD', value: env.BUILD_NUMBER)
            ]
        }
    }
}
