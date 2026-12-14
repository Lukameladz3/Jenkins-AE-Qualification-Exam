// =============================================================================
//  KP2 - TRANSFERRING ARTIFACTS BETWEEN BUILDS  (job 1: PRODUCER)
//  Create a Pipeline job named exactly:  pw-producer   and paste this file into it.
//  Its partner is file 05b -> Pipeline job named:  pw-consumer
//
//  Plugins: Copy Artifact (for copyArtifactPermission), HTML Publisher is NOT needed here.
//  Works on Windows and Linux agents (runCmd helper at the bottom).
//
//  How the files travel:
//   1. pw-producer runs tests -> archiveArtifacts saves reports/** WITH THE BUILD
//      (stored on the controller: JENKINS_HOME/jobs/pw-producer/builds/<N>/archive/,
//       so cleanWs() / a new checkout does not delete them)
//   2. pw-producer starts pw-consumer and passes its own BUILD_NUMBER as a parameter
//   3. pw-consumer runs copyArtifacts(projectName: 'pw-producer', selector: specific(N))
//      -> the files appear in pw-consumer's workspace
//
//  Ways to pass files:
//    archiveArtifacts + copyArtifacts  -> between DIFFERENT JOBS/BUILDS (kept until the build is discarded)
//    stash / unstash                   -> between stages/agents of the SAME build (deleted after the build)
//    external storage (S3, Nexus, Artifactory) -> big files / long term
// =============================================================================
pipeline {
    agent any

    options {
        // Allow job "pw-consumer" to copy our artifacts (Copy Artifact plugin checks this permission)
        copyArtifactPermission('pw-consumer')
        // Artifacts are kept only for the last 5 builds -> copying from an older build would fail
        buildDiscarder(logRotator(numToKeepStr: '10', artifactNumToKeepStr: '5'))
    }

    parameters {
        booleanParam(name: 'TRIGGER_CONSUMER', defaultValue: true, description: 'Start pw-consumer after this build')
    }

    environment { CI = 'true' }

    stages {
        stage('Checkout') {
            steps {
                script {
                    // the git step returns SCM variables (GIT_COMMIT, GIT_BRANCH...)
                    def scmVars = git url: 'https://github.com/Lukameladz3/Jenkins-AE-Qualification-Exam.git', branch: 'main'
                    env.GIT_COMMIT = scmVars.GIT_COMMIT
                }
            }
        }

        stage('Test') {
            steps {
                runCmd 'npm ci'
                runCmd 'npx playwright install chromium'
                script {
                    // failed tests -> UNSTABLE (yellow), but we still archive the reports
                    if (runCmdStatus('npx playwright test --project=chromium') != 0) {
                        unstable('Some tests failed')
                    }
                }
            }
        }

        stage('Create build info file') {
            steps {
                // writeFile = create a file from the pipeline ("save file")
                writeFile file: 'reports/build-info.txt',
                          text: "job=${env.JOB_NAME}\nbuild=${env.BUILD_NUMBER}\ncommit=${env.GIT_COMMIT}\nresult=${currentBuild.currentResult}\n"
            }
        }
    }

    post {
        always {
            // SAVE the files with this build -> visible under "Build Artifacts" on the build page
            archiveArtifacts artifacts: 'reports/**/*',
                             fingerprint: true,        // MD5 of each file: Jenkins tracks who produced / used it
                             allowEmptyArchive: true
        }
        success {
            script {
                if (params.TRIGGER_CONSUMER) {
                    // start the consumer and tell it EXACTLY which build to copy from
                    build job: 'pw-consumer', wait: false, parameters: [
                        string(name: 'UPSTREAM_BUILD', value: env.BUILD_NUMBER)
                    ]
                }
            }
        }
    }
}

// Jenkins on Windows has no `sh` -> use `bat`; on Linux/macOS use `sh`.
def runCmd(String cmd) {
    if (isUnix()) { sh cmd } else { bat cmd }
}

int runCmdStatus(String cmd) {
    return isUnix() ? sh(script: cmd, returnStatus: true) : bat(script: cmd, returnStatus: true)
}
