# Exam drills: "write it in a pipeline"

How to practice: read the task, **write the answer on paper or in an empty file first**, then open the solution. Each solution is the *minimum* an examiner expects. The long, commented versions are in `jenkins/`.

Base you can always start from:

```groovy
pipeline {
    agent any
    stages {
        stage('Test') {
            steps {
                sh 'npm ci && npx playwright install chromium'
                sh 'npx playwright test'
            }
        }
    }
}
```

---

### KP1

<details><summary><b>D1.</b> Use the NodeJS tool configured in Jenkins and run the build and test commands.</summary>

```groovy
pipeline {
    agent any
    tools { nodejs 'NodeJS' }      // name from Manage Jenkins -> Tools
    stages {
        stage('Build') { steps { sh 'npm ci'; sh 'npx playwright install chromium' } }
        stage('Test')  { steps { sh 'npx playwright test --project=chromium' } }
    }
}
```
</details>

<details><summary><b>D2.</b> Run only on an agent with label <code>windows</code>, checkout from Git with credentials.</summary>

```groovy
pipeline {
    agent { label 'windows' }
    stages {
        stage('Checkout') {
            steps { git url: 'https://github.com/acc/repo.git', branch: 'main', credentialsId: 'github-creds' }
        }
        stage('Test') { steps { bat 'npm ci && npx playwright install chromium && npx playwright test' } }
    }
}
```
</details>

<details><summary><b>D3.</b> Add parameters: browser (choice), base URL (string), headed (boolean). Use them in the test command.</summary>

```groovy
pipeline {
    agent any
    parameters {
        choice(name: 'BROWSER', choices: ['chromium', 'firefox', 'webkit'], description: 'Browser')
        string(name: 'BASE_URL', defaultValue: 'https://playwright.dev')
        booleanParam(name: 'HEADED', defaultValue: false)
    }
    environment { BASE_URL = "${params.BASE_URL}" }
    stages {
        stage('Test') {
            steps {
                sh "npx playwright install ${params.BROWSER}"
                script {
                    def headed = params.HEADED ? '--headed' : ''
                    sh "npx playwright test --project=${params.BROWSER} ${headed}"
                }
            }
        }
    }
}
```
</details>

<details><summary><b>D4.</b> Print build number, job name, workspace; define a global and a stage-level env variable; store a command's output in a variable.</summary>

```groovy
pipeline {
    agent any
    environment { CI = 'true' }
    stages {
        stage('Env') {
            environment { SUITE = '@smoke' }
            steps {
                echo "Build ${env.BUILD_NUMBER} of ${env.JOB_NAME} in ${env.WORKSPACE}"
                sh 'echo "CI=$CI SUITE=$SUITE"'
                script {
                    env.PW_VERSION = sh(script: 'npx playwright --version', returnStdout: true).trim()
                }
                echo "Playwright: ${env.PW_VERSION}"
            }
        }
    }
}
```
</details>

<details><summary><b>D5.</b> Run the job every weekday at 22:00, and every 15 minutes poll Git for changes.</summary>

```groovy
triggers {
    cron('0 22 * * 1-5')          // or 'H 22 * * 1-5'
    pollSCM('H/15 * * * *')
}
```
Remember: triggers start working **after the first run** of the pipeline.
</details>

<details><summary><b>D6.</b> Job A must start job B with parameters and fail if B fails.</summary>

```groovy
// in job A
stage('Run tests') {
    steps {
        build job: 'B', parameters: [string(name: 'BROWSER', value: 'firefox')], wait: true, propagate: true
    }
}
```
</details>

<details><summary><b>D7.</b> Job B must start automatically after job A succeeds (B "listens").</summary>

```groovy
// in job B
triggers { upstream(upstreamProjects: 'A', threshold: hudson.model.Result.SUCCESS) }
```
</details>

<details><summary><b>D8.</b> Add a manual approval before running the regression stage, with a 30-minute timeout.</summary>

```groovy
stage('Regression') {
    options { timeout(time: 30, unit: 'MINUTES') }
    input { message 'Run regression?'; ok 'Run' }
    steps { sh 'npx playwright test --grep @regression' }
}
```
</details>

<details><summary><b>D9.</b> Keep only the last 10 builds and artifacts of only the last 3.</summary>

```groovy
options { buildDiscarder(logRotator(numToKeepStr: '10', artifactNumToKeepStr: '3')) }
```
</details>

<details><summary><b>D10.</b> Clean the workspace before the build; after the build always publish JUnit results; on failure send e-mail; finally clean up.</summary>

```groovy
pipeline {
    agent any
    stages {
        stage('Prepare') { steps { cleanWs(); checkout scm } }
        stage('Test')    { steps { sh 'npm ci && npx playwright install chromium && npx playwright test' } }
    }
    post {
        always  { junit 'reports/junit/*.xml' }
        failure { mail to: 'qa@example.com', subject: "FAILED ${env.JOB_NAME} #${env.BUILD_NUMBER}", body: env.BUILD_URL }
        cleanup { cleanWs() }
    }
}
```
</details>

### KP2

<details><summary><b>D11.</b> Run the smoke stage only if parameter RUN_SMOKE is true; deploy stage only on main branch.</summary>

```groovy
stage('Smoke') {
    when { expression { params.RUN_SMOKE } }
    steps { sh 'npx playwright test --grep @smoke' }
}
stage('Deploy') {
    when { branch 'main' }
    steps { echo 'deploy' }
}
```
</details>

<details><summary><b>D12.</b> If tests fail, do not stop the pipeline: mark the build UNSTABLE and continue.</summary>

```groovy
script {
    def code = sh(script: 'npx playwright test', returnStatus: true)
    if (code != 0) { unstable('Tests failed') }
}
// or
catchError(buildResult: 'UNSTABLE', stageResult: 'FAILURE') { sh 'npx playwright test' }
// or try/catch
script {
    try { sh 'npx playwright test' }
    catch (e) { currentBuild.result = 'UNSTABLE' }
}
```
</details>

<details><summary><b>D13.</b> Run tests for chromium, firefox and webkit in parallel.</summary>

```groovy
stage('Tests') {
    parallel {
        stage('chromium') { steps { sh 'npx playwright test --project=chromium --output=test-results/chromium' } }
        stage('firefox')  { steps { sh 'npx playwright test --project=firefox --output=test-results/firefox' } }
        stage('webkit')   { steps { sh 'npx playwright test --project=webkit --output=test-results/webkit' } }
    }
}
```
Loop version:
```groovy
script {
    def branches = [:]
    for (b in ['chromium', 'firefox', 'webkit']) {
        def browser = b
        branches[browser] = { sh "npx playwright test --project=${browser} --output=test-results/${browser}" }
    }
    parallel branches
}
```
</details>

<details><summary><b>D14.</b> Loop through a list of tags and run each one; retry flaky stage 2 times.</summary>

```groovy
stage('By tag') {
    options { retry(2) }
    steps {
        script {
            for (tag in ['@smoke', '@regression']) {
                sh "npx playwright test --grep ${tag}"
            }
        }
    }
}
```
</details>

<details><summary><b>D15.</b> Write a multi-stage pipeline: Checkout → Install → Test → Report.</summary>

```groovy
pipeline {
    agent any
    stages {
        stage('Checkout') { steps { checkout scm } }
        stage('Install')  { steps { sh 'npm ci'; sh 'npx playwright install chromium' } }
        stage('Test')     { steps { sh 'npx playwright test --project=chromium' } }
        stage('Report')   {
            steps {
                junit 'reports/junit/*.xml'
                publishHTML(target: [reportDir: 'reports/html', reportFiles: 'index.html', reportName: 'Playwright Report', keepAll: true, alwaysLinkToLastBuild: true, allowMissing: false])
            }
        }
    }
}
```
</details>

<details><summary><b>D16.</b> Archive the reports in job "producer" and use them in job "consumer".</summary>

```groovy
// producer
options { copyArtifactPermission('consumer') }
post { always { archiveArtifacts artifacts: 'reports/**', fingerprint: true } }

// consumer
stage('Get reports') {
    steps {
        copyArtifacts projectName: 'producer', selector: lastSuccessful(), filter: 'reports/**', target: 'in'
        sh 'ls -R in'
    }
}
```
</details>

<details><summary><b>D17.</b> Pass files between two stages running on different agents.</summary>

```groovy
stage('Build') { agent { label 'linux' }
    steps { sh 'npm ci'; stash name: 'app', includes: '**', excludes: 'node_modules/**' } }
stage('Test')  { agent { label 'linux' }
    steps { unstash 'app'; sh 'npm ci && npx playwright test' } }
```
</details>

<details><summary><b>D18.</b> Publish the Playwright HTML report, save a summary file, archive it.</summary>

```groovy
post {
    always {
        writeFile file: 'reports/summary.txt', text: "Build ${env.BUILD_NUMBER}: ${currentBuild.currentResult}"
        publishHTML(target: [reportName: 'Playwright Report', reportDir: 'reports/html', reportFiles: 'index.html',
                             keepAll: true, alwaysLinkToLastBuild: true, allowMissing: true])
        archiveArtifacts artifacts: 'reports/**', allowEmptyArchive: true
    }
}
```
If the report page is blank: CSP. `System.setProperty("hudson.model.DirectoryBrowserSupport.CSP", "")` in Script Console.
</details>

<details><summary><b>D19.</b> Send results to TestRail using credentials stored in Jenkins.</summary>

```groovy
stage('TestRail') {
    environment { TESTRAIL_URL = 'https://company.testrail.io'; TESTRAIL_PROJECT_ID = '1' }
    steps {
        withCredentials([usernamePassword(credentialsId: 'testrail-creds',
                         usernameVariable: 'TESTRAIL_USER', passwordVariable: 'TESTRAIL_API_KEY')]) {
            sh 'node scripts/testrail-upload.mjs'
        }
    }
}
```
One curl call version:
```groovy
sh '''curl -u "$TESTRAIL_USER:$TESTRAIL_API_KEY" -H "Content-Type: application/json" \
      -X POST "$TESTRAIL_URL/index.php?/api/v2/add_result_for_case/$RUN_ID/101" -d '{"status_id":1}' '''
```
</details>

<details><summary><b>D20.</b> Start the build on every push to GitHub.</summary>

```groovy
triggers { githubPush() }
```
GitHub: Settings → Webhooks → `https://<jenkins>/github-webhook/`, content type JSON, push event. Plugin: GitHub.
</details>

<details><summary><b>D21.</b> Trigger the job from outside with parameters (REST) and get the result.</summary>

```bash
curl -X POST -u user:API_TOKEN "http://jenkins:8080/job/playwright-tests/buildWithParameters?BROWSER=webkit"
curl -u user:API_TOKEN "http://jenkins:8080/job/playwright-tests/lastBuild/api/json?tree=number,result"
```
</details>

<details><summary><b>D22.</b> Write the same simple pipeline in Scripted syntax.</summary>

```groovy
node {
    try {
        stage('Checkout') { checkout scm }
        stage('Test')     { sh 'npm ci && npx playwright install chromium && npx playwright test' }
    } catch (e) {
        currentBuild.result = 'FAILURE'
        throw e
    } finally {
        junit 'reports/junit/*.xml'
    }
}
```
</details>

---

## Rapid-fire oral questions

| Question | Short answer |
|---|---|
| Declarative vs scripted? | `pipeline{}` structured + validated vs `node{}` free Groovy |
| Where is Jenkinsfile stored? | In the project's Git repo (Pipeline script from SCM) |
| What is an executor? | A slot on an agent that runs one build at a time |
| Controller vs agent? | Controller schedules/UI/config; agents run builds |
| What is a label? | Tag on an agent used to choose where a job runs |
| `stash` vs `archiveArtifacts`? | stash: within one build, temporary; archive: stored with the build, downloadable, used by Copy Artifact |
| UNSTABLE vs FAILURE? | Unstable = tests failed (junit); Failure = a step/command broke |
| What does `H` mean in cron? | Hash of job name → stable pseudo-random value, spreads load |
| `* 2 * * *`? | Every minute between 02:00 and 02:59 |
| Poll SCM vs webhook? | Pull on schedule vs push on commit (instant, no load) |
| Why discard old builds? | Disk space, performance, frequent jobs, retention policy |
| How to keep a build forever? | "Keep this build forever" button on the build page |
| Where to see all env vars? | `<jenkins>/env-vars.html` / Pipeline Syntax → Global Variables Reference |
| How to hide secrets? | Credentials + `withCredentials` / `credentials()`, single quotes in `sh` |
| How to find syntax of a step? | Pipeline Syntax → Snippet Generator |
| Why is the HTML report blank? | Jenkins CSP blocks JS. Relax CSP or use Resource Root URL |
| What is fingerprint? | MD5 of a file to track which builds produced/used it |
| How to restart only a failed stage? | "Restart from Stage" (declarative) |
| How to edit and re-run without commit? | "Replay" |
| How to validate a Jenkinsfile? | Declarative linter: `POST /pipeline-model-converter/validate` or VS Code extension |
| `wait` vs `propagate` in `build`? | wait = block until done; propagate = fail me if it fails |
| What triggers can a pipeline have? | cron, pollSCM, upstream, githubPush, gitlab, GenericTrigger, parameterizedCron |
| Why `npm ci` in CI? | Exact versions from lock file, clean, fails on mismatch |
| Post conditions order? | always, changed, fixed, regression, aborted, failure, success, unstable, unsuccessful, cleanup |
