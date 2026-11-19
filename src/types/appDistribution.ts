import type { AppDistributionChannel, AppPlatform, AppReleaseStatus } from '@/types/enums'

/**
 * Mobile application distribution.
 *
 * These shapes mirror the Laravel resources exactly:
 *
 *  - {@link AppRelease} is the platform editor's view, including the raw
 *    bilingual columns the edit form needs and internal audit timestamps.
 *  - {@link PublicAppRelease} is the anonymous single-release payload.
 *  - {@link PublicAppDownload} is one platform's entry in the public
 *    App Downloads payload the website footer reads.
 *
 * The installable URL is platform-specific: Android follows the direct `.apk`
 * asset; iOS follows an App Store, TestFlight or other legitimate HTTPS page.
 * The optional `release_page_url`, `github_*_url` and `ipa_url` are
 * informational and never used as a download target by this client either.
 */

export interface AppRelease {
  id: number
  application_name: string
  application_name_ar: string | null
  platform: AppPlatform
  platform_label: string
  version_name: string
  version_code: number | null
  release_title: string
  release_title_ar: string | null
  description: string | null
  description_ar: string | null
  release_notes: string | null
  release_notes_ar: string | null
  apk_url: string | null
  uploaded_apk_path?: string | null
  uploaded_apk_name?: string | null
  resolved_download_url?: string | null
  destination_type?: string | null
  distribution_url: string | null
  distribution_kind: AppDistributionChannel | null
  distribution_kind_label: string | null
  ipa_url: string | null
  app_store_url: string | null
  testflight_url: string | null
  release_page_url: string | null
  github_repository_url: string | null
  github_workflow_url: string | null
  github_release_url: string | null
  build_info: string | null
  minimum_supported_version: string | null
  file_size_bytes: number | null
  release_date: string | null
  status: AppReleaseStatus
  status_label: string
  force_update: boolean
  public_downloads_enabled: boolean
  published_at: string | null
  downloads_count: number
  created_at: string | null
  updated_at: string | null
}

/**
 * What the editor may submit. Status is deliberately absent: publishing,
 * unpublishing and archiving are explicit actions with their own endpoints.
 */
export interface AppReleasePayload {
  application_name: string
  application_name_ar?: string | null
  platform: AppPlatform
  version_name: string
  version_code?: number | null
  release_title: string
  release_title_ar?: string | null
  description?: string | null
  description_ar?: string | null
  release_notes?: string | null
  release_notes_ar?: string | null
  apk_url?: string | null
  distribution_url?: string | null
  distribution_kind?: AppDistributionChannel | null
  ipa_url?: string | null
  app_store_url?: string | null
  testflight_url?: string | null
  release_page_url?: string | null
  github_repository_url?: string | null
  github_workflow_url?: string | null
  github_release_url?: string | null
  build_info?: string | null
  minimum_supported_version?: string | null
  file_size_bytes?: number | null
  release_date?: string | null
  force_update?: boolean
  public_downloads_enabled?: boolean
}

/**
 * The payload the App Downloads settings screen saves for one platform.
 *
 * The platform is in the URL, not the body, so this shape never carries it.
 */
export type AppDownloadPayload = Omit<AppReleasePayload, 'platform'>

/** One platform's current configuration, or `null` when none exists yet. */
export interface AppDownloadBundle {
  android: AppRelease | null
  ios: AppRelease | null
}

/** A row in the download leaderboard. */
export interface AppReleaseSummary {
  id: number
  version_name: string
  version_code: number | null
  release_title: string
  status: AppReleaseStatus
  status_label: string
  downloads_count: number
}

export interface AppReleaseDailyDownload {
  date: string
  downloads: number
}

/**
 * The admin dashboard numbers. They are computed from the stored rows, not
 * from a counter, so they cannot drift from the release and download tables.
 */
export interface AppReleaseStatistics {
  releases_total: number
  draft_count: number
  published_count: number
  archived_count: number
  downloads_total: number
  downloads_last_7_days: number
  downloads_last_30_days: number
  downloads_by_platform?: Record<string, number>
  downloads_by_destination?: Record<string, number>
  current_release: AppRelease | null
  current_android?: AppRelease | null
  current_ios?: AppRelease | null
  top_releases: AppReleaseSummary[]
  daily_downloads: AppReleaseDailyDownload[]
}

export interface PublicFeaturedScreenshot {
  url: string
  alt?: string | null
  alt_ar?: string | null
}

export interface PublicMobileAppPageSettings {
  visible: boolean
  app_name: string
  app_icon_url: string | null
  hero_image_url: string | null
  social_image_url: string | null
  featured_screenshots: PublicFeaturedScreenshot[]
  seo_title: string | null
  seo_description: string | null
}

export interface PublicMobileAppPayload extends PublicAppDownloadBundle {
  page: PublicMobileAppPageSettings
}

export interface MobileAppPageSettings {
  page_visible: boolean
  app_name: string | null
  app_icon_path: string | null
  app_icon_url: string | null
  hero_image_path: string | null
  hero_image_url: string | null
  social_image_path: string | null
  social_image_url: string | null
  featured_screenshots: Array<Record<string, unknown>>
  featured_screenshots_public?: PublicFeaturedScreenshot[]
  seo_title: string | null
  seo_title_ar: string | null
  seo_description: string | null
  seo_description_ar: string | null
}

/** The anonymous single-release download page payload. */
export interface PublicAppRelease {
  id: number
  application_name: string
  platform: AppPlatform
  platform_label: string
  version_name: string
  version_code: number | null
  release_title: string
  description: string | null
  release_notes: string | null
  release_date: string | null
  minimum_supported_version: string | null
  file_size_bytes: number | null
  force_update: boolean
  downloads_enabled: boolean
  /** `null` when the release is unpublished or public downloads are paused. */
  download_url: string | null
  destination_type?: string | null
  distribution_kind: AppDistributionChannel | null
  release_page_url: string | null
  published_at: string | null
  qr_svg_data_uri?: string | null
  locale: string
}

/**
 * One platform's entry in the public App Downloads payload.
 *
 * `available` is the single flag the footer uses to decide whether to render a
 * card at all. A platform that is unpublished, paused or has no valid URL is
 * `null` at the bundle level, never a placeholder link.
 */
export interface PublicAppDownload {
  available: boolean
  id: number
  name: string
  platform: AppPlatform
  platform_label: string
  version: string
  version_code: number | null
  release_title: string
  description: string | null
  release_notes: string | null
  release_date: string | null
  minimum_supported_version: string | null
  file_size_bytes: number | null
  force_update: boolean
  downloads_enabled: boolean
  download_url: string | null
  destination_type?: string | null
  distribution_kind: AppDistributionChannel | null
  release_page_url: string | null
  published_at: string | null
  qr_svg_data_uri?: string | null
  locale: string
}

/** The public App Downloads payload: both platforms, or `null` when absent. */
export interface PublicAppDownloadBundle {
  android: PublicAppDownload | null
  ios: PublicAppDownload | null
}

/** The answer to a recorded download click. */
export interface AppReleaseDownloadTicket {
  release_id: number
  download_url: string | null
}
