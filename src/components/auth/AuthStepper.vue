<script setup lang="ts">
import { computed } from 'vue'
import { Check } from '@/components/icons'
import { useI18n } from '@/i18n'

/**
 * One stepper, two densities.
 *
 * On small screens it collapses to "Step 2 of 4 · Business" plus a thin bar;
 * on desktop it becomes a horizontal rail with numbered steps and check marks.
 * Completed steps are buttons, future steps are not — there is no way to skip
 * validation by clicking ahead.
 */

const props = defineProps<{
  steps: Array<{ label: string }>
  current: number
}>()

const emit = defineEmits<{ navigate: [step: number] }>()

const { t } = useI18n()

const total = computed(() => props.steps.length)
const progress = computed(() =>
  total.value <= 1 ? 100 : ((props.current - 1) / (total.value - 1)) * 100,
)
const currentLabel = computed(() => props.steps[props.current - 1]?.label ?? '')
</script>

<template>
  <div>
    <!-- Compact mobile form -->
    <div class="lg:hidden">
      <div class="flex items-baseline justify-between gap-3">
        <p class="text-sm font-semibold text-ink" aria-live="polite">
          {{ t('auth.stepper.current', { current, total, label: currentLabel }) }}
        </p>
        <span class="text-caption font-semibold text-brand-ink">{{ Math.round(progress) }}%</span>
      </div>
      <div class="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden="true">
        <span
          class="block h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out"
          :style="{ width: `${progress}%` }"
        />
      </div>
    </div>

    <!-- Horizontal desktop rail -->
    <nav class="hidden lg:block" :aria-label="t('auth.stepper.label')">
      <ol class="flex items-center">
        <li v-for="(step, index) in steps" :key="`${index}-${step.label}`" class="flex min-w-0 items-center" :class="index < steps.length - 1 ? 'flex-1' : ''">
          <button
            type="button"
            class="group flex min-w-0 items-center gap-2.5 rounded-xl px-1.5 py-1 text-start transition"
            :class="index + 1 < current ? 'cursor-pointer' : 'cursor-default'"
            :disabled="index + 1 >= current"
            :aria-current="index + 1 === current ? 'step' : undefined"
            @click="emit('navigate', index + 1)"
          >
            <span
              class="grid size-10 shrink-0 place-items-center rounded-full border text-sm font-semibold transition"
              :class="[
                index + 1 === current
                  ? 'border-brand-700 bg-brand-700 text-on-brand shadow-[0_0_0_4px_var(--brand-ring)]'
                  : index + 1 < current
                    ? 'border-brand-500 bg-brand-soft text-brand-ink group-hover:border-brand-700'
                    : 'border-line bg-surface text-muted',
              ]"
            >
              <Check v-if="index + 1 < current" class="size-4" :stroke-width="3" aria-hidden="true" />
              <span v-else>{{ index + 1 }}</span>
            </span>
            <span
              class="truncate text-sm font-medium"
              :class="index + 1 === current ? 'text-ink' : index + 1 < current ? 'text-brand-ink' : 'text-subtle'"
            >
              {{ step.label }}
            </span>
          </button>

          <span
            v-if="index < steps.length - 1"
            class="mx-3 h-0.5 min-w-4 flex-1 overflow-hidden rounded-full bg-surface-3"
            aria-hidden="true"
          >
            <span
              class="block h-full rounded-full bg-brand-600 transition-[width] duration-300 ease-out"
              :style="{ width: index + 1 < current ? '100%' : '0%' }"
            />
          </span>
        </li>
      </ol>
    </nav>
  </div>
</template>
