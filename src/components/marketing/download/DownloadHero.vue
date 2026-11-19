<script setup lang="ts">
import { CheckCircle2, Download, ShieldCheck, Smartphone } from '@/components/icons'
import { useI18n } from '@/i18n'
import BaseButton from '@/components/ui/BaseButton.vue'
import AppLogo from '@/components/ui/AppLogo.vue'
import type { PublicAppRelease } from '@/types/appDistribution'
import { formatBytes, formatDate } from '@/utils/format'

/**
 * Device-led hero for the Android download.
 *
 * The phone frame is a label, not a mock interface: it shows the brand mark and
 * the real release metadata the API returned (version, platform, size, date).
 * The download button keeps the page's own tracking flow — the hero only emits
 * the intent, so the existing pause and fallback behaviour stays in one place.
 */
const props = defineProps<{
  release: PublicAppRelease | null
  canDownload: boolean
  downloading: boolean
  loading?: boolean
}>()

const emit = defineEmits<{ download: [] }>()

const { t } = useI18n()

const releasedOn = () =>
  props.release?.release_date ?? props.release?.published_at ?? null
</script>

<template>
  <section class="relative overflow-hidden border-b border-line/70">
    <div class="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div
        class="absolute inset-x-0 top-0 h-[32rem] bg-gradient-to-b from-brand-100/50 to-transparent dark:from-brand-700/15"
      />
      <div class="absolute -end-24 top-20 size-72 rounded-full bg-accent-400/10 blur-3xl" />
    </div>

    <div class="mx-auto max-w-7xl px-4 pt-14 pb-16 sm:px-6 md:pt-20 md:pb-20 lg:px-8 lg:pt-24">
      <div class="grid items-center gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] lg:gap-16">
        <div class="min-w-0 text-start">
          <span
            class="inline-flex items-center gap-2 rounded-full border border-line bg-surface/80 px-3 py-1 text-caption font-medium text-muted shadow-xs backdrop-blur"
            data-aos="fade-up"
          >
            <Smartphone class="size-3.5 text-brand-ink" aria-hidden="true" />
            {{ t('download.eyebrow') }}
          </span>

          <h1
            class="mt-6 text-[clamp(2rem,1.65rem+2.4vw,3.75rem)] leading-[1.06] font-semibold tracking-[-0.03em] text-ink"
            data-aos="fade-up"
            data-aos-delay="60"
          >
            {{ t('download.title') }}
          </h1>

          <p
            class="mt-6 max-w-xl text-[clamp(1rem,0.96rem+0.3vw,1.1875rem)] leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="120"
          >
            {{ t('download.description') }}
          </p>

          <div class="mt-8 flex flex-wrap items-center gap-3" data-aos="fade-up" data-aos-delay="180">
            <BaseButton
              v-if="canDownload"
              size="lg"
              :icon="Download"
              :loading="downloading"
              @click="emit('download')"
            >
              {{ t('download.cta') }}
            </BaseButton>
            <BaseButton v-else-if="release" size="lg" :icon="Download" disabled>
              {{ t('download.ctaPaused') }}
            </BaseButton>

            <BaseButton v-if="release" size="lg" variant="secondary" to="#install">
              {{ t('download.hero.installCta') }}
            </BaseButton>
          </div>

          <p
            class="mt-6 flex items-start gap-2 text-small leading-relaxed text-muted"
            data-aos="fade-up"
            data-aos-delay="220"
          >
            <ShieldCheck class="mt-0.5 size-4 shrink-0 text-brand-ink" aria-hidden="true" />
            {{ t('download.heroNote') }}
          </p>
        </div>

        <div class="min-w-0" data-aos="fade-up" data-aos-delay="140">
          <div class="relative mx-auto w-full max-w-[20rem]">
            <div
              class="pointer-events-none absolute -inset-6 rounded-[2.5rem] bg-gradient-to-br from-brand-100/60 via-transparent to-accent-400/10 blur-2xl"
              aria-hidden="true"
            />

            <div class="relative rounded-[2rem] border border-line bg-surface p-3 shadow-xl">
              <div class="rounded-[1.4rem] border border-line bg-canvas p-4">
                <div class="mx-auto mb-4 h-1.5 w-14 rounded-full bg-line" aria-hidden="true" />

                <div
                  class="rounded-2xl bg-gradient-to-br from-brand-700 to-brand-800 px-5 py-7 text-center"
                >
                  <span class="mx-auto grid size-16 place-items-center rounded-2xl bg-white/10">
                    <AppLogo variant="icon" :height="42" alt="" />
                  </span>
                  <p class="mt-3 text-small font-semibold text-white">Dukavo</p>
                  <p class="mt-0.5 text-caption text-white/70">
                    {{ t('download.hero.deviceLabel') }}
                  </p>
                </div>

                <dl v-if="release" class="mt-4 space-y-2.5 text-start">
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-caption text-subtle">{{ t('download.metaVersion') }}</dt>
                    <dd class="metric text-caption font-semibold text-ink">
                      {{ release.version_name }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-caption text-subtle">{{ t('download.metaPlatform') }}</dt>
                    <dd class="text-caption font-semibold text-ink">{{ release.platform_label }}</dd>
                  </div>
                  <div v-if="release.file_size_bytes" class="flex items-center justify-between gap-3">
                    <dt class="text-caption text-subtle">{{ t('download.metaSize') }}</dt>
                    <dd class="metric text-caption font-semibold text-ink">
                      {{ formatBytes(release.file_size_bytes) }}
                    </dd>
                  </div>
                  <div class="flex items-center justify-between gap-3">
                    <dt class="text-caption text-subtle">{{ t('download.metaReleased') }}</dt>
                    <dd class="text-caption font-semibold text-ink">
                      {{ releasedOn() ? formatDate(releasedOn()!) : '—' }}
                    </dd>
                  </div>
                </dl>

                <div
                  v-else
                  class="mt-4 grid min-h-24 place-items-center rounded-xl border border-dashed border-line bg-surface px-3 py-5 text-center"
                >
                  <p class="text-caption text-muted">
                    {{ loading ? t('state.loading') : t('download.noReleaseTitle') }}
                  </p>
                </div>

                <span
                  class="mt-4 flex items-center justify-center gap-1.5 rounded-full border border-success-border bg-success-soft px-3 py-1 text-caption font-medium text-success-ink"
                >
                  <CheckCircle2 class="size-3.5 shrink-0" aria-hidden="true" />
                  {{ t('download.secureBadge') }}
                </span>
              </div>
            </div>

            <p class="mt-6 text-center text-caption leading-relaxed text-subtle">
              {{ t('download.hero.visualCaption') }}
            </p>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>
