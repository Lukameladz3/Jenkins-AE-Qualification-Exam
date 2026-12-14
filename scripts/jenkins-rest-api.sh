#!/bin/sh
# =============================================================================
#  Jenkins REST API cheat sheet (curl). Run the lines one by one, do not run the whole file.
#  Get an API token: top-right user name -> Security -> API Token -> Add new Token
# =============================================================================
J=http://localhost:8080            # Jenkins URL
AUTH="admin:11xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"   # user:API_TOKEN
JOB=playwright-tests

# ---------- TRIGGER ----------
curl -X POST -u "$AUTH" "$J/job/$JOB/build"                                       # no params
curl -X POST -u "$AUTH" "$J/job/$JOB/buildWithParameters?BROWSER=firefox&SUITE=@smoke"
curl -X POST -u "$AUTH" "$J/job/$JOB/buildWithParameters" \
     --data-urlencode "BASE_URL=https://playwright.dev" --data BROWSER=webkit       # params in body
curl -X POST -u "$AUTH" "$J/job/$JOB/build?delay=60sec"                           # start after 60 s
curl -X POST "$J/job/$JOB/build?token=MY_REMOTE_TOKEN"        # "Trigger builds remotely" token
curl -X POST -u "$AUTH" "$J/job/QA/job/$JOB/build"            # job inside folder "QA"
curl -X POST -u "$AUTH" "$J/job/$JOB/job/main/build"          # multibranch: branch "main"

# Response: 201 Created, header  Location: $J/queue/item/123/
curl -s -u "$AUTH" "$J/queue/item/123/api/json?pretty=true"   # .executable.number once started

# ---------- READ ----------
curl -s -u "$AUTH" "$J/api/json?pretty=true"                                   # all jobs
curl -s -u "$AUTH" "$J/job/$JOB/api/json?pretty=true"                          # job info
curl -s -u "$AUTH" "$J/job/$JOB/lastBuild/api/json?tree=number,result,duration,url"
curl -s -u "$AUTH" "$J/job/$JOB/lastSuccessfulBuild/api/json"
curl -s -u "$AUTH" "$J/job/$JOB/42/api/json"                                   # build #42
curl -s -u "$AUTH" "$J/job/$JOB/lastBuild/consoleText"                         # console log
curl -s -u "$AUTH" "$J/job/$JOB/lastBuild/testReport/api/json?tree=passCount,failCount,skipCount"
curl -s -u "$AUTH" "$J/job/$JOB/api/json?tree=builds[number,result]{0,5}"      # last 5 builds
curl -s -u "$AUTH" -O "$J/job/$JOB/lastSuccessfulBuild/artifact/reports/json/results.json"  # artifact
curl -s -u "$AUTH" -o all.zip "$J/job/$JOB/lastSuccessfulBuild/artifact/*zip*/archive.zip"  # all artifacts

# ---------- CONTROL ----------
curl -X POST -u "$AUTH" "$J/job/$JOB/lastBuild/stop"           # abort running build
curl -X POST -u "$AUTH" "$J/job/$JOB/disable"                  # disable / enable job
curl -X POST -u "$AUTH" "$J/job/$JOB/enable"
curl -X POST -u "$AUTH" "$J/job/$JOB/42/doDelete"              # delete build #42

# ---------- JOB CONFIG (config.xml) ----------
curl -s -u "$AUTH" "$J/job/$JOB/config.xml" -o config.xml                      # export job
curl -X POST -u "$AUTH" -H "Content-Type: application/xml" \
     --data-binary @config.xml "$J/createItem?name=$JOB-copy"                  # create job from xml
curl -X POST -u "$AUTH" -H "Content-Type: application/xml" \
     --data-binary @config.xml "$J/job/$JOB/config.xml"                        # update job
curl -X POST -u "$AUTH" "$J/createItem?name=$JOB-clone&mode=copy&from=$JOB"     # copy job
curl -X POST -u "$AUTH" "$J/job/$JOB-clone/doDelete"                            # delete job

# ---------- VALIDATE A JENKINSFILE (declarative linter) ----------
curl -X POST -u "$AUTH" -F "jenkinsfile=<Jenkinsfile" "$J/pipeline-model-converter/validate"

# ---------- CSRF crumb (only when using a PASSWORD instead of an API token) ----------
CRUMB=$(curl -s -c cookies.txt -u "admin:password" "$J/crumbIssuer/api/xml?xpath=concat(//crumbRequestField,\":\",//crumb)")
curl -X POST -b cookies.txt -u "admin:password" -H "$CRUMB" "$J/job/$JOB/build"

# ---------- Jenkins CLI (alternative to REST) ----------
# curl -O $J/jnlpJars/jenkins-cli.jar
# java -jar jenkins-cli.jar -s $J -auth $AUTH build $JOB -p BROWSER=firefox -s -v   # -s waits, -v shows log
# java -jar jenkins-cli.jar -s $J -auth $AUTH install-plugin htmlpublisher -restart
