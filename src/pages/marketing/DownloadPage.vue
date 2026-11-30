<script setup lang="ts">
import AOS from 'aos'
import 'aos/dist/aos.css'
import { computed, onMounted, ref } from 'vue'
import {
  AndroidBrandIcon,
  AppleBrandIcon,
  CheckCircle2,
  Download,
  ExternalLink,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocale } from '@/composables/useLocale'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { useSeo } from '@/composables/useSeo'
import { ApiError } from '@/lib/axiosClient'
import { formatBytes, formatDate } from '@/utils/format'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import HeroBackdrop from '@/components/marketing/HeroBackdrop.vue'
import {
  fetchPublicMobileApp,
  trackAppReleaseDownload,
} from '@/services/appDistributionService'
import type { PublicAppDownload, PublicMobileAppPayload } from '@/types/appDistribution'
import { usePublicAnalytics } from '@/composables/usePublicAnalytics'

const { t } = useI18n()
const { dir } = useLocale()
const { set: setSeo } = useSeo()
const { trackDownloadClick } = usePublicAnalytics()

const payload = ref<PublicMobileAppPayload | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
const downloading = ref<'android' | 'ios' | null>(null)

const page = computed(() => payload.value?.page ?? null)
const android = computed(() => payload.value?.android ?? null)
const ios = computed(() => payload.value?.ios ?? null)
const appName = computed(() => page.value?.app_name || t('download.appName'))
const screenshots = computed(() => page.value?.featured_screenshots ?? [])
const hasAnyAvailable = computed(() => Boolean(android.value?.available || ios.value?.available))
const isPageVisible = computed(() => page.value?.visible !== false)
const showPageContent = computed(() => !loading.value && !error.value && isPageVisible.value)

const verifiedFeatures = computed(() => [
  { title: t('download.featureOrdersTitle'), body: t('download.featureOrdersBody') },
  { title: t('download.featureCatalogTitle'), body: t('download.featureCatalogBody') },
  { title: t('download.featureConversationsTitle'), body: t('download.featureConversationsBody') },
  { title: t('download.featureInsightsTitle'), body: t('download.featureInsightsBody') },
  { title: t('download.featureTeamTitle'), body: t('download.featureTeamBody') },
  { title: t('download.featureBilingualTitle'), body: t('download.featureBilingualBody') },
])

function errorMessage(caught: unknown): string {
  return caught instanceof ApiError && caught.message ? caught.message : t('error.title')
}

function formatReleaseDate(value: string | null | undefined): string {
  return value ? formatDate(value) : '—'
}

function ctaLabel(entry: PublicAppDownload | null, platform: 'android' | 'ios'): string {
  if (!entry?.available) return t('download.comingSoon')
  if (platform === 'android') return t('download.ctaAndroid')
  if (entry.distribution_kind === 'app_store') return t('download.ctaAppStore')
  if (entry.distribution_kind === 'testflight') return t('download.ctaTestFlight')
  return t('download.ctaIos')
}

function destinationLabel(entry: PublicAppDownload | null): string {
  if (!entry) return ''
  if (entry.platform === 'android') {
    if (entry.destination_type === 'google_play') return t('download.destinationGooglePlay')
    if (entry.destination_type === 'other') return t('download.destinationOther')
    return t('download.destinationDirectApk')
  }
  if (entry.destination_type === 'app_store') return t('download.destinationAppStore')
  if (entry.destination_type === 'testflight') return t('download.destinationTestFlight')
  return t('download.destinationOther')
}

function screenshotAlt(item: { alt?: string | null; alt_ar?: string | null }, index: number): string {
  const localized = dir.value === 'rtl' ? item.alt_ar || item.alt : item.alt || item.alt_ar
  return localized || t('download.screenshotAlt', { index: index + 1 })
}

function triggerDownload(url: string): void {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.rel = 'noopener'
  anchor.download = ''
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
}

async function startDownload(entry: PublicAppDownload | null, platform: 'android' | 'ios', source: 'download_page' | 'qr_code' = 'download_page'): Promise<void> {
  if (!entry?.available || !entry.download_url || downloading.value) return
  const fallbackUrl = entry.download_url
  const isDirect = platform === 'android' && (entry.destination_type === 'direct_apk' || !entry.destination_type)
  const referrer = typeof document !== 'undefined' ? document.referrer || null : null
  downloading.value = platform

  // Layered on top of the existing signed download ticket: this is only an
  // anonymous click signal and is never treated as an installation.
  trackDownloadClick({
    platform,
    stage: 'click',
    source,
    referrer,
    destination: entry.destination_type ?? null,
    appVersion: entry.version ?? null,
    appReleaseId: entry.id,
  })

  try {
    const ticket = await trackAppReleaseDownload(entry.id, { source, referrer })
    const target = ticket.download_url || fallbackUrl
    if (!target) {
      await load()
      return
    }
    if (isDirect) {
      triggerDownload(target)
    } else {
      window.open(target, '_blank', 'noopener,noreferrer')
    }
  } catch {
    if (isDirect) triggerDownload(fallbackUrl)
    else window.open(fallbackUrl, '_blank', 'noopener,noreferrer')
  } finally {
    downloading.value = null
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null
  try {
    payload.value = await fetchPublicMobileApp()
  } catch (caught) {
    error.value = errorMessage(caught)
  } finally {
    loading.value = false
  }
}

useLocaleRefresh(load)

onMounted(() => {
  setSeo({
    title: t('download.title'),
    description: t('download.description'),
    type: 'website',
  })
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 80 })
  void load().then(() => {
    const p = page.value
    if (p && p.visible !== false) {
      setSeo({
        title: p.seo_title || t('download.title'),
        description: p.seo_description || t('download.description'),
        image: p.social_image_url || undefined,
        type: 'website',
      })
    }
  })
})
</script>

<template>
  <div class="overflow-x-hidden">
    <section
      v-if="!loading && !error && payload && !isPageVisible"
      class="py-20 md:py-28"
    >
      <div class="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <BaseEmptyState
          :icon="Smartphone"
          :title="t('download.pageUnavailableTitle')"
          :description="t('download.pageUnavailableBody')"
        />
      </div>
    </section>

    <template v-else>
      <!-- Hero -->
      <section class="relative overflow-hidden border-b border-line/70">
        <HeroBackdrop
          :show-gradient="true"
          gradient-class="absolute inset-x-0 top-0 h-[34rem] bg-gradient-to-b from-brand-100/50 via-brand-50/20 to-transparent dark:from-brand-700/15 dark:via-transparent"
          :circles="[
            { class: 'absolute -end-24 top-16 size-80 rounded-full bg-accent-400/10 blur-3xl', duration: 33, delay: -7, breathe: 1.07 },
            { class: 'absolute -start-16 top-64 size-64 rounded-full bg-brand-600/10 blur-3xl', duration: 29, delay: -15, breathe: 1.05 },
          ]"
        />

        <div class="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8">
          <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
            <div class="min-w-0 text-start">
              <span class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur" data-aos="fade-up">
                <Smartphone class="size-3.5 text-brand-ink" aria-hidden="true" />
                {{ t('download.heroEyebrow') }}
              </span>

              <h1 class="mt-6 text-[clamp(2rem,1.65rem+2.4vw,3.75rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-ink" data-aos="fade-up" data-aos-delay="60">
                {{ page?.seo_title || t('download.heroTitle', { app: appName }) }}
              </h1>

              <p class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted" data-aos="fade-up" data-aos-delay="120">
                {{ page?.seo_description || t('download.heroDescription') }}
              </p>

              <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
                <BaseButton v-if="android?.available" size="lg" :icon="AndroidBrandIcon" :loading="downloading === 'android'" @click="startDownload(android, 'android')">
                  {{ t('download.ctaAndroid') }}
                </BaseButton>
                <BaseButton v-else size="lg" variant="secondary" :icon="AndroidBrandIcon" disabled>
                  {{ t('download.comingSoonAndroid') }}
                </BaseButton>

                <BaseButton v-if="ios?.available" size="lg" variant="secondary" :icon="AppleBrandIcon" :loading="downloading === 'ios'" @click="startDownload(ios, 'ios')">
                  {{ ctaLabel(ios, 'ios') }}
                </BaseButton>
                <BaseButton v-else size="lg" variant="secondary" :icon="AppleBrandIcon" disabled>
                  {{ t('download.comingSoonIos') }}
                </BaseButton>
              </div>

              <p class="mt-6 flex items-start gap-2 text-small leading-relaxed text-muted" data-aos="fade-up" data-aos-delay="220">
                <ShieldCheck class="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
                {{ t('download.heroNote') }}
              </p>
            </div>

            <!-- Premium device mockup -->
            <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
              <div class="relative mx-auto w-full max-w-[22rem]">
                <div class="pointer-events-none absolute -inset-8 rounded-[3rem] bg-gradient-to-br from-brand-200/40 via-transparent to-accent-400/15 blur-2xl dark:from-brand-700/20" aria-hidden="true" />
                <div class="relative animate-[float_8s_ease-in-out_infinite] rounded-[2.2rem] border border-line bg-surface p-3 shadow-xl">
                  <div class="rounded-[1.6rem] border border-line bg-gradient-to-b from-canvas to-surface-2 p-4">
                    <div class="mx-auto mb-4 h-1.5 w-16 rounded-full bg-line" aria-hidden="true" />
                    <div class="rounded-2xl bg-gradient-to-br from-[#0F766E] via-[#115E59] to-[#0b4f4a] px-5 py-8 text-center text-white">
                      <span class="mx-auto grid size-16 place-items-center rounded-2xl bg-white/10 ring-1 ring-white/20">
                        <img v-if="page?.app_icon_url" :src="page.app_icon_url" :alt="appName" class="size-10 rounded-xl object-cover" />
                        <AppLogo v-else variant="icon" :height="40" :alt="appName" />
                      </span>
                      <p class="mt-4 text-lg font-semibold">{{ appName }}</p>
                      <p class="mt-1 text-sm text-white/75">{{ t('download.mockupSubtitle') }}</p>
                      <div class="mt-5 grid grid-cols-2 gap-2 text-start">
                        <div class="rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
                          <p class="text-[11px] uppercase tracking-wide text-white/60">{{ t('download.metaPlatform') }}</p>
                          <p class="mt-0.5 text-sm font-medium">{{ t('download.platformNames') }}</p>
                        </div>
                        <div class="rounded-xl bg-white/10 px-3 py-2 ring-1 ring-white/10">
                          <p class="text-[11px] uppercase tracking-wide text-white/60">{{ t('download.brandBadge') }}</p>
                          <p class="mt-0.5 text-sm font-medium">{{ t('download.official') }}</p>
                        </div>
                      </div>
                    </div>
                    <div class="mt-4 space-y-2">
                      <div class="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                        <span class="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand-ink"><CheckCircle2 class="size-4" /></span>
                        <span class="text-sm text-ink">{{ t('download.mockupPoint1') }}</span>
                      </div>
                      <div class="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2">
                        <span class="grid size-8 place-items-center rounded-lg bg-brand-soft text-brand-ink"><Sparkles class="size-4" /></span>
                        <span class="text-sm text-ink">{{ t('download.mockupPoint2') }}</span>
                      </div>
                    </div>
                  </div>
                </div>
                <p class="mt-5 text-center text-caption text-subtle">{{ t('download.hero.visualCaption') }}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="py-16 md:py-24">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div v-if="loading && !payload" class="grid gap-6 md:grid-cols-2" role="status">
            <span class="sr-only">{{ t('state.loading') }}</span>
            <div class="surface h-80 animate-pulse-soft" />
            <div class="surface h-80 animate-pulse-soft" />
          </div>

          <BaseAlert v-else-if="error" tone="danger" :title="t('error.title')" class="mx-auto max-w-md">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <span>{{ error }}</span>
              <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="load">{{ t('action.retry') }}</BaseButton>
            </div>
          </BaseAlert>

          <template v-else>
            <!-- Platform cards -->
            <div class="grid gap-6 lg:grid-cols-2" data-aos="fade-up">
              <!-- Android -->
              <article class="surface flex flex-col overflow-hidden">
                <div class="flex items-start justify-between gap-4 border-b border-line bg-surface-2/50 px-6 py-5">
                  <div class="flex items-center gap-3">
                    <span class="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
                      <AndroidBrandIcon :size="24" />
                    </span>
                    <div>
                      <p class="text-caption font-medium uppercase tracking-wide text-subtle">{{ t('download.platformAndroid') }}</p>
                      <h2 class="text-h3 font-semibold text-ink">{{ android?.name || appName }}</h2>
                    </div>
                  </div>
                  <span class="inline-flex items-center rounded-full px-2.5 py-1 text-caption font-medium ring-1" :class="android?.available ? 'bg-success-soft text-success-ink ring-success-border' : 'bg-surface text-muted ring-line'">
                    {{ android?.available ? t('download.available') : t('download.comingSoon') }}
                  </span>
                </div>
                <div class="flex flex-1 flex-col px-6 py-6">
                  <template v-if="android">
                    <p class="text-small text-muted">{{ destinationLabel(android) }}</p>
                    <dl class="mt-5 grid grid-cols-2 gap-4 text-small sm:grid-cols-3">
                      <div><dt class="text-subtle">{{ t('download.metaVersion') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ android.version }}</dd></div>
                      <div><dt class="text-subtle">{{ t('download.metaReleased') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ formatReleaseDate(android.release_date || android.published_at) }}</dd></div>
                      <div v-if="android.file_size_bytes"><dt class="text-subtle">{{ t('download.metaSize') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ formatBytes(android.file_size_bytes) }}</dd></div>
                      <div v-if="android.minimum_supported_version"><dt class="text-subtle">{{ t('download.metaMinimumAndroid') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ android.minimum_supported_version }}</dd></div>
                    </dl>
                    <p v-if="android.description" class="mt-4 text-body text-muted">{{ android.description }}</p>
                  </template>
                  <p v-else class="mt-2 text-body text-muted">{{ t('download.androidUnavailableBody') }}</p>

                  <div class="mt-auto pt-6">
                    <BaseButton v-if="android?.available" size="lg" class="w-full sm:w-auto" :icon="Download" :loading="downloading === 'android'" @click="startDownload(android, 'android')">
                      {{ ctaLabel(android, 'android') }}
                    </BaseButton>
                    <BaseButton v-else size="lg" variant="secondary" class="w-full sm:w-auto" disabled>
                      {{ t('download.comingSoon') }}
                    </BaseButton>
                  </div>
                </div>
              </article>

              <!-- iOS -->
              <article class="surface flex flex-col overflow-hidden">
                <div class="flex items-start justify-between gap-4 border-b border-line bg-surface-2/50 px-6 py-5">
                  <div class="flex items-center gap-3">
                    <span class="grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring">
                      <AppleBrandIcon :size="24" />
                    </span>
                    <div>
                      <p class="text-caption font-medium uppercase tracking-wide text-subtle">{{ t('download.platformIos') }}</p>
                      <h2 class="text-h3 font-semibold text-ink">{{ ios?.name || appName }}</h2>
                    </div>
                  </div>
                  <span class="inline-flex items-center rounded-full px-2.5 py-1 text-caption font-medium ring-1" :class="ios?.available ? 'bg-success-soft text-success-ink ring-success-border' : 'bg-surface text-muted ring-line'">
                    {{ ios?.available ? t('download.available') : t('download.comingSoon') }}
                  </span>
                </div>
                <div class="flex flex-1 flex-col px-6 py-6">
                  <template v-if="ios">
                    <p class="text-small text-muted">{{ destinationLabel(ios) }}</p>
                    <dl class="mt-5 grid grid-cols-2 gap-4 text-small sm:grid-cols-3">
                      <div><dt class="text-subtle">{{ t('download.metaVersion') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ ios.version }}</dd></div>
                      <div><dt class="text-subtle">{{ t('download.metaReleased') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ formatReleaseDate(ios.release_date || ios.published_at) }}</dd></div>
                      <div v-if="ios.minimum_supported_version"><dt class="text-subtle">{{ t('download.metaMinimumIos') }}</dt><dd class="mt-0.5 font-semibold text-ink">{{ ios.minimum_supported_version }}</dd></div>
                    </dl>
                    <p v-if="ios.description" class="mt-4 text-body text-muted">{{ ios.description }}</p>
                  </template>
                  <p v-else class="mt-2 text-body text-muted">{{ t('download.iosUnavailableBody') }}</p>

                  <div class="mt-auto pt-6">
                    <BaseButton v-if="ios?.available" size="lg" class="w-full sm:w-auto" :icon="ios.distribution_kind === 'app_store' ? ExternalLink : ExternalLink" :loading="downloading === 'ios'" @click="startDownload(ios, 'ios')">
                      {{ ctaLabel(ios, 'ios') }}
                    </BaseButton>
                    <BaseButton v-else size="lg" variant="secondary" class="w-full sm:w-auto" disabled>
                      {{ t('download.comingSoon') }}
                    </BaseButton>
                  </div>
                </div>
              </article>
            </div>

            <!-- QR codes -->
            <div v-if="android?.qr_svg_data_uri || ios?.qr_svg_data_uri" class="mt-16" data-aos="fade-up">
              <div class="mx-auto max-w-3xl text-center">
                <span class="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-caption font-medium text-muted"><QrCode class="size-3.5" />{{ t('download.qrEyebrow') }}</span>
                <h2 class="mt-4 text-h2 font-semibold text-ink">{{ t('download.qrTitle') }}</h2>
                <p class="mt-3 text-body text-muted">{{ t('download.qrBody') }}</p>
              </div>
              <div class="mt-8 grid gap-6 sm:grid-cols-2" :class="(android?.qr_svg_data_uri && ios?.qr_svg_data_uri) ? '' : 'sm:max-w-sm sm:mx-auto'">
                <div v-if="android?.qr_svg_data_uri" class="surface flex flex-col items-center p-6 text-center">
                  <img :src="android.qr_svg_data_uri" :alt="t('download.qrAltAndroid')" class="size-40 rounded-xl border border-line bg-white p-2" loading="lazy" />
                  <p class="mt-4 font-semibold text-ink">{{ t('download.platformAndroid') }}</p>
                  <p class="mt-1 text-small text-muted">{{ t('download.qrScanAndroid') }}</p>
                </div>
                <div v-if="ios?.qr_svg_data_uri" class="surface flex flex-col items-center p-6 text-center">
                  <img :src="ios.qr_svg_data_uri" :alt="t('download.qrAltIos')" class="size-40 rounded-xl border border-line bg-white p-2" loading="lazy" />
                  <p class="mt-4 font-semibold text-ink">{{ t('download.platformIos') }}</p>
                  <p class="mt-1 text-small text-muted">{{ t('download.qrScanIos') }}</p>
                </div>
              </div>
            </div>

            <!-- Screenshots gallery (only when real/admin-configured screenshots exist) -->
            <div v-if="screenshots.length" class="mt-16" data-aos="fade-up">
              <div class="mx-auto max-w-3xl text-center">
                <h2 class="text-h2 font-semibold text-ink">{{ t('download.galleryTitle') }}</h2>
                <p class="mt-3 text-body text-muted">{{ t('download.galleryBody') }}</p>
              </div>
              <div class="mt-8 -mx-4 overflow-x-auto px-4 pb-4 md:mx-0 md:px-0">
                <div class="flex snap-x snap-mandatory gap-4 md:grid md:grid-cols-2 lg:grid-cols-3 md:overflow-visible">
                  <figure v-for="(shot, index) in screenshots" :key="shot.url + index" class="snap-center shrink-0 w-[72vw] max-w-sm md:w-auto overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
                    <img :src="shot.url" :alt="screenshotAlt(shot, index)" class="aspect-[9/16] w-full object-cover" loading="lazy" />
                  </figure>
                </div>
              </div>
            </div>

            <!-- Features -->
            <div class="mt-16" data-aos="fade-up">
              <div class="mx-auto max-w-3xl text-center">
                <h2 class="text-h2 font-semibold text-ink">{{ t('download.featuresTitle') }}</h2>
                <p class="mt-3 text-body text-muted">{{ t('download.featuresBody') }}</p>
              </div>
              <div class="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div v-for="feature in verifiedFeatures" :key="feature.title" class="surface p-5">
                  <span class="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand-ink ring-1 ring-brand-ring"><CheckCircle2 class="size-5" /></span>
                  <h3 class="mt-4 font-semibold text-ink">{{ feature.title }}</h3>
                  <p class="mt-2 text-small leading-relaxed text-muted">{{ feature.body }}</p>
                </div>
              </div>
            </div>

            <div v-if="!hasAnyAvailable" class="mt-16">
              <BaseEmptyState :icon="Smartphone" :title="t('download.noReleaseTitle')" :description="t('download.noReleaseBody')" />
            </div>
          </template>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
@keyframes float {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-8px); }
}
</style>
