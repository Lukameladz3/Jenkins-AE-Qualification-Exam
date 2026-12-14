// =============================================================================
//  KP2 - SCRIPTED PIPELINE (the "old", pure-Groovy style)
//
//  Declarative                         | Scripted
//  ------------------------------------|-----------------------------------------
//  pipeline { agent ... stages ... }   | node('label') { stage('x') { ... } }
//  strict structure, easy to read      | full Groovy, anything goes
//  validated before running            | errors found at runtime
//  post { always/failure ... }         | try / catch / finally
//  when { }                            | if ( )
//  options/parameters/triggers blocks  | properties([...])
//  Restart from Stage supported        | not supported
//  Recommended for most jobs           | complex dynamic logic
//  (Declarative can embed Groovy via script { })
// =============================================================================
properties([
    buildDiscarder(logRotator(numToKeepStr: '10')),
    parameters([
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit']),
        booleanParam(name: 'SMOKE_ONLY', defaultValue: true)
    ]),
    pipelineTriggers([cron('H 4 * * 1-5')])
])

node {                       // node('linux') to pick a label
    // Node is already on the agent's PATH. With the NodeJS plugin (scripted style of `tools`):
    //   def nodeHome = tool 'NodeJS'
    //   withEnv(["PATH+NODE=${nodeHome}/bin"]) { ... }
    withEnv(['CI=true']) {
        try {
            stage('Checkout') {
                checkout scm
            }
            stage('Install') {
                sh 'npm ci'
                sh "npx playwright install ${params.BROWSER}"
            }
            stage('Test') {
                def grep = params.SMOKE_ONLY ? '--grep @smoke' : ''
                sh "npx playwright test --project=${params.BROWSER} ${grep}"
            }
            currentBuild.result = 'SUCCESS'
        } catch (err) {
            currentBuild.result = 'FAILURE'
            echo "Failed: ${err.message}"
            throw err
        } finally {
            // = post { always { } }
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
            archiveArtifacts artifacts: 'reports/**/*', allowEmptyArchive: true
        }
    }
}
