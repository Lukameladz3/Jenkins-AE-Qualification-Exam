#!/usr/bin/env node
/**
 * Sends Playwright results to TestRail.
 *
 * How it works
 *  1. Reads reports/json/results.json (produced by the Playwright "json" reporter).
 *  2. Takes the case ID from each test title:  "C101 home page ..."  ->  case_id 101
 *  3. Maps Playwright status -> TestRail status_id (1 Passed, 5 Failed, 4 Retest)
 *  4. If TESTRAIL_RUN_ID is empty it creates a new run:   POST add_run/{project_id}
 *  5. Sends all results in one call:                      POST add_results_for_cases/{run_id}
 *
 * Environment variables (in Jenkins they come from parameters + withCredentials):
 *   TESTRAIL_URL         e.g. https://yourcompany.testrail.io
 *   TESTRAIL_USER        TestRail login (email)
 *   TESTRAIL_API_KEY     API key (My Settings -> API Keys)  - NEVER hardcode, use Jenkins credentials
 *   TESTRAIL_PROJECT_ID  numeric project id
 *   TESTRAIL_SUITE_ID    (optional) suite id, required for multi-suite projects
 *   TESTRAIL_RUN_ID      (optional) add results to an existing run
 *   BUILD_URL, BUILD_NUMBER, JOB_NAME - set automatically by Jenkins, used in comments/run name
 *
 * Usage:  node scripts/testrail-upload.mjs [--dry-run] [path/to/results.json]
 */
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--')) ?? 'reports/json/results.json';

const STATUS = { passed: 1, failed: 5, timedOut: 5, interrupted: 4, skipped: null };

function collectResults(report) {
  const out = [];
  const walk = (suite) => {
    for (const spec of suite.specs ?? []) {
      const match = spec.title.match(/\bC(\d+)\b/);
      if (!match) continue;
      for (const t of spec.tests) {
        const last = t.results.at(-1);
        if (!last) continue;
        const statusId = STATUS[last.status];
        if (statusId == null) continue; // skipped tests are not reported
        const error = last.error?.message?.replace(/\u001b\[[0-9;]*m/g, '') ?? '';
        out.push({
          case_id: Number(match[1]),
          status_id: statusId,
          elapsed: `${Math.max(1, Math.round(last.duration / 1000))}s`,
          comment:
            `${t.projectName}: ${last.status}` +
            (process.env.BUILD_URL ? `\nJenkins build: ${process.env.BUILD_URL}` : '') +
            (error ? `\n\n${error.slice(0, 2000)}` : ''),
        });
      }
    }
    (suite.suites ?? []).forEach(walk);
  };
  report.suites.forEach(walk);
  return out;
}

async function api(method, endpoint, body) {
  const { TESTRAIL_URL, TESTRAIL_USER, TESTRAIL_API_KEY } = process.env;
  const auth = Buffer.from(`${TESTRAIL_USER}:${TESTRAIL_API_KEY}`).toString('base64');
  const res = await fetch(`${TESTRAIL_URL.replace(/\/$/, '')}/index.php?/api/v2/${endpoint}`, {
    method,
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`TestRail ${endpoint} -> HTTP ${res.status}: ${await res.text()}`);
  return res.json();
}

const report = JSON.parse(readFileSync(file, 'utf8'));
const results = collectResults(report);
console.log(`Found ${results.length} results with TestRail case IDs in ${file}`);

if (dryRun) {
  console.log(JSON.stringify({ results }, null, 2));
  process.exit(0);
}

for (const v of ['TESTRAIL_URL', 'TESTRAIL_USER', 'TESTRAIL_API_KEY', 'TESTRAIL_PROJECT_ID']) {
  if (!process.env[v]) {
    console.error(`Missing environment variable ${v}`);
    process.exit(1);
  }
}

let runId = process.env.TESTRAIL_RUN_ID;
if (!runId) {
  const run = await api('POST', `add_run/${process.env.TESTRAIL_PROJECT_ID}`, {
    suite_id: process.env.TESTRAIL_SUITE_ID ? Number(process.env.TESTRAIL_SUITE_ID) : undefined,
    name: `${process.env.JOB_NAME ?? 'Playwright'} #${process.env.BUILD_NUMBER ?? 'local'}`,
    include_all: false,
    case_ids: [...new Set(results.map((r) => r.case_id))],
  });
  runId = run.id;
  console.log(`Created TestRail run ${runId}: ${run.url}`);
}

await api('POST', `add_results_for_cases/${runId}`, { results });
console.log(`Uploaded ${results.length} results to TestRail run ${runId}`);
