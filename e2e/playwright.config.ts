// End-to-end tests: the real API (jar, login open, the local user is admin) on an in-memory DynamoDB Local, and the
// built site served by vite preview. Own ports, so ./run.sh can keep running. Build first:
//   ./mvnw -pl backend -am package -DskipTests && (cd frontend && npm run build)
import { defineConfig, devices } from '@playwright/test'

const DYNAMO = 8791
const API = 8790
const SITE = 4190

export default defineConfig({
  testDir: './tests',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  // One local user for every test: the specs share its progress, so they run one at a time.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://127.0.0.1:${SITE}`,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /celular/ },
    { name: 'celular', use: { ...devices['Pixel 7'] }, testMatch: /celular/ },
  ],
  webServer: [
    {
      command: `java -Djava.library.path=.dynamodb/DynamoDBLocal_lib -jar .dynamodb/DynamoDBLocal.jar -inMemory -sharedDb -port ${DYNAMO}`,
      cwd: '..',
      url: `http://127.0.0.1:${DYNAMO}`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: [
        'java -Djava.net.preferIPv4Stack=true',
        `-Dquarkus.http.port=${API}`,
        '-Ddeutsch.auth.open=true',
        '-Ddeutsch.auth.local-admin=true',
        '-Ddeutsch.storage.table=deutsch-e2e',
        '-Ddeutsch.storage.create-table=true',
        `-Dquarkus.dynamodb.endpoint-override=http://127.0.0.1:${DYNAMO}`,
        '-Dquarkus.dynamodb.aws.region=us-east-1',
        '-Dquarkus.dynamodb.aws.credentials.type=static',
        '-Dquarkus.dynamodb.aws.credentials.static-provider.access-key-id=local',
        '-Dquarkus.dynamodb.aws.credentials.static-provider.secret-access-key=local',
        '-jar backend/target/quarkus-app/quarkus-run.jar',
      ].join(' '),
      cwd: '..',
      // Fake credentials: Cost Explorer, CloudWatch and Translate must never reach the real account from a test.
      env: { AWS_ACCESS_KEY_ID: 'local', AWS_SECRET_ACCESS_KEY: 'local', AWS_REGION: 'us-east-1', AWS_PROFILE: '' },
      url: `http://127.0.0.1:${API}/api/version`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `npx vite preview --host 127.0.0.1 --port ${SITE} --strictPort`,
      cwd: '../frontend',
      env: { DEUTSCH_API_URL: `http://127.0.0.1:${API}` },
      url: `http://127.0.0.1:${SITE}`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
})
