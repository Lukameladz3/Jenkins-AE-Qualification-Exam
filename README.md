# Jenkins AE qualification: Playwright + TypeScript practice project

A small Playwright + TypeScript test project (7 UI tests against [playwright.dev](https://playwright.dev) and the [TodoMVC demo](https://demo.playwright.dev/todomvc)), plus **one Jenkins pipeline per exam topic** and study notes.

## Where to start

1. Read [docs/CRON.md](docs/CRON.md) and play with [docs/cron-trainer.html](docs/cron-trainer.html) (open it in a browser)
2. Read [docs/KP1-notes.md](docs/KP1-notes.md), then [docs/KP2-notes.md](docs/KP2-notes.md)
3. Do the drills in [docs/EXAM-DRILLS.md](docs/EXAM-DRILLS.md): write each pipeline yourself before looking
4. Run some pipelines in a real Jenkins (see below)

## Topic → file map

| Exam topic | Pipeline | Notes |
|---|---|---|
| **KP1** CI server, tools (JDK/Maven/NodeJS/MSTest), email, plugins, agents, VCS, build & test commands | [jenkins/kp1/00-ci-setup-tools-agents-vcs.Jenkinsfile](jenkins/kp1/00-ci-setup-tools-agents-vcs.Jenkinsfile) | KP1 §1-6 |
| Parameterized build | [jenkins/kp1/01-parameterized-build.Jenkinsfile](jenkins/kp1/01-parameterized-build.Jenkinsfile) | KP1 §7 |
| Environment variables | [jenkins/kp1/02-environment-variables.Jenkinsfile](jenkins/kp1/02-environment-variables.Jenkinsfile) | KP1 §8 |
| Trigger: cron | [jenkins/kp1/03-trigger-cron.Jenkinsfile](jenkins/kp1/03-trigger-cron.Jenkinsfile) | [CRON.md](docs/CRON.md) |
| Trigger: from another build | [04a upstream starts downstream](jenkins/kp1/04a-trigger-downstream-from-upstream.Jenkinsfile), [04b downstream listens](jenkins/kp1/04b-triggered-by-upstream.Jenkinsfile) | KP1 §9 |
| Trigger: manual | [jenkins/kp1/05-manual-trigger.Jenkinsfile](jenkins/kp1/05-manual-trigger.Jenkinsfile) | KP1 §9 |
| Restriction of stored results | [jenkins/kp1/06-discard-old-builds.Jenkinsfile](jenkins/kp1/06-discard-old-builds.Jenkinsfile) | KP1 §10 |
| Steps before/after the build | [jenkins/kp1/07-steps-before-and-after-build.Jenkinsfile](jenkins/kp1/07-steps-before-and-after-build.Jenkinsfile) | KP1 §11 |
| **KP2** Pipeline purpose & syntax | [jenkins/kp2/01-pipeline-syntax-skeleton.Jenkinsfile](jenkins/kp2/01-pipeline-syntax-skeleton.Jenkinsfile) | KP2 §1 |
| Logical constructs | [jenkins/kp2/02-logical-constructs.Jenkinsfile](jenkins/kp2/02-logical-constructs.Jenkinsfile) | KP2 §1 |
| Declarative vs scripted | [jenkins/kp2/03-scripted-pipeline.Jenkinsfile](jenkins/kp2/03-scripted-pipeline.Jenkinsfile) | KP2 §1 |
| Multi-stage pipelines | [jenkins/kp2/04-multi-stage-pipeline.Jenkinsfile](jenkins/kp2/04-multi-stage-pipeline.Jenkinsfile) | KP2 §1 |
| Transferring artifacts | [05a producer](jenkins/kp2/05a-artifacts-producer.Jenkinsfile), [05b consumer](jenkins/kp2/05b-artifacts-consumer.Jenkinsfile) | KP2 §2 |
| HTML Publisher, save file | [jenkins/kp2/06-save-and-publish-html-report.Jenkinsfile](jenkins/kp2/06-save-and-publish-html-report.Jenkinsfile) | KP2 §3 |
| TestRail | [jenkins/kp2/07-testrail.Jenkinsfile](jenkins/kp2/07-testrail.Jenkinsfile) + [scripts/testrail-upload.mjs](scripts/testrail-upload.mjs) | KP2 §4 |
| Trigger: Git hooks | [jenkins/kp2/08-trigger-git-hooks.Jenkinsfile](jenkins/kp2/08-trigger-git-hooks.Jenkinsfile) + [scripts/git-hooks/post-receive](scripts/git-hooks/post-receive) | KP2 §5 |
| Trigger: REST API | [jenkins/kp2/09-trigger-rest-api.Jenkinsfile](jenkins/kp2/09-trigger-rest-api.Jenkinsfile) + [scripts/jenkins-rest-api.sh](scripts/jenkins-rest-api.sh) | KP2 §6 |
| **Everything together** | [Jenkinsfile](Jenkinsfile) | |

## Run the tests locally

```bash
npm ci
npx playwright install chromium      # or: npx playwright install  (all browsers)
npm test                              # all tests, all browsers
npm run test:smoke                    # only @smoke
npx playwright test --project=chromium --grep @regression
BASE_URL=https://playwright.dev npx playwright test     # env var -> config
npm run report                        # open the HTML report
npm run testrail -- --dry-run         # show what would be sent to TestRail
```

Reports produced (used by Jenkins):

| Folder | Reporter | Jenkins step |
|---|---|---|
| `reports/html/` | html | `publishHTML` |
| `reports/junit/results.xml` | junit | `junit` |
| `reports/json/results.json` | json | TestRail upload script |
| `test-results/` | screenshots, videos, traces of failed tests | `archiveArtifacts` |

## Practice in a real Jenkins

**Option A: Docker**
```bash
docker run -d --name jenkins -p 8080:8080 -p 50000:50000 -v jenkins_home:/var/jenkins_home jenkins/jenkins:lts-jdk21
docker exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```
The official image has no Node.js or browser libraries. Install Node.js in the image (or put it on the agent's PATH), and for browsers either run as an agent with `agent { docker { image 'mcr.microsoft.com/playwright:v1.66.0-noble' } }` or install the OS dependencies in a custom image (`npx playwright install-deps` as root).

**Option B: Windows, no Docker** (Java 21+ installed)
```bash
java -jar jenkins.war --httpPort=8080      # download from https://www.jenkins.io/download/
```
Pipelines here use `sh`. On a Windows agent, either replace `sh` with `bat`, or install Git for Windows and add `C:\Program Files\Git\bin` to the agent's PATH so `sh` works.

**Then:**
1. Install plugins: Pipeline, Git, JUnit, HTML Publisher, Copy Artifact, Email Extension, Workspace Cleanup, Timestamper, Credentials Binding, Parameterized Trigger, GitHub, Generic Webhook Trigger, Parameterized Scheduler, Pipeline Utility Steps
2. Make sure **Node.js** is installed on the machine that runs the builds: `node --version` must work for the Jenkins user/service. The pipelines have no `tools { nodejs ... }` block (it needs the NodeJS plugin). Restart Jenkins after installing Node so it sees the new PATH
3. Push this repo to your GitHub
4. *New Item → Pipeline* → *Pipeline script from SCM* → Git URL → Script Path, e.g. `jenkins/kp1/01-parameterized-build.Jenkinsfile`
5. Build once (so Jenkins reads `parameters`/`triggers`), then use *Build with Parameters*
6. Job names used by multi-job examples: `playwright-tests` (04b), `build-app` (04a), `pw-producer` / `pw-consumer` (05a/05b)
7. HTML report blank? *Manage Jenkins → Script Console*: `System.setProperty("hudson.model.DirectoryBrowserSupport.CSP", "")`

Validate a Jenkinsfile without running it: *Pipeline Syntax → Declarative Directive Generator*, or
`curl -X POST -u user:token -F "jenkinsfile=<Jenkinsfile" http://localhost:8080/pipeline-model-converter/validate`

## Project structure

```
├── Jenkinsfile                 full pipeline (all topics together)
├── jenkins/kp1, jenkins/kp2    one pipeline per exam topic, heavily commented
├── docs/                       CRON.md, cron-trainer.html, KP1/KP2 notes, EXAM-DRILLS.md
├── tests/                      Playwright specs (C101.. = TestRail case IDs, @smoke/@regression tags)
├── pages/                      Page Object (TodoPage)
├── scripts/                    TestRail uploader, Jenkins REST cheat sheet, git hook
└── playwright.config.ts        reads BASE_URL, CI, RETRIES, WORKERS from env; 4 reporters
```
