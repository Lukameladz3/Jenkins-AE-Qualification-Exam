// =============================================================================
//  KP1 - ENVIRONMENT VARIABLES
//  Q: "How do you use environment variables?"
//  A: 1. Built-in ones Jenkins sets for every build (BUILD_NUMBER, JOB_NAME, WORKSPACE...)
//        full list: <JENKINS_URL>/env-vars.html  or Pipeline Syntax -> Global Variables Reference
//     2. Global ones: Manage Jenkins -> System -> Global properties -> Environment variables
//     3. Agent-level: Manage Jenkins -> Nodes -> <node> -> Configure -> Node properties
//     4. Pipeline: `environment { }` at pipeline level (all stages) or stage level (one stage)
//     5. withEnv([...]) { } for a block of steps;  env.X = '...' inside script { }
//     6. Secrets: credentials('id') helper or withCredentials (values are masked **** in log)
// =============================================================================
pipeline {
    agent any

    environment {
        CI          = 'true'                        // global for all stages
        BASE_URL    = 'https://playwright.dev'
        REPORT_NAME = "report-${env.BUILD_NUMBER}"  // can use other env vars
        // credentials() helper:
        //   "Secret text"            -> TOKEN contains the secret
        //   "Username with password" -> TESTRAIL (user:pass), TESTRAIL_USR, TESTRAIL_PSW
        // TESTRAIL = credentials('testrail-creds')
    }

    stages {
        stage('Built-in variables') {
            steps {
                echo "JOB_NAME     = ${env.JOB_NAME}"
                echo "BUILD_NUMBER = ${env.BUILD_NUMBER}"
                echo "BUILD_ID     = ${env.BUILD_ID}"
                echo "BUILD_URL    = ${env.BUILD_URL}"
                echo "BUILD_TAG    = ${env.BUILD_TAG}"      // jenkins-<job>-<number>
                echo "WORKSPACE    = ${env.WORKSPACE}"
                echo "NODE_NAME    = ${env.NODE_NAME}"
                echo "JENKINS_URL  = ${env.JENKINS_URL}"
                echo "GIT_COMMIT   = ${env.GIT_COMMIT}"    // set when checked out from Git
                echo "GIT_BRANCH   = ${env.GIT_BRANCH}"
                echo "BRANCH_NAME  = ${env.BRANCH_NAME}"   // only in Multibranch pipelines
                sh 'printenv | sort'                         // print everything (Windows: bat 'set')
            }
        }

        stage('Stage-level variable') {
            environment {
                SUITE = '@smoke'                             // exists only in this stage
            }
            steps {
                sh 'echo "Suite for this stage: $SUITE"'
            }
        }

        stage('withEnv and dynamic variables') {
            steps {
                withEnv(['WORKERS=4', 'RETRIES=2']) {        // only inside this block
                    sh 'echo "workers=$WORKERS retries=$RETRIES"'
                }
                script {
                    // capture command output into a variable
                    env.NODE_VERSION = sh(script: 'node --version', returnStdout: true).trim()
                    env.SHORT_SHA    = (env.GIT_COMMIT ?: 'nogit0000').take(7)
                }
                echo "Node ${env.NODE_VERSION}, commit ${env.SHORT_SHA}"
            }
        }

        stage('Env vars reach the tests') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                // playwright.config.ts reads process.env.BASE_URL / CI / WORKERS / RETRIES
                withEnv(['WORKERS=2', 'RETRIES=0']) {
                    sh 'npx playwright test --project=chromium --grep @smoke'
                }
            }
        }

        stage('Secrets') {
            steps {
                withCredentials([string(credentialsId: 'api-token', variable: 'API_TOKEN')]) {
                    // single quotes! "${API_TOKEN}" would put the secret into Groovy string -> leak warning
                    sh 'echo "token length: ${#API_TOKEN}"'
                }
            }
        }
    }
}

// TRAPS:
//  * Env var values are ALWAYS Strings.  env.X = 5 -> "5".
//  * Variables in `environment {}` can't be overwritten with env.X = ... later (they win). Use withEnv.
//  * 'single quotes' -> shell expands $VAR;  "double quotes" -> Groovy expands ${VAR} first.
//  * Windows agent: bat 'echo %BUILD_NUMBER%'   |  PowerShell: powershell 'echo $env:BUILD_NUMBER'
