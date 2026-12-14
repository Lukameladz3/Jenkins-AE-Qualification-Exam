// =============================================================================
//  KP1 - PARAMETERIZED BUILD
//  Q: "How do you parameterize a build?"
//  A: Freestyle: General -> "This project is parameterized" -> Add Parameter.
//     Pipeline : `parameters { }` directive. After the FIRST run Jenkins reads it and
//               the button changes from "Build Now" to "Build with Parameters".
//
//  Q: "How do you read a parameter?"
//  A: params.NAME  (typed: boolean stays boolean)  |  env.NAME / $NAME in shell (always a String)
// =============================================================================
pipeline {
    agent any

    parameters {
        // ---- all built-in parameter types ----
        string(name: 'BASE_URL', defaultValue: 'https://playwright.dev', description: 'Site under test')
        text(name: 'NOTES', defaultValue: 'line 1\nline 2', description: 'Multi-line text')
        booleanParam(name: 'HEADED', defaultValue: false, description: 'Run browser with UI')
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'], description: 'First item = default')
        choice(name: 'SUITE', choices: ['@smoke', '@regression', 'all'], description: 'Test tag')
        password(name: 'SECRET_TOKEN', defaultValue: '', description: 'Masked in UI (prefer Credentials!)')
        // credentials(name: 'DEPLOY_CREDS', credentialType: 'Username with password', defaultValue: '', description: 'Pick a credential')
        // Plugins add more types: Active Choices (dynamic/cascading lists), Git Parameter (pick branch/tag), Extended Choice
    }

    environment {
        CI = 'true'
        // Parameters are NOT automatically visible as process.env in all tools -> pass them explicitly.
        // (Actually Jenkins DOES export every parameter as an env var, but being explicit is clearer)
        BASE_URL = "${params.BASE_URL}"
    }

    stages {
        stage('Show parameters') {
            steps {
                echo "Groovy  : browser=${params.BROWSER}, suite=${params.SUITE}, headed=${params.HEADED}"
                // single quotes -> Groovy does NOT interpolate, the SHELL expands $BROWSER (safer for secrets)
                sh 'echo "Shell   : browser=$BROWSER suite=$SUITE url=$BASE_URL"'
                // double quotes -> Groovy interpolates BEFORE the shell runs
                sh "echo \"Groovy->sh: browser=${params.BROWSER}\""
            }
        }

        stage('Install') {
            steps {
                sh 'npm ci'
                sh "npx playwright install ${params.BROWSER}"
            }
        }

        stage('Test') {
            steps {
                script {
                    // Build the command from parameters
                    def cmd = "npx playwright test --project=${params.BROWSER}"
                    if (params.SUITE != 'all') {
                        cmd += " --grep ${params.SUITE}"
                    }
                    if (params.HEADED) {           // boolean param -> real boolean in params
                        cmd += ' --headed'
                    }
                    echo "Running: ${cmd}"
                    sh cmd
                }
            }
        }
    }
}

// TRAPS the examiner may ask about:
//  * params.HEADED is boolean, but env.HEADED is the STRING "false" -> `if (env.HEADED)` is ALWAYS true!
//    Use params.HEADED or env.HEADED == 'true'.
//  * New/changed parameters appear only after one build has run with the new Jenkinsfile.
//  * Default values: on a cron/SCM-triggered build the defaults are used.
//  * Trigger with parameters via REST:  POST /job/<name>/buildWithParameters?BROWSER=firefox&SUITE=@smoke
//  * Trigger with parameters from another pipeline:
//      build job: 'this-job', parameters: [string(name: 'BROWSER', value: 'webkit'), booleanParam(name: 'HEADED', value: true)]
