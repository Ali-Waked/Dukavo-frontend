<script setup lang="ts">
import { computed, ref } from 'vue'
import { ThumbsDown, ThumbsUp } from '@/components/icons'
import { useI18n } from '@/i18n'
import { submitHelpFeedback, submitPublicHelpFeedback } from '@/services/helpService'
import type { HelpFeedbackPayload } from '@/types/help'

/**
 * The "was this helpful?" answer on an article.
 *
 * A vote is one bit plus an optional comment — enough to tell the platform
 * which guides confuse readers without turning the page into a survey. The
 * server answers 2xx whether the vote was new or already recorded (it
 * deduplicates per account when signed in, per salted IP fingerprint when
 * anonymous), so the widget only ever reports that the answer was received.
 *
 * The answered state is remembered locally per article so a returning reader
 * is not asked the same question twice; the server's own deduplication
 * remains the real guarantee.
 */

const props = withDefaults(
  defineProps<{
    /** Canonical slug of the article being read. */
    slug: string
    /** Which half of the reader API receives the answer. */
    authenticated?: boolean
  }>(),
  {
    authenticated: false,
  },
)

const { t } = useI18n()

const ANSWERED_PREFIX = 'dukavo.help-feedback.'

const answered = ref(hasLocalAnswer(props.slug))
const choice = ref<boolean | null>(answered.value ? readLocalAnswer(props.slug) : null)
const comment = ref('')
const submitting = ref(false)
const done = ref(answered.value)

async function vote(helpful: boolean): Promise<void> {
  choice.value = helpful
  done.value = false
}

async function send(): Promise<void> {
  if (choice.value === null || submitting.value) return

  const payload: HelpFeedbackPayload = {
    helpful: choice.value,
    comment: comment.value.trim() === '' ? null : comment.value.trim(),
  }

  submitting.value = true
  try {
    const send = props.authenticated
      ? submitHelpFeedback(props.slug, payload)
      : submitPublicHelpFeedback(props.slug, payload)
    await send

    rememberLocalAnswer(props.slug, choice.value)
    done.value = true
  } catch {
    // A failed send leaves the question open; the reader can try again.
    done.value = false
  } finally {
    submitting.value = false
  }
}

const state = computed<'asking' | 'commenting' | 'sending' | 'done'>(() => {
  if (done.value) return 'done'
  if (submitting.value) return 'sending'
  if (choice.value !== null) return 'commenting'
  return 'asking'
})

function hasLocalAnswer(slug: string): boolean {
  if (typeof localStorage === 'undefined') return false
  return localStorage.getItem(ANSWERED_PREFIX + slug) !== null
}

function readLocalAnswer(slug: string): boolean | null {
  if (typeof localStorage === 'undefined') return null
  const stored = localStorage.getItem(ANSWERED_PREFIX + slug)
  return stored === null ? null : stored === 'helpful'
}

function rememberLocalAnswer(slug: string, helpful: boolean): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(ANSWERED_PREFIX + slug, helpful ? 'helpful' : 'unhelpful')
  } catch {
    // Private browsing refuses storage; the widget simply forgets.
  }
}
</script>

<template>
  <section
    class="rounded-2xl border border-line bg-surface-2 p-6"
    :aria-label="t('help.feedbackQuestion')"
  >
    <template v-if="state === 'done'">
      <div class="flex items-center gap-2 text-small font-medium text-ink">
        <component
          :is="choice === false ? ThumbsDown : ThumbsUp"
          class="size-4 text-brand-ink"
          aria-hidden="true"
        />
        {{ choice === false ? t('help.feedbackNotedNo') : t('help.feedbackNotedYes') }}
      </div>
      <p class="mt-1.5 text-small text-muted">{{ t('help.feedbackThanks') }}</p>
    </template>

    <template v-else>
      <p class="text-small font-semibold text-ink">{{ t('help.feedbackQuestion') }}</p>

      <div class="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-small font-medium transition"
          :class="
            choice === true
              ? 'border-brand-700 bg-brand-soft text-brand-ink'
              : 'border-line bg-surface text-muted hover:text-ink'
          "
          :aria-pressed="choice === true"
          :disabled="submitting"
          @click="vote(true)"
        >
          <ThumbsUp class="size-4" aria-hidden="true" />
          {{ t('help.feedbackYes') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-small font-medium transition"
          :class="
            choice === false
              ? 'border-brand-700 bg-brand-soft text-brand-ink'
              : 'border-line bg-surface text-muted hover:text-ink'
          "
          :aria-pressed="choice === false"
          :disabled="submitting"
          @click="vote(false)"
        >
          <ThumbsDown class="size-4" aria-hidden="true" />
          {{ t('help.feedbackNo') }}
        </button>
      </div>

      <form v-if="state === 'commenting' || state === 'sending'" class="mt-4" @submit.prevent="send">
        <label class="block text-small text-muted" :for="`help-feedback-${slug}`">
          {{ t('help.feedbackCommentLabel') }}
        </label>
        <textarea
          :id="`help-feedback-${slug}`"
          v-model="comment"
          rows="3"
          maxlength="1000"
          class="mt-2 w-full rounded-xl border border-line bg-surface px-3.5 py-2.5 text-small text-ink transition placeholder:text-subtle focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-soft"
          :placeholder="t('help.feedbackCommentPlaceholder')"
        />
        <div class="mt-3 flex items-center justify-between gap-3">
          <p class="text-small text-subtle">{{ t('help.feedbackPrivacy') }}</p>
          <button
            type="submit"
            class="rounded-lg bg-brand-700 px-4 py-2 text-small font-medium text-white transition hover:bg-brand-800 disabled:opacity-60"
            :disabled="submitting"
          >
            {{ state === 'sending' ? t('state.loading') : t('help.feedbackSubmit') }}
          </button>
        </div>
      </form>
    </template>
  </section>
</template>
