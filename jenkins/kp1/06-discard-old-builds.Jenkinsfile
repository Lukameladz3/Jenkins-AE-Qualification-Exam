// =============================================================================
//  KP1 - RESTRICTION OF NUMBER OF STORED RESULTS  ("Discard old builds")
//
//  Q: WHEN do we need it?
//   * Every build stores: console log, test results, HTML reports, artifacts, videos/traces
//     in $JENKINS_HOME/jobs/<job>/builds/<N>/  -> the disk fills up (Playwright videos are BIG)
//   * Many builds = slow UI and slower Jenkins start (build records are loaded from disk)
//   * Jobs that run often: cron every 15 min = ~100 builds/day
//   * Policy/retention rules: keep only last N days
//   * We still want some history for trends -> keep builds longer than artifacts.
//
//  Q: HOW?
//   * Freestyle/Pipeline UI: General -> [x] Discard old builds -> Strategy: Log Rotation
//        Days to keep builds / Max # of builds to keep
//        (Advanced) Days to keep artifacts / Max # of builds to keep with artifacts
//   * Pipeline: options { buildDiscarder(logRotator(...)) }   <- below
//   * Scripted: properties([buildDiscarder(logRotator(numToKeepStr: '10'))])
//   * Global for ALL jobs: Manage Jenkins -> System -> "Global Build Discarders"
//   * Exception: open a build -> "Keep this build forever" (it is never deleted)
//   * Builds are deleted when the NEXT build finishes (rotation runs after a build).
// =============================================================================
pipeline {
    agent any

    options {
        buildDiscarder(logRotator(
            numToKeepStr        : '20',   // keep max 20 builds         ('' or '-1' = no limit)
            daysToKeepStr       : '30',   // delete builds older than 30 days
            artifactNumToKeepStr: '5',    // artifacts (reports/videos) only for the last 5 builds
            artifactDaysToKeepStr: '7'    // and not older than 7 days
        ))
        // A build is deleted if it is outside ANY of the limits (whichever comes first).
    }

    stages {
        stage('Test') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium'
            }
        }
    }

    post {
        always {
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
            archiveArtifacts artifacts: 'reports/**/*, test-results/**/*', allowEmptyArchive: true
        }
    }
}
// Short form you can write quickly in the exam:
//   options { buildDiscarder(logRotator(numToKeepStr: '10')) }
