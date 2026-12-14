// =============================================================================
//  KP2 - PIPELINE SYNTAX: every DECLARATIVE directive in one place (memorize the ORDER)
//
//  pipeline {
//      agent          WHERE to run                         (required)
//      tools          which Node/JDK/Maven to put on PATH
//      options        buildDiscarder, timeout, retry, timestamps, disableConcurrentBuilds...
//      parameters     build parameters
//      triggers       cron, pollSCM, upstream, githubPush...
//      environment    environment variables
//      stages {       (required) list of stages
//          stage('x') {
//              agent / environment / tools / options / input / when   (all optional)
//              steps { }  OR  stages { } (sequential)  OR  parallel { }  OR  matrix { }
//              post { }
//          }
//      }
//      post           after all stages
//  }
//
//  Q: What is the purpose of a pipeline?
//  A: Describe the whole CI/CD process (build -> test -> report -> deploy) AS CODE in a
//     Jenkinsfile stored in Git next to the project: versioned, reviewed, reproducible,
//     survives Jenkins restarts, can pause for input, run stages in parallel, on different agents,
//     and visualizes every stage (Stage View / Blue Ocean / Pipeline Graph View).
//
//  Generator for any step: open a Pipeline job -> "Pipeline Syntax" link (Snippet Generator)
//  and "Declarative Directive Generator". USE IT in the exam if you forget the syntax!
// =============================================================================
pipeline {
    agent any

    // tools { nodejs 'NodeJS' }   // only with the NodeJS plugin; here Node is already on the agent's PATH

    options {
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 20, unit: 'MINUTES')
        timestamps()
        retry(1)                      // retry the WHOLE pipeline once on failure
        skipStagesAfterUnstable()     // stop after a stage marks the build UNSTABLE
    }

    parameters {
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'])
    }

    triggers {
        cron('H 3 * * *')
    }

    environment {
        CI = 'true'
    }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
                sh "npx playwright install ${params.BROWSER}"
            }
        }
        stage('Test') {
            options { retry(2) }      // retry only this stage
            steps {
                sh "npx playwright test --project=${params.BROWSER}"
            }
            post {
                always { junit testResults: 'reports/junit/*.xml', allowEmptyResults: true }
            }
        }
    }

    post {
        always { archiveArtifacts artifacts: 'reports/**/*', allowEmptyArchive: true }
    }
}
