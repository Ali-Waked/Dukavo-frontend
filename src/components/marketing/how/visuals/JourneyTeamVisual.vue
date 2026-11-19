<script setup lang="ts">
import { Check, Minus, ShieldCheck, UserPlus } from '@/components/icons'
import { useI18n, type MessageKey } from '@/i18n'
import HowVisualFrame from '../HowVisualFrame.vue'

/**
 * Step 06 — three teammates, three different sets of modules.
 *
 * The permission chips mirror the product's module-level model rather than
 * inventing a feature matrix: a role grants or withholds a module, and the
 * footer restates that the role is scoped to this workspace.
 */
const { t } = useI18n()

interface Member {
  initials: string
  nameKey: MessageKey
  roleKey: MessageKey
  modules: { labelKey: MessageKey; allowed: boolean }[]
}

const MEMBERS: Member[] = [
  {
    initials: 'N',
    nameKey: 'marketing.how.visualTeamOwnerName',
    roleKey: 'marketing.how.visualTeamOwner',
    modules: [
      { labelKey: 'marketing.how.visualTeamOrders', allowed: true },
      { labelKey: 'marketing.how.visualTeamInventory', allowed: true },
      { labelKey: 'marketing.how.visualTeamCustomers', allowed: true },
    ],
  },
  {
    initials: 'O',
    nameKey: 'marketing.how.visualTeamManagerName',
    roleKey: 'marketing.how.visualTeamManager',
    modules: [
      { labelKey: 'marketing.how.visualTeamOrders', allowed: true },
      { labelKey: 'marketing.how.visualTeamInventory', allowed: true },
      { labelKey: 'marketing.how.visualTeamCustomers', allowed: true },
    ],
  },
  {
    initials: 'L',
    nameKey: 'marketing.how.visualTeamAgentName',
    roleKey: 'marketing.how.visualTeamAgent',
    modules: [
      { labelKey: 'marketing.how.visualTeamOrders', allowed: true },
      { labelKey: 'marketing.how.visualTeamInventory', allowed: false },
      { labelKey: 'marketing.how.visualTeamCustomers', allowed: true },
    ],
  },
]
</script>

<template>
  <HowVisualFrame
    :label="t('marketing.how.visualTeamLabel')"
    :note="t('marketing.how.visualTeamScoped')"
  >
    <template #default="{ visible }">
      <div class="team-visual" :class="{ 'is-visible': visible }">
        <div class="flex items-center justify-between gap-2">
          <p class="text-caption font-semibold tracking-[0.1em] text-muted uppercase">
            {{ t('marketing.how.visualTeamModules') }}
          </p>
          <span class="inline-flex items-center gap-1 rounded-full border border-line bg-surface px-2 py-0.5 text-caption font-medium text-muted">
            <UserPlus class="size-3" aria-hidden="true" />
            {{ t('marketing.how.visualTeamInvite') }}
          </span>
        </div>

        <ul class="mt-2 grid gap-2">
          <li
            v-for="(member, index) in MEMBERS"
            :key="member.nameKey"
            class="team-row rounded-xl border border-line bg-canvas p-2.5"
            :style="{ '--d': `${index * 100}ms` }"
          >
            <div class="flex items-center gap-2.5">
              <span class="grid size-8 shrink-0 place-items-center rounded-full bg-brand-soft text-caption font-semibold text-brand-ink ring-1 ring-brand-ring">
                {{ member.initials }}
              </span>
              <div class="min-w-0">
                <p class="truncate text-small font-semibold text-ink">{{ t(member.nameKey) }}</p>
                <p class="text-caption text-muted">{{ t(member.roleKey) }}</p>
              </div>
            </div>

            <div class="mt-2 flex flex-wrap gap-1.5">
              <span
                v-for="module in member.modules"
                :key="module.labelKey"
                class="inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-caption ring-1"
                :class="
                  module.allowed
                    ? 'bg-success-soft text-success-ink ring-success-border'
                    : 'bg-surface-2 text-muted ring-line'
                "
              >
                <Check v-if="module.allowed" class="size-3" aria-hidden="true" />
                <Minus v-else class="size-3" aria-hidden="true" />
                {{ t(module.labelKey) }}
              </span>
            </div>
          </li>
        </ul>

        <p class="mt-2.5 flex items-center gap-1.5 text-caption text-muted">
          <ShieldCheck class="size-3.5 shrink-0 text-brand-700" aria-hidden="true" />
          {{ t('marketing.how.visualTeamScoped') }}
        </p>
      </div>
    </template>
  </HowVisualFrame>
</template>

<style scoped>
.team-row {
  opacity: 0;
  transform: translateY(8px);
  transition:
    opacity 0.5s var(--ease-out-quart),
    transform 0.5s var(--ease-out-quart);
  transition-delay: var(--d, 0ms);
}

.team-visual.is-visible .team-row {
  opacity: 1;
  transform: none;
}

@media (prefers-reduced-motion: reduce) {
  .team-row {
    opacity: 1;
    transform: none;
    transition: none;
  }
}
</style>
