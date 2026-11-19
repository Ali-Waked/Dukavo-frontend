<script setup lang="ts">
import { RouterLink, RouterView } from 'vue-router'
import { Moon, Sun } from '@/components/icons'
import { useI18n } from '@/i18n'
import { useTheme } from '@/composables/useTheme'
import { useAuthPageHeader } from '@/composables/useAuthPageHeader'
import AppLogo from '@/components/ui/AppLogo.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import AuthBrandPanel from '@/components/auth/AuthBrandPanel.vue'

/**
 * The one chrome for every authentication surface.
 *
 * Desktop is a two-column split: the form sits in a readable 480px column and
 * the brand panel occupies the inline-end side, so the grid flips with the
 * document direction. Below 1024px the split collapses to a single full-width
 * column: no floating card, a sticky slim top bar, content starting near the
 * top and comfortable 20–24px gutters.
 *
 * Pages own only their form. Logo, language, theme, background, page header and
 * footer links live here and are never re-implemented per route.
 */

const { t } = useI18n()
const { effectiveTheme, store: ui } = useTheme()
const { header } = useAuthPageHeader()
</script>

<template>
  <div class="relative min-h-dvh bg-canvas">
    <div class="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <!-- Form column -->
      <section class="relative flex min-h-dvh flex-col">
        <header
          class="auth-header sticky inset-x-0 top-0 z-40 flex h-16 items-center justify-between gap-3 border-b border-line bg-surface/85 px-5 backdrop-blur-xl sm:px-6 lg:static lg:h-auto lg:border-0 lg:bg-transparent lg:px-10 lg:py-6 lg:backdrop-blur-none xl:px-14"
        >
          <RouterLink
            to="/"
            class="inline-flex min-h-11 items-center rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            :aria-label="t('app.name')"
          >
            <AppLogo variant="full" :height="40" class-name="h-10 w-auto max-w-[10rem]" />
          </RouterLink>

          <div class="flex items-center gap-2">
            <LanguageSwitcher />
            <button
              type="button"
              class="grid size-11 place-items-center rounded-xl border border-line bg-surface text-muted transition hover:bg-surface-2 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              :title="t('theme.toggle')"
              :aria-label="t('theme.toggle')"
              :aria-pressed="effectiveTheme === 'dark'"
              @click="ui.toggleTheme()"
            >
              <Sun v-if="effectiveTheme === 'dark'" class="size-5" aria-hidden="true" />
              <Moon v-else class="size-5" aria-hidden="true" />
            </button>
          </div>
        </header>

        <main
          id="main-content"
          class="relative flex flex-1 flex-col px-5 pb-8 pt-6 sm:px-6 lg:justify-center lg:px-10 lg:pb-10 lg:pt-8 xl:px-14"
        >
          <div class="mx-auto w-full max-w-[30rem]">
            <header v-if="header.title" class="mb-6 lg:mb-8">
              <p v-if="header.eyebrow" class="auth-eyebrow text-caption font-bold tracking-[0.12em] text-brand-ink">
                {{ header.eyebrow }}
              </p>
              <h1 class="mt-2 text-[length:var(--auth-text-title)] font-bold leading-tight tracking-tight text-ink xl:text-[length:var(--auth-text-title-lg)]">
                {{ header.title }}
              </h1>
              <p v-if="header.subtitle" class="mt-2.5 text-base leading-6 text-muted">
                {{ header.subtitle }}
              </p>
            </header>

            <RouterView />
          </div>
        </main>

        <footer class="px-5 pb-6 pt-2 sm:px-6 lg:px-10 xl:px-14">
          <nav :aria-label="t('auth.layout.footerLinks')">
            <ul class="flex flex-wrap items-center gap-x-5 gap-y-2 text-caption text-muted">
              <li><RouterLink to="/terms" class="rounded transition hover:text-brand-ink hover:underline">{{ t('auth.layout.terms') }}</RouterLink></li>
              <li><RouterLink to="/privacy" class="rounded transition hover:text-brand-ink hover:underline">{{ t('auth.layout.privacy') }}</RouterLink></li>
              <li><RouterLink to="/help" class="rounded transition hover:text-brand-ink hover:underline">{{ t('auth.layout.help') }}</RouterLink></li>
            </ul>
          </nav>
          <p class="mt-2 text-caption text-subtle">© {{ new Date().getFullYear() }} {{ t('app.name') }}</p>
        </footer>
      </section>

      <!-- Brand column: second in source order = inline-end in both scripts. -->
      <aside class="relative hidden border-s border-white/10 lg:block">
        <AuthBrandPanel />
      </aside>
    </div>
  </div>
</template>

<style scoped>
.auth-eyebrow[dir='rtl'],
[dir='rtl'] .auth-eyebrow {
  letter-spacing: normal;
}

/* Auth header controls must stay comfortably tappable on touch devices. */
.auth-header :deep([aria-haspopup='listbox']) {
  min-block-size: 2.75rem;
  min-inline-size: 2.75rem;
  border-radius: 0.75rem;
}
</style>
