// =============================================================================
//  KP2 - SENDING AUTOMATED TEST RESULTS TO TESTRAIL
//
//  Preparation:
//   1. TestRail: Administration -> Site Settings -> API -> [x] Enable API
//   2. TestRail: My Settings -> API Keys -> Add key
//   3. Jenkins : Manage Jenkins -> Credentials -> Add "Username with password"
//                username = TestRail e-mail, password = API key, ID = testrail-creds
//   4. Tests must be linked to TestRail cases: here the case ID is in the test title "C101 ..."
//
//  How results get there (3 common ways):
//   A) Own script calling the TestRail REST API (scripts/testrail-upload.mjs)  <- used below
//        POST index.php?/api/v2/add_run/{project_id}            create a test run
//        POST index.php?/api/v2/add_results_for_cases/{run_id}  send results
//        status_id: 1 Passed, 2 Blocked, 3 Untested, 4 Retest, 5 Failed
//   B) TestRail CLI "trcli" (Python) that reads the JUnit XML
//   C) Reporter package inside the test framework (e.g. playwright testrail reporter from npm)
// =============================================================================
pipeline {
    agent any

    parameters {
        booleanParam(name: 'SEND_TO_TESTRAIL', defaultValue: true)
        string(name: 'TESTRAIL_RUN_ID', defaultValue: '', description: 'Existing run ID (empty = create new run)')
        choice(name: 'SUITE', choices: ['all', '@smoke', '@regression'])
    }

    environment {
        CI                  = 'true'
        TESTRAIL_URL        = 'https://yourcompany.testrail.io'
        TESTRAIL_PROJECT_ID = '1'
        TESTRAIL_RUN_ID     = "${params.TESTRAIL_RUN_ID}"
    }

    stages {
        stage('Test') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                script {
                    def grep = params.SUITE == 'all' ? '' : "--grep ${params.SUITE}"
                    // test failures must not stop the pipeline - failed results go to TestRail too
                    def code = sh(script: "npx playwright test --project=chromium ${grep}", returnStatus: true)
                    if (code != 0) { unstable('Some tests failed') }
                }
            }
        }

        stage('Preview TestRail payload') {
            steps {
                sh 'node scripts/testrail-upload.mjs --dry-run'
            }
        }

        stage('Send to TestRail (A: REST API script)') {
            when { expression { params.SEND_TO_TESTRAIL } }
            steps {
                withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                                                  usernameVariable: 'TESTRAIL_USER',
                                                  passwordVariable: 'TESTRAIL_API_KEY')]) {
                    sh 'node scripts/testrail-upload.mjs reports/json/results.json'
                }
            }
        }

        stage('Send to TestRail (B: trcli)') {
            when { expression { false } }    // alternative, disabled - shown for the exam
            steps {
                withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                                                  usernameVariable: 'TR_USER', passwordVariable: 'TR_KEY')]) {
                    sh '''
                        pip install trcli
                        trcli -y -h "$TESTRAIL_URL" --project "My Project" \
                              --username "$TR_USER" --key "$TR_KEY" \
                              parse_junit --title "Playwright build $BUILD_NUMBER" \
                              -f reports/junit/results.xml
                    '''
                }
            }
        }

        stage('Send to TestRail (C: plain curl)') {
            when { expression { false } }    // minimal example of one REST call
            steps {
                withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                                                  usernameVariable: 'TR_USER', passwordVariable: 'TR_KEY')]) {
                    sh '''
                        curl -sS -u "$TR_USER:$TR_KEY" -H "Content-Type: application/json" \
                             -X POST "$TESTRAIL_URL/index.php?/api/v2/add_result_for_case/$TESTRAIL_RUN_ID/101" \
                             -d '{"status_id": 1, "comment": "Passed in Jenkins build '"$BUILD_NUMBER"'"}'
                    '''
                }
            }
        }
    }

    post {
        always {
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
            archiveArtifacts artifacts: 'reports/json/results.json', allowEmptyArchive: true
        }
    }
}
