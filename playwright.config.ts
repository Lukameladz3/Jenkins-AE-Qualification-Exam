import { defineConfig, devices } from '@playwright/test';

/**
 * Everything that Jenkins may want to change is read from ENVIRONMENT VARIABLES.
 * This is how a Jenkins "parameter" reaches the tests:
 *   Jenkins parameter  ->  environment variable  ->  process.env.X  ->  config / test
 *
 *   BASE_URL  - site under test               (default: https://playwright.dev)
 *   CI        - set automatically by Jenkins? NO - Jenkins sets JENKINS_URL, BUILD_NUMBER...
 *               we set CI=true ourselves in the Jenkinsfile `environment {}` block.
 *   RETRIES   - how many times to retry a failed test
 *   WORKERS   - parallel workers
 */
const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: isCI, // fail the build if someone committed test.only
  retries: process.env.RETRIES ? Number(process.env.RETRIES) : isCI ? 1 : 0,
  workers: process.env.WORKERS ? Number(process.env.WORKERS) : isCI ? 2 : undefined,

  // Several reporters at once - each one is used by a different Jenkins feature:
  //   list  -> readable console output in the Jenkins build log
  //   html  -> published with the HTML Publisher plugin (publishHTML)
  //   junit -> parsed by the JUnit plugin (`junit` step) -> "Test Result" trend graph
  //   json  -> parsed by scripts/testrail-upload.mjs to send results to TestRail
  reporter: [
    ['list'],
    ['html', { outputFolder: 'reports/html', open: 'never' }],
    ['junit', { outputFile: 'reports/junit/results.xml' }],
    ['json', { outputFile: 'reports/json/results.json' }],
  ],

  outputDir: 'test-results', // screenshots / videos / traces of failed tests

  use: {
    baseURL: process.env.BASE_URL || 'https://playwright.dev',
    headless: true,
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    trace: 'retain-on-failure',
  },

  // A Jenkins choice parameter BROWSER=chromium|firefox|webkit maps to --project=<name>
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
  ],
});
