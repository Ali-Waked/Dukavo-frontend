import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import {
  fileExtension,
  formatFileSize,
  validateImportArchive,
  validateImportFile,
} from '../src/utils/dataTransferFiles.ts'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')

function source(relativePath: string): string {
  return readFileSync(`${root}/${relativePath}`, 'utf8')
}

test('import file validation follows the formats and size advertised by the server', () => {
  assert.equal(fileExtension('Products.CSV'), 'csv')
  assert.equal(fileExtension('products'), '')

  assert.equal(validateImportFile({ name: 'products.csv', size: 100 }, ['csv', 'xlsx'], 1000), null)
  assert.equal(validateImportFile({ name: 'products.xlsx', size: 100 }, ['csv'], 1000), 'unsupported')
  assert.equal(validateImportFile({ name: 'products.csv', size: 0 }, ['csv'], 1000), 'empty')
  assert.equal(validateImportFile({ name: 'products.csv', size: 1001 }, ['csv'], 1000), 'too-large')
  assert.equal(formatFileSize(2048), '2.0 KB')
})

test('image archives accept only non-empty, in-limit ZIP files', () => {
  assert.equal(validateImportArchive({ name: 'images.zip', size: 500 }, 1000), null)
  assert.equal(validateImportArchive({ name: 'images.tar', size: 500 }, 1000), 'unsupported')
  assert.equal(validateImportArchive({ name: 'images.zip', size: 0 }, 1000), 'empty')
  assert.equal(validateImportArchive({ name: 'images.zip', size: 1001 }, 1000), 'too-large')
})

test('the data transfer service exposes capability, error-report and secure download contracts', () => {
  const service = source('src/services/dataImportService.ts')

  assert.match(service, /export type DataTransferFormat = 'csv' \| 'xlsx'/)
  assert.match(service, /capabilities\(\): Promise<ImportCapabilities>/)
  assert.match(service, /max_archive_size_kb: number/)
  assert.match(service, /downloadErrorReport\(operationId: string\)/)
  assert.match(service, /\/tenant\/imports\/\$\{operationId\}\/errors/)
  assert.match(service, /formats: DataExportFormat\[\]/)
  assert.match(service, /\/tenant\/exports\/\$\{operation\.id\}\/download/)
})

test('the import wizard gates uploads, writes and error reports', () => {
  const page = source('src/pages/data/DataImportsPage.vue')

  assert.match(page, /validateImportFile\(file, capabilities\.value\.formats/)
  assert.match(page, /validateImportArchive\(file, capabilities\.value\.max_archive_size_kb/)
  assert.match(page, /:accept="fileAccept"/)
  assert.doesNotMatch(page, /accept="\.csv,\.xlsx"/)
  assert.match(page, /writeConfirmed/)
  assert.match(page, /\(!writeConfirmed && form\.strategy !== 'validate_only'\)/)
  assert.match(page, /downloadErrorReport/)
  assert.match(page, /dataImports\.downloadErrorReport/)
  assert.match(page, /role="progressbar"/)
  assert.match(page, /:aria-valuenow="progressPercent"/)
  assert.match(page, /inspection\.sample_rows/)
  assert.match(page, /mappingCheck\.duplicates\.length/)
})

test('the export wizard is capability-driven and covers type, filters, columns and review', () => {
  const panel = source('src/pages/data/DataExportsPanel.vue')

  for (const step of [
    'dataExports.steps.type',
    'dataExports.steps.filters',
    'dataExports.steps.columns',
    'dataExports.steps.review',
  ]) {
    assert.match(panel, new RegExp(`t\\('${step.replace('.', '\\.')}'\\)`))
  }

  assert.match(panel, /schemaFormats = computed<DataExportFormat\[\]>/)
  assert.match(panel, /schema\.value\?\.formats\?\.length \? schema\.value\.formats : \['csv'\]/)
  assert.match(panel, /:disabled="!schemaFormats\.includes\(form\.format\)"/)
  assert.match(panel, /dateFilterKeys/)
  assert.match(panel, /form\.createdFrom/)
  assert.match(panel, /form\.placedFrom/)
  assert.match(panel, /:disabled="!form\.columns\.length"/)
  assert.match(panel, /generateConfirmed/)
  assert.match(panel, /role="progressbar"/)
  assert.match(panel, /canDownload\(activeOperation\)/)
  assert.match(panel, /dataExportService\.download\(operation\)/)
})

test('the export route uses a wrapper page with a prominent Export Data action', () => {
  const router = source('src/router/index.ts')
  const page = source('src/pages/data/DataExportsPage.vue')

  assert.match(router, /name: 'data\.exports'/)
  assert.match(router, /import\('@\/pages\/data\/DataExportsPage\.vue'\)/)
  assert.doesNotMatch(router, /import\('@\/pages\/data\/DataExportsPanel\.vue'\)/)
  assert.match(page, /panelRef\?\.startNew\(\)/)
  assert.match(page, /dataExports\.exportData/)
  assert.match(page, /bg-brand-700/)
})

test('both locales carry the wizard and security copy', () => {
  const english = source('src/i18n/en.ts')
  const arabic = source('src/i18n/ar.ts')

  const keys = [
    'dataImports.importData',
    'dataImports.uploadLimit',
    'dataImports.fileUnsupported',
    'dataImports.confirmWrite',
    'dataImports.progressLabel',
    'dataImports.downloadErrorReport',
    'dataExports.exportData',
    'dataExports.steps.review',
    'dataExports.confirmGenerate',
    'dataExports.progressLabel',
  ]

  for (const key of keys) {
    const pattern = new RegExp(`'${key.replaceAll('.', '\\.')}'`)
    assert.match(english, pattern)
    assert.match(arabic, pattern)
  }
})

test('data management surfaces stay dark-mode and small-screen readable', () => {
  const imports = source('src/pages/data/DataImportsPage.vue')
  const panel = source('src/pages/data/DataExportsPanel.vue')

  for (const page of [imports, panel]) {
    assert.match(page, /dark:bg-gray-950/)
    assert.match(page, /dark:text-gray-100/)
    assert.match(page, /flex-wrap/)
    assert.match(page, /sm:grid-cols-2/)
  }
})
