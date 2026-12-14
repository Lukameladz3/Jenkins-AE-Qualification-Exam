// =============================================================================
//  KP2 - BUILD TRIGGERS: REST API
//  Every Jenkins page has a machine-readable twin: add /api/json (or /api/xml) to the URL.
//  All curl commands (cheat sheet): scripts/jenkins-rest-api.sh  and docs/KP2-notes.md
//
//  Authentication: user + API TOKEN (User -> Security -> API Token -> Add new token).
//  With an API token you do NOT need a CSRF crumb. With a password you do.
//
//  Trigger a build:
//    POST /job/<job>/build                              (no parameters)
//    POST /job/<job>/buildWithParameters?BROWSER=firefox (with parameters)
//    -> response 201 + header "Location: <jenkins>/queue/item/<id>/"
//  Old way without a user: job -> Build Triggers -> [x] "Trigger builds remotely" -> token
//    GET/POST /job/<job>/build?token=<TOKEN>   (still needs anonymous read access or a user)
//
//  This pipeline triggers ANOTHER job through the REST API and waits for its result.
// =============================================================================
pipeline {
    agent any

    parameters {
        string(name: 'TARGET_JOB', defaultValue: 'playwright-tests', description: 'Job to trigger')
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'])
    }

    environment {
        // credentials: "Username with password", password = API token of a Jenkins user
        JENKINS_API = credentials('jenkins-api-token')     // -> JENKINS_API_USR, JENKINS_API_PSW
    }

    stages {
        stage('Info about this build via API') {
            steps {
                sh 'curl -sS -u "$JENKINS_API_USR:$JENKINS_API_PSW" "${BUILD_URL}api/json?tree=number,result,building,url"'
            }
        }

        stage('Trigger job via REST') {
            steps {
                script {
                    // -D - prints response headers: we need "Location" to find the queue item
                    def queueUrl = sh(returnStdout: true, script: '''
                        curl -sS -o /dev/null -D - -X POST -u "$JENKINS_API_USR:$JENKINS_API_PSW" \
                          "${JENKINS_URL}job/${TARGET_JOB}/buildWithParameters?BROWSER=${BROWSER}&SUITE=@smoke" \
                          | grep -i '^location:' | awk '{print $2}' | tr -d '\\r'
                    ''').trim()
                    if (!queueUrl) { error 'Jenkins did not return a queue Location header' }
                    echo "Queued: ${queueUrl}"
                    env.QUEUE_URL = queueUrl
                }
            }
        }

        stage('Wait for result') {
            steps {
                timeout(time: 30, unit: 'MINUTES') {
                    script {
                        // 1) queue item -> build number   2) build -> result
                        def buildUrl = ''
                        waitUntil(initialRecurrencePeriod: 5000) {
                            buildUrl = sh(returnStdout: true, script: '''
                                curl -sS -u "$JENKINS_API_USR:$JENKINS_API_PSW" "${QUEUE_URL}api/json?tree=executable[url]" \
                                  | sed -n 's/.*"url":"\\([^"]*\\)".*/\\1/p'
                            ''').trim()
                            return buildUrl != ''
                        }
                        echo "Build started: ${buildUrl}"
                        env.TARGET_BUILD_URL = buildUrl

                        def result = ''
                        waitUntil(initialRecurrencePeriod: 10000) {
                            result = sh(returnStdout: true, script: '''
                                curl -sS -u "$JENKINS_API_USR:$JENKINS_API_PSW" "${TARGET_BUILD_URL}api/json?tree=result" \
                                  | sed -n 's/.*"result":"\\([A-Z]*\\)".*/\\1/p'
                            ''').trim()
                            return result != ''          // result is null while the build is running
                        }
                        echo "Remote build finished: ${result}"
                        if (result != 'SUCCESS') { unstable("Remote build result: ${result}") }
                    }
                }
            }
        }
    }
}
// In the exam, the simpler "trigger another job" is the `build job:` step (kp1/04a).
// REST is used when the caller is OUTSIDE Jenkins: a script, a git hook, another CI, Postman...
