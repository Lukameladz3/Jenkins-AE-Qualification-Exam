# KP2: Pipelines, artifacts, reports, TestRail, hooks, REST API

Runnable files are in `jenkins/kp2/`. In the exam, use **Pipeline Syntax** (link on any pipeline job: Snippet Generator + Declarative Directive Generator) if you forget a parameter name. That's allowed and examiners like that you know it exists.

---

## 1. Pipelines in Jenkins

### What is the purpose of a pipeline?
**Say this:** "A pipeline describes the whole delivery process (checkout, build, test, report, deploy) **as code** in a `Jenkinsfile` that lives in Git with the project. So it's versioned, reviewed in PRs, the same for every branch, and reproducible. It supports stages, parallel execution, several agents, manual approvals, conditions and retries. It survives Jenkins restarts, and each stage is visualized (Stage View / Blue Ocean / Pipeline Graph View)."

### When do we need pipelines (vs Freestyle)?
- several logical steps you want to see separately (stages)
- parallel runs (browsers, shards), several agents/OS
- conditional logic, loops, retries, try/catch
- manual approval before deploy
- configuration must be in Git (history, review, rollback, no "click-ops")
- Multibranch: automatic jobs for every branch/PR
- long builds that must survive a controller restart

Freestyle is fine for a single simple step (e.g. "run this script every night").

### Declarative vs Scripted (`03-scripted-pipeline.Jenkinsfile`)

| | Declarative | Scripted |
|---|---|---|
| Starts with | `pipeline { }` | `node { }` |
| Style | fixed structure, sections | free Groovy |
| Validation | before run (syntax checked) | at runtime |
| Errors/after | `post { }` | `try/catch/finally` |
| Conditions | `when { }` | `if` |
| Restart from stage | yes | no |
| Groovy code | inside `script { }` | everywhere |

### Pipeline syntax: skeleton to write from memory

```groovy
pipeline {
    agent any                                   // where
    tools { nodejs 'NodeJS' }                   // which tools
    options {                                   // job behaviour
        buildDiscarder(logRotator(numToKeepStr: '10'))
        timeout(time: 30, unit: 'MINUTES')
        timestamps()
    }
    parameters {
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'])
        string(name: 'BASE_URL', defaultValue: 'https://playwright.dev')
        booleanParam(name: 'SMOKE', defaultValue: true)
    }
    triggers { cron('H 2 * * 1-5') }
    environment { CI = 'true'; BASE_URL = "${params.BASE_URL}" }

    stages {
        stage('Install') {
            steps {
                sh 'npm ci'
                sh "npx playwright install ${params.BROWSER}"
            }
        }
        stage('Test') {
            steps {
                script {
                    def grep = params.SMOKE ? '--grep @smoke' : ''
                    sh "npx playwright test --project=${params.BROWSER} ${grep}"
                }
            }
        }
    }
    post {
        always {
            junit 'reports/junit/*.xml'
            publishHTML(target: [reportDir: 'reports/html', reportFiles: 'index.html',
                                 reportName: 'Playwright Report', keepAll: true,
                                 alwaysLinkToLastBuild: true, allowMissing: true])
            archiveArtifacts artifacts: 'reports/**', allowEmptyArchive: true
        }
    }
}
```

### Logical constructs (`02-logical-constructs.Jenkinsfile`)

- **`when`** (declarative): `expression { }`, `equals`, `environment`, `branch`, `changeset`, `tag`, `triggeredBy`, `changeRequest`, combined with `allOf` (AND), `anyOf` (OR), `not`, plus `beforeAgent true`
- **`script { }`**: `if/else`, `switch`, ternary `a ? b : c`, `for (x in list)`, `list.each { }`, `try/catch/finally`
- **Flow steps**: `retry(3) { }`, `timeout(...) { }`, `waitUntil { }`, `catchError(buildResult:, stageResult:) { }`, `error 'msg'` (fail), `unstable 'msg'` (yellow)
- **Parallel**: `parallel { stage(...) stage(...) }` + `failFast true`; **matrix** with `axes` / `excludes`
- `sh(returnStatus: true)` gives the exit code without failing; `sh(returnStdout: true).trim()` captures output

**Groovy string trap:** `'single'` is not interpolated by Groovy (the shell sees `$VAR`). `"double"` is interpolated by Groovy (`${params.X}`). Put secrets in single quotes.

**Build results:** SUCCESS (green), UNSTABLE (yellow: tests failed, `junit` sets it), FAILURE (red: a step failed), ABORTED (grey), NOT_BUILT.

### Multi-stage pipelines (`04-multi-stage-pipeline.Jenkinsfile`)
- `agent none` at top + agent per stage
- `stash`/`unstash` to pass files between stages on different agents
- parallel test stages per browser, a Report stage that collects results, an `input` gate, `when { branch 'main' }` deploy
- `skipDefaultCheckout()` + one explicit `checkout scm`

---

## 2. Transferring artifacts between builds (`05a` producer, `05b` consumer)

| Method | Between | Plugin |
|---|---|---|
| `archiveArtifacts` + `copyArtifacts` | different **jobs/builds** | Copy Artifact |
| `stash` / `unstash` | stages/agents of the **same build** (deleted after the build) | built-in |
| `build job:` + parameter with build number + `copyArtifacts(selector: specific(n))` | upstream → downstream with an exact build | Copy Artifact |
| Artifact repository (Nexus/Artifactory/S3) | anything, long-term | various |
| Direct URL | anyone | `.../lastSuccessfulBuild/artifact/<path>` |

```groovy
// Producer job "pw-producer"
options { copyArtifactPermission('pw-consumer') }      // who may copy (security)
post { always { archiveArtifacts artifacts: 'reports/**', fingerprint: true } }

// Consumer job "pw-consumer"
copyArtifacts projectName: 'pw-producer',
              selector: lastSuccessful(),               // specific('42'), upstream(), lastCompleted()
              filter: 'reports/**',
              target: 'from-producer',
              fingerprintArtifacts: true
```

**Fingerprint** = MD5 of a file. Jenkins tracks which build produced it and which builds used it.

---

## 3. Saving and publishing artifacts (`06-save-and-publish-html-report.Jenkinsfile`)

### HTML Publisher: access to autotest results
```groovy
publishHTML(target: [
    reportName: 'Playwright Report', reportDir: 'reports/html', reportFiles: 'index.html',
    keepAll: true, alwaysLinkToLastBuild: true, allowMissing: false
])
```
- Adds a **"Playwright Report"** link on the job and build pages
- `keepAll: true` keeps a report per build (otherwise only the latest)
- **Blank page problem:** Jenkins' Content Security Policy blocks JS. Fix in *Script Console*: `System.setProperty("hudson.model.DirectoryBrowserSupport.CSP", "")` (temporary) or the startup flag `-Dhudson.model.DirectoryBrowserSupport.CSP=` (permanent). Better and safe: configure a **Resource Root URL** in *System*.

### Save file
- `writeFile file: 'x.txt', text: '...'` creates a file; `readFile 'x.txt'` reads it
- `sh 'cmd > file.txt'` saves command output
- `archiveArtifacts artifacts: 'reports/**', fingerprint: true` saves files with the build (downloadable)
- `readJSON` / `writeJSON` / `readYaml` / `zip` / `unzip` come from the **Pipeline Utility Steps** plugin
- `junit 'reports/junit/*.xml'` publishes test results: "Test Result" page + trend graph, marks the build UNSTABLE on failures

---

## 4. Sending automated test results to TestRail (`07-testrail.Jenkinsfile`)

**Say this:** "Each automated test is linked to a TestRail case by ID (`C101` in the test title). After the run, Jenkins calls the TestRail API: it creates a run (`add_run`) and posts results (`add_results_for_cases`) with status 1=Passed / 5=Failed, the duration, the error and a link to the Jenkins build. The TestRail user + API key are stored in Jenkins **Credentials** and injected with `withCredentials`."

```groovy
stage('TestRail') {
    when { expression { params.SEND_TO_TESTRAIL } }
    steps {
        withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                         usernameVariable: 'TESTRAIL_USER', passwordVariable: 'TESTRAIL_API_KEY')]) {
            sh 'node scripts/testrail-upload.mjs reports/json/results.json'
        }
    }
}
```

- TestRail API: `https://<company>.testrail.io/index.php?/api/v2/<method>`, Basic auth `user:apikey`
- Main methods: `add_run/{project_id}`, `add_result_for_case/{run_id}/{case_id}`, `add_results_for_cases/{run_id}`, `close_run/{run_id}`
- Statuses: 1 Passed, 2 Blocked, 3 Untested, 4 Retest, 5 Failed
- Alternatives: **trcli** (official TestRail CLI, parses JUnit XML), or a Playwright TestRail reporter from npm
- Practice locally without TestRail: `npm run testrail -- --dry-run`

---

## 5. Build triggers: Git change hooks (`08-trigger-git-hooks.Jenkinsfile`)

| | Webhook (push) | Poll SCM (pull) |
|---|---|---|
| Who starts | Git server calls Jenkins | Jenkins asks Git on a schedule |
| Delay | instant | up to the poll interval |
| Load | none | requests every N min × jobs |
| Needs | Jenkins reachable from Git server | nothing |

- **GitHub:** repo Settings → Webhooks → `https://<jenkins>/github-webhook/`, JSON, push events. Job: ☑ *GitHub hook trigger for GITScm polling* or `triggers { githubPush() }`
- **GitLab:** `https://<jenkins>/project/<job>` + secret token, `triggers { gitlab(triggerOnPush: true, triggerOnMergeRequest: true) }`
- **Bitbucket:** `https://<jenkins>/bitbucket-hook/`
- **Generic:** `https://<jenkins>/git/notifyCommit?url=<repo>` (Git plugin, job needs Poll SCM) or the Generic Webhook Trigger plugin `.../generic-webhook-trigger/invoke?token=...`
- **Server-side git hook:** `post-receive` script with `curl` to notifyCommit (`scripts/git-hooks/post-receive`)
- Local Jenkins isn't reachable from GitHub: use **ngrok** / **smee.io**, or fall back to Poll SCM
- `when { changeset 'tests/**' }` runs a stage only if those files changed; `currentBuild.changeSets` lists commits

---

## 6. Build triggers: REST API (`09-trigger-rest-api.Jenkinsfile`, `scripts/jenkins-rest-api.sh`)

**Say this:** "Every Jenkins page has `/api/json`. To start a build from outside (script, Postman, another CI, git hook), I send `POST /job/<name>/build`, or `/buildWithParameters?PARAM=value`, authenticated with **user + API token** (no CSRF crumb needed with a token). Jenkins answers **201** with a `Location` header pointing to the **queue item**. From it I get the build number, then poll `/job/<name>/<n>/api/json` for `result`."

```bash
curl -X POST -u user:API_TOKEN "http://jenkins:8080/job/playwright-tests/buildWithParameters?BROWSER=firefox&SUITE=@smoke"
curl -u user:API_TOKEN "http://jenkins:8080/job/playwright-tests/lastBuild/api/json?tree=number,result"
curl -u user:API_TOKEN "http://jenkins:8080/job/playwright-tests/lastBuild/consoleText"
```

- Old style: ☑ *Trigger builds remotely* + token → `/job/X/build?token=TOKEN`
- `?tree=` limits the JSON fields, `?pretty=true` formats it, `/api/xml?xpath=` for XML
- Also: stop a build `/stop`, get/update a job `/config.xml`, create a job `/createItem?name=`, lint a Jenkinsfile `/pipeline-model-converter/validate`
- Jenkins CLI: `java -jar jenkins-cli.jar -s URL -auth user:token build JOB -p BROWSER=firefox -s -v`
