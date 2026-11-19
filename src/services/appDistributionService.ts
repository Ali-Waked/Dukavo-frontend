import { api } from '@/lib/axiosClient'
import type { Paginated } from '@/types/api'
import type {
  AppPlatform,
  AppReleaseStatus,
} from '@/types/enums'
import type {
  AppDownloadBundle,
  AppDownloadPayload,
  AppRelease,
  AppReleaseDownloadTicket,
  AppReleasePayload,
  AppReleaseStatistics,
  MobileAppPageSettings,
  PublicAppDownloadBundle,
  PublicAppRelease,
  PublicMobileAppPayload,
} from '@/types/appDistribution'

/**
 * Application release administration and the public download surface.
 *
 * Admin routes live under `/api/v1/platform/app-releases` and are gated by the
 * `app_management` permission module on top of the platform middleware. They
 * are never tenant-scoped: a release belongs to Dukavo, not to a merchant.
 *
 * There is no delete call. Archiving is the removal path, so a release and its
 * download history are never destroyed from the client.
 */

export interface IndexAppReleasesParams {
  page?: number
  per_page?: number
  search?: string
  status?: AppReleaseStatus
  platform?: AppPlatform
}

export function fetchAppReleases(
  params: IndexAppReleasesParams = {},
): Promise<Paginated<AppRelease>> {
  return api.list<AppRelease>('/platform/app-releases', { ...(params as Record<string, unknown>) })
}

export function fetchAppRelease(id: number): Promise<AppRelease> {
  return api.get<AppRelease>(`/platform/app-releases/${id}`)
}

export function createAppRelease(payload: AppReleasePayload): Promise<AppRelease> {
  return api.post<AppRelease>('/platform/app-releases', payload)
}

export function updateAppRelease(
  id: number,
  payload: Partial<AppReleasePayload>,
): Promise<AppRelease> {
  return api.patch<AppRelease>(`/platform/app-releases/${id}`, payload)
}

export function publishAppRelease(id: number): Promise<AppRelease> {
  return api.post<AppRelease>(`/platform/app-releases/${id}/publish`)
}

export function unpublishAppRelease(id: number): Promise<AppRelease> {
  return api.post<AppRelease>(`/platform/app-releases/${id}/unpublish`)
}

export function archiveAppRelease(id: number): Promise<AppRelease> {
  return api.post<AppRelease>(`/platform/app-releases/${id}/archive`)
}

/** The release currently shown on the public download page, if any. */
export function fetchCurrentAppRelease(): Promise<AppRelease | null> {
  return api.get<AppRelease | null>('/platform/app-releases/current')
}

export function fetchAppReleaseStatistics(): Promise<AppReleaseStatistics> {
  return api.get<AppReleaseStatistics>('/platform/app-releases/statistics')
}

export function fetchAppDownloadStatistics(): Promise<AppReleaseStatistics> {
  return api.get<AppReleaseStatistics>('/platform/app-downloads/statistics')
}

/**
 * The public payload for a release, including a draft.
 *
 * A draft still reports `download_url: null`, so preview cannot be used to
 * obtain a link the public page withholds.
 */
export function previewAppRelease(id: number): Promise<PublicAppRelease> {
  return api.get<PublicAppRelease>(`/platform/app-releases/${id}/preview`)
}

/* ---------------------------------------------------- app downloads config */

/**
 * The App Downloads configuration for both platforms.
 *
 * This is a settings-shaped view over the same release records: each platform's
 * current release (published build, or newest draft) *is* its configuration.
 * A platform with no release at all is `null`.
 */
export function fetchAppDownloads(): Promise<AppDownloadBundle> {
  return api.get<AppDownloadBundle>('/platform/app-downloads')
}

/** Save one platform's configuration without changing its publication status. */
export function updateAppDownload(
  platform: AppPlatform,
  payload: AppDownloadPayload,
): Promise<AppRelease> {
  return api.put<AppRelease>(`/platform/app-downloads/${platform}`, payload)
}

/** Publish one platform's configuration after the server re-validates its URL. */
export function publishAppDownload(platform: AppPlatform): Promise<AppRelease> {
  return api.post<AppRelease>(`/platform/app-downloads/${platform}/publish`)
}

/** Take one platform off the public surface without deleting it. */
export function unpublishAppDownload(platform: AppPlatform): Promise<AppRelease> {
  return api.post<AppRelease>(`/platform/app-downloads/${platform}/unpublish`)
}

/**
 * The public payload for both platforms, drafts included.
 *
 * A draft still reports `download_url: null`, so preview cannot be used to
 * obtain a link the public surface withholds.
 */
export function previewAppDownloads(): Promise<PublicAppDownloadBundle> {
  return api.get<PublicAppDownloadBundle>('/platform/app-downloads/preview')
}

/* ---------------------------------------------------------------- public */

/** The single published release, or `null` when nothing is published. */
export function fetchLatestPublicAppRelease(): Promise<PublicAppRelease | null> {
  return api.get<PublicAppRelease | null>('/public/app-releases/latest')
}

/**
 * Both platforms' public download entries.
 *
 * The website footer calls this once; a platform that is unpublished, paused or
 * has no valid URL is `null`, so the client renders only real cards.
 */
export function fetchPublicAppDownloads(): Promise<PublicAppDownloadBundle> {
  return api.get<PublicAppDownloadBundle>('/public/app-downloads')
}

export function fetchPublicMobileApp(): Promise<PublicMobileAppPayload> {
  return api.get<PublicMobileAppPayload>('/public/mobile-app')
}

/**
 * Record one download click and receive the direct APK URL.
 *
 * The page calls this before navigating so a download is counted exactly once
 * and the URL it follows is the one the server decided is servable.
 */
export function trackAppReleaseDownload(
  id: number,
  options: { source?: 'download_page' | 'direct_link' | 'footer' | 'qr_code'; referrer?: string | null } | 'download_page' | 'direct_link' = 'download_page',
): Promise<AppReleaseDownloadTicket> {
  const payload = typeof options === 'string' ? { source: options } : options
  return api.post<AppReleaseDownloadTicket>(`/public/app-releases/${id}/download`, payload)
}

export function fetchMobileAppPageSettings(): Promise<MobileAppPageSettings> {
  return api.get<MobileAppPageSettings>('/platform/app-downloads/page-settings')
}

export function updateMobileAppPageSettings(
  payload: Partial<MobileAppPageSettings> & { app_icon?: File | null; hero_image?: File | null; social_image?: File | null },
): Promise<MobileAppPageSettings> {
  const hasFile = payload.app_icon instanceof File || payload.hero_image instanceof File || payload.social_image instanceof File
  if (hasFile) {
    const form = new FormData()
    for (const [key, value] of Object.entries(payload)) {
      if (value === undefined) continue
      if (value instanceof File) {
        form.append(key, value)
      } else if (typeof value === 'boolean') {
        form.append(key, value ? '1' : '0')
      } else if (key === 'featured_screenshots' && Array.isArray(value)) {
        value.forEach((item, index) => {
          if (item && typeof item === 'object') {
            for (const [k, v] of Object.entries(item as Record<string, unknown>)) {
              if (v !== undefined && v !== null) form.append(`featured_screenshots[${index}][${k}]`, String(v))
            }
          }
        })
      } else if (value === null) {
        form.append(key, '')
      } else {
        form.append(key, String(value))
      }
    }
    form.append('_method', 'PUT')
    return api.post<MobileAppPageSettings>('/platform/app-downloads/page-settings', form)
  }
  return api.put<MobileAppPageSettings>('/platform/app-downloads/page-settings', payload)
}

export function uploadAndroidApk(file: File, releaseId?: number | null): Promise<AppRelease> {
  const form = new FormData()
  form.append('apk', file)
  if (releaseId) form.append('release_id', String(releaseId))
  return api.post<AppRelease>('/platform/app-downloads/android/upload-apk', form)
}
