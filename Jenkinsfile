// =============================================================================
//  MAIN PIPELINE - "everything together"
//  Job type: Pipeline  ->  Definition: "Pipeline script from SCM"
//            SCM: Git, repo URL, branch */main, Script Path: Jenkinsfile
//
//  Topics covered here (each one also has its own small file in jenkins/):
//   tools, agent, options (discard old builds, timeout, timestamps), parameters,
//   triggers (cron), environment, multi-stage, when, script/if, parallel,
//   test command, junit, HTML report, archive artifacts, TestRail, post actions, email
//
//  Plugins used: Pipeline, Git, NodeJS, JUnit, HTML Publisher, Email Extension,
//                Workspace Cleanup, Timestamper, Credentials Binding
// =============================================================================
pipeline {
    // Run on any free agent. Could be: agent { label 'linux' }  or  agent { docker { image '...' } }
    agent any

    // Tools configured in: Manage Jenkins -> Tools -> NodeJS installations -> Name: "NodeJS"
    // Jenkins downloads Node and puts it on PATH for this build.
    tools {
        nodejs 'NodeJS'
    }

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
                // In "Pipeline script from SCM" jobs the code is already checked out,
                // `checkout scm` is still the explicit / standard way to show it.
                checkout scm
            }
        }

        stage('Install dependencies') {   // project's BUILD command
            steps {
                sh 'node --version && npm --version'
                sh 'npm ci'
                script {
                    def browsers = params.BROWSER == 'all' ? 'chromium firefox webkit' : params.BROWSER
                    sh "npx playwright install ${browsers}"
                }
            }
        }

        stage('Static checks') {
            steps {
                sh 'npm run typecheck'
            }
        }

        stage('Run tests') {              // TESTS EXECUTION command
            steps {
                script {
                    def projectArg = params.BROWSER == 'all' ? '' : "--project=${params.BROWSER}"
                    def grepArg    = params.SUITE   == 'all' ? '' : "--grep ${params.SUITE}"

                    // returnStatus: true -> failing tests do NOT throw; we decide the result ourselves
                    int code = sh(script: "npx playwright test ${projectArg} ${grepArg}", returnStatus: true)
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
                    sh 'node scripts/testrail-upload.mjs reports/json/results.json'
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
