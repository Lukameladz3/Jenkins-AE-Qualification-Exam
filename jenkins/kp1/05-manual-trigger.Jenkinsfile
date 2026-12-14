// =============================================================================
//  KP1 - MANUAL TRIGGER
//  Ways to start a build "by hand":
//   1. "Build Now" / "Build with Parameters" button in the UI
//   2. Manual APPROVAL step inside a pipeline:  `input`  (the pipeline pauses and waits for a click)
//   3. Remote trigger by URL (Build Triggers -> "Trigger builds remotely", token) - see kp2/07-*
//   4. Freestyle: Post-build "Build other projects (manual step)" (Build Pipeline plugin)
//   5. Re-run: "Replay" (edit Jenkinsfile for one run) / "Restart from Stage" (declarative only)
// =============================================================================
pipeline {
    agent any

    stages {
        stage('Smoke tests') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium --grep @smoke'
            }
        }

        stage('Approve regression run') {
            // The `input` directive is evaluated BEFORE the stage's own agent is allocated.
            // Best practice: top-level `agent none` + agent per stage, then nobody's executor
            // is blocked while waiting for a human. (Here top-level is `agent any` for simplicity.)
            options {
                timeout(time: 1, unit: 'HOURS')     // auto-abort if nobody answers
            }
            input {
                message 'Smoke passed. Run the full regression?'
                ok 'Yes, run it'
                submitter 'admin,qa-leads'          // only these users/groups can approve
                parameters {
                    choice(name: 'REG_BROWSER', choices: ['chromium', 'firefox', 'webkit'], description: 'Browser for regression')
                }
            }
            steps {
                echo "Approved. Regression will run in ${REG_BROWSER}"
                script { env.REG_BROWSER = REG_BROWSER }   // make it visible to the next stages
            }
        }

        stage('Regression') {
            steps {
                sh "npx playwright install ${env.REG_BROWSER}"
                sh "npx playwright test --project=${env.REG_BROWSER} --grep @regression"
            }
        }

        stage('input step inside script (scripted style)') {
            steps {
                script {
                    // returns the value the user picked; throws an "abort" if user clicks Abort
                    def answer = input(
                        message: 'Send the results to TestRail?',
                        parameters: [booleanParam(name: 'SEND', defaultValue: true)]
                    )
                    echo "User answered: ${answer}"
                }
            }
        }
    }
}
// Who clicked "Build Now"?  ->  currentBuild.getBuildCauses('hudson.model.Cause$UserIdCause')[0]?.userId
// Run a stage only for manual builds ->  when { triggeredBy 'UserIdCause' }
