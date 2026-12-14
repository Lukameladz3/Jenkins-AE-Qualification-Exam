// =============================================================================
//  KP1 - STEPS BEFORE AND AFTER THE BUILD
//
//  Freestyle job:
//    BEFORE: Build Environment -> [x] "Delete workspace before build starts" (Workspace Cleanup plugin)
//            "Run buildstep before SCM runs" (Pre SCM BuildStep plugin)
//            the first "Execute shell / Windows batch command" build step
//    AFTER : Post-build Actions -> Archive the artifacts, Publish JUnit test result report,
//            Publish HTML reports, Editable Email Notification, Build other projects,
//            "Post build task" plugin (run a script if log matches text),
//            "PostBuildScript" plugin (run scripts depending on result), Delete workspace when build is done
//
//  Pipeline: there is no special "pre" block ->  a first stage (or steps at the start)
//            AFTER: the `post { }` section with CONDITIONS (pipeline level or stage level)
// =============================================================================
pipeline {
    agent any

    options {
        skipDefaultCheckout(true)   // we want to do our own pre-steps before checkout
    }

    stages {
        stage('Pre-build') {
            steps {
                cleanWs()                                   // start from an empty workspace
                checkout scm
                sh 'node --version'                         // verify tools
                sh 'rm -rf reports test-results'            // remove old results
                echo 'Pre-build: e.g. start test environment / docker compose up / seed DB'
            }
        }

        stage('Build') {
            steps {
                sh 'npm ci'
                sh 'npx playwright install chromium'
            }
        }

        stage('Test') {
            steps {
                sh 'npx playwright test --project=chromium'
            }
            post {
                // stage-level post: runs right after THIS stage
                failure { echo 'Test stage failed' }
                always  { junit testResults: 'reports/junit/*.xml', allowEmptyResults: true }
            }
        }
    }

    // pipeline-level post: runs after ALL stages. Order of evaluation:
    // always -> changed -> fixed -> regression -> aborted -> failure -> success
    //        -> unstable -> unsuccessful -> cleanup
    post {
        always {
            echo "Result: ${currentBuild.currentResult}"   // runs no matter what
            archiveArtifacts artifacts: 'reports/**/*', allowEmptyArchive: true
        }
        success      { echo 'Green build' }
        failure      { echo 'Red build - e.g. send e-mail / Slack' }
        unstable     { echo 'Yellow build - tests failed (JUnit found failures)' }
        aborted      { echo 'Someone pressed Stop / timeout' }
        changed      { echo 'Result differs from the previous build' }
        fixed        { echo 'Previous build failed/unstable, this one is SUCCESS' }
        regression   { echo 'Previous was SUCCESS, this one is not' }
        unsuccessful { echo 'Anything except SUCCESS' }
        cleanup {
            echo 'Post-build: stop test environment, delete temp files'
            cleanWs()                                       // always the very last thing
        }
    }
}

// Scripted pipeline equivalent of before/after:
//   node {
//     try {
//       stage('Pre')  { cleanWs(); checkout scm }
//       stage('Test') { sh 'npx playwright test' }
//     } catch (e) {
//       currentBuild.result = 'FAILURE'; throw e
//     } finally {
//       junit 'reports/junit/*.xml'      // "post always"
//       cleanWs()
//     }
//   }
