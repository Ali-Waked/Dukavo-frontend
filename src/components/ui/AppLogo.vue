<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from '@/i18n'
import { useTheme } from '@/composables/useTheme'
import logoIcon from '@/assets/logo/logo-icon.png'
import logoFullEnLight from '@/assets/logo/logo-full-en-light.png'
import logoFullEnDark from '@/assets/logo/logo-full-en-dark.png'
import logoFullArLight from '@/assets/logo/logo-full-ar-light.png'
import logoFullArDark from '@/assets/logo/logo-full-ar-dark.png'

interface Props {
  variant: 'full' | 'icon'
  height?: number | string
  className?: string
  alt?: string
  /** Above-the-fold brand chrome should not wait for lazy loading. */
  eager?: boolean
}

const props = withDefaults(defineProps<Props>(), {
  height: 36,
  className: '',
  alt: 'Dukavo',
  eager: false,
})

/**
 * One place for the brand artwork.
 *
 * The full wordmark ships in four language/theme combinations. Both `locale`
 * and `effectiveTheme` are reactive, so the image swaps automatically when the
 * visitor changes language or toggles light/dark mode.
 */
const FULL_LOGOS = {
  en: {
    light: logoFullEnLight,
    dark: logoFullEnDark,
  },
  ar: {
    light: logoFullArLight,
    dark: logoFullArDark,
  },
} as const

const { locale } = useI18n()
const { effectiveTheme } = useTheme()

const source = computed(() => {
  if (props.variant === 'icon') {
    return logoIcon
  }

  const language = locale.value === 'ar' ? 'ar' : 'en'
  const theme = effectiveTheme.value === 'dark' ? 'dark' : 'light'

  return FULL_LOGOS[language][theme]
})
</script>

<template>
  <img
    :src="source"
    :alt="alt"
    :height="height"
    :class="className"
    :loading="eager ? 'eager' : 'lazy'"
  />
</template>
