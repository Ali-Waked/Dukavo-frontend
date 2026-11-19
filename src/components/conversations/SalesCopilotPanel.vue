<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  AlertTriangle,
  Check,
  Info,
  RefreshCw,
  Send,
  ShoppingCart,
  Sparkles,
  Users,
} from '@/components/icons'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseModal from '@/components/ui/BaseModal.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTextarea from '@/components/ui/BaseTextarea.vue'
import { useI18n } from '@/i18n'
import { applySalesProposal, submitSalesProposal, suggestSalesCopilot } from '@/services/aiService'
import type { AiSalesAlternative, AiSalesCopilotSuggestion } from '@/types/ai'
import type { Cart } from '@/types/cart'
import { aiErrorMessage } from '@/utils/ai'
import { formatCurrency, formatDateTime } from '@/utils/format'

/**
 * The sales copilot's review surface.
 *
 * It prepares a reply and, at most, a draft basket. Everything shown here is a
 * suggestion: using the reply only fills the composer, and the draft order is
 * never an order until a person builds and confirms it. The panel also shows
 * the server's warnings, unverified references and handoff advice instead of
 * hiding uncertainty behind confident prose.
 */

const props = withDefaults(
  defineProps<{
    open: boolean
    conversationId: number | null
    /** Whether the viewer may assign the conversation to a person. */
    canAssign?: boolean
    /** Whether the viewer may open the order builder. */
    canBuildOrder?: boolean
    /** False while the reply window or conversation status blocks a text reply. */
    canUseReply?: boolean
    /** Whether the viewer may write a reviewed suggestion into the cart. */
    canApply?: boolean
    /** Whether the viewer may submit the draft for the configured decision. */
    canSubmitProposal?: boolean
  }>(),
  {
    canAssign: false,
    canBuildOrder: false,
    canUseReply: true,
    canApply: false,
    canSubmitProposal: false,
  },
)

const emit = defineEmits<{
  close: []
  useReply: [value: string]
  handoff: []
  buildOrder: []
  applied: [cart: Cart]
  submitted: [cart: Cart]
}>()

const { t, tDynamic } = useI18n()

const instruction = ref('')
const loading = ref(false)
const error = ref<string | null>(null)
const result = ref<AiSalesCopilotSuggestion | null>(null)
const editedReply = ref('')

/** The cart produced by applying the reviewed suggestion, if any. */
const appliedCart = ref<Cart | null>(null)
const applying = ref(false)
const submitting = ref(false)
const actionError = ref<string | null>(null)

/** The substitute a reviewer picked for an unavailable line, keyed by variant id. */
const chosenAlternatives = ref<Record<number, AiSalesAlternative>>({})

const confirmationMode = computed(
  () => appliedCart.value?.confirmation_mode ?? result.value?.agent?.order_confirmation_mode ?? 'merchant_approval',
)

const draftItems = computed(() => result.value?.draft_order?.items ?? [])

/** Lines the catalogue cannot fill and the reviewer has not substituted yet. */
const unresolvedLines = computed(() =>
  draftItems.value.filter(
    (item) => item.sufficient_stock === false && !chosenAlternatives.value[item.variant_id],
  ),
)

const canApplyNow = computed(
  () =>
    props.canApply &&
    result.value?.draft_order !== null &&
    draftItems.value.length > 0 &&
    unresolvedLines.value.length === 0 &&
    appliedCart.value === null &&
    !applying.value &&
    !submitting.value,
)

/** A draft already on the conversation can be submitted without re-applying. */
const submitVersion = computed<number | null>(() => {
  if (appliedCart.value) return appliedCart.value.version

  const active = result.value?.active_cart

  return active && active.is_open && active.status === 'draft' ? active.version : null
})

const canSubmitNow = computed(
  () => props.canSubmitProposal && submitVersion.value !== null && !applying.value && !submitting.value,
)

const submitted = computed(() => appliedCart.value?.status === 'pending_approval' || appliedCart.value?.status === 'pending_confirmation')

const intentTone = computed(() => {
  switch (result.value?.intent) {
    case 'complaint':
      return 'danger'
    case 'order_request':
      return 'success'
    case 'product_inquiry':
    case 'availability':
      return 'brand'
    default:
      return 'neutral'
  }
})

const canSubmitReply = computed(
  () => props.canUseReply && editedReply.value.trim() !== '' && !loading.value,
)

const warningItems = computed(() => {
  const current = result.value
  if (!current) return []

  if (current.warning_codes.length === current.warnings.length) {
    return current.warning_codes
      .filter((code) => code !== 'ignored_references')
      .map((code) => ({ code, text: tDynamic('ai.copilot.warning', code) }))
  }

  return current.warnings.map((text, index) => ({ code: `raw-${index}`, text }))
})

watch(
  () => props.open,
  (open) => {
    if (!open) return

    instruction.value = ''
    loading.value = false
    error.value = null
    result.value = null
    editedReply.value = ''
    appliedCart.value = null
    applying.value = false
    submitting.value = false
    actionError.value = null
    chosenAlternatives.value = {}
  },
)

async function generate(): Promise<void> {
  if (props.conversationId === null || loading.value) return

  loading.value = true
  error.value = null
  actionError.value = null
  appliedCart.value = null
  chosenAlternatives.value = {}

  try {
    result.value = await suggestSalesCopilot(props.conversationId, instruction.value)
    editedReply.value = result.value.suggested_reply
  } catch (caught) {
    result.value = null
    editedReply.value = ''
    error.value = aiErrorMessage(caught, t)
  } finally {
    loading.value = false
  }
}

function chooseAlternative(originalVariantId: number, alternative: AiSalesAlternative): void {
  chosenAlternatives.value = {
    ...chosenAlternatives.value,
    [originalVariantId]: alternative,
  }
}

function clearAlternative(originalVariantId: number): void {
  const next = { ...chosenAlternatives.value }
  delete next[originalVariantId]
  chosenAlternatives.value = next
}

/**
 * The reviewed lines, with a substitute swapped in wherever the reviewer picked
 * one. Only references and quantities travel; the server prices them again.
 */
function proposalItems(): Array<{ product_id: number; variant_id: number; quantity: number }> {
  return draftItems.value.map((item) => {
    const substitute = chosenAlternatives.value[item.variant_id]

    return substitute
      ? { product_id: substitute.product_id, variant_id: substitute.variant_id, quantity: item.quantity }
      : { product_id: item.product_id, variant_id: item.variant_id, quantity: item.quantity }
  })
}

async function applyToCart(): Promise<void> {
  if (!canApplyNow.value || props.conversationId === null) return

  applying.value = true
  actionError.value = null

  try {
    const cart = await applySalesProposal(props.conversationId, {
      items: proposalItems(),
      version: result.value?.active_cart?.is_open ? result.value.active_cart.version : undefined,
    })

    appliedCart.value = cart
    emit('applied', cart)
  } catch (caught) {
    actionError.value = aiErrorMessage(caught, t)
  } finally {
    applying.value = false
  }
}

async function submitForDecision(): Promise<void> {
  if (!canSubmitNow.value || props.conversationId === null || submitVersion.value === null) return

  submitting.value = true
  actionError.value = null

  try {
    const cart = await submitSalesProposal(props.conversationId, {
      version: submitVersion.value,
      notify: confirmationMode.value === 'customer_confirmation',
    })

    appliedCart.value = cart
    emit('submitted', cart)
  } catch (caught) {
    actionError.value = aiErrorMessage(caught, t)
  } finally {
    submitting.value = false
  }
}

function useReply(): void {
  const value = editedReply.value.trim()
  if (value === '') return

  emit('useReply', value)
}

function stockLabel(sufficient: boolean | null): string {
  if (sufficient === null) return t('ai.copilot.stockUnknown')
  return sufficient ? t('ai.copilot.inStock') : t('ai.copilot.lowStock')
}

function stockTone(sufficient: boolean | null): 'success' | 'warning' | 'neutral' {
  if (sufficient === null) return 'neutral'
  return sufficient ? 'success' : 'warning'
}

function issueLabel(code: string): string {
  return tDynamic('ai.copilot.issue', code)
}

function handoffReason(value: AiSalesCopilotSuggestion): string {
  if (value.handoff_code && value.handoff_code !== 'model') {
    return tDynamic('ai.copilot.handoff', value.handoff_code)
  }

  return value.handoff_reason || t('ai.copilot.handoffDefault')
}
</script>

<template>
  <BaseModal
    :open="open"
    size="lg"
    :title="t('ai.copilot.title')"
    :description="t('ai.copilot.description')"
    @close="emit('close')"
  >
    <div class="space-y-5">
      <BaseAlert tone="info">
        {{ t('ai.copilot.disclaimer') }}
      </BaseAlert>

      <!-- Idle -->
      <div v-if="!result && !loading" class="space-y-3">
        <BaseTextarea
          v-model="instruction"
          :label="t('ai.copilot.instructionLabel')"
          :placeholder="t('ai.copilot.instructionPlaceholder')"
          :rows="3"
          :maxlength="1500"
        />
        <BaseButton
          :icon="Sparkles"
          :disabled="conversationId === null"
          @click="generate"
        >
          {{ t('ai.copilot.generate') }}
        </BaseButton>
      </div>

      <!-- Loading -->
      <div v-else-if="loading" class="space-y-3" aria-hidden="true">
        <BaseSkeleton height="h-4" block />
        <BaseSkeleton class="w-5/6" height="h-4" block />
        <BaseSkeleton height="h-24" block />
        <p class="text-small text-muted">{{ t('ai.copilot.loading') }}</p>
      </div>

      <!-- Error -->
      <BaseAlert v-else-if="error" tone="danger" dismissible @dismiss="error = null">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <span>{{ error }}</span>
          <BaseButton size="sm" variant="secondary" :icon="RefreshCw" @click="generate">
            {{ t('action.retry') }}
          </BaseButton>
        </div>
      </BaseAlert>

      <!-- Result -->
      <template v-else-if="result">
        <section>
          <div class="flex flex-wrap items-center gap-1.5">
            <BaseBadge :tone="intentTone" size="sm">
              <Sparkles class="size-3" aria-hidden="true" />
              {{ tDynamic('ai.copilot.intent', result.intent) }}
            </BaseBadge>
            <BaseBadge tone="neutral" size="sm">
              {{ tDynamic('ai.copilot.language', result.detected_language) }}
            </BaseBadge>
            <BaseBadge tone="neutral" size="sm">
              {{ tDynamic('ai.tone', result.tone) }}
            </BaseBadge>
            <BaseBadge v-if="result.needs_human" tone="warning" size="sm">
              {{ t('ai.summary.needsReply') }}
            </BaseBadge>
          </div>
          <p class="mt-2 text-body leading-relaxed text-ink">{{ result.summary }}</p>
        </section>

        <BaseAlert
          v-if="result.needs_human"
          tone="warning"
          :title="t('ai.copilot.handoffTitle')"
        >
          <p>{{ handoffReason(result) }}</p>
          <BaseButton
            v-if="canAssign"
            size="sm"
            variant="secondary"
            :icon="Users"
            class="mt-2"
            @click="emit('handoff')"
          >
            {{ t('ai.copilot.handoffAction') }}
          </BaseButton>
        </BaseAlert>

        <section v-if="result.suggested_reply.trim() !== ''">
          <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('ai.copilot.reply') }}
          </h3>
          <BaseTextarea
            v-model="editedReply"
            class="mt-2"
            :rows="6"
            :hint="t('ai.copilot.replyHint')"
          />
        </section>

        <section v-if="result.missing_information.length > 0">
          <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('ai.copilot.missing') }}
          </h3>
          <ul class="mt-2 space-y-1.5">
            <li
              v-for="(item, index) in result.missing_information"
              :key="index"
              class="flex items-start gap-2 text-sm text-ink"
            >
              <Check class="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden="true" />
              <span>{{ item }}</span>
            </li>
          </ul>
        </section>

        <section>
          <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('ai.copilot.products') }}
          </h3>
          <p v-if="result.products.length === 0" class="mt-2 text-sm text-muted">
            {{ t('ai.copilot.noProducts') }}
          </p>
          <ul v-else class="mt-2 grid gap-2 sm:grid-cols-2">
            <li
              v-for="product in result.products"
              :key="product.variant_id"
              class="rounded-lg border border-line bg-surface-2 p-3"
            >
              <div class="flex items-start justify-between gap-2">
                <p class="min-w-0 text-sm font-medium text-ink">{{ product.name }}</p>
                <BaseBadge :tone="stockTone(product.sufficient_stock)" size="sm" class="shrink-0">
                  {{ stockLabel(product.sufficient_stock) }}
                </BaseBadge>
              </div>
              <p v-if="product.sku" class="mt-0.5 text-caption text-subtle">{{ product.sku }}</p>
              <p class="mt-1 text-sm font-semibold text-ink tabular-nums">
                {{ formatCurrency(product.unit_price, product.currency) }}
              </p>
              <p class="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-caption text-muted">
                <span v-if="product.requested_quantity !== null">
                  {{ t('ai.copilot.requested', { quantity: product.requested_quantity }) }}
                </span>
                <span v-if="product.available !== null">
                  {{ t('ai.copilot.productStock', { available: product.available }) }}
                </span>
              </p>
              <p v-if="product.reason" class="mt-1 text-small text-muted">{{ product.reason }}</p>
              <div
                v-if="product.alternatives && product.alternatives.length > 0"
                class="mt-2 rounded-md border border-line bg-surface p-2"
              >
                <p class="text-caption font-semibold uppercase tracking-wide text-subtle">
                  {{ t('ai.copilot.alternatives') }}
                </p>
                <ul class="mt-1 space-y-1">
                  <li
                    v-for="alternative in product.alternatives"
                    :key="alternative.variant_id"
                    class="flex items-center justify-between gap-2 text-caption"
                  >
                    <span class="min-w-0 truncate text-ink">{{ alternative.name }}</span>
                    <span class="shrink-0 text-muted tabular-nums">
                      {{ formatCurrency(alternative.unit_price, alternative.currency) }}
                    </span>
                  </li>
                </ul>
              </div>
            </li>
          </ul>
        </section>

        <section v-if="result.draft_order">
          <div class="flex items-center gap-2">
            <ShoppingCart class="size-4 text-muted" aria-hidden="true" />
            <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
              {{ t('ai.copilot.draft') }}
            </h3>
            <BaseBadge tone="warning" size="sm">{{ t('ai.suggestion') }}</BaseBadge>
          </div>

          <BaseAlert class="mt-2" tone="warning">
            {{ t('ai.copilot.draftNotice') }}
          </BaseAlert>

          <div class="mt-3 overflow-hidden rounded-lg border border-line">
            <ul class="divide-y divide-line">
              <li v-for="item in result.draft_order.items" :key="item.variant_id" class="px-3 py-2">
                <div class="flex items-start justify-between gap-3">
                  <div class="min-w-0">
                    <p class="text-sm font-medium text-ink">{{ item.name }}</p>
                    <p class="text-caption text-muted">
                      {{ item.quantity }} × {{ formatCurrency(item.unit_price, result.draft_order.currency) }}
                    </p>
                  </div>
                  <p class="shrink-0 text-sm font-semibold text-ink tabular-nums">
                    {{ formatCurrency(item.line_total, result.draft_order.currency) }}
                  </p>
                </div>

                <div
                  v-if="item.sufficient_stock === false"
                  class="mt-2 rounded-md border border-warning/30 bg-warning-soft p-2"
                >
                  <p class="flex items-center gap-1.5 text-caption font-medium text-warning-ink">
                    <AlertTriangle class="size-3 shrink-0" aria-hidden="true" />
                    {{ t('ai.copilot.lineUnavailable', { available: item.available ?? 0, requested: item.quantity }) }}
                  </p>

                  <div
                    v-if="chosenAlternatives[item.variant_id]"
                    class="mt-1.5 flex items-center justify-between gap-2 rounded bg-surface px-2 py-1"
                  >
                    <span class="flex min-w-0 items-center gap-1.5 text-caption text-ink">
                      <Check class="size-3 shrink-0 text-success-ink" aria-hidden="true" />
                      <span class="truncate">{{ chosenAlternatives[item.variant_id]?.name }}</span>
                    </span>
                    <BaseButton size="sm" variant="ghost" @click="clearAlternative(item.variant_id)">
                      {{ t('common.clear') }}
                    </BaseButton>
                  </div>

                  <ul v-else-if="item.alternatives && item.alternatives.length > 0" class="mt-1.5 space-y-1">
                    <li
                      v-for="alternative in item.alternatives"
                      :key="alternative.variant_id"
                      class="flex items-center justify-between gap-2 rounded bg-surface px-2 py-1"
                    >
                      <span class="min-w-0 text-caption">
                        <span class="block truncate text-ink">{{ alternative.name }}</span>
                        <span class="block text-muted">
                          {{ formatCurrency(alternative.unit_price, alternative.currency) }}
                          · {{ t('ai.copilot.alternativeStock', { available: alternative.available }) }}
                        </span>
                      </span>
                      <BaseButton size="sm" variant="secondary" @click="chooseAlternative(item.variant_id, alternative)">
                        {{ t('ai.copilot.useAlternative') }}
                      </BaseButton>
                    </li>
                  </ul>

                  <p v-else class="mt-1 text-caption text-warning-ink">
                    {{ t('ai.copilot.noAlternatives') }}
                  </p>
                </div>
              </li>
            </ul>

            <dl class="space-y-1 border-t border-line bg-surface-2 px-3 py-2 text-sm">
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted">{{ t('ai.copilot.subtotal') }}</dt>
                <dd class="tabular-nums text-ink">
                  {{ formatCurrency(result.draft_order.subtotal, result.draft_order.currency) }}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted">{{ t('ai.copilot.tax') }}</dt>
                <dd class="tabular-nums text-ink">
                  {{ formatCurrency(result.draft_order.tax_total, result.draft_order.currency) }}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3">
                <dt class="text-muted">{{ t('ai.copilot.shipping') }}</dt>
                <dd class="tabular-nums text-ink">
                  {{ formatCurrency(result.draft_order.shipping_total, result.draft_order.currency) }}
                </dd>
              </div>
              <div class="flex items-center justify-between gap-3 border-t border-line pt-1 font-semibold">
                <dt class="text-ink">{{ t('ai.copilot.total') }}</dt>
                <dd class="tabular-nums text-ink">
                  {{ formatCurrency(result.draft_order.grand_total, result.draft_order.currency) }}
                </dd>
              </div>
            </dl>
          </div>

          <ul v-if="result.draft_order.issues.length > 0" class="mt-2 space-y-1">
            <li
              v-for="(issue, index) in result.draft_order.issues"
              :key="`${issue.code}-${index}`"
              class="flex items-start gap-2 text-small text-warning-ink"
            >
              <AlertTriangle class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
              <span>
                {{ issueLabel(issue.code) }}<template v-if="issue.product"> — {{ issue.product }}</template>
              </span>
            </li>
          </ul>

          <p v-if="unresolvedLines.length > 0" class="mt-2 text-small text-warning-ink">
            {{ t('ai.copilot.resolveLines') }}
          </p>

          <BaseAlert
            v-if="appliedCart"
            class="mt-3"
            :tone="submitted ? 'info' : 'success'"
            :title="submitted ? t('ai.copilot.submittedTitle') : t('ai.copilot.appliedTitle')"
          >
            <p>
              {{
                submitted
                  ? confirmationMode === 'customer_confirmation'
                    ? t('ai.copilot.submittedCustomer')
                    : t('ai.copilot.submittedMerchant')
                  : t('ai.copilot.appliedBody', {
                      total: formatCurrency(appliedCart.grand_total, appliedCart.currency),
                      lines: appliedCart.items.length,
                    })
              }}
            </p>
            <p v-if="appliedCart.stock_hold_active" class="mt-1 text-caption">
              {{ t('ai.copilot.holdUntil', { time: formatDateTime(appliedCart.stock_hold_expires_at) }) }}
            </p>
          </BaseAlert>

          <BaseAlert v-if="actionError" class="mt-3" tone="danger" dismissible @dismiss="actionError = null">
            {{ actionError }}
          </BaseAlert>

          <div class="mt-3 flex flex-wrap items-center gap-2">
            <BaseButton
              v-if="canApplyNow"
              size="sm"
              :icon="ShoppingCart"
              :loading="applying"
              :disabled="applying || submitting"
              @click="applyToCart"
            >
              {{ t('ai.copilot.applyToCart') }}
            </BaseButton>
            <BaseButton
              v-if="canSubmitNow && !submitted"
              size="sm"
              :icon="Send"
              :loading="submitting"
              :disabled="applying || submitting"
              @click="submitForDecision"
            >
              {{
                confirmationMode === 'customer_confirmation'
                  ? t('ai.copilot.submitCustomer')
                  : t('ai.copilot.submitMerchant')
              }}
            </BaseButton>
            <BaseButton
              v-if="canBuildOrder"
              size="sm"
              variant="secondary"
              :icon="ShoppingCart"
              @click="emit('buildOrder')"
            >
              {{ t('ai.copilot.draftBuild') }}
            </BaseButton>
          </div>

          <p v-if="canSubmitNow && !submitted" class="mt-2 text-caption text-muted">
            {{
              confirmationMode === 'customer_confirmation'
                ? t('ai.copilot.submitCustomerHint')
                : t('ai.copilot.submitMerchantHint')
            }}
          </p>
        </section>

        <section v-if="warningItems.length > 0">
          <h3 class="text-caption font-semibold uppercase tracking-wide text-subtle">
            {{ t('ai.copilot.warnings') }}
          </h3>
          <ul class="mt-2 space-y-1.5">
            <li
              v-for="warning in warningItems"
              :key="warning.code"
              class="flex items-start gap-2 text-sm text-muted"
            >
              <AlertTriangle class="mt-0.5 size-4 shrink-0 text-warning-ink" aria-hidden="true" />
              <span>{{ warning.text }}</span>
            </li>
          </ul>
        </section>

        <BaseAlert v-if="result.ignored_references.length > 0" tone="warning">
          {{ t('ai.copilot.ignored', { count: result.ignored_references.length }) }}
        </BaseAlert>

        <p class="flex items-start gap-1.5 border-t border-line pt-3 text-caption text-subtle">
          <Info class="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {{ t('ai.copilot.usage', { model: result.usage.model, tokens: result.usage.total_tokens }) }}
        </p>
      </template>
    </div>

    <template #footer>
      <BaseButton variant="secondary" :disabled="loading" @click="emit('close')">
        {{ t('action.cancel') }}
      </BaseButton>
      <BaseButton
        v-if="result"
        variant="secondary"
        :icon="RefreshCw"
        :loading="loading"
        :disabled="loading"
        @click="generate"
      >
        {{ t('ai.copilot.regenerate') }}
      </BaseButton>
      <BaseButton v-if="result" :disabled="!canSubmitReply" @click="useReply">
        {{ t('ai.copilot.useReply') }}
      </BaseButton>
    </template>
  </BaseModal>
</template>
