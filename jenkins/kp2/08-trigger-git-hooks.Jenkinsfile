// =============================================================================
//  KP2 - BUILD TRIGGERS: GIT CHANGES HOOKS (webhooks)
//
//  PUSH (webhook)  : Git server calls Jenkins right after a push  -> instant, no load    (preferred)
//  PULL (pollSCM)  : Jenkins asks Git every N minutes "anything new?" -> delay + load   (fallback,
//                    e.g. when Jenkins is not reachable from the Internet)
//
//  GitHub setup
//    1. Jenkins: install "GitHub" plugin. Job -> Build Triggers -> [x] "GitHub hook trigger for GITScm polling"
//       (in Jenkinsfile: triggers { githubPush() })
//    2. GitHub repo -> Settings -> Webhooks -> Add webhook
//         Payload URL : https://<jenkins-host>/github-webhook/      (trailing slash matters!)
//         Content type: application/json,  Events: "Just the push event"
//    3. Jenkins must be reachable from GitHub. Local Jenkins -> tunnel (ngrok / smee.io).
//
//  Other hosts
//    GitLab    : GitLab plugin,    URL https://<jenkins>/project/<job-name>   triggers { gitlab(triggerOnPush: true) }
//    Bitbucket : Bitbucket plugin, URL https://<jenkins>/bitbucket-hook/      triggers { bitbucketPush() }
//    Any Git   : Git plugin itself:   curl "https://<jenkins>/git/notifyCommit?url=<repo-url>&token=<token>"
//                (Jenkins then polls that repo immediately - job needs pollSCM configured, even empty)
//    Any JSON  : "Generic Webhook Trigger" plugin  https://<jenkins>/generic-webhook-trigger/invoke?token=<token>
//    Multibranch pipeline: webhook triggers "branch indexing" -> new branches/PRs get jobs automatically.
//
//  Server-side git hook (self-hosted bare repo): scripts/git-hooks/post-receive calls notifyCommit.
// =============================================================================
pipeline {
    agent any

    triggers {
        githubPush()                     // GitHub webhook (GitHub plugin)
        pollSCM('H/15 * * * *')          // safety net: poll every 15 min in case a webhook was lost
        // pollSCM('')                   // empty schedule: never polls by itself, but enables notifyCommit

        // Generic Webhook Trigger plugin - take values from the JSON payload:
        // GenericTrigger(
        //     genericVariables: [[key: 'GIT_REF', value: '$.ref'], [key: 'PUSHER', value: '$.pusher.name']],
        //     token: 'playwright-tests-token',
        //     causeString: 'Pushed by $PUSHER to $GIT_REF',
        //     regexpFilterText: '$GIT_REF',
        //     regexpFilterExpression: '^refs/heads/main$',   // build only pushes to main
        //     printContributedVariables: true
        // )
    }

    environment { CI = 'true' }

    stages {
        stage('What changed?') {
            steps {
                script {
                    echo "Commit ${env.GIT_COMMIT} on ${env.GIT_BRANCH}"
                    // list of changed files from the commits that triggered this build
                    for (changeLog in currentBuild.changeSets) {
                        for (entry in changeLog.items) {
                            echo "${entry.commitId.take(7)} by ${entry.author}: ${entry.msg}"
                            for (file in entry.affectedFiles) {
                                echo "   ${file.editType.name} ${file.path}"
                            }
                        }
                    }
                }
            }
        }

        stage('Run only tests if only tests changed') {
            when { changeset 'tests/**' }
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test --project=chromium'
            }
        }

        stage('Full run otherwise') {
            when { not { changeset 'tests/**' } }
            steps {
                sh 'npm ci && npx playwright install chromium firefox'
                sh 'npx playwright test --project=chromium --project=firefox'
            }
        }
    }
}
