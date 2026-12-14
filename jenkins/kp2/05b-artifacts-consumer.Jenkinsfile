// =============================================================================
//  KP2 - TRANSFERRING ARTIFACTS BETWEEN BUILDS  (job 2: CONSUMER)
//  Job name in Jenkins: "pw-consumer"
//  Plugin: Copy Artifact
//
//  Freestyle: Build step -> "Copy artifacts from another project"
//     Project name: pw-producer | Which build: Latest successful / Specific build / Upstream ...
//     Artifacts to copy: reports/**  | Target directory: from-producer
// =============================================================================
pipeline {
    agent any

    parameters {
        string(name: 'UPSTREAM_BUILD', defaultValue: '', description: 'Producer build number (empty = last successful)')
    }

    stages {
        stage('Copy artifacts') {
            steps {
                script {
                    // choose WHICH producer build to copy from
                    def which = params.UPSTREAM_BUILD ? specific(params.UPSTREAM_BUILD) : lastSuccessful()

                    copyArtifacts(
                        projectName: 'pw-producer',     // folder jobs: 'QA/pw-producer'
                        selector: which,
                        filter: 'reports/**',           // which files (Ant pattern)
                        target: 'from-producer',        // where to put them in OUR workspace
                        fingerprintArtifacts: true,
                        optional: false                 // fail if nothing to copy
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
                sh 'ls -R from-producer'
                script {
                    def info = readFile 'from-producer/reports/build-info.txt'   // read a copied file
                    echo "Producer info:\n${info}"
                }
                // e.g. publish the producer's report under this job, or send it to TestRail
                publishHTML(target: [reportName: 'Producer Playwright Report', reportDir: 'from-producer/reports/html',
                                     reportFiles: 'index.html', keepAll: true, allowMissing: true, alwaysLinkToLastBuild: true])
                junit testResults: 'from-producer/reports/junit/*.xml', allowEmptyResults: true
            }
        }
    }
}
