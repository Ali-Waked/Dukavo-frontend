<script setup lang="ts">
import { computed } from 'vue'
import { Check, Minus } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * Live password feedback: four bars plus a short checklist.
 *
 * Purely presentational — the form still owns the validation rules and the
 * server remains the authority. The meter reads the same value the field holds
 * and never stores it.
 */

const props = defineProps<{ password: string }>()
const { t } = useI18n()

const score = computed(() => {
  const value = props.password
  if (!value) return 0

  let result = 0
  if (value.length >= 12) result += 1
  if (/[a-z]/.test(value)) result += 1
  if (/[A-Z]/.test(value)) result += 1
  if (/\d/.test(value)) result += 1
  if (/[^A-Za-z0-9]/.test(value)) result += 1
  return Math.min(4, result)
})

const tone = computed(() => {
  if (score.value <= 1) return { key: 'weak', label: t('register.strengthWeak') }
  if (score.value === 2) return { key: 'fair', label: t('register.strengthFair') }
  if (score.value === 3) return { key: 'good', label: t('register.strengthGood') }
  return { key: 'strong', label: t('register.strengthStrong') }
})

const checks = computed(() => [
  { label: t('register.passwordMinLength', { min: 12 }), met: props.password.length >= 12 },
  { label: t('register.passwordMixedCase'), met: /[a-z]/.test(props.password) && /[A-Z]/.test(props.password) },
  { label: t('register.passwordNumber'), met: /\d/.test(props.password) },
  { label: t('register.passwordSymbol'), met: /[^A-Za-z0-9]/.test(props.password) },
])
</script>

<template>
  <div v-if="password" class="space-y-2" aria-live="polite">
    <div class="flex items-center justify-between gap-3">
      <span class="text-caption text-muted">{{ t('register.passwordStrength') }}</span>
      <span class="text-caption font-semibold" :class="`strength-${tone.key}`">{{ tone.label }}</span>
    </div>

    <div class="flex gap-1.5" aria-hidden="true">
      <span
        v-for="segment in 4"
        :key="segment"
        class="h-1.5 flex-1 rounded-full transition-colors duration-200"
        :class="segment <= score ? `strength-fill-${tone.key}` : 'bg-surface-3'"
      />
    </div>

    <ul class="flex flex-wrap gap-x-4 gap-y-1">
      <li
        v-for="check in checks"
        :key="check.label"
        class="flex items-center gap-1 text-caption"
        :class="check.met ? 'text-success-ink' : 'text-subtle'"
      >
        <Check v-if="check.met" class="size-3.5" :stroke-width="3" aria-hidden="true" />
        <Minus v-else class="size-3" aria-hidden="true" />
        {{ check.label }}
      </li>
    </ul>
  </div>
</template>

<style scoped>
.strength-weak {
  color: var(--danger-ink);
}
.strength-fill-weak {
  background: var(--danger-ink);
}
.strength-fair {
  color: var(--warning-ink);
}
.strength-fill-fair {
  background: var(--warning-ink);
}
.strength-good {
  color: var(--brand-ink);
}
.strength-fill-good {
  background: var(--brand-600);
}
.strength-strong {
  color: var(--success-ink);
}
.strength-fill-strong {
  background: var(--success-ink);
}
</style>
