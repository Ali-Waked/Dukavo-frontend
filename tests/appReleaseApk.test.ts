import assert from 'node:assert/strict'
import test from 'node:test'
import { validateAndroidApkSource } from '../src/utils/appReleaseApk.ts'

test('a direct HTTPS APK URL is a complete source without an upload', () => {
  assert.equal(
    validateAndroidApkSource({
      apkUrl: 'https://cdn.example.com/builds/dukavo-1.4.0.apk?signature=abc',
    }),
    null,
  )
})

test('an uploaded APK with a resolved public HTTPS URL is a complete source', () => {
  assert.equal(
    validateAndroidApkSource({
      apkUrl: '',
      uploadedApkPath: 'app-releases/android/1/dukavo.apk',
      resolvedDownloadUrl: 'https://cdn.example.com/storage/app-releases/android/1/dukavo.apk',
    }),
    null,
  )
})

test('submitting without a URL or an upload fails', () => {
  assert.equal(validateAndroidApkSource({ apkUrl: '' }), 'required')
})

test('an upload that cannot resolve to public HTTPS reports a storage error', () => {
  assert.equal(
    validateAndroidApkSource({
      apkUrl: '',
      uploadedApkPath: 'app-releases/android/1/dukavo.apk',
      resolvedDownloadUrl: null,
    }),
    'storage',
  )
})

test('an Android App Bundle and a release page are not direct APK assets', () => {
  assert.equal(validateAndroidApkSource({ apkUrl: 'https://cdn.example.com/dukavo.aab' }), 'bundle')
  assert.equal(
    validateAndroidApkSource({ apkUrl: 'https://github.com/dukavo/app/releases/tag/v1.4.0' }),
    'invalid_url',
  )
})

test('a non-HTTPS APK URL is rejected', () => {
  assert.equal(validateAndroidApkSource({ apkUrl: 'http://cdn.example.com/dukavo.apk' }), 'invalid_url')
})
