<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { AndroidBrandIcon, AppleBrandIcon, Download } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useLocaleRefresh } from '@/composables/useLocaleRefresh'
import { fetchPublicAppDownloads } from '@/services/appDistributionService'
import type { PublicAppDownload, PublicAppDownloadBundle } from '@/types/appDistribution'
import { usePublicAnalytics } from '@/composables/usePublicAnalytics'

/**
 * The "Download Dukavo" block in the shared footer.
 *
 * It asks the public API once which apps are downloadable right now and renders
 * a card for each platform that has a live, valid link. A platform that is
 * unpublished, paused or misconfigured is simply absent — never a card with a
 * dead button — and when neither platform is available the whole block
 * disappears.
 *
 * Android installs a signed `.apk`; iOS opens an App Store, TestFlight or other
 * legitimate destination. A raw `.ipa` link is never offered, because an iPhone
 * cannot install an app by following one.
 */

const { t } = useI18n()
const { trackDownloadClick } = usePublicAnalytics()

const bundle = ref<PublicAppDownloadBundle | null>(null)

const android = computed(() => bundle.value?.android ?? null)
const ios = computed(() => bundle.value?.ios ?? null)
const hasAny = computed(() => Boolean(android.value?.available || ios.value?.available))

async function load(): Promise<void> {
  try {
    bundle.value = await fetchPublicAppDownloads()
  } catch {
    // A footer block is not worth an error state: if the API is unreachable the
    // section simply does not render.
    bundle.value = null
  }
}

function iosCta(entry: PublicAppDownload): string {
  switch (entry.distribution_kind) {
    case 'app_store':
      return t('marketing.footer.downloadCtaAppStore')
    case 'testflight':
      return t('marketing.footer.downloadCtaTestFlight')
    default:
      return t('marketing.footer.downloadCtaOther')
  }
}

/**
 * The footer links navigate to the same public destinations as the download
 * page. This is only an anonymous click signal: the store or signed APK ticket
 * remains the source of truth for installations.
 */
function trackFooterDownload(
  entry: PublicAppDownload | null,
  platform: 'android' | 'ios',
): void {
  if (!entry?.available) return
  trackDownloadClick({
    platform,
    stage: 'click',
    source: 'footer',
    referrer: typeof document !== 'undefined' ? document.referrer || null : null,
    destination: entry.destination_type ?? null,
    appVersion: entry.version ?? null,
    appReleaseId: entry.id,
  })
}

useLocaleRefresh(load)
onMounted(load)
</script>

<template>
  <section v-if="hasAny" class="mb-12" :aria-label="t('marketing.footer.downloadTitle')">
    <h2 class="text-h3 font-semibold text-ink">{{ t('marketing.footer.downloadTitle') }}</h2>
    <p class="mt-1 text-muted">{{ t('marketing.footer.downloadSubtitle') }}</p>

    <div class="mt-5 grid gap-4 sm:grid-cols-2">
      <!-- Android -->
      <div
        v-if="android?.available"
        class="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center"
      >
        <div class="flex items-start gap-3">
          <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
            <AndroidBrandIcon :size="22" />
          </span>
          <div class="min-w-0">
            <p class="font-semibold text-ink">{{ t('marketing.footer.downloadAndroid') }}</p>
            <p class="mt-0.5 text-small text-muted">{{ t('marketing.footer.downloadAndroidHint') }}</p>
            <p class="mt-0.5 text-caption text-subtle">
              {{ t('marketing.footer.downloadVersion', { version: android.version }) }}
            </p>
          </div>
        </div>

        <a
          :href="android.download_url ?? undefined"
          class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-800"
          rel="noopener"
          @click="trackFooterDownload(android, 'android')"
        >
          <Download class="size-4" aria-hidden="true" />
          {{ t('marketing.footer.downloadCtaAndroid') }}
        </a>
      </div>

      <!-- iOS -->
      <div
        v-if="ios?.available"
        class="flex flex-col justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center"
      >
        <div class="flex items-start gap-3">
          <span class="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand-ink">
            <AppleBrandIcon :size="22" />
          </span>
          <div class="min-w-0">
            <p class="font-semibold text-ink">{{ t('marketing.footer.downloadIos') }}</p>
            <p class="mt-0.5 text-small text-muted">{{ t('marketing.footer.downloadIosHint') }}</p>
            <p class="mt-0.5 text-caption text-subtle">
              {{ t('marketing.footer.downloadVersion', { version: ios.version }) }}
            </p>
          </div>
        </div>

        <a
          :href="ios.download_url ?? undefined"
          target="_blank"
          rel="noopener noreferrer"
          class="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-800"
          @click="trackFooterDownload(ios, 'ios')"
        >
          <Download class="size-4" aria-hidden="true" />
          {{ iosCta(ios) }}
        </a>
      </div>
    </div>

    <p v-if="ios?.available" class="mt-3 text-caption text-subtle">
      {{ t('marketing.footer.downloadIosGuidance') }}
    </p>
  </section>
</template>
