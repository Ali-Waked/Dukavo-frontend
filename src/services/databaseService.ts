import { api } from '@/lib/axiosClient'
import type {
  CreateDatabaseArchivePayload,
  CreateDatabaseBackupPayload,
  DatabaseArchiveList,
  DatabaseArchiveSummary,
  DatabaseBackupList,
  DatabaseBackupSummary,
  DatabaseDatasetList,
  DatabaseGrowthList,
  DatabaseHealthList,
  DatabaseOverview,
  DatabaseRehearsalList,
  DatabaseRehearsalPayload,
  DatabaseRehearsalSummary,
  DatabaseRestoreDrillPayload,
  DatabaseRestoreList,
  DatabaseRestoreSummary,
  DatabaseRetentionList,
} from '@/types/database'

/**
 * Platform database reliability API.
 *
 * The browser can monitor, create encrypted backups and archives, and run
 * restore drills against allowlisted disposable targets. Real restores and
 * retention execution are deliberately absent from this client: they are CLI
 * runbook actions with exact out-of-band confirmations.
 */

const BASE = '/platform/database'

export function fetchDatabaseOverview(): Promise<DatabaseOverview> {
  return api.get<DatabaseOverview>(`${BASE}/overview`)
}

export function fetchDatabaseHealth(): Promise<DatabaseHealthList> {
  return api.get<DatabaseHealthList>(`${BASE}/health`)
}

export function fetchDatabaseGrowth(): Promise<DatabaseGrowthList> {
  return api.get<DatabaseGrowthList>(`${BASE}/growth`)
}

export function fetchDatabaseDatasets(): Promise<DatabaseDatasetList> {
  return api.get<DatabaseDatasetList>(`${BASE}/datasets`)
}

export function fetchDatabaseBackups(): Promise<DatabaseBackupList> {
  return api.get<DatabaseBackupList>(`${BASE}/backups`)
}

export function createDatabaseBackup(
  payload: CreateDatabaseBackupPayload = {},
): Promise<{ backup: DatabaseBackupSummary }> {
  return api.post<{ backup: DatabaseBackupSummary }>(`${BASE}/backups`, payload)
}

export function verifyDatabaseBackup(
  publicId: string,
): Promise<{ backup: DatabaseBackupSummary }> {
  return api.post<{ backup: DatabaseBackupSummary }>(`${BASE}/backups/${publicId}/verify`)
}

export function fetchDatabaseRestores(): Promise<DatabaseRestoreList> {
  return api.get<DatabaseRestoreList>(`${BASE}/restores`)
}

export function createDatabaseRestoreDrill(
  payload: DatabaseRestoreDrillPayload,
): Promise<{ restore: DatabaseRestoreSummary }> {
  return api.post<{ restore: DatabaseRestoreSummary }>(`${BASE}/restores`, payload)
}

export function fetchDatabaseArchives(): Promise<DatabaseArchiveList> {
  return api.get<DatabaseArchiveList>(`${BASE}/archives`)
}

export function createDatabaseArchive(
  payload: CreateDatabaseArchivePayload,
): Promise<{ archive: DatabaseArchiveSummary }> {
  return api.post<{ archive: DatabaseArchiveSummary }>(`${BASE}/archives`, payload)
}

export function verifyDatabaseArchive(
  publicId: string,
): Promise<{ archive: DatabaseArchiveSummary }> {
  return api.post<{ archive: DatabaseArchiveSummary }>(`${BASE}/archives/${publicId}/verify`)
}

export function fetchDatabaseRetentionPolicies(): Promise<DatabaseRetentionList> {
  return api.get<DatabaseRetentionList>(`${BASE}/retention/policies`)
}

export function fetchDatabaseRehearsals(): Promise<DatabaseRehearsalList> {
  return api.get<DatabaseRehearsalList>(`${BASE}/rehearsals`)
}

export function createDatabaseRehearsal(
  payload: DatabaseRehearsalPayload,
): Promise<{ rehearsal: DatabaseRehearsalSummary }> {
  return api.post<{ rehearsal: DatabaseRehearsalSummary }>(`${BASE}/rehearsals`, payload)
}
