// =============================================================================
//  KP2 - SAVING AND PUBLISHING ARTIFACTS
//   * Access to autotest results with HTML Publisher plugin  -> publishHTML
//   * Save file                                              -> writeFile / archiveArtifacts
//   * Test results trend                                     -> junit
//
//  !!! Known problem: Playwright HTML report shows a BLANK page in Jenkins.
//  Reason: Jenkins Content-Security-Policy blocks JavaScript in published files.
//  Fix (admin, Manage Jenkins -> Script Console) - resets after restart:
//      System.setProperty("hudson.model.DirectoryBrowserSupport.CSP", "")
//  Permanent: start Jenkins with  -Dhudson.model.DirectoryBrowserSupport.CSP=
//  Alternative: archive the report and open it locally, or use a "Resource Root URL".
// =============================================================================
pipeline {
    agent any

    environment { CI = 'true' }

    stages {
        stage('Test') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                // do not stop the pipeline on failed tests - we still want the report
                catchError(buildResult: 'UNSTABLE', stageResult: 'UNSTABLE') {
                    sh 'npx playwright test --project=chromium'
                }
            }
        }

        stage('Save files') {
            steps {
                // 1. create a file from the pipeline
                writeFile file: 'reports/summary.txt',
                          text: "Build ${env.BUILD_NUMBER} of ${env.JOB_NAME}\nResult so far: ${currentBuild.currentResult}\n"
                // 2. save console command output into a file
                sh 'npx playwright --version > reports/playwright-version.txt'
                // 3. read a file back
                script {
                    def summary = readFile('reports/summary.txt')
                    echo summary
                }
                // JSON / YAML helpers need "Pipeline Utility Steps" plugin:
                //   def r = readJSON file: 'reports/json/results.json'; echo "expected=${r.stats.expected}"
                //   writeJSON file: 'out.json', json: [build: env.BUILD_NUMBER]
            }
        }
    }

    post {
        always {
            // A) HTML Publisher plugin - "Playwright Report" link on job & build page
            publishHTML(target: [
                reportName           : 'Playwright Report',   // link name (URL: .../Playwright_20Report/)
                reportDir            : 'reports/html',        // folder with the report
                reportFiles          : 'index.html',          // start page (can be several, comma separated)
                reportTitles         : 'Playwright',
                keepAll              : true,                  // keep report of EVERY build (false = only last)
                alwaysLinkToLastBuild: true,                  // job page link shows last build even if failed
                allowMissing         : false                  // fail the build if the report folder is missing
            ])

            // B) JUnit - test result trend graph, "Test Result" page, UNSTABLE on failures
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true, keepLongStdio: true

            // C) Archive = save files with the build (download from build page -> "Build Artifacts")
            archiveArtifacts artifacts: 'reports/**/*, test-results/**/*',
                             excludes: '**/*.tmp',
                             fingerprint: true,
                             allowEmptyArchive: true
        }
    }
}
// Freestyle equivalents (Post-build Actions):
//   "Publish HTML reports", "Publish JUnit test result report", "Archive the artifacts"
