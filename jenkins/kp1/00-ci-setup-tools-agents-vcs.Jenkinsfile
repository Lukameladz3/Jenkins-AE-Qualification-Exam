// =============================================================================
//  KP1 - CI/CD SYSTEM AND AGENTS SET UP  (the UI part is in docs/KP1-notes.md)
//  This pipeline shows how the things configured in "Manage Jenkins" are USED in a pipeline:
//    * Common settings -> tools { }       (Manage Jenkins -> Tools)
//    * Build agents    -> agent { label } (Manage Jenkins -> Nodes)
//    * VCS             -> git / checkout  (Git plugin + Credentials)
//    * Build command   -> npm ci          (for Java: mvn clean compile, .NET: dotnet build / msbuild)
//    * Test command    -> npx playwright test (Java: mvn test, .NET: dotnet test / vstest / mstest)
// =============================================================================
pipeline {
    // Run on an agent that has label "linux" AND "playwright" (labels set in node configuration)
    agent { label 'linux && playwright' }
    // other forms:
    //   agent any                                   - any available executor
    //   agent none                                  - no global agent, each stage declares its own
    //   agent { node { label 'windows'; customWorkspace 'C:\\ws\\pw' } }
    //   agent { docker { image 'mcr.microsoft.com/playwright:v1.66.0-noble' } }   (Docker Pipeline plugin)

    // No `tools {}` block here: Node.js is already installed on the agent (on PATH).
    // If tools were configured in Manage Jenkins -> Tools, you would add (names must match EXACTLY):
    //   tools {
    //       nodejs 'NodeJS'      // needs the NodeJS plugin
    //       jdk    'JDK21'       // JDK installations
    //       maven  'Maven3'      // Maven installations
    //   }
    // An empty `tools {}` block is an error, so leave it out completely when you don't use it.

    stages {
        stage('Checkout (VCS)') {
            steps {
                // Simple form (Git plugin):
                git url: 'https://github.com/<your-account>/Jenkins-AE-Qualification-Exam.git',
                    branch: 'main',
                    credentialsId: 'github-creds'     // Username + Personal Access Token, or SSH key
                // Full form - same thing, more options:
                // checkout([$class: 'GitSCM',
                //     branches: [[name: '*/main']],
                //     userRemoteConfigs: [[url: 'git@github.com:<acc>/<repo>.git', credentialsId: 'github-ssh']]])
            }
        }

        stage('Build (project build command)') {
            steps {
                sh 'node --version'
                sh 'npm ci'                            // clean install from package-lock.json
                sh 'npx playwright install chromium'   // + `--with-deps` if agent user has root/sudo
                sh 'npm run typecheck'                 // "compile" step for a TS project
            }
        }

        stage('Test (test execution command)') {
            steps {
                sh 'npx playwright test --project=chromium'
            }
        }

        stage('Same on a Windows agent') {
            agent { label 'windows' }
            steps {
                // on Windows use bat (cmd.exe) or powershell, sh will not work without Git Bash on PATH
                bat 'npm ci'
                bat 'npx playwright install chromium'
                bat 'npx playwright test --project=chromium'
                // .NET / MSTest examples:
                // bat 'dotnet test Tests.csproj --logger "trx;LogFileName=results.trx"'
                // bat '"%VSTEST%\\vstest.console.exe" Tests.dll /Logger:trx'
                // mstest testResultsFile: '**/*.trx'      // MSTest plugin publishes .trx results
            }
        }
    }

    post {
        always {
            junit testResults: 'reports/junit/*.xml', allowEmptyResults: true
        }
    }
}

// Cross-platform helper (logical construct, useful when you do not know the agent OS):
//   def run(String cmd) { if (isUnix()) { sh cmd } else { bat cmd } }
