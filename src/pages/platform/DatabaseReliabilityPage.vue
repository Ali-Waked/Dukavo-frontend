<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Activity, Database, RefreshCw, ShieldCheck } from '@/components/icons'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { useI18n } from '@/i18n'
import { ApiError } from '@/lib/axiosClient'
import BaseAlert from '@/components/ui/BaseAlert.vue'
import BaseBadge from '@/components/ui/BaseBadge.vue'
import BaseButton from '@/components/ui/BaseButton.vue'
import BaseCard from '@/components/ui/BaseCard.vue'
import BaseEmptyState from '@/components/ui/BaseEmptyState.vue'
import BaseInput from '@/components/ui/BaseInput.vue'
import BaseSelect from '@/components/ui/BaseSelect.vue'
import BaseSkeleton from '@/components/ui/BaseSkeleton.vue'
import BaseTable, { type TableColumn } from '@/components/ui/BaseTable.vue'
import type { BadgeTone } from '@/components/ui/badgeTones'
import PageHeader from '@/components/ui/PageHeader.vue'
import {
  createDatabaseArchive,
  createDatabaseBackup,
  createDatabaseRehearsal,
  createDatabaseRestoreDrill,
  fetchDatabaseArchives,
  fetchDatabaseBackups,
  fetchDatabaseDatasets,
  fetchDatabaseGrowth,
  fetchDatabaseHealth,
  fetchDatabaseOverview,
  fetchDatabaseRehearsals,
  fetchDatabaseRestores,
  fetchDatabaseRetentionPolicies,
  verifyDatabaseArchive,
  verifyDatabaseBackup,
} from '@/services/databaseService'
import type {
  DatabaseArchiveSummary,
  DatabaseBackupSummary,
  DatabaseDatasetDefinition,
  DatabaseGrowthSnapshot,
  DatabaseHealthSnapshot,
  DatabaseOverview,
  DatabaseRehearsalSummary,
  DatabaseRestoreSummary,
  DatabaseRetentionPolicySummary,
} from '@/types/database'
import { formatBytes, formatDateTime, formatNumber } from '@/utils/format'

/**
 * Platform database reliability console.
 *
 * Every value here is metadata from the backend. The page deliberately has no
 * real-restore control: recovery remains a CLI runbook with an exact
 * confirmation, and the only browser action is a drill into an allowlisted
 * disposable target.
 */

const { t, tDynamic } = useI18n()
const { store: auth } = useAuth()
const toast = useToast()

const overview = ref<DatabaseOverview | null>(null)
const health = ref<DatabaseHealthSnapshot[]>([])
const growth = ref<DatabaseGrowthSnapshot[]>([])
const datasets = ref<DatabaseDatasetDefinition[]>([])
const backups = ref<DatabaseBackupSummary[]>([])
const restores = ref<DatabaseRestoreSummary[]>([])
const archives = ref<DatabaseArchiveSummary[]>([])
const retention = ref<DatabaseRetentionPolicySummary[]>([])
const rehearsals = ref<DatabaseRehearsalSummary[]>([])

const loading = ref(true)
const error = ref<string | null>(null)
const busy = ref<string | null>(null)

const archiveDataset = ref('')
const drillBackup = ref('')
const drillTarget = ref('')
const drillConfirmation = ref('')
const rehearsalTarget = ref('')
const rehearsalConfirmation = ref('')

const canBackup = computed(() => auth.can('database.backup'))
const canRestore = computed(() => auth.can('database.restore'))
const canArchive = computed(() => auth.can('database.archive'))

const latestHealth = computed(() => health.value[0] ?? null)
const latestGrowth = computed(() => growth.value[0] ?? null)

const datasetOptions = computed(() => [
  { value: '', label: t('platformDatabase.selectDataset') },
  ...datasets.value.map((dataset) => ({ value: dataset.key, label: dataset.key })),
])

const backupOptions = computed(() => [
  { value: '', label: t('platformDatabase.selectBackup') },
  ...backups.value.map((backup) => ({
    value: backup.public_id,
    label: `${backup.public_id} · ${backup.driver}`,
  })),
])

const targetOptions = computed(() => [
  { value: '', label: t('platformDatabase.selectTarget') },
  ...(overview.value?.restore_targets ?? []).map((target) => ({ value: target, label: target })),
])

const expectedDrillConfirmation = computed(() =>
  drillBackup.value === '' ? '' : `RESTORE:${drillBackup.value}`,
)

const expectedRehearsalConfirmation = computed(() =>
  rehearsalTarget.value === '' ? '' : `REHEARSE:${rehearsalTarget.value}`,
)

const backupColumns = computed<TableColumn[]>(() => [
  { key: 'public_id', label: t('platformDatabase.publicId') },
  { key: 'kind', label: t('platformDatabase.kind') },
  { key: 'driver', label: t('platformDatabase.engine') },
  { key: 'status', label: t('common.status') },
  { key: 'size', label: t('platformDatabase.size') },
  { key: 'verified_at', label: t('platformDatabase.createdAt') },
  { key: 'actions', label: t('common.actions'), align: 'end' },
])

const archiveColumns = computed<TableColumn[]>(() => [
  { key: 'record_type', label: t('platformDatabase.recordType') },
  { key: 'status', label: t('common.status') },
  { key: 'record_count', label: t('platformDatabase.records'), align: 'end' },
  { key: 'size', label: t('platformDatabase.size') },
  { key: 'created_at', label: t('platformDatabase.createdAt') },
  { key: 'actions', label: t('common.actions'), align: 'end' },
])

const restoreColumns = computed<TableColumn[]>(() => [
  { key: 'public_id', label: t('platformDatabase.publicId') },
  { key: 'target', label: t('platformDatabase.target') },
  { key: 'driver', label: t('platformDatabase.engine') },
  { key: 'status', label: t('common.status') },
  { key: 'duration', label: t('platformDatabase.duration') },
  { key: 'started_at', label: t('platformDatabase.createdAt') },
])

const rehearsalColumns = computed<TableColumn[]>(() => [
  { key: 'target', label: t('platformDatabase.target') },
  { key: 'driver', label: t('platformDatabase.engine') },
  { key: 'status', label: t('common.status') },
  { key: 'migration_count', label: t('platformDatabase.records'), align: 'end' },
  { key: 'table_count', label: t('platformDatabase.table'), align: 'end' },
  { key: 'started_at', label: t('platformDatabase.createdAt') },
])

const retentionColumns = computed<TableColumn[]>(() => [
  { key: 'name', label: t('platformDatabase.name') },
  { key: 'record_type', label: t('platformDatabase.recordType') },
  { key: 'retention_days', label: t('platformDatabase.days'), align: 'end' },
  { key: 'approved', label: t('platformDatabase.approved') },
  { key: 'active', label: t('platformDatabase.active') },
  { key: 'last_run_at', label: t('platformDatabase.createdAt') },
])

function errorMessage(cause: unknown): string {
  return cause instanceof ApiError && cause.message ? cause.message : t('platformDatabase.error')
}

function statusTone(status: string): BadgeTone {
  const value = status.toLowerCase()
  if (['verified', 'completed', 'success', 'active'].includes(value)) return 'success'
  if (['failed', 'danger', 'unavailable', 'critical'].includes(value)) return 'danger'
  if (['running', 'created', 'pending', 'review_required'].includes(value)) return 'warning'
  return 'neutral'
}

function yesNo(value: boolean): string {
  return value ? t('common.yes') : t('common.no')
}

async function load(): Promise<void> {
  loading.value = true
  error.value = null

  try {
    const [summary, probes, tableGrowth, catalogue, backupRows, restoreRows, archiveRows, policies, rehearsalRows] =
      await Promise.all([
        fetchDatabaseOverview(),
        fetchDatabaseHealth(),
        fetchDatabaseGrowth(),
        fetchDatabaseDatasets(),
        fetchDatabaseBackups(),
        fetchDatabaseRestores(),
        fetchDatabaseArchives(),
        fetchDatabaseRetentionPolicies(),
        fetchDatabaseRehearsals(),
      ])

    overview.value = summary
    health.value = probes.snapshots
    growth.value = tableGrowth.snapshots
    datasets.value = catalogue.datasets
    backups.value = backupRows.backups
    restores.value = restoreRows.restores
    archives.value = archiveRows.archives
    retention.value = policies.policies
    rehearsals.value = rehearsalRows.rehearsals
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    loading.value = false
  }
}

async function runAction(
  key: string,
  action: () => Promise<unknown>,
  success: string,
  reset?: () => void,
): Promise<void> {
  busy.value = key

  try {
    await action()
    reset?.()
    toast.success(success)
    await load()
  } catch (cause) {
    toast.error(errorMessage(cause))
  } finally {
    busy.value = null
  }
}

function createBackup(): void {
  void runAction(
    'backup',
    () => createDatabaseBackup({ include_files: false }),
    t('platformDatabase.backupCreated'),
  )
}

function verifyBackup(backup: DatabaseBackupSummary): void {
  void runAction(
    `verify-backup-${backup.public_id}`,
    () => verifyDatabaseBackup(backup.public_id),
    t('platformDatabase.backupVerified'),
  )
}

function createArchive(): void {
  if (archiveDataset.value === '') return

  void runAction(
    'archive',
    () => createDatabaseArchive({ record_type: archiveDataset.value }),
    t('platformDatabase.archiveCreated'),
    () => {
      archiveDataset.value = ''
    },
  )
}

function verifyArchive(archive: DatabaseArchiveSummary): void {
  void runAction(
    `verify-archive-${archive.public_id}`,
    () => verifyDatabaseArchive(archive.public_id),
    t('platformDatabase.archiveVerified'),
  )
}

function runDrill(): void {
  if (drillConfirmation.value !== expectedDrillConfirmation.value) {
    toast.error(t('platformDatabase.confirmationMismatch'))

    return
  }

  void runAction(
    'drill',
    () =>
      createDatabaseRestoreDrill({
        backup: drillBackup.value,
        target: drillTarget.value,
        confirmation: drillConfirmation.value,
      }),
    t('platformDatabase.drillCompleted'),
    () => {
      drillConfirmation.value = ''
    },
  )
}

function runRehearsal(): void {
  if (rehearsalConfirmation.value !== expectedRehearsalConfirmation.value) {
    toast.error(t('platformDatabase.confirmationMismatch'))

    return
  }

  void runAction(
    'rehearsal',
    () =>
      createDatabaseRehearsal({
        target: rehearsalTarget.value,
        confirmation: rehearsalConfirmation.value,
      }),
    t('platformDatabase.rehearsalCompleted'),
    () => {
      rehearsalConfirmation.value = ''
    },
  )
}

onMounted(() => {
  void load()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader :title="t('platformDatabase.title')" :description="t('platformDatabase.subtitle')">
      <template #actions>
        <BaseButton variant="secondary" :icon="RefreshCw" :loading="loading" @click="load">
          {{ t('platformDatabase.refresh') }}
        </BaseButton>
      </template>
    </PageHeader>

    <BaseAlert v-if="error" tone="danger" :title="t('platformDatabase.error')">
      {{ error }}
    </BaseAlert>

    <BaseAlert tone="warning" :title="t('platformDatabase.readinessTitle')">
      {{ t('platformDatabase.readOnlyNotice') }}
    </BaseAlert>

    <div v-if="loading" class="grid gap-4 md:grid-cols-2">
      <BaseCard v-for="index in 4" :key="index">
        <BaseSkeleton class="h-5 w-1/3" />
        <BaseSkeleton class="mt-4 h-24 w-full" />
      </BaseCard>
    </div>

    <template v-else-if="overview">
      <div class="grid gap-4 lg:grid-cols-2">
        <BaseCard>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.readinessTitle') }}</h2>
            <BaseBadge :tone="statusTone(overview.readiness.overall_status)" dot>
              {{ overview.readiness.overall_status }}
            </BaseBadge>
          </div>

          <dl class="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt class="text-caption uppercase tracking-wide text-muted">{{ t('platformDatabase.activeEngine') }}</dt>
              <dd class="mt-0.5 font-medium text-ink">
                {{ overview.readiness.active_engine.driver }} {{ overview.readiness.active_engine.version }}
              </dd>
            </div>
            <div>
              <dt class="text-caption uppercase tracking-wide text-muted">{{ t('platformDatabase.postgresStatus') }}</dt>
              <dd class="mt-0.5 font-medium text-ink">{{ overview.readiness.postgresql.status }}</dd>
            </div>
            <div>
              <dt class="text-caption uppercase tracking-wide text-muted">{{ t('platformDatabase.supportedTarget') }}</dt>
              <dd class="mt-0.5">{{ yesNo(overview.readiness.active_engine.supported_target) }}</dd>
            </div>
            <div>
              <dt class="text-caption uppercase tracking-wide text-muted">{{ t('platformDatabase.productionTarget') }}</dt>
              <dd class="mt-0.5">{{ yesNo(overview.readiness.active_engine.production_target) }}</dd>
            </div>
          </dl>

          <div class="mt-4 flex flex-wrap gap-2">
            <BaseBadge
              v-for="(proven, gate) in overview.readiness.gates"
              :key="gate"
              :tone="proven ? 'success' : 'warning'"
              size="sm"
              dot
            >
              {{ tDynamic('platformDatabase.gate', gate) }}: {{ proven ? t('platformDatabase.proven') : t('platformDatabase.unproven') }}
            </BaseBadge>
          </div>

          <p class="mt-4 text-small text-muted">{{ overview.readiness.note }}</p>
          <p class="mt-1 text-small text-muted">{{ overview.readiness.postgresql.reason }}</p>
          <p class="mt-1 text-small text-muted">
            {{ t('platformDatabase.supportedVersions') }}: {{ overview.readiness.postgresql.supported_versions.join(', ') }}
          </p>
        </BaseCard>

        <BaseCard>
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.countsTitle') }}</h2>
          <dl class="mt-4 grid gap-3 sm:grid-cols-2">
            <div
              v-for="(count, key) in overview.counts"
              :key="key"
              class="rounded-lg border border-line bg-surface-2/50 p-3"
            >
              <dt class="text-caption text-muted">{{ tDynamic('platformDatabase.count', key) }}</dt>
              <dd class="mt-1 text-h4 font-semibold text-ink">{{ formatNumber(count) }}</dd>
            </div>
          </dl>

          <div v-if="latestHealth" class="mt-5 border-t border-line pt-4">
            <div class="flex items-center justify-between gap-3">
              <h3 class="flex items-center gap-2 text-sm font-semibold text-ink">
                <Activity class="size-4 text-muted" aria-hidden="true" />
                {{ t('platformDatabase.healthTitle') }}
              </h3>
              <BaseBadge :tone="statusTone(latestHealth.status)" size="sm" dot>
                {{ latestHealth.status }}
              </BaseBadge>
            </div>
            <p class="mt-2 text-small text-muted">
              {{ latestHealth.connection }} · {{ formatDateTime(latestHealth.checked_at) }}
            </p>
            <p v-if="latestHealth.issues.length" class="mt-1 text-small text-warning-ink">
              {{ t('platformDatabase.issues') }}: {{ latestHealth.issues.join(', ') }}
            </p>
            <p v-else class="mt-1 text-small text-muted">{{ t('platformDatabase.noIssues') }}</p>
          </div>

          <div v-if="latestGrowth" class="mt-4 border-t border-line pt-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platformDatabase.growthTitle') }}</h3>
            <p class="mt-2 text-small text-muted">
              {{ latestGrowth.table }} · {{ t('platformDatabase.snapshotDate') }}: {{ latestGrowth.snapshot_date }} ·
              {{ t('platformDatabase.rowsEstimate') }}: {{ formatNumber(latestGrowth.rows_estimate) }}
            </p>
          </div>
        </BaseCard>
      </div>

      <BaseCard>
        <div class="flex items-center gap-2">
          <ShieldCheck class="size-5 text-brand-ink" aria-hidden="true" />
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.actionsTitle') }}</h2>
        </div>

        <div class="mt-4 grid gap-4 xl:grid-cols-2">
          <div class="rounded-lg border border-line p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platformDatabase.createBackup') }}</h3>
            <p class="mt-1 text-small text-muted">{{ t('platformDatabase.backupCreated') }}</p>
            <BaseButton
              v-if="canBackup"
              class="mt-3"
              variant="secondary"
              :icon="Database"
              :loading="busy === 'backup'"
              @click="createBackup"
            >
              {{ t('platformDatabase.createBackup') }}
            </BaseButton>
          </div>

          <div class="rounded-lg border border-line p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platformDatabase.createArchive') }}</h3>
            <BaseSelect
              v-if="canArchive"
              class="mt-3"
              :model-value="archiveDataset"
              :label="t('platformDatabase.recordType')"
              :options="datasetOptions"
              @update:model-value="archiveDataset = $event"
            />
            <BaseButton
              v-if="canArchive"
              class="mt-3"
              variant="secondary"
              :loading="busy === 'archive'"
              :disabled="archiveDataset === ''"
              @click="createArchive"
            >
              {{ t('platformDatabase.createArchive') }}
            </BaseButton>
          </div>

          <div v-if="canRestore" class="rounded-lg border border-line p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platformDatabase.runDrill') }}</h3>
            <p class="mt-1 text-small text-muted">{{ t('platformDatabase.drillConfirmationHint') }}</p>
            <BaseSelect
              class="mt-3"
              :model-value="drillBackup"
              :label="t('platformDatabase.selectBackup')"
              :options="backupOptions"
              @update:model-value="drillBackup = $event"
            />
            <BaseSelect
              class="mt-3"
              :model-value="drillTarget"
              :label="t('platformDatabase.selectTarget')"
              :options="targetOptions"
              @update:model-value="drillTarget = $event"
            />
            <BaseInput
              v-if="expectedDrillConfirmation"
              v-model="drillConfirmation"
              class="mt-3"
              :label="t('platformDatabase.confirmation')"
              :hint="expectedDrillConfirmation"
            />
            <p v-if="!targetOptions.length" class="mt-2 text-small text-warning-ink">
              {{ t('platformDatabase.noTargets') }}
            </p>
            <p v-else-if="!backupOptions.length" class="mt-2 text-small text-warning-ink">
              {{ t('platformDatabase.noBackups') }}
            </p>
            <BaseButton
              class="mt-3"
              variant="danger"
              :loading="busy === 'drill'"
              :disabled="drillBackup === '' || drillTarget === '' || drillConfirmation === ''"
              @click="runDrill"
            >
              {{ t('platformDatabase.runDrill') }}
            </BaseButton>
          </div>

          <div v-if="canRestore" class="rounded-lg border border-line p-4">
            <h3 class="text-sm font-semibold text-ink">{{ t('platformDatabase.runRehearsal') }}</h3>
            <p class="mt-1 text-small text-muted">{{ t('platformDatabase.rehearsalConfirmationHint') }}</p>
            <BaseSelect
              class="mt-3"
              :model-value="rehearsalTarget"
              :label="t('platformDatabase.selectTarget')"
              :options="targetOptions"
              @update:model-value="rehearsalTarget = $event"
            />
            <BaseInput
              v-if="expectedRehearsalConfirmation"
              v-model="rehearsalConfirmation"
              class="mt-3"
              :label="t('platformDatabase.confirmation')"
              :hint="expectedRehearsalConfirmation"
            />
            <BaseButton
              class="mt-3"
              variant="secondary"
              :loading="busy === 'rehearsal'"
              :disabled="rehearsalTarget === '' || rehearsalConfirmation === ''"
              @click="runRehearsal"
            >
              {{ t('platformDatabase.runRehearsal') }}
            </BaseButton>
          </div>
        </div>
      </BaseCard>

      <div class="grid gap-4 xl:grid-cols-2">
        <BaseCard>
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.backupsTitle') }}</h2>
          <BaseTable :columns="backupColumns" :rows="backups" class="mt-3">
            <tr v-for="backup in backups" :key="backup.public_id">
              <td class="px-4 py-3 font-mono text-caption text-ink">{{ backup.public_id }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ backup.kind }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ backup.driver }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="statusTone(backup.status)" size="sm" dot>{{ backup.status }}</BaseBadge>
              </td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatBytes(backup.size_bytes) }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatDateTime(backup.verified_at) }}</td>
              <td class="px-4 py-3 text-end">
                <BaseButton
                  v-if="canBackup"
                  size="sm"
                  variant="ghost"
                  :loading="busy === `verify-backup-${backup.public_id}`"
                  @click="verifyBackup(backup)"
                >
                  {{ t('platformDatabase.verify') }}
                </BaseButton>
              </td>
            </tr>
            <template #empty>
              <BaseEmptyState compact :title="t('platformDatabase.emptyBackups')" :icon="Database" />
            </template>
          </BaseTable>
        </BaseCard>

        <BaseCard>
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.archivesTitle') }}</h2>
          <BaseTable :columns="archiveColumns" :rows="archives" class="mt-3">
            <tr v-for="archive in archives" :key="archive.public_id">
              <td class="px-4 py-3 text-sm font-medium text-ink">{{ archive.record_type }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="statusTone(archive.status)" size="sm" dot>{{ archive.status }}</BaseBadge>
              </td>
              <td class="px-4 py-3 text-end text-sm text-muted">{{ formatNumber(archive.record_count) }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatBytes(archive.size_bytes) }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatDateTime(archive.created_at) }}</td>
              <td class="px-4 py-3 text-end">
                <BaseButton
                  v-if="canArchive"
                  size="sm"
                  variant="ghost"
                  :loading="busy === `verify-archive-${archive.public_id}`"
                  @click="verifyArchive(archive)"
                >
                  {{ t('platformDatabase.verify') }}
                </BaseButton>
              </td>
            </tr>
            <template #empty>
              <BaseEmptyState compact :title="t('platformDatabase.emptyArchives')" :icon="Database" />
            </template>
          </BaseTable>
        </BaseCard>

        <BaseCard>
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.restoresTitle') }}</h2>
          <BaseTable :columns="restoreColumns" :rows="restores" class="mt-3">
            <tr v-for="restore in restores" :key="restore.public_id">
              <td class="px-4 py-3 font-mono text-caption text-ink">{{ restore.public_id }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ restore.target_connection }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ restore.target_driver }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="statusTone(restore.status)" size="sm" dot>{{ restore.status }}</BaseBadge>
              </td>
              <td class="px-4 py-3 text-sm text-muted">{{ restore.duration_seconds ?? '—' }}s</td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatDateTime(restore.started_at) }}</td>
            </tr>
            <template #empty>
              <BaseEmptyState compact :title="t('platformDatabase.emptyRestores')" :icon="ShieldCheck" />
            </template>
          </BaseTable>
        </BaseCard>

        <BaseCard>
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.rehearsalsTitle') }}</h2>
          <BaseTable :columns="rehearsalColumns" :rows="rehearsals" class="mt-3">
            <tr v-for="rehearsal in rehearsals" :key="rehearsal.id">
              <td class="px-4 py-3 text-sm text-muted">{{ rehearsal.target_connection }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ rehearsal.target_driver }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="statusTone(rehearsal.status)" size="sm" dot>{{ rehearsal.status }}</BaseBadge>
              </td>
              <td class="px-4 py-3 text-end text-sm text-muted">{{ formatNumber(rehearsal.migration_count) }}</td>
              <td class="px-4 py-3 text-end text-sm text-muted">{{ formatNumber(rehearsal.table_count) }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatDateTime(rehearsal.started_at) }}</td>
            </tr>
            <template #empty>
              <BaseEmptyState compact :title="t('platformDatabase.emptyRehearsals')" :icon="Activity" />
            </template>
          </BaseTable>
        </BaseCard>

        <BaseCard class="xl:col-span-2">
          <h2 class="text-h4 font-semibold text-ink">{{ t('platformDatabase.retentionTitle') }}</h2>
          <BaseTable :columns="retentionColumns" :rows="retention" class="mt-3">
            <tr v-for="policy in retention" :key="policy.id">
              <td class="px-4 py-3 text-sm font-medium text-ink">{{ policy.name }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ policy.record_type }}</td>
              <td class="px-4 py-3 text-end text-sm text-muted">{{ policy.retention_days }}</td>
              <td class="px-4 py-3 text-sm text-muted">{{ yesNo(policy.approved) }}</td>
              <td class="px-4 py-3">
                <BaseBadge :tone="policy.active ? 'success' : 'neutral'" size="sm" dot>
                  {{ yesNo(policy.active) }}
                </BaseBadge>
              </td>
              <td class="px-4 py-3 text-sm text-muted">{{ formatDateTime(policy.last_run_at) }}</td>
            </tr>
            <template #empty>
              <BaseEmptyState compact :title="t('platformDatabase.emptyRetention')" :icon="ShieldCheck" />
            </template>
          </BaseTable>
        </BaseCard>
      </div>
    </template>
  </div>
</template>
