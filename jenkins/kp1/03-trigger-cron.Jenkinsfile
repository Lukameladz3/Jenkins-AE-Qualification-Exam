// =============================================================================
//  KP1 - BUILD TRIGGERS: CRON  ("Build periodically")
//  Full explanation with exercises: docs/CRON.md   Interactive trainer: docs/cron-trainer.html
//
//   ┌───────────── MINUTE        0-59
//   │ ┌─────────── HOUR          0-23
//   │ │ ┌───────── DAY OF MONTH  1-31
//   │ │ │ ┌─────── MONTH         1-12
//   │ │ │ │ ┌───── DAY OF WEEK   0-7  (0 and 7 = Sunday, 1 = Monday ... 5 = Friday)
//   │ │ │ │ │
//   H 2 * * 1-5      -> Mon-Fri, at 02:xx (H = Jenkins picks a fixed minute for this job)
//
//   *  any     ,  list (1,15)     -  range (1-5)     /  step (*/15, H/15)
//   H  "hash": a stable pseudo-random value per job, spreads load. H(0-29) = hash inside a range
//
//  Freestyle: Build Triggers -> "Build periodically" -> Schedule
//  "Poll SCM" uses the SAME syntax but only builds if Git has new commits.
// =============================================================================
pipeline {
    agent any

    triggers {
        // Only ONE cron() is allowed, but it can contain several lines (each line is a schedule):
        cron('''TZ=Europe/London
# nightly regression on weekdays, sometime between 02:00 and 02:59
H 2 * * 1-5
# extra smoke run every Saturday at exactly 10:30
30 10 * * 6''')

        // Other popular schedules (use one at a time):
        // cron('H/15 * * * *')          // every 15 minutes (e.g. :07 :22 :37 :52)
        // cron('H * * * *')             // once every hour          (= @hourly)
        // cron('H H * * *')             // once a day, any hour     (= @daily)
        // cron('@midnight')             // once between 00:00 and 02:59
        // cron('0 9 * * 1')             // every Monday at 09:00 exactly
        // cron('H 8-18/2 * * 1-5')      // every 2 hours 08:xx-18:xx, Mon-Fri
        // cron('H(0-29) 22 * * *')      // every day 22:00-22:29
        // cron('0 0 1 * *')             // first day of every month, midnight
        // cron('H H 1,15 * *')          // 1st and 15th of each month
        // cron(env.BRANCH_NAME == 'main' ? 'H 2 * * *' : '')   // cron only on main (multibranch)

        // Poll SCM - check Git every 5 min, build only when there are new commits
        // pollSCM('H/5 * * * *')
    }

    stages {
        stage('Who started me?') {
            steps {
                script {
                    // currentBuild.getBuildCauses() tells if it was the timer, a user, SCM, upstream...
                    def timer = currentBuild.getBuildCauses('hudson.triggers.TimerTrigger$TimerTriggerCause')
                    echo timer ? 'Started by TIMER (cron)' : "Started by: ${currentBuild.getBuildCauses()*.shortDescription}"
                }
            }
        }
        stage('Nightly regression') {
            when { triggeredBy 'TimerTrigger' }     // run this stage only for cron builds
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium --grep @regression'
            }
        }
        stage('Smoke (manual / other triggers)') {
            when { not { triggeredBy 'TimerTrigger' } }
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium --grep @smoke'
            }
        }
    }
}

// TRAPS:
//  * The trigger is registered only AFTER the pipeline runs once (Jenkins must read the Jenkinsfile).
//  * Jenkins cron has 5 fields - NO seconds (Quartz/Spring cron has 6-7, don't mix them up).
//  * `* * * * *` = every MINUTE  (examiners love this one). `H * * * *` = once per hour.
//  * Jenkins warns "Do you really mean every minute?" when the minute field is `*`.
//  * Time zone = Jenkins server time zone, unless you add a TZ=... line.
//  * Different parameters per schedule -> plugin "Parameterized Scheduler":
//        parameterizedCron('''H 2 * * 1-5 %BROWSER=firefox;SUITE=@regression
//                              H 6 * * *  %BROWSER=chromium;SUITE=@smoke''')
