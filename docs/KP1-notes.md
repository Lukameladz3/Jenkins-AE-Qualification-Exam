# KP1: Jenkins setup, parameters, triggers, retention, pre/post steps

Each section has a **"say this"** short answer for the examiner, the **UI path**, and the **pipeline code** (full runnable file in `jenkins/kp1/`).

---

## 1. CI server set up

**Say this:** "Jenkins is a Java web application. I install it (MSI on Windows, apt/yum package, `jenkins.war`, or the Docker image), open port 8080, unlock it with the initial admin password, install suggested plugins and create the admin user. Everything is stored in `JENKINS_HOME`."

| Way | Command |
|---|---|
| WAR file (needs Java 17/21+) | `java -jar jenkins.war --httpPort=8080` |
| Docker | `docker run -d -p 8080:8080 -p 50000:50000 -v jenkins_home:/var/jenkins_home jenkins/jenkins:lts-jdk21` |
| Windows | MSI installer, runs as a Windows service |
| Linux | `apt install jenkins` (after adding the Jenkins repo), `systemctl start jenkins` |

- Initial password: `JENKINS_HOME/secrets/initialAdminPassword` (Docker: `docker logs <container>`)
- Port 8080 is the UI; port 50000 is for inbound (JNLP) agents
- `JENKINS_HOME` contains `jobs/`, `plugins/`, `config.xml`, `credentials.xml`, `nodes/`, `secrets/`. **Back this up.**
- Config as code: **JCasC** plugin (`jenkins.yaml`) describes the whole configuration in YAML

## 2. Common settings (JDK, Maven, NodeJS, MSTest, Email ...)

**UI:** `Manage Jenkins → Tools` (older versions: *Global Tool Configuration*)

| Tool | What to set | Use in pipeline |
|---|---|---|
| JDK | Name `JDK21`, JAVA_HOME or *Install automatically* | `tools { jdk 'JDK21' }` |
| Maven | Name `Maven3`, *Install automatically* from Apache | `tools { maven 'Maven3' }` then `sh 'mvn clean test'` |
| NodeJS (NodeJS plugin) | Name `NodeJS`, version, global npm packages | `tools { nodejs 'NodeJS' }` |
| Git | path to git executable | used by Git plugin |
| MSBuild / MSTest (MSBuild + MSTest plugins) | path to MSBuild.exe / vstest | `bat 'dotnet test --logger trx'`, then `mstest testResultsFile: '**/*.trx'` |

**Say this:** "In *Tools* I give each tool a **name**. Jenkins installs it on the agent on first use and puts it on PATH. In the pipeline I reference it by that name in the `tools {}` block."

**Email settings:** `Manage Jenkins → System`
- **E-mail Notification** (built-in Mailer plugin, `mail` step): SMTP server, port, SSL/TLS, credentials, *Test configuration by sending test e-mail*
- **Extended E-mail Notification** (Email Extension plugin, `emailext` step): same SMTP data + default recipients, subject, content, triggers
- Example Gmail: `smtp.gmail.com`, port `587` with TLS (or `465` with SSL), user + **App password**
- Also set **System Admin e-mail address** (the "From" address) and **Jenkins URL** in *Jenkins Location* (otherwise links in mails are wrong)

```groovy
post {
    failure {
        mail to: 'qa@example.com', subject: "FAILED: ${env.JOB_NAME} #${env.BUILD_NUMBER}", body: "See ${env.BUILD_URL}"
    }
    always {
        emailext to: 'qa@example.com',
                 subject: '$DEFAULT_SUBJECT',
                 body: '${SCRIPT, template="groovy-html.template"}',
                 attachmentsPattern: 'reports/junit/*.xml',
                 recipientProviders: [developers(), requestor()]
    }
}
```

Other common settings in `Manage Jenkins → System`: **# of executors** on the built-in node (set to 0 so builds run only on agents), **Jenkins URL**, **Global properties → Environment variables**, **Quiet period**, **SCM checkout retry count**.

## 3. Controlling plugins

**UI:** `Manage Jenkins → Plugins` with tabs **Updates / Available plugins / Installed plugins / Advanced settings**

- Install: *Available plugins*, search, tick, *Install* (some need *Restart Jenkins when installation is complete*)
- Update: *Updates* tab
- **Disable** (keep but don't load) or **Uninstall**: *Installed plugins* tab (you can't uninstall if other plugins depend on it)
- Offline: *Advanced settings → Deploy plugin* (upload an `.hpi`/`.jpi` file), or a custom **Update Site URL**
- From the command line: `jenkins-plugin-cli --plugins git:latest htmlpublisher copyartifact` (Docker images), or `java -jar jenkins-cli.jar -s URL install-plugin htmlpublisher -restart`
- Plugin list as code: `plugins.txt` + Dockerfile, or JCasC
- **Best practice:** install only what you need, update regularly (security advisories show up as a red banner), test updates on a staging Jenkins, back up `JENKINS_HOME/plugins`

Plugins used in this project: Pipeline, Git, GitHub, NodeJS, JUnit, HTML Publisher, Copy Artifact, Parameterized Trigger, Email Extension, Workspace Cleanup, Timestamper, Credentials Binding, Generic Webhook Trigger, Parameterized Scheduler, Pipeline Utility Steps.

## 4. Connecting build agents

**Say this:** "The **controller** (master) schedules jobs, stores configuration and shows the UI. **Agents** (nodes/slaves) execute builds. Each agent has **executors** (parallel build slots) and **labels**. Pipelines select an agent by label: `agent { label 'linux && playwright' }`."

**UI:** `Manage Jenkins → Nodes → New Node` → name, *Permanent Agent*
- **Number of executors**: e.g. 2
- **Remote root directory**: `/home/jenkins/agent` or `C:\jenkins`
- **Labels**: `linux playwright` (space separated)
- **Usage**: *Use this node as much as possible* / *Only build jobs with label expressions matching this node*
- **Launch method**:
  1. **Launch agents via SSH** (Linux): host, SSH credentials, host key verification. The controller connects to the agent.
  2. **Launch agent by connecting it to the controller** (inbound/JNLP, Windows-friendly). The agent connects to the controller:
     ```
     curl -sO http://jenkins:8080/jnlpJars/agent.jar
     java -jar agent.jar -url http://jenkins:8080/ -secret <secret> -name win-agent-1 -workDir "C:\jenkins"
     ```
     (Jenkins shows this exact command on the node page. On Windows, install it as a service so it survives reboots.)
- **Node properties**: environment variables and tool locations per agent
- **Clouds** (dynamic agents): Docker, Kubernetes, EC2 plugins create agents on demand
- The agent needs **Java** installed (same major version as the controller) + project tools (Node, browsers)

## 5. VCS set up

1. Install **Git plugin** (and **GitHub**/**GitLab** plugin for webhooks)
2. Add credentials: `Manage Jenkins → Credentials → (global) → Add`
   - HTTPS: *Username with password* (password = **Personal Access Token**)
   - SSH: *SSH Username with private key* (public key added to GitHub *Deploy keys* / your account)
3. Job → *Source Code Management → Git*: Repository URL, Credentials, **Branch Specifier** `*/main`
   Pipeline job → *Definition: Pipeline script from SCM*, SCM Git, Script Path `Jenkinsfile`
4. Or in a pipeline:
   ```groovy
   git url: 'https://github.com/acc/repo.git', branch: 'main', credentialsId: 'github-creds'
   checkout scm   // in "Pipeline script from SCM" / Multibranch jobs
   ```
5. **Multibranch Pipeline** job: scans the repo and creates a job per branch/PR that contains a Jenkinsfile

## 6. Test execution command and project build command

| Project type | Build command | Test command | Results |
|---|---|---|---|
| **Playwright/TS (this repo)** | `npm ci` + `npx playwright install` | `npx playwright test --project=chromium --grep @smoke` | `junit 'reports/junit/*.xml'`, `publishHTML` |
| Java/Maven | `mvn clean compile` | `mvn test -Dgroups=smoke` / `mvn clean test` | `junit '**/target/surefire-reports/*.xml'` |
| Gradle | `./gradlew build -x test` | `./gradlew test` | `junit '**/build/test-results/test/*.xml'` |
| .NET | `dotnet build` / `msbuild` | `dotnet test --logger "trx"` / `vstest.console.exe` | `mstest testResultsFile: '**/*.trx'` |
| Python | `pip install -r requirements.txt` | `pytest --junitxml=reports/junit.xml` | `junit 'reports/junit.xml'` |

Freestyle: *Build Steps → Execute shell* (Linux) / *Execute Windows batch command*.
Pipeline: `sh '...'` (Linux/macOS), `bat '...'` (Windows cmd), `powershell '...'`.

**Why `npm ci` and not `npm install`?** `ci` installs exactly what `package-lock.json` says, deletes `node_modules` first, and fails if lock and package.json disagree. It's reproducible, which is right for CI.

---

## 7. Parameterized build  (`jenkins/kp1/01-parameterized-build.Jenkinsfile`)

- **UI:** General → ☑ *This project is parameterized* → *Add Parameter*: String, Boolean, Choice, Multi-line String, Password, Credentials, File, Run. Plugins add Active Choices, Git Parameter, Extended Choice.
- **Pipeline:** `parameters { string(...) booleanParam(...) choice(...) text(...) password(...) }`
- **Read:** `params.NAME` (typed) or `env.NAME` / `$NAME` in shell (string)
- Button becomes **Build with Parameters** (after the first run, for Jenkinsfile params)
- Via REST: `POST /job/X/buildWithParameters?BROWSER=firefox`
- Via another job: `build job: 'X', parameters: [string(name: 'BROWSER', value: 'firefox')]`

## 8. Environment variables  (`jenkins/kp1/02-environment-variables.Jenkinsfile`)

- Built-in list: `http://<jenkins>/env-vars.html` (`BUILD_NUMBER`, `BUILD_ID`, `BUILD_URL`, `JOB_NAME`, `BUILD_TAG`, `WORKSPACE`, `NODE_NAME`, `JENKINS_URL`, `GIT_COMMIT`, `GIT_BRANCH`, `BRANCH_NAME`, `EXECUTOR_NUMBER`)
- Levels: global (*System → Global properties*), node (*node properties*), pipeline `environment {}`, stage `environment {}`, `withEnv([]) {}`, `env.X = ...` in `script {}`
- Secrets: `credentials('id')` in `environment {}`, or `withCredentials([...])`. Masked in the log.
- Shell: `$VAR` (Linux), `%VAR%` (Windows bat), `$env:VAR` (PowerShell). Groovy: `${env.VAR}`
- **Why for tests:** the same tests run against different envs/browsers without code changes (`BASE_URL`, `BROWSER`, `CI`)

## 9. Build triggers  (`03`, `04a`, `04b`, `05` in `jenkins/kp1/`)

| Trigger | UI (Build Triggers) | Pipeline |
|---|---|---|
| Cron | Build periodically | `triggers { cron('H 2 * * 1-5') }` (see **CRON.md**) |
| Poll Git | Poll SCM | `triggers { pollSCM('H/5 * * * *') }` |
| After another job | Build after other projects are built | `triggers { upstream(upstreamProjects: 'build-app', threshold: hudson.model.Result.SUCCESS) }` |
| Start another job | Post-build: Build other projects / Trigger parameterized build | `build job: 'tests', parameters: [...], wait: true, propagate: false` |
| Manual | Build Now / Build with Parameters | `input` step for an approval gate |
| Remote / script | Trigger builds remotely (token) | REST API `POST /job/X/build` |
| Git push | GitHub hook trigger for GITScm polling | `triggers { githubPush() }` |

## 10. Restriction of number of stored results  (`jenkins/kp1/06-discard-old-builds.Jenkinsfile`)

- **When:** disk is filling up (logs, reports, Playwright videos/traces), the UI and startup get slow with thousands of builds, frequent jobs (cron every 15 min), retention policy
- **How:** ☑ *Discard old builds*: *Days to keep builds*, *Max # of builds to keep*, advanced: *Days to keep artifacts*, *Max # of builds to keep with artifacts*
- Pipeline: `options { buildDiscarder(logRotator(numToKeepStr: '10', daysToKeepStr: '30', artifactNumToKeepStr: '5')) }`
- Global: *System → Global Build Discarders*
- **Keep this build forever** protects one build from deletion
- Old builds are deleted when the next build completes

## 11. Steps before and after the build  (`jenkins/kp1/07-steps-before-and-after-build.Jenkinsfile`)

- Freestyle **before**: *Build Environment → Delete workspace before build starts*; Pre SCM BuildStep plugin; first build step
- Freestyle **after**: *Post-build Actions*: Archive artifacts, Publish JUnit, Publish HTML, Editable Email Notification, Build other projects, Post build task plugin, PostBuildScript plugin, Delete workspace
- Pipeline: first stage(s) for "before"; `post { always / success / failure / unstable / changed / fixed / regression / aborted / unsuccessful / cleanup }` for "after", at pipeline or stage level
- Scripted: `try { } catch { } finally { }`
