/**
 * Shared validation for the two alternative Android APK distribution sources.
 *
 * The direct URL and the uploaded file are alternatives: a valid URL is enough
 * on its own, and an upload is enough only when the server resolved it to a
 * public HTTPS `.apk` URL. Keeping this rule outside the Vue component makes
 * the editor and its tests agree on what "installable" means.
 */

export const APK_URL_PATTERN = /^https:\/\/\S+\.apk(?:\?\S*)?$/i

export type AndroidApkSourceIssue = 'required' | 'bundle' | 'invalid_url' | 'storage'

export interface AndroidApkSourceInput {
  apkUrl: string
  uploadedApkPath?: string | null
  resolvedDownloadUrl?: string | null
}

export function validateAndroidApkSource(input: AndroidApkSourceInput): AndroidApkSourceIssue | null {
  const url = input.apkUrl.trim()

  if (url !== '') {
    if (url.toLowerCase().endsWith('.aab')) {
      return 'bundle'
    }

    return APK_URL_PATTERN.test(url) ? null : 'invalid_url'
  }

  if (!input.uploadedApkPath) {
    return 'required'
  }

  const resolved = input.resolvedDownloadUrl?.trim() ?? ''
  return APK_URL_PATTERN.test(resolved) ? null : 'storage'
}
