// =============================================================================
//  MAIN PIPELINE - "everything together"
//  Job type: Pipeline  ->  Definition: "Pipeline script" (paste this file) OR
//            "Pipeline script from SCM" (Git, repo URL, branch */main, Script Path: Jenkinsfile)
//  Works on Windows and Linux agents (see runCmd() helper at the bottom).
//
//  Topics covered here (each one also has its own small file in jenkins/):
//   tools, agent, options (discard old builds, timeout, timestamps), parameters,
//   triggers (cron), environment, multi-stage, when, script/if, parallel,
//   test command, junit, HTML report, archive artifacts, TestRail, post actions, email
//
//  Requires Node.js installed on the agent (on PATH).
//  Plugins used (install ALL before running, else "No such DSL method ..." error):
//                Pipeline, Git, JUnit, HTML Publisher, Email Extension,
//                Workspace Cleanup, Timestamper, Credentials Binding
// =============================================================================
pipeline {
    // Run on any free agent. Could be: agent { label 'linux' }  or  agent { docker { image '...' } }
    agent any

    // No `tools {}` block: Node.js must already be installed on the agent and be on PATH
    // (check: `node --version` in a terminal on the Jenkins machine).
    // With the NodeJS plugin you could instead let Jenkins install it:
    //     tools { nodejs 'NodeJS' }   // name from Manage Jenkins -> Tools -> NodeJS installations

    options {
        // "Discard old builds": keep 10 builds / 14 days, artifacts only for last 5 builds
        buildDiscarder(logRotator(numToKeepStr: '10', daysToKeepStr: '14', artifactNumToKeepStr: '5'))
        timeout(time: 30, unit: 'MINUTES')   // abort the build if it hangs
        timestamps()                          // time in front of every console line
        disableConcurrentBuilds()             // do not run 2 builds of this job at the same time
    }

    parameters {
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit', 'all'], description: 'Browser (Playwright project)')
        choice(name: 'SUITE', choices: ['all', '@smoke', '@regression'], description: 'Which tests to run (by tag)')
        string(name: 'BASE_URL', defaultValue: 'https://playwright.dev', description: 'Site under test')
        booleanParam(name: 'SEND_TO_TESTRAIL', defaultValue: false, description: 'Upload results to TestRail')
        string(name: 'EMAIL_TO', defaultValue: 'qa-team@example.com', description: 'Who gets the report e-mail')
    }

    triggers {
        // Mon-Fri, once during 02:00-02:59 (H = hash -> Jenkins picks a stable minute for this job)
        cron('H 2 * * 1-5')
    }

    environment {
        CI       = 'true'                  // playwright.config.ts reads process.env.CI
        BASE_URL = "${params.BASE_URL}"    // parameter -> env var -> process.env.BASE_URL
    }

    stages {
        stage('Checkout') {
            steps {
                // Works for both job types:
                //  * "Pipeline script" (pasted into the job UI) - there is no `scm` object, so clone explicitly
                //  * "Pipeline script from SCM" - could use `checkout scm` instead (only valid there!)
                git url: 'https://github.com/Lukameladz3/Jenkins-AE-Qualification-Exam.git', branch: 'main'
                // private repo: add  credentialsId: 'github-creds'
            }
        }

        stage('Install dependencies') {   // project's BUILD command
            steps {
                runCmd 'node --version'
                runCmd 'npm --version'
                runCmd 'npm ci'
                script {
                    def browsers = params.BROWSER == 'all' ? 'chromium firefox webkit' : params.BROWSER
                    runCmd "npx playwright install ${browsers}"
                }
            }
        }

        stage('Static checks') {
            steps {
                runCmd 'npm run typecheck'
            }
        }

        stage('Run tests') {              // TESTS EXECUTION command
            steps {
                script {
                    def projectArg = params.BROWSER == 'all' ? '' : "--project=${params.BROWSER}"
                    def grepArg    = params.SUITE   == 'all' ? '' : "--grep ${params.SUITE}"

                    // returnStatus: true -> failing tests do NOT throw; we decide the result ourselves
                    int code = runCmdStatus("npx playwright test ${projectArg} ${grepArg}")
                    if (code != 0) {
                        unstable("Playwright exited with code ${code} - some tests failed")
                    }
                }
            }
        }

        stage('Send results to TestRail') {
            when { expression { params.SEND_TO_TESTRAIL } }
            environment {
                TESTRAIL_URL        = 'https://yourcompany.testrail.io'
                TESTRAIL_PROJECT_ID = '1'
            }
            steps {
                // Credentials (kind "Username with password") stored in Manage Jenkins -> Credentials, id 'testrail-creds'
                withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                                                  usernameVariable: 'TESTRAIL_USER',
                                                  passwordVariable: 'TESTRAIL_API_KEY')]) {
                    runCmd 'node scripts/testrail-upload.mjs reports/json/results.json'
                }
            }
        }
    }

    post {
        always {
            // 1) JUnit plugin -> "Test Result" page + trend graph, marks build UNSTABLE on failures
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true

            // 2) HTML Publisher plugin -> "Playwright Report" link in the left menu of the build
            publishHTML(target: [
                reportName           : 'Playwright Report',
                reportDir            : 'reports/html',
                reportFiles          : 'index.html',
                keepAll              : true,   // keep a report for every build, not only the last
                alwaysLinkToLastBuild: true,
                allowMissing         : true
            ])

            // 3) Save files as build artifacts (downloadable from the build page)
            archiveArtifacts artifacts: 'reports/**/*, test-results/**/*', allowEmptyArchive: true, fingerprint: true
        }
        success  { echo 'All tests passed' }
        unstable { echo 'Some tests failed - see Playwright Report' }
        failure  { echo 'Build is broken (not test failures - infrastructure / compilation)' }
        changed {
            // Email Extension plugin. Configure SMTP in Manage Jenkins -> System -> Extended E-mail Notification
            emailext(
                to: params.EMAIL_TO,
                subject: "${env.JOB_NAME} #${env.BUILD_NUMBER}: ${currentBuild.currentResult}",
                body: """Build result changed to ${currentBuild.currentResult}.
Report: ${env.BUILD_URL}Playwright_20Report/
Console: ${env.BUILD_URL}console""",
                attachmentsPattern: 'reports/junit/*.xml'
            )
        }
        cleanup {
            cleanWs()   // Workspace Cleanup plugin - runs last, after all other post conditions
        }
    }
}

// -----------------------------------------------------------------------------
// Helpers (defined outside `pipeline {}`, callable from any stage).
// Jenkins on Windows has no `sh` -> use `bat`; on Linux/macOS use `sh`.
// -----------------------------------------------------------------------------
def runCmd(String cmd) {
    if (isUnix()) {
        sh cmd
    } else {
        bat cmd
    }
}

// Same, but returns the exit code instead of failing the build
int runCmdStatus(String cmd) {
    return isUnix() ? sh(script: cmd, returnStatus: true) : bat(script: cmd, returnStatus: true)
}
