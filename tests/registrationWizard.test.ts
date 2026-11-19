import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

function source(relativePath: string): string {
  return readFileSync(`${root}/${relativePath}`, 'utf8')
}

function walk(directory: string): string[] {
  const files: string[] = []

  for (const entry of readdirSync(directory)) {
    const path = `${directory}/${entry}`
    if (statSync(path).isDirectory()) {
      files.push(...walk(path))
    } else {
      files.push(path)
    }
  }

  return files
}

test('no active source or documentation still references the retired waitlist', () => {
  const searchRoots = [
    `${root}/src`,
    `${root}/public`,
  ]
  const files = [
    ...searchRoots.flatMap(walk),
    `${root}/README.md`,
    `${root}/index.html`,
    `${root}/package.json`,
  ]

  const offenders = files
    .filter((file) => !file.endsWith('/tests/registrationWizard.test.ts'))
    .filter((file) => /\.(ts|vue|js|json|html|css|md|txt|xml)$/.test(file))
    .filter((file) => /waitlist/i.test(readFileSync(file, 'utf8')))
    .map((file) => file.replace(`${root}/`, ''))

  assert.deepEqual(offenders, [])
})

test('the router exposes the wizard and signed status page, but no waitlist route', () => {
  const router = source('src/router/index.ts')

  assert.match(router, /path: 'register'/)
  assert.match(router, /name: 'auth\.register'/)
  assert.match(router, /path: 'registration-status'/)
  assert.match(router, /name: 'registration\.status'/)
  assert.doesNotMatch(router, /waitlist/i)
})

test('the registration page collects five steps without showing the password in review', () => {
  const page = source('src/pages/auth/RegisterPage.vue')

  for (const key of [
    'register.stepAccount',
    'register.stepBusiness',
    'register.stepPlan',
    'register.stepReview',
    'register.stepDone',
  ]) {
    assert.match(page, new RegExp(`t\\('${key}'\\)`))
  }

  assert.match(page, /registerTenant\(/)
  assert.match(page, /idempotencyKey\.value/)
  assert.match(page, /fetchRegistrationStatus\(/)
  assert.match(page, /resendVerification\(/)
  assert.doesNotMatch(page, /status_path.*registration-status/i)

  const review = page.slice(page.indexOf('key="review"'), page.indexOf('</section>', page.indexOf('key="review"')))
  assert.doesNotMatch(review, /form\.password/)
})

test('both locales define the wizard copy', () => {
  const english = source('src/i18n/en.ts')
  const arabic = source('src/i18n/ar.ts')

  for (const key of [
    'register.stepDone',
    'register.successNext2Plan',
    'register.doneIntro',
    'register.statusUnavailable',
  ]) {
    assert.match(english, new RegExp(`'${key.replace('.', '\\.')}'`))
    assert.match(arabic, new RegExp(`'${key.replace('.', '\\.')}'`))
  }
})

test('the public call to action always targets the wizard', () => {
  const cta = source('src/composables/useRegistrationCta.ts')

  assert.match(cta, /const target = computed\(\(\) => '\/register'\)/)
  assert.match(cta, /marketing\.nav\.registerCta/)
  assert.doesNotMatch(cta, /waitlist/i)
})
