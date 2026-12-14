// =============================================================================
//  KP1 - TRIGGER FROM ANOTHER BUILD  (variant A: UPSTREAM PUSHES)
//  Job name in Jenkins: "build-app"  (upstream)
//  It builds/checks the project, then STARTS the test job "playwright-tests" with parameters.
//
//  Freestyle equivalents:
//    * Post-build Actions -> "Build other projects" (no params, built-in)
//    * Post-build Actions -> "Trigger parameterized build on other projects" (Parameterized Trigger plugin)
//    * Build step         -> "Trigger/call builds on other projects" (same plugin, can WAIT for result)
// =============================================================================
pipeline {
    agent any

    stages {
        stage('Build app') {
            steps {
                sh 'npm ci'
                sh 'npm run typecheck'
                echo 'Pretend we built and deployed the app to the test environment'
            }
        }

        stage('Trigger tests (wait for result)') {
            steps {
                script {
                    // `build` step: starts another job.
                    //   wait: true      -> this build waits until the other one finishes (default)
                    //   propagate: true -> if downstream fails, THIS build fails too (default)
                    def testRun = build job: 'playwright-tests',
                        parameters: [
                            string(name: 'BROWSER', value: 'chromium'),
                            string(name: 'SUITE', value: '@smoke'),
                            booleanParam(name: 'HEADED', value: false)
                        ],
                        wait: true,
                        propagate: false            // do not fail immediately, check result ourselves

                    echo "Downstream #${testRun.number} finished with ${testRun.result}"
                    if (testRun.result != 'SUCCESS') {
                        unstable("Tests in playwright-tests #${testRun.number} are ${testRun.result}")
                    }
                }
            }
        }

        stage('Trigger nightly regression (fire and forget)') {
            steps {
                // wait: false -> just put it in the queue and continue
                build job: 'playwright-tests', wait: false, parameters: [
                    string(name: 'SUITE', value: '@regression')
                ]
            }
        }

        stage('Trigger in parallel for all browsers') {
            steps {
                script {
                    def runs = [:]
                    for (b in ['chromium', 'firefox', 'webkit']) {
                        def browser = b             // local copy - closures capture the variable!
                        runs[browser] = {
                            build job: 'playwright-tests', parameters: [string(name: 'BROWSER', value: browser)]
                        }
                    }
                    parallel runs
                }
            }
        }
    }
}
// Note: if the downstream job is in a folder use the full path:  build job: 'QA/playwright-tests'
// Multibranch job: build job: 'playwright-tests/main'
