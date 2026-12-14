// =============================================================================
//  KP1 - TRIGGER FROM ANOTHER BUILD  (variant B: DOWNSTREAM LISTENS)
//  Job name in Jenkins: "playwright-tests"
//  This job starts by itself every time "build-app" finishes successfully.
//
//  Freestyle equivalent: Build Triggers -> "Build after other projects are built"
//      Projects to watch: build-app   (x) Trigger only if build is stable
// =============================================================================
pipeline {
    agent any

    parameters {
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'])
        choice(name: 'SUITE', choices: ['@smoke', '@regression', 'all'])
        booleanParam(name: 'HEADED', defaultValue: false)
    }

    triggers {
        // threshold: SUCCESS | UNSTABLE | FAILURE  -> minimum upstream result that triggers us
        upstream(upstreamProjects: 'build-app, other-folder/another-job', threshold: hudson.model.Result.SUCCESS)
    }

    stages {
        stage('Who triggered me?') {
            steps {
                script {
                    def upstreamCause = currentBuild.getBuildCauses('hudson.model.Cause$UpstreamCause')
                    if (upstreamCause) {
                        echo "Triggered by upstream ${upstreamCause[0].upstreamProject} #${upstreamCause[0].upstreamBuild}"
                    } else {
                        echo "Started by: ${currentBuild.getBuildCauses()*.shortDescription}"
                    }
                }
            }
        }

        stage('Test') {
            steps {
                sh 'npm ci'
                sh "npx playwright install ${params.BROWSER}"
                script {
                    def grep = params.SUITE == 'all' ? '' : "--grep ${params.SUITE}"
                    sh "npx playwright test --project=${params.BROWSER} ${grep}"
                }
            }
        }
    }

    post {
        always {
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
            // keep artifacts so another job can take them with copyArtifacts (see kp2/04-*)
            archiveArtifacts artifacts: 'reports/**/*', allowEmptyArchive: true
        }
    }
}
// Note: like cron, the upstream trigger is registered after this pipeline has run once.
// When started by `upstream` trigger, the parameters get their DEFAULT values.
// If you need custom values, use variant A (build job: ... parameters: [...]).
