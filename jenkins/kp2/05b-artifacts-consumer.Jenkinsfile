// =============================================================================
//  KP2 - TRANSFERRING ARTIFACTS BETWEEN BUILDS  (job 2: CONSUMER)
//  Create a Pipeline job named exactly:  pw-consumer   and paste this file into it.
//  Its partner is file 05a -> Pipeline job named:  pw-producer
//
//  Plugins: Copy Artifact, HTML Publisher, JUnit
//  Works on Windows and Linux agents (isUnix() picks sh or bat).
//
//  Try it:
//   1. Build pw-producer  -> when it finishes it starts pw-consumer with UPSTREAM_BUILD=<its number>
//   2. Or build pw-consumer by hand with UPSTREAM_BUILD empty -> takes the last successful producer build
//
//  Freestyle equivalent: Build step -> "Copy artifacts from another project"
//     Project name: pw-producer | Which build: Latest successful / Specific build / Upstream ...
//     Artifacts to copy: reports/**  | Target directory: from-producer
// =============================================================================
pipeline {
    agent any

    parameters {
        string(name: 'UPSTREAM_BUILD', defaultValue: '', description: 'pw-producer build number (empty = last successful)')
    }

    stages {
        stage('Copy artifacts') {
            steps {
                script {
                    // choose WHICH producer build to copy from
                    def which = params.UPSTREAM_BUILD ? specific(params.UPSTREAM_BUILD) : lastSuccessful()
                    echo "Copying from pw-producer build: ${params.UPSTREAM_BUILD ?: 'last successful'}"

                    copyArtifacts(
                        projectName: 'pw-producer',     // job in a folder: 'QA/pw-producer'
                        selector: which,
                        filter: 'reports/**',           // which files (Ant pattern)
                        target: 'from-producer',        // where to put them in OUR workspace
                        fingerprintArtifacts: true,
                        optional: false                 // fail if there is nothing to copy
                    )
                }
                // other selectors:
                //   lastSuccessful()  lastCompleted()  latestSavedBuild()
                //   specific('42')    upstream()  (the build that triggered us)
                //   permalink('lastStableBuild')
            }
        }

        stage('Use them') {
            steps {
                // list what arrived (Windows: dir, Linux: ls)
                script {
                    if (isUnix()) { sh 'ls -R from-producer' } else { bat 'dir /s /b from-producer' }
                }
                script {
                    def info = readFile 'from-producer/reports/build-info.txt'   // read a copied file
                    echo "Producer info:\n${info}"
                }
                // publish the producer's report and test results under THIS job
                publishHTML(target: [reportName: 'Producer Playwright Report', reportDir: 'from-producer/reports/html',
                                     reportFiles: 'index.html', keepAll: true, allowMissing: true, alwaysLinkToLastBuild: true])
                junit testResults: 'from-producer/reports/junit/*.xml', allowEmptyResults: true
            }
        }
    }

    post {
        always {
            // the copied files become artifacts of THIS build as well
            archiveArtifacts artifacts: 'from-producer/**', allowEmptyArchive: true
        }
        cleanup { cleanWs() }
    }
}

// Without the Copy Artifact plugin you could download one file over HTTP instead:
//   curl -u user:API_TOKEN -O "<JENKINS_URL>/job/pw-producer/lastSuccessfulBuild/artifact/reports/build-info.txt"
