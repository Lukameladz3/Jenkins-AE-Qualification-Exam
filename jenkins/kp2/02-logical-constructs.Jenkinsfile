// =============================================================================
//  KP2 - LOGICAL CONSTRUCTS IN A PIPELINE
//   1. `when { }`        - declarative condition: should this STAGE run?
//   2. script { if/else, switch, for, each, try/catch/finally }   - Groovy code
//   3. parallel / matrix - run branches at the same time
//   4. retry / timeout / waitUntil / catchError / error / unstable  - flow control steps
// =============================================================================
pipeline {
    agent any

    parameters {
        choice(name: 'ENV', choices: ['dev', 'staging', 'prod'])
        choice(name: 'SUITE', choices: ['@smoke', '@regression', 'all'])
        booleanParam(name: 'RUN_ALL_BROWSERS', defaultValue: false)
    }

    environment { CI = 'true' }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
                sh 'npx playwright install chromium firefox webkit'
            }
        }

        // -------------------------------------------------------------- 1. WHEN
        stage('when: boolean parameter') {
            when { expression { return params.RUN_ALL_BROWSERS } }
            steps { echo 'Will run in all browsers' }
        }

        stage('when: equals / environment') {
            when { equals expected: 'prod', actual: params.ENV }
            // when { environment name: 'ENV', value: 'prod' }
            steps { echo 'Running against PROD - smoke only!' }
        }

        stage('when: combined conditions') {
            when {
                allOf {                                          // AND
                    not { equals expected: 'prod', actual: params.ENV }
                    anyOf {                                      // OR
                        branch 'main'                            // multibranch only
                        expression { params.SUITE == '@regression' }
                    }
                }
            }
            steps { echo 'Non-prod regression (or main branch)' }
        }

        stage('when: other conditions (reference)') {
            when {
                beforeAgent true                // evaluate BEFORE allocating the agent (faster)
                anyOf {
                    triggeredBy 'TimerTrigger'  // started by cron
                    triggeredBy 'UserIdCause'   // started by a user
                    changeset 'tests/**'        // commit changed test files
                    tag 'v*'                    // building a tag
                    changeRequest()             // a Pull Request (multibranch)
                }
            }
            steps { echo 'one of the conditions is true' }
        }

        // -------------------------------------------------------------- 2. GROOVY IN script {}
        stage('if / else, switch, loops') {
            steps {
                script {
                    // if / else
                    // (in a real project each environment has its own URL)
                    def baseUrl
                    if (params.ENV == 'prod') {
                        baseUrl = 'https://playwright.dev'
                    } else if (params.ENV == 'staging') {
                        baseUrl = 'https://playwright.dev'
                    } else {
                        baseUrl = 'https://playwright.dev'
                    }

                    // switch
                    def workers
                    switch (params.ENV) {
                        case 'prod':    workers = 1; break
                        case 'staging': workers = 2; break
                        default:        workers = 4
                    }

                    // ternary
                    def grep = params.SUITE == 'all' ? '' : "--grep ${params.SUITE}"

                    // for loop over a list
                    def browsers = params.RUN_ALL_BROWSERS ? ['chromium', 'firefox', 'webkit'] : ['chromium']
                    for (String b : browsers) {
                        echo "Running ${b} on ${baseUrl} with ${workers} workers"
                        withEnv(["BASE_URL=${baseUrl}", "WORKERS=${workers}"]) {
                            sh "npx playwright test --project=${b} ${grep}"
                        }
                    }

                    // each with closure, map iteration
                    ['C101': 'title', 'C102': 'get started'].each { id, name -> echo "${id} -> ${name}" }
                }
            }
        }

        stage('try / catch / finally') {
            steps {
                script {
                    try {
                        sh 'npx playwright test --project=chromium --grep @smoke'
                    } catch (err) {
                        echo "Tests failed: ${err}"
                        currentBuild.result = 'UNSTABLE'      // or: unstable('msg')
                    } finally {
                        junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
                    }
                }
            }
        }

        stage('Flow control steps') {
            steps {
                retry(3) {                                    // repeat block up to 3 times if it fails
                    sh 'curl -sSf https://playwright.dev > /dev/null'
                }
                timeout(time: 2, unit: 'MINUTES') {          // abort block after 2 minutes
                    waitUntil {                               // repeat until it returns true
                        script { return sh(script: 'curl -sSf https://playwright.dev', returnStatus: true) == 0 }
                    }
                }
                // mark stage FAILURE but build UNSTABLE, and continue with next stages
                catchError(buildResult: 'UNSTABLE', stageResult: 'FAILURE') {
                    sh 'exit 1'
                }
                script {
                    def code = sh(script: 'npx playwright test --grep @smoke --project=chromium', returnStatus: true)
                    if (code != 0) {
                        unstable 'Smoke failed'               // yellow, continue
                        // error 'Stop the pipeline!'         // red, stop now
                    }
                }
            }
        }

        // -------------------------------------------------------------- 3. PARALLEL / MATRIX
        stage('parallel') {
            failFast false                                    // true = stop others if one fails
            // branches share ONE workspace -> separate --output folders, console reporter only
            parallel {
                stage('Chromium') { steps { sh 'npx playwright test --project=chromium --grep @smoke --reporter=list --output=test-results/chromium' } }
                stage('Firefox')  { steps { sh 'npx playwright test --project=firefox --grep @smoke --reporter=list --output=test-results/firefox' } }
                stage('WebKit')   { steps { sh 'npx playwright test --project=webkit --grep @smoke --reporter=list --output=test-results/webkit' } }
            }
        }

        stage('matrix') {
            matrix {
                axes {
                    axis { name 'BROWSER'; values 'chromium', 'firefox', 'webkit' }
                    axis { name 'TAG';     values '@smoke', '@regression' }
                }
                excludes {
                    exclude {
                        axis { name 'BROWSER'; values 'webkit' }
                        axis { name 'TAG';     values '@regression' }
                    }
                }
                stages {
                    stage('Run') {
                        steps {
                            // Cells run AT THE SAME TIME in the same workspace -> give each cell
                            // its own JUnit file and output folder, otherwise they overwrite each other.
                            // ${TAG#@} = shell syntax: value of TAG without the leading "@"
                            sh '''
                                PLAYWRIGHT_JUNIT_OUTPUT_FILE=reports/junit/${BROWSER}-${TAG#@}.xml \
                                npx playwright test --project=$BROWSER --grep $TAG \
                                    --reporter=junit --output=test-results/${BROWSER}-${TAG#@}
                            '''
                        }
                    }
                }
            }
            post {   // stage-level post: once, after ALL matrix cells finished
                always {
                    junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
                }
            }
        }
    }
}
