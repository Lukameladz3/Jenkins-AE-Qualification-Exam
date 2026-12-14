// =============================================================================
//  KP2 - MULTI-STAGE PIPELINE
//  Several stages, different agents, parallel test stages, stash/unstash between agents,
//  a manual gate and a conditional "deploy" stage.
//
//  Checkout -> Build -> Static checks -> Tests (parallel: 3 browsers) -> Report -> Approve -> Deploy
// =============================================================================
pipeline {
    agent none      // no global agent: every stage picks its own (executors are not wasted)

    options {
        buildDiscarder(logRotator(numToKeepStr: '15'))
        timestamps()
        // By default declarative does `checkout scm` on EVERY stage agent. We checkout once
        // and pass the code with stash/unstash instead (faster, same commit everywhere).
        skipDefaultCheckout()
    }

    environment { CI = 'true' }

    stages {
        stage('Build') {
            agent { label 'linux' }
            steps {
                checkout scm
                sh 'npm ci'
                // pass files to the next stages (other agents may run them)
                stash name: 'source', includes: '**/*', excludes: 'node_modules/**, .git/**'
            }
        }

        stage('Static checks') {
            agent { label 'linux' }
            steps {
                unstash 'source'
                sh 'npm ci && npm run typecheck'
            }
        }

        stage('Tests') {
            parallel {
                stage('Chromium') {
                    agent { label 'linux' }
                    steps {
                        unstash 'source'
                        sh 'npm ci && npx playwright install chromium'
                        sh 'npx playwright test --project=chromium'
                    }
                    post { always { stash name: 'res-chromium', includes: 'reports/**', allowEmpty: true } }
                }
                stage('Firefox') {
                    agent { label 'linux' }
                    steps {
                        unstash 'source'
                        sh 'npm ci && npx playwright install firefox'
                        sh 'npx playwright test --project=firefox'
                    }
                    post { always { stash name: 'res-firefox', includes: 'reports/**', allowEmpty: true } }
                }
                stage('WebKit') {
                    agent { label 'linux' }
                    steps {
                        unstash 'source'
                        sh 'npm ci && npx playwright install webkit'
                        sh 'npx playwright test --project=webkit'
                    }
                    post { always { stash name: 'res-webkit', includes: 'reports/**', allowEmpty: true } }
                }
            }
        }

        stage('Report') {
            agent { label 'linux' }
            steps {
                script {
                    // collect results of all 3 agents into one workspace (separate folders)
                    for (b in ['chromium', 'firefox', 'webkit']) {
                        dir(b) {
                            try { unstash "res-${b}" } catch (e) { echo "no results for ${b}" }
                        }
                    }
                }
                junit testResults: '*/reports/junit/*.xml', allowEmptyResults: true
                archiveArtifacts artifacts: '*/reports/**', allowEmptyArchive: true
            }
        }

        stage('Approve deploy') {
            when { branch 'main' }
            input { message 'Deploy to production?' }
            steps { echo 'approved' }
        }

        stage('Deploy') {
            agent { label 'linux' }
            when {
                branch 'main'
                expression { currentBuild.currentResult == 'SUCCESS' }   // only if tests are green
            }
            steps {
                echo 'Deploying...'
            }
        }
    }
}
// Q: When do we need pipelines (instead of Freestyle)?
//  - process has several steps/stages that must be visible separately
//  - need parallel runs, several agents, manual approval, conditional stages
//  - config must be in Git (review, history, rollback), same flow for every branch (Multibranch)
//  - need logic: loops, conditions, retries, try/catch
//  - long builds that must survive a Jenkins restart (pipelines are durable)
