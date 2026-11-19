<script setup lang="ts">
import { onMounted } from 'vue'
import AOS from 'aos'
import 'aos/dist/aos.css'
import { useI18n } from '@/i18n'
import { useSeo } from '@/composables/useSeo'
import CtaSection from '@/components/marketing/CtaSection.vue'
import HowHero from '@/components/marketing/how/HowHero.vue'
import HowJourney from '@/components/marketing/how/HowJourney.vue'
import HowSetup from '@/components/marketing/how/HowSetup.vue'
import HowTrust from '@/components/marketing/how/HowTrust.vue'

/**
 * How Dukavo works.
 *
 * The page is a composition root: the hero states the promise, the journey
 * explains the six moves of the operating loop, setup describes onboarding,
 * trust explains how access is granted, and the shared CTA closes. Each section
 * owns its own markup and motion, so this file stays a table of contents.
 *
 * SEO still uses the honest page title from the catalogue, and AOS is still
 * initialised here — child sections only declare their `data-aos` attributes.
 */
const { t } = useI18n()
const { set: setSeo } = useSeo()

onMounted(() => {
  setSeo({
    title: t('marketing.how.title'),
    description: t('marketing.how.heroBody'),
    type: 'website',
  })
  AOS.init({ duration: 600, easing: 'ease-out-quart', once: true, offset: 120 })
})
</script>

<template>
  <div>
    <HowHero />
    <HowJourney />
    <HowSetup />
    <HowTrust />
    <div class="pt-16 md:pt-24">
      <CtaSection
        :title="t('marketing.how.ctaTitle')"
        :body="t('marketing.how.ctaBody')"
        :secondary-label="t('marketing.how.ctaSecondary')"
        secondary-to="/features"
      />
    </div>
  </div>
</template>
