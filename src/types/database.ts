/**
 * Platform database reliability wire types.
 *
 * Every field is metadata: no dump payload, storage path, credential or
 * encryption key crosses this boundary. Restore rows are drills only.
 */

export interface DatabaseReadinessSummary {
  overall_status: string
  active_engine: {
    driver: string
    version: string
    supported_target: boolean
    production_target: boolean
  }
  gates: Record<string, boolean>
  postgresql: {
    status: string
    supported_versions: string[]
    reason: string
  }
  note: string
}

export interface DatabaseHealthSnapshot {
  connection: string
  driver: string
  version: string
  status: string
  issues: string[]
  metrics: Record<string, unknown>
  checked_at: string | null
}

export interface DatabaseGrowthSnapshot {
  connection: string
  table: string
  snapshot_date: string | null
  rows_estimate: number | null
  growth_1d_rows: number | null
  growth_7d_rows: number | null
  growth_30d_rows: number | null
}

export interface DatabaseBackupSummary {
  public_id: string
  kind: string
  schedule: string
  driver: string
  engine_version: string
  format: string
  status: string
  size_bytes: number | null
  encrypted: boolean
  duration_seconds: number | null
  started_at: string | null
  finished_at: string | null
  verified_at: string | null
  failure: unknown
}

export interface DatabaseRestoreSummary {
  public_id: string
  kind: string
  target_connection: string
  target_driver: string
  status: string
  verification: Record<string, unknown>
  duration_seconds: number | null
  started_at: string | null
  finished_at: string | null
  failure: unknown
}

export interface DatabaseArchiveSummary {
  public_id: string
  archive_kind: string
  record_type: string
  scope_type: string
  schema_version: number
  format: string
  record_count: number
  size_bytes: number
  encrypted: boolean
  status: string
  date_from: string | null
  date_to: string | null
  verified_at: string | null
  created_at: string | null
}

export interface DatabaseRetentionPolicySummary {
  id: number
  name: string
  record_type: string
  scope_type: string
  retention_days: number
  archive_before_delete: boolean
  requires_approval: boolean
  approved: boolean
  active: boolean
  last_run_at: string | null
}

export interface DatabaseRehearsalSummary {
  id: number
  target_connection: string
  target_driver: string
  engine_version: string
  status: string
  migration_count: number
  table_count: number
  started_at: string | null
  finished_at: string | null
}

export interface DatabaseDatasetDefinition {
  key: string
  table: string
  category: string
  date: string
  tenant: string | null
  protected: boolean
  deletable: boolean
}

export interface DatabaseOverview {
  readiness: DatabaseReadinessSummary
  latest_health: DatabaseHealthSnapshot | Record<string, never>
  latest_growth: DatabaseGrowthSnapshot | Record<string, never>
  latest_backup: DatabaseBackupSummary | Record<string, never>
  restore_targets: string[]
  counts: Record<string, number>
}

export interface DatabaseHealthList {
  snapshots: DatabaseHealthSnapshot[]
}

export interface DatabaseGrowthList {
  snapshots: DatabaseGrowthSnapshot[]
  table?: string
  history?: DatabaseGrowthSnapshot[]
}

export interface DatabaseDatasetList {
  datasets: DatabaseDatasetDefinition[]
  retention_candidates: string[]
}

export interface DatabaseBackupList {
  backups: DatabaseBackupSummary[]
}

export interface DatabaseRestoreList {
  restores: DatabaseRestoreSummary[]
}

export interface DatabaseArchiveList {
  archives: DatabaseArchiveSummary[]
}

export interface DatabaseRetentionList {
  policies: DatabaseRetentionPolicySummary[]
}

export interface DatabaseRehearsalList {
  rehearsals: DatabaseRehearsalSummary[]
}

export interface CreateDatabaseBackupPayload {
  schedule?: 'manual' | 'daily' | 'weekly' | 'monthly'
  include_files?: boolean
}

export interface CreateDatabaseArchivePayload {
  record_type: string
  date_from?: string
  date_to?: string
}

export interface DatabaseRestoreDrillPayload {
  backup: string
  target: string
  confirmation: string
}

export interface DatabaseRehearsalPayload {
  target: string
  confirmation: string
}
