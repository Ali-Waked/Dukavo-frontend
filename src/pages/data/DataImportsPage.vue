<template>
  <div class="space-y-6">
    <div>
      <h1 class="text-2xl font-semibold text-gray-900 dark:text-gray-100">{{ t('dataManagement.title') }}</h1>
      <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataManagement.subtitle') }}</p>
    </div>

    <nav class="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-800" role="tablist" :aria-label="t('dataManagement.tabsLabel')">
      <button
        id="data-management-imports-tab"
        type="button"
        role="tab"
        :aria-selected="tab === 'imports'"
        aria-controls="data-management-imports-panel"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-medium"
        :class="tab === 'imports' ? 'border-brand-700 text-brand-800 dark:text-brand-200' : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'"
        @click="tab = 'imports'"
      >{{ t('dataManagement.tabImports') }}</button>
      <button
        v-if="canExportView"
        id="data-management-exports-tab"
        type="button"
        role="tab"
        :aria-selected="tab === 'exports'"
        aria-controls="data-management-exports-panel"
        class="-mb-px border-b-2 px-4 py-2 text-sm font-medium"
        :class="tab === 'exports' ? 'border-brand-700 text-brand-800 dark:text-brand-200' : 'border-transparent text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200'"
        @click="tab = 'exports'"
      >{{ t('dataManagement.tabExports') }}</button>
    </nav>

    <div v-if="tab === 'imports'" id="data-management-imports-panel" role="tabpanel" aria-labelledby="data-management-imports-tab" class="space-y-6">
    <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 class="text-xl font-semibold text-gray-900 dark:text-gray-100">{{ t('dataImports.title') }}</h2>
        <p class="mt-1 text-sm text-gray-600 dark:text-gray-400">
          {{ t('dataImports.subtitle') }}
        </p>
      </div>
      <div class="flex flex-wrap gap-2">
        <button type="button" class="inline-flex items-center rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800" @click="loadHistory">{{ t('dataImports.refreshHistory') }}</button>
        <button
          v-if="canExportView"
          type="button"
          class="inline-flex items-center rounded-lg border border-brand-300 bg-white px-4 py-2 text-sm font-medium text-brand-800 hover:bg-brand-50 dark:border-brand-700 dark:bg-gray-900 dark:text-brand-200 dark:hover:bg-brand-900/30"
          @click="router.push({ name: 'data.exports' })"
        >{{ t('dataExports.exportData') }}</button>
        <button v-if="canCreate" type="button" class="inline-flex items-center rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-brand-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 dark:focus:ring-offset-gray-950" @click="startNew">{{ t('dataImports.importData') }}</button>
      </div>
    </div>

    <section v-if="canCreate" class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-6">
      <div class="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span v-for="(label, idx) in steps" :key="label" class="inline-flex items-center gap-2 rounded-full px-2.5 py-1"
          :class="idx + 1 === step ? 'bg-brand-100 text-brand-900 dark:bg-brand-900/40 dark:text-brand-100' : idx + 1 < step ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300'">
          <span class="font-semibold">{{ idx + 1 }}</span> {{ label }}
        </span>
      </div>

      <p v-if="error" class="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ error }}</p>
      <p v-if="info" class="mb-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">{{ info }}</p>

      <div v-if="step === 1" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step1Title') }}</h2>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button type="button" class="rounded-lg border p-4 text-left transition" :class="form.type === 'categories' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'" @click="form.type = 'categories'">
            <div class="font-medium">{{ t('dataImports.type.categories') }}</div>
            <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.type.categoriesHint') }}</div>
          </button>
          <button type="button" class="rounded-lg border p-4 text-left transition" :class="form.type === 'products' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'" @click="form.type = 'products'">
            <div class="font-medium">{{ t('dataImports.type.products') }}</div>
            <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.type.productsHint') }}</div>
          </button>
          <button type="button" class="rounded-lg border p-4 text-left transition" :class="form.type === 'product_variants' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'" @click="form.type = 'product_variants'">
            <div class="font-medium">{{ t('dataImports.type.productVariants') }}</div>
            <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.type.productVariantsHint') }}</div>
          </button>
          <button type="button" class="rounded-lg border p-4 text-left transition" :class="form.type === 'product_images' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'" @click="form.type = 'product_images'">
            <div class="font-medium">{{ t('dataImports.type.productImages') }}</div>
            <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.type.productImagesHint') }}</div>
          </button>
          <button type="button" class="rounded-lg border p-4 text-left transition" :class="form.type === 'inventory' ? 'border-brand-600 bg-brand-50 dark:bg-brand-900/30' : 'border-gray-200 hover:border-gray-300 dark:border-gray-800'" @click="form.type = 'inventory'">
            <div class="font-medium">{{ t('dataImports.type.inventory') }}</div>
            <div class="mt-1 text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.type.inventoryHint') }}</div>
          </button>
        </div>
        <div class="flex justify-end">
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" @click="createOperation" :disabled="!form.type || busy">{{ busy ? t('dataImports.creating') : t('dataImports.continue') }}</button>
        </div>
      </div>

      <div v-else-if="step === 2" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step2Title') }}</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.step2Hint') }}</p>
        <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <button v-for="opt in templateOptions" :key="opt.key" type="button" class="rounded-lg border border-gray-200 p-3 text-left hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900" @click="downloadTemplate(opt.format, opt.locale)">
            <div class="font-medium">{{ opt.label }}</div>
            <div class="text-xs text-gray-500">{{ opt.format.toUpperCase() }} · {{ opt.locale.toUpperCase() }}</div>
          </button>
        </div>
        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 1">{{ t('dataImports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" @click="step = 3">{{ t('dataImports.haveFile') }}</button>
        </div>
      </div>

      <div v-else-if="step === 3" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step3Title') }}</h2>
        <div class="rounded-lg border-2 border-dashed border-gray-300 p-6 text-center dark:border-gray-700" @dragover.prevent @drop.prevent="onDrop">
          <p class="text-sm text-gray-700 dark:text-gray-300">{{ t('dataImports.dropFile', { formats: capabilityFormatsLabel }) }}</p>
          <input ref="fileInput" type="file" :accept="fileAccept" class="mt-3 block w-full text-sm" @change="onFileChange" />
          <p v-if="selectedFile" class="mt-2 text-xs text-gray-500">{{ t('dataImports.selectedFile', { name: selectedFile.name, size: formatFileSize(selectedFile.size) }) }}</p>
          <p v-if="uploadIssue" role="alert" class="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{{ uploadIssueMessage }}</p>
          <p class="mt-2 text-xs text-gray-500">{{ t('dataImports.uploadLimit', { size: formatFileSize(capabilities.max_upload_size_kb * 1024), rows: capabilities.max_rows_per_import }) }}</p>
        </div>

        <div v-if="form.type === 'product_images'" class="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
          <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataImports.archiveTitle') }}</h3>
          <p class="mt-1 text-xs text-gray-600 dark:text-gray-400">{{ t('dataImports.archiveHint') }}</p>
          <input type="file" accept=".zip" class="mt-3 block w-full text-sm" @change="onArchiveChange" />
          <p v-if="selectedArchive" class="mt-2 text-xs text-gray-500">{{ t('dataImports.archiveLabel', { name: selectedArchive.name, size: formatFileSize(selectedArchive.size) }) }}</p>
          <p v-if="archiveIssue" role="alert" class="mt-2 text-xs font-medium text-red-600 dark:text-red-400">{{ archiveIssueMessage }}</p>
          <button v-if="operation && selectedArchive && !archiveIssue" type="button" class="mt-3 rounded-md border px-3 py-1.5 text-xs dark:border-gray-700" :disabled="busy" @click="uploadArchive">{{ t('dataImports.uploadArchive') }}</button>
        </div>

        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 2">{{ t('dataImports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" :disabled="!selectedFile || busy || !operation" @click="uploadFile">{{ busy ? t('dataImports.uploading') : t('dataImports.uploadInspect') }}</button>
        </div>
      </div>

      <div v-else-if="step === 4" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step4Title') }}</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.step4Hint') }}</p>
        <div v-if="mappingCheck.missing_required.length" role="alert" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ t('dataImports.missingRequired', { fields: mappingCheck.missing_required.join(', ') }) }}</div>

        <div v-if="inspection" class="space-y-3 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
          <div>
            <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataImports.inspectionTitle') }}</h3>
            <p class="mt-1 text-xs text-gray-500">{{ t('dataImports.inspectionSummary', { rows: inspection.total_rows, columns: inspection.headers.length }) }}</p>
          </div>
          <div v-if="inspection.warnings?.length" class="rounded-md border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
            <span v-for="(warning, i) in inspection.warnings" :key="i" class="block">{{ warning }}</span>
          </div>
          <div v-if="mappingCheck.duplicates.length" role="alert" class="rounded-md border border-red-200 bg-red-50 p-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ t('dataImports.duplicateHeaders', { fields: mappingCheck.duplicates.join(', ') }) }}</div>
          <div v-if="inspection.sample_rows.length" class="overflow-x-auto">
            <table class="min-w-full divide-y divide-gray-200 text-xs dark:divide-gray-800">
              <thead class="bg-gray-50 dark:bg-gray-900/50"><tr class="text-left text-gray-500"><th v-for="(header, i) in inspection.headers" :key="i" scope="col" class="px-2 py-1.5">{{ header || t('dataImports.emptyHeader') }}</th></tr></thead>
              <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
                <tr v-for="(sample, i) in inspection.sample_rows" :key="i"><td v-for="(cell, j) in sample" :key="j" class="px-2 py-1.5">{{ cell ?? '—' }}</td></tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="overflow-x-auto">
          <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead><tr class="text-left text-xs uppercase tracking-wide text-gray-500"><th class="px-3 py-2">{{ t('dataImports.originalColumn') }}</th><th class="px-3 py-2">{{ t('dataImports.suggested') }}</th><th class="px-3 py-2">{{ t('dataImports.confidence') }}</th><th class="px-3 py-2">{{ t('dataImports.mapTo') }}</th></tr></thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
              <tr v-for="(m, idx) in mappingRows" :key="idx">
                <td class="px-3 py-2 font-medium">{{ m.header || t('dataImports.emptyHeader') }}</td>
                <td class="px-3 py-2">{{ m.field || '—' }}</td>
                <td class="px-3 py-2"><span :class="confidenceClass(m.confidence)">{{ Math.round((m.confidence || 0) * 100) }}%</span></td>
                <td class="px-3 py-2">
                  <BaseSelect v-model="mappingSelection[String(idx)]" class="w-full" :options="mappingFieldOptions" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 3">{{ t('dataImports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" :disabled="busy || !operation" @click="saveMapping">{{ busy ? t('dataImports.saving') : t('dataImports.saveMapping') }}</button>
        </div>
      </div>

      <div v-else-if="step === 5" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step5Title') }}</h2>
        <label v-if="form.type === 'inventory'" class="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <input v-model="form.confirmOpeningBalance" type="checkbox" class="mt-0.5 rounded border-amber-300" />
          <span>{{ t('dataImports.confirmOpeningBalance') }}</span>
        </label>
        <div v-if="previewResult" class="grid gap-3 sm:grid-cols-3 lg:grid-cols-7">
          <div v-for="card in previewCards" :key="card.label" class="rounded-lg border border-gray-200 p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ card.label }}</div><div class="text-lg font-semibold">{{ card.value }}</div></div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="busy || !operation" @click="runPreview">{{ busy ? t('dataImports.validating') : t('dataImports.runPreview') }}</button>
          <input v-model="resultSearch" type="text" :placeholder="t('dataImports.searchRows')" class="rounded-md border-gray-300 text-sm dark:border-gray-700 dark:bg-gray-900" />
          <BaseSelect v-model="resultFilter" class="w-40" :options="resultFilterOptions" />
        </div>
        <div class="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
          <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead class="bg-gray-50 dark:bg-gray-900/50"><tr class="text-left text-xs uppercase tracking-wide text-gray-500"><th class="px-3 py-2">{{ t('dataImports.row') }}</th><th class="px-3 py-2">{{ t('common.status') }}</th><th class="px-3 py-2">{{ t('dataImports.action') }}</th><th class="px-3 py-2">{{ t('dataImports.match') }}</th><th class="px-3 py-2">{{ t('dataImports.errorsWarnings') }}</th></tr></thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
              <tr v-for="row in filteredRows" :key="row.id">
                <td class="px-3 py-2">{{ row.row_number }}</td>
                <td class="px-3 py-2"><span class="rounded px-2 py-0.5 text-xs" :class="statusBadge(row.status)">{{ row.status }}</span></td>
                <td class="px-3 py-2">{{ row.meta?.action || '—' }}</td>
                <td class="px-3 py-2 text-xs text-gray-500">{{ row.match_reference || '—' }}</td>
                <td class="px-3 py-2 text-xs"><div v-for="(e, i) in (row.errors || [])" :key="'e'+i" class="text-red-600 dark:text-red-400">{{ formatIssue(e) }}</div><div v-for="(w, i) in (row.warnings || [])" :key="'w'+i" class="text-amber-600 dark:text-amber-400">{{ formatIssue(w) }}</div><span v-if="!(row.errors?.length || row.warnings?.length)" class="text-gray-400">—</span></td>
              </tr>
              <tr v-if="!filteredRows.length"><td colspan="5" class="px-3 py-6 text-center text-gray-500">{{ t('dataImports.noRows') }}</td></tr>
            </tbody>
          </table>
        </div>

        <div class="rounded-lg border border-gray-200 dark:border-gray-800">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <div>
              <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataImports.rowCorrectionsTitle') }}</h3>
              <p class="mt-1 text-xs text-gray-600 dark:text-gray-400">{{ t('dataImports.rowCorrectionsHint') }}</p>
            </div>
            <span class="text-xs text-gray-500">{{ t('dataImports.correctionsCount', { count: corrections.length }) }}</span>
          </div>
          <div class="space-y-3 p-4">
            <p v-if="correctionsNotice" class="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700 dark:border-blue-900/50 dark:bg-blue-950/30 dark:text-blue-300">{{ correctionsNotice }}</p>
            <p v-if="correctionsError" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ correctionsError }}</p>

            <div class="grid gap-2 sm:grid-cols-12">
              <label class="block sm:col-span-2">
                <span class="text-xs font-medium">{{ t('dataImports.correctionRow') }}</span>
                <input v-model="correctionDraft.row" type="text" inputmode="numeric" class="mt-1 block w-full rounded-md border-gray-300 text-sm dark:border-gray-700 dark:bg-gray-900" />
              </label>
              <label class="block sm:col-span-4">
                <span class="text-xs font-medium">{{ t('dataImports.correctionField') }}</span>
                <BaseSelect v-model="correctionDraft.field" :options="correctionFieldOptions" />
              </label>
              <label class="block sm:col-span-4">
                <span class="text-xs font-medium">{{ t('dataImports.correctionValue') }}</span>
                <input v-model="correctionDraft.value" type="text" class="mt-1 block w-full rounded-md border-gray-300 text-sm dark:border-gray-700 dark:bg-gray-900" />
              </label>
              <div class="flex items-end sm:col-span-2">
                <button type="button" class="w-full rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="busy" @click="addCorrection">{{ t('dataImports.correctionAdd') }}</button>
              </div>
            </div>

            <div v-if="corrections.length" class="overflow-x-auto">
              <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
                <thead><tr class="text-left text-xs uppercase tracking-wide text-gray-500"><th class="px-3 py-2">{{ t('dataImports.correctionRow') }}</th><th class="px-3 py-2">{{ t('dataImports.correctionField') }}</th><th class="px-3 py-2">{{ t('dataImports.correctionValue') }}</th><th class="px-3 py-2"></th></tr></thead>
                <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
                  <tr v-for="(c, i) in corrections" :key="`${c.row}:${c.field}`">
                    <td class="px-3 py-2">{{ c.row }}</td>
                    <td class="px-3 py-2">{{ c.field }}</td>
                    <td class="px-3 py-2"><input v-model="c.value" type="text" class="w-full rounded-md border-gray-300 text-sm dark:border-gray-700 dark:bg-gray-900" /></td>
                    <td class="px-3 py-2 text-right"><button type="button" class="text-red-600 hover:underline dark:text-red-400" :aria-label="t('dataImports.correctionRemoveLabel', { row: c.row, field: c.field })" @click="removeCorrection(i)">{{ t('dataImports.correctionRemove') }}</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-else class="text-sm text-gray-500">{{ t('dataImports.rowCorrectionsEmpty') }}</p>

            <p class="text-xs text-amber-700 dark:text-amber-300">{{ t('dataImports.correctionsPreviewNotice') }}</p>

            <div class="flex flex-wrap gap-2">
              <button type="button" class="rounded-lg bg-brand-700 px-3 py-2 text-sm font-medium text-white hover:bg-brand-800" :disabled="busy || !operation" @click="saveCorrections">{{ busy ? t('dataImports.savingCorrections') : t('dataImports.saveCorrections') }}</button>
              <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="busy || !operation || !corrections.length" @click="clearCorrections">{{ t('dataImports.clearCorrections') }}</button>
            </div>
          </div>
        </div>

        <div v-if="canUseAi" class="rounded-lg border border-gray-200 dark:border-gray-800">
          <div class="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-4 py-3 dark:border-gray-800">
            <div>
              <h3 class="text-sm font-medium text-gray-900 dark:text-gray-100">{{ t('dataImports.aiTitle') }}</h3>
              <p class="mt-1 text-xs text-gray-600 dark:text-gray-400">{{ t('dataImports.aiHint') }}</p>
            </div>
            <button type="button" class="rounded-lg border px-3 py-2 text-sm dark:border-gray-700" :disabled="!previewResult || aiLoading || busy" @click="requestAiSuggestions">{{ aiLoading ? t('dataImports.aiAsking') : t('dataImports.aiAsk') }}</button>
          </div>
          <div class="space-y-3 p-4">
            <p v-if="aiError" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">{{ aiError }}</p>
            <template v-else-if="aiResult">
              <p class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ aiResult.notice || t('dataImports.aiNotice') }}</p>
              <div v-if="aiResult.summary" class="text-sm"><span class="font-medium">{{ t('dataImports.aiSummary') }}</span> {{ aiResult.summary }}</div>
              <ul v-if="aiResult.warnings.length" class="list-disc space-y-1 ps-5 text-sm text-amber-700 dark:text-amber-300"><li v-for="(w, i) in aiResult.warnings" :key="i">{{ w }}</li></ul>

              <div>
                <h4 class="text-sm font-medium">{{ t('dataImports.aiMappingSuggestions') }}</h4>
                <p v-if="!aiResult.mapping_suggestions.length" class="text-sm text-gray-500">{{ t('dataImports.aiNoMappingSuggestions') }}</p>
                <ul v-else class="mt-2 space-y-2">
                  <li v-for="s in aiResult.mapping_suggestions" :key="`${s.header_index}:${s.field}`" class="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                    <div class="text-sm">
                      <span class="font-medium">{{ s.header }}</span> → <span class="font-mono">{{ s.field }}</span>
                      <p class="text-xs text-gray-500">{{ s.rationale }}</p>
                    </div>
                    <button type="button" class="rounded-md border px-3 py-1.5 text-xs dark:border-gray-700" @click="applyMappingSuggestion(s)">{{ t('dataImports.aiApplyMapping') }}</button>
                  </li>
                </ul>
              </div>

              <div>
                <h4 class="text-sm font-medium">{{ t('dataImports.aiRowCorrections') }}</h4>
                <p v-if="!aiResult.row_corrections.length" class="text-sm text-gray-500">{{ t('dataImports.aiNoRowCorrections') }}</p>
                <ul v-else class="mt-2 space-y-2">
                  <li v-for="c in aiResult.row_corrections" :key="`${c.row}:${c.field}`" class="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-gray-200 p-3 dark:border-gray-800">
                    <div class="text-sm">
                      <span class="font-medium">{{ t('dataImports.correctionRow') }} {{ c.row }}</span> · <span class="font-mono">{{ c.field }}</span> = <span>{{ c.value ?? '—' }}</span>
                      <p class="text-xs text-gray-500">{{ c.rationale }}</p>
                    </div>
                    <button type="button" class="rounded-md border px-3 py-1.5 text-xs dark:border-gray-700" @click="addSuggestionToCorrections(c)">{{ t('dataImports.aiAddCorrection') }}</button>
                  </li>
                </ul>
              </div>

              <p class="text-xs text-gray-500">{{ t('dataImports.aiUsage', { model: aiResult.usage.model, tokens: aiResult.usage.total_tokens }) }}</p>
            </template>
            <p v-else class="text-sm text-gray-500">{{ t('dataImports.aiIdle') }}</p>
          </div>
        </div>

        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 4">{{ t('dataImports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" :disabled="!previewResult" @click="step = 6">{{ t('dataImports.continue') }}</button>
        </div>
      </div>

      <div v-else-if="step === 6" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step6Title') }}</h2>
        <div class="grid gap-4 sm:grid-cols-2">
          <BaseSelect v-model="form.strategy" :label="t('dataImports.importStrategy')" :options="strategyOptions" />
          <label class="block"><span class="text-sm font-medium">{{ t('dataImports.storeContext') }}</span>
            <input v-model="form.storeIdInput" type="text" inputmode="numeric" :placeholder="t('dataImports.storePlaceholder')" class="mt-1 block w-full rounded-md border-gray-300 dark:border-gray-700 dark:bg-gray-900" />
            <span class="mt-1 block text-xs text-gray-500">{{ t('dataImports.storeHint') }}</span>
          </label>
        </div>
        <div class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">{{ t('dataImports.strategyWarning') }}</div>
        <label v-if="form.strategy !== 'validate_only'" class="flex items-start gap-2 rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900 dark:border-brand-800 dark:bg-brand-900/20 dark:text-brand-100">
          <input v-model="writeConfirmed" type="checkbox" class="mt-0.5 rounded border-brand-300" />
          <span>{{ t('dataImports.confirmWrite') }}</span>
        </label>
        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 5">{{ t('dataImports.back') }}</button>
          <button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800 disabled:opacity-50" :disabled="!canExecute || busy || !operation || (!writeConfirmed && form.strategy !== 'validate_only')" @click="executeImport">{{ busy ? t('dataImports.starting') : t('dataImports.startImport') }}</button>
        </div>
      </div>

      <div v-else-if="step === 7" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step7Title') }}</h2>
        <p class="text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.step7Hint') }}</p>
        <div v-if="operation" class="space-y-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{{ t('dataImports.statusLabel') }} <strong>{{ operation.status }}</strong></span><span>{{ t('dataImports.progressLabel', { percent: progressPercent }) }} · {{ t('dataImports.processed', { processed: operation.processed_rows || 0, total: operation.total_rows || previewResult?.summary.stats.total || 0 }) }}</span></div>
          <div class="h-2 w-full overflow-hidden rounded bg-gray-200 dark:bg-gray-800" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100" :aria-label="t('dataImports.progressLabel', { percent: progressPercent })"><div class="h-full bg-brand-700 transition-all" :style="{ width: progressPercent + '%' }"></div></div>
          <div class="grid gap-3 sm:grid-cols-5">
            <div class="rounded-lg border p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ t('dataImports.stats.created') }}</div><div class="font-semibold">{{ operation.created_rows || 0 }}</div></div>
            <div class="rounded-lg border p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ t('dataImports.stats.updated') }}</div><div class="font-semibold">{{ operation.updated_rows || 0 }}</div></div>
            <div class="rounded-lg border p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ t('dataImports.rowStatus.skipped') }}</div><div class="font-semibold">{{ operation.skipped_rows || 0 }}</div></div>
            <div class="rounded-lg border p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ t('dataImports.rowStatus.failed') }}</div><div class="font-semibold">{{ operation.failed_rows || 0 }}</div></div>
            <div class="rounded-lg border p-3 dark:border-gray-800"><div class="text-xs text-gray-500">{{ t('dataImports.stats.valid') }}</div><div class="font-semibold">{{ operation.valid_rows || 0 }}</div></div>
          </div>
        </div>
        <div class="flex justify-between">
          <button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="step = 6" :disabled="isRunning">{{ t('dataImports.back') }}</button>
          <div class="flex gap-2"><button v-if="canCancel && isCancellable" type="button" class="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 dark:border-red-800 dark:text-red-300" @click="cancelImport">{{ t('dataImports.cancel') }}</button><button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" @click="goToResults" :disabled="isRunning">{{ t('dataImports.viewResults') }}</button></div>
        </div>
      </div>

      <div v-else-if="step === 8" class="space-y-4">
        <h2 class="text-lg font-medium">{{ t('dataImports.step8Title') }}</h2>
        <div v-if="operation" class="rounded-lg border border-gray-200 p-4 dark:border-gray-800">
          <div class="flex flex-wrap items-center gap-3"><span class="rounded px-2 py-1 text-xs font-medium" :class="statusBadge(operation.status)">{{ operation.status }}</span><span class="text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.fileLabel', { name: operation.original_filename || '—' }) }}</span><span class="text-sm text-gray-600 dark:text-gray-400">{{ t('dataImports.typeLabel', { type: operationTypeLabel(operation.type) }) }}</span></div>
          <div class="mt-3 grid gap-3 sm:grid-cols-5"><div><div class="text-xs text-gray-500">{{ t('dataImports.stats.created') }}</div><div class="font-semibold">{{ operation.created_rows || 0 }}</div></div><div><div class="text-xs text-gray-500">{{ t('dataImports.stats.updated') }}</div><div class="font-semibold">{{ operation.updated_rows || 0 }}</div></div><div><div class="text-xs text-gray-500">{{ t('dataImports.rowStatus.skipped') }}</div><div class="font-semibold">{{ operation.skipped_rows || 0 }}</div></div><div><div class="text-xs text-gray-500">{{ t('dataImports.rowStatus.failed') }}</div><div class="font-semibold">{{ operation.failed_rows || 0 }}</div></div><div><div class="text-xs text-gray-500">{{ t('dataImports.stats.processed') }}</div><div class="font-semibold">{{ operation.processed_rows || 0 }}</div></div></div>
          <p v-if="operation.failure_reason" class="mt-3 text-sm text-red-600 dark:text-red-400">{{ operation.failure_reason }}</p>
        </div>
        <div class="flex flex-wrap gap-2"><button type="button" class="rounded-lg border px-4 py-2 text-sm dark:border-gray-700" @click="loadResults">{{ t('dataImports.refreshResults') }}</button><button v-if="canDownloadErrorReport" type="button" class="rounded-lg border border-red-300 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-950/30" :disabled="busy" @click="downloadErrorReport">{{ busy ? t('dataImports.downloadingReport') : t('dataImports.downloadErrorReport') }}</button><button v-if="canRetry && isRetryable" type="button" class="rounded-lg border border-amber-300 px-4 py-2 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-200" @click="retryImport">{{ t('dataImports.retryFailed') }}</button><button type="button" class="rounded-lg bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-800" @click="startNew">{{ t('dataImports.startNew') }}</button></div>
        <div class="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-800">
          <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
            <thead class="bg-gray-50 dark:bg-gray-900/50"><tr class="text-left text-xs uppercase tracking-wide text-gray-500"><th class="px-3 py-2">{{ t('dataImports.row') }}</th><th class="px-3 py-2">{{ t('common.status') }}</th><th class="px-3 py-2">{{ t('dataImports.entity') }}</th><th class="px-3 py-2">{{ t('dataImports.errors') }}</th></tr></thead>
            <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
              <tr v-for="row in previewRows" :key="row.id"><td class="px-3 py-2">{{ row.row_number }}</td><td class="px-3 py-2"><span class="rounded px-2 py-0.5 text-xs" :class="statusBadge(row.status)">{{ row.status }}</span></td><td class="px-3 py-2 text-xs">{{ row.entity_type || '—' }} <span v-if="row.entity_id">#{{ row.entity_id }}</span></td><td class="px-3 py-2 text-xs text-red-600 dark:text-red-400"><div v-for="(e, i) in (row.errors || [])" :key="i">{{ formatIssue(e) }}</div><span v-if="!(row.errors?.length)" class="text-gray-400">—</span></td></tr>
              <tr v-if="!previewRows.length"><td colspan="4" class="px-3 py-6 text-center text-gray-500">{{ t('dataImports.noRowResults') }}</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="rounded-xl border border-gray-200 bg-white p-4 shadow-sm dark:border-gray-800 dark:bg-gray-950 sm:p-6">
      <div class="mb-3 flex items-center justify-between"><h2 class="text-lg font-medium">{{ t('dataImports.historyTitle') }}</h2></div>
      <div class="overflow-x-auto">
        <table class="min-w-full divide-y divide-gray-200 text-sm dark:divide-gray-800">
          <thead class="bg-gray-50 dark:bg-gray-900/50"><tr class="text-left text-xs uppercase tracking-wide text-gray-500"><th class="px-3 py-2">{{ t('dataImports.file') }}</th><th class="px-3 py-2">{{ t('dataImports.typeColumn') }}</th><th class="px-3 py-2">{{ t('dataImports.strategyColumn') }}</th><th class="px-3 py-2">{{ t('common.status') }}</th><th class="px-3 py-2">{{ t('dataImports.counters') }}</th><th class="px-3 py-2">{{ t('dataImports.started') }}</th><th class="px-3 py-2">{{ t('dataImports.finished') }}</th><th class="px-3 py-2"></th></tr></thead>
          <tbody class="divide-y divide-gray-100 dark:divide-gray-900">
            <tr v-for="op in history" :key="op.id"><td class="px-3 py-2">{{ op.original_filename || '—' }}</td><td class="px-3 py-2">{{ operationTypeLabel(op.type) }}</td><td class="px-3 py-2">{{ strategyLabel(op.strategy) }}</td><td class="px-3 py-2"><span class="rounded px-2 py-0.5 text-xs" :class="statusBadge(op.status)">{{ op.status }}</span></td><td class="px-3 py-2 text-xs">{{ op.created_rows || 0 }} / {{ op.updated_rows || 0 }} / {{ op.skipped_rows || 0 }} / {{ op.failed_rows || 0 }}</td><td class="px-3 py-2 text-xs">{{ formatDate(op.started_at || op.created_at) }}</td><td class="px-3 py-2 text-xs">{{ formatDate(op.completed_at) }}</td><td class="px-3 py-2"><button type="button" class="text-brand-700 hover:underline disabled:opacity-50" @click="openOperation(op)">{{ t('dataImports.view') }}</button></td></tr>
            <tr v-if="!history.length"><td colspan="8" class="px-3 py-6 text-center text-gray-500">{{ t('dataImports.noHistory') }}</td></tr>
          </tbody>
        </table>
      </div>
    </section>
    </div>

    <div v-if="tab === 'exports'" id="data-management-exports-panel" role="tabpanel" aria-labelledby="data-management-exports-tab">
      <DataExportsPanel />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { dataImportService, type AiImportMappingSuggestion, type AiImportRowCorrection, type AiImportSuggestion, type DataImportOperation, type DataImportRowResult, type DataImportStrategy, type DataImportType, type DataTransferFormat, type ImportCapabilities, type ImportInspection, type ImportPreviewResult, type RowCorrection } from '@/services/dataImportService'
import DataExportsPanel from '@/pages/data/DataExportsPanel.vue'
import { useI18n } from '@/i18n'
import { useAuthStore } from '@/stores/authStore'
import { useRoute, useRouter } from 'vue-router'
import { aiErrorMessage } from '@/utils/ai'
import { formatFileSize, validateImportArchive, validateImportFile, type ImportFileIssue } from '@/utils/dataTransferFiles'
import BaseSelect from '@/components/ui/BaseSelect.vue'

const { t } = useI18n()
const auth = useAuthStore()
const route = useRoute()
const router = useRouter()
const canCreate = computed(() => auth.can('data_import.create'))
const canExecute = computed(() => auth.can('data_import.execute'))
const canCancel = computed(() => auth.can('data_import.cancel'))
const canRetry = computed(() => auth.can('data_import.retry'))
const canExportView = computed(() => auth.can('data_export.view'))
const canUseAi = computed(() => auth.can('ai.use'))
const tab = ref<'imports' | 'exports'>(route.name === 'data.exports' ? 'exports' : 'imports')

const steps = computed(() => [
  t('dataImports.steps.type'),
  t('dataImports.steps.template'),
  t('dataImports.steps.upload'),
  t('dataImports.steps.mapping'),
  t('dataImports.steps.preview'),
  t('dataImports.steps.configure'),
  t('dataImports.steps.execute'),
  t('dataImports.steps.results'),
])
const step = ref(1)
const busy = ref(false)
const error = ref('')
const info = ref('')
const history = ref<DataImportOperation[]>([])
const operation = ref<DataImportOperation | null>(null)
const inspection = ref<ImportInspection | null>(null)
const previewResult = ref<ImportPreviewResult | null>(null)
const previewRows = ref<DataImportRowResult[]>([])
const selectedFile = ref<File | null>(null)
const selectedArchive = ref<File | null>(null)
const uploadIssue = ref<ImportFileIssue | null>(null)
const archiveIssue = ref<ImportFileIssue | null>(null)
const capabilities = ref<ImportCapabilities>({
  formats: ['csv'],
  supports_xlsx: false,
  max_upload_size_kb: 10240,
  max_archive_size_kb: 102400,
  max_rows_per_import: 10000,
})
const writeConfirmed = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const mappingSelection = ref<Record<string, string>>({})
const mappingCheck = ref<{ duplicates: string[]; missing_required: string[] }>({ duplicates: [], missing_required: [] })
const resultSearch = ref('')
const resultFilter = ref('')
const corrections = ref<RowCorrection[]>([])
const correctionsNotice = ref('')
const correctionsError = ref('')
const correctionDraft = reactive({ row: '', field: '', value: '' })
const aiLoading = ref(false)
const aiError = ref('')
const aiResult = ref<AiImportSuggestion | null>(null)
let pollTimer: number | undefined

const form = reactive({ type: 'products' as DataImportType, strategy: 'create_or_update' as DataImportStrategy, storeIdInput: '', confirmOpeningBalance: false })

const typeLabel = computed(() => {
  switch (form.type) {
    case 'products': return t('dataImports.type.products')
    case 'product_variants': return t('dataImports.type.productVariants')
    case 'product_images': return t('dataImports.type.productImages')
    case 'inventory': return t('dataImports.type.inventory')
    default: return t('dataImports.type.categories')
  }
})

const capabilityFormatsLabel = computed(() => capabilities.value.formats.map((f) => f.toUpperCase()).join(' / '))
const fileAccept = computed(() => capabilities.value.formats.map((f) => `.${f}`).join(','))
const templateOptions = computed(() => capabilities.value.formats.flatMap((format) => [
  { key: `${format}-en`, label: t('dataImports.templateStandard', { type: typeLabel.value }), format, locale: 'en' as const },
  { key: `${format}-ar`, label: t('dataImports.templateArabic', { type: typeLabel.value }), format, locale: 'ar' as const },
]))
const uploadIssueMessage = computed(() => {
  if (uploadIssue.value === 'empty') return t('dataImports.fileEmpty')
  if (uploadIssue.value === 'unsupported') return t('dataImports.fileUnsupported', { formats: capabilityFormatsLabel.value })
  if (uploadIssue.value === 'too-large') return t('dataImports.fileTooLarge', { size: formatFileSize(capabilities.value.max_upload_size_kb * 1024) })
  return ''
})
const archiveIssueMessage = computed(() => {
  if (archiveIssue.value === 'empty') return t('dataImports.archiveEmpty')
  if (archiveIssue.value === 'unsupported') return t('dataImports.archiveUnsupported')
  if (archiveIssue.value === 'too-large') return t('dataImports.archiveTooLarge', { size: formatFileSize(capabilities.value.max_archive_size_kb * 1024) })
  return ''
})

const availableFields = computed(() => {
  if (form.type === 'products') return ['name','sku','slug','category','price','cost','status','description','short_description','store','is_taxable','barcode','seo_title','seo_description']
  if (form.type === 'product_variants') return ['product','sku','name','barcode','price','cost','is_default','position','store']
  if (form.type === 'product_images') return ['product','image_url','image_path','is_primary','sort_order','alt_text','caption','store']
  if (form.type === 'inventory') return ['store','variant_sku','product','movement','quantity','destination_store','reference','note']
  return ['name','name_ar','slug','description','description_ar','parent','is_active','sort_order']
})

const mappingFieldOptions = computed(() => [
  { value: '', label: t('dataImports.ignoreOption') },
  ...availableFields.value.map((field) => ({ value: field, label: field })),
])
const correctionFieldOptions = computed(() => [
  { value: '', label: t('dataImports.correctionSelectField') },
  ...availableFields.value.map((field) => ({ value: field, label: field })),
])
const resultFilterOptions = computed(() => [
  { value: '', label: t('dataImports.allRows') },
  { value: 'invalid', label: t('dataImports.stats.invalid') },
  { value: 'valid', label: t('dataImports.stats.valid') },
  { value: 'failed', label: t('dataImports.rowStatus.failed') },
  { value: 'skipped', label: t('dataImports.rowStatus.skipped') },
])
const strategyOptions = computed(() => [
  { value: 'create_or_update', label: t('dataImports.strategies.createOrUpdate') },
  { value: 'create_only', label: t('dataImports.strategies.createOnly') },
  { value: 'update_only', label: t('dataImports.strategies.updateOnly') },
  { value: 'skip_duplicates', label: t('dataImports.strategies.skipDuplicates') },
  { value: 'validate_only', label: t('dataImports.strategies.validateOnly') },
])

const mappingRows = computed(() => {
  const mappings = inspection.value?.suggestions?.mappings || {}
  return Object.keys(mappings).sort((a,b)=>Number(a)-Number(b)).map((k) => ({ index: k, ...(mappings as any)[k] }))
})

const previewCards = computed(() => {
  const s = previewResult.value?.summary.stats
  if (!s) return []
  const cards = [
    { label: t('dataImports.stats.total'), value: s.total },
    { label: t('dataImports.stats.valid'), value: s.valid },
    { label: t('dataImports.stats.invalid'), value: s.invalid },
    { label: t('dataImports.stats.duplicate'), value: s.duplicate },
    { label: t('dataImports.stats.create'), value: s.create },
    { label: t('dataImports.stats.update'), value: s.update },
    { label: t('dataImports.stats.skip'), value: s.skip },
  ]
  if (form.type === 'inventory') {
    cards.push(
      { label: t('dataImports.stats.opening'), value: s.opening ?? 0 },
      { label: t('dataImports.stats.receipt'), value: s.receipt ?? 0 },
      { label: t('dataImports.stats.adjustment'), value: s.adjustment ?? 0 },
      { label: t('dataImports.stats.transfer'), value: s.transfer ?? 0 },
    )
  }
  return cards
})

const filteredRows = computed(() => {
  const q = resultSearch.value.trim().toLowerCase()
  return previewRows.value.filter((r) => {
    if (resultFilter.value && r.status !== resultFilter.value) return false
    if (!q) return true
    return (JSON.stringify(r.errors || []).toLowerCase() + ' ' + (r.match_reference || '').toLowerCase()).includes(q)
  })
})

const isRunning = computed(() => ['queued', 'processing', 'validating', 'inspecting'].includes(operation.value?.status || ''))
const isCancellable = computed(() => ['requested','uploaded','inspecting','mapping','validating','awaiting_confirmation','queued'].includes(operation.value?.status || ''))
const isRetryable = computed(() => ['failed','completed_with_errors'].includes(operation.value?.status || ''))
const canDownloadErrorReport = computed(() => auth.can('data_import.history.view')
  && !!operation.value
  && (
    (operation.value.invalid_rows || 0) > 0
    || (operation.value.failed_rows || 0) > 0
    || ['failed', 'completed_with_errors'].includes(operation.value.status)
  ))
const progressPercent = computed(() => {
  const reported = Number((operation.value?.progress as { percent?: unknown } | null)?.percent)
  if (Number.isFinite(reported) && reported >= 0) return Math.min(100, Math.round(reported))
  const total = operation.value?.total_rows || previewResult.value?.summary.stats.total || 0
  const processed = operation.value?.processed_rows || 0
  if (!total) return isRunning.value ? 10 : 0
  return Math.min(100, Math.round((processed / total) * 100))
})

function operationTypeLabel(type?: string) {
  switch (type) {
    case 'products': return t('dataImports.type.products')
    case 'product_variants': return t('dataImports.type.productVariants')
    case 'product_images': return t('dataImports.type.productImages')
    case 'inventory': return t('dataImports.type.inventory')
    case 'categories': return t('dataImports.type.categories')
    default: return type || '—'
  }
}
function strategyLabel(strategy?: string | null) {
  switch (strategy) {
    case 'create_or_update': return t('dataImports.strategies.createOrUpdate')
    case 'create_only': return t('dataImports.strategies.createOnly')
    case 'update_only': return t('dataImports.strategies.updateOnly')
    case 'skip_duplicates': return t('dataImports.strategies.skipDuplicates')
    case 'validate_only': return t('dataImports.strategies.validateOnly')
    default: return strategy || '—'
  }
}
function errorMessage(e: unknown) { const anyErr = e as any; return anyErr?.response?.data?.message || anyErr?.message || t('dataImports.genericError') }
function setError(e: unknown) { error.value = errorMessage(e) }
function clearMessages() { error.value = ''; info.value = '' }
function formatDate(value?: string | null) { if (!value) return '—'; try { return new Date(value).toLocaleString() } catch { return value } }
function confidenceClass(c?: number) { const v=c||0; if(v>=0.9) return 'text-green-700 dark:text-green-300'; if(v>=0.75) return 'text-amber-700 dark:text-amber-300'; return 'text-gray-500' }
function statusBadge(status?: string) {
  switch (status) {
    case 'completed': case 'imported': case 'valid': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-200'
    case 'completed_with_errors': case 'duplicate': case 'skipped': return 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200'
    case 'failed': case 'invalid': case 'cancelled': return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-200'
    case 'queued': case 'processing': case 'validating': case 'inspecting': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200'
    default: return 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-200'
  }
}
function formatIssue(issue: any) { if (!issue) return ''; if (typeof issue === 'string') return issue; const col = issue.column ? `[${issue.column}] ` : ''; return `${col}${issue.message || issue.code || 'Issue'}` }

function startNew() { stopPolling(); step.value = 1; operation.value = null; inspection.value = null; previewResult.value = null; previewRows.value = []; selectedFile.value = null; selectedArchive.value = null; uploadIssue.value = null; archiveIssue.value = null; mappingSelection.value = {}; mappingCheck.value = { duplicates: [], missing_required: [] }; form.confirmOpeningBalance = false; writeConfirmed.value = false; corrections.value = []; correctionsNotice.value = ''; correctionsError.value = ''; correctionDraft.row = ''; correctionDraft.field = ''; correctionDraft.value = ''; aiResult.value = null; aiError.value = ''; clearMessages() }
async function loadCapabilities(): Promise<void> {
  try {
    capabilities.value = await dataImportService.capabilities()
  } catch {
    // Defaults stay CSV-only when metadata is unavailable; the server is authoritative.
  }
}
async function createOperation() { clearMessages(); busy.value = true; try { operation.value = await dataImportService.create({ type: form.type, strategy: form.strategy }); step.value = 2 } catch (e) { setError(e) } finally { busy.value = false } }
async function downloadTemplate(format: DataTransferFormat, locale: 'en' | 'ar') { clearMessages(); try { await dataImportService.downloadTemplate(form.type, format, locale) } catch (e) { setError(e) } }
function chooseFile(file: File | null): void {
  if (!file) {
    selectedFile.value = null
    uploadIssue.value = null
    return
  }
  uploadIssue.value = validateImportFile(file, capabilities.value.formats, capabilities.value.max_upload_size_kb * 1024)
  selectedFile.value = uploadIssue.value ? null : file
}
function onFileChange(ev: Event): void {
  const input = ev.target as HTMLInputElement
  chooseFile(input.files?.[0] ?? null)
}
function onDrop(ev: DragEvent): void {
  chooseFile(ev.dataTransfer?.files?.[0] ?? null)
}
function onArchiveChange(ev: Event): void {
  const file = (ev.target as HTMLInputElement).files?.[0] ?? null
  archiveIssue.value = file ? validateImportArchive(file, capabilities.value.max_archive_size_kb * 1024) : null
  selectedArchive.value = archiveIssue.value ? null : file
}
async function uploadArchive() {
  if (!operation.value || !selectedArchive.value) return
  clearMessages(); busy.value = true
  try {
    const res = await dataImportService.uploadArchive(operation.value.id, selectedArchive.value)
    operation.value = res.operation
    info.value = t('dataImports.archiveUploaded')
  } catch (e) { setError(e) } finally { busy.value = false }
}
async function uploadFile() {
  if (!operation.value || !selectedFile.value) return
  clearMessages(); busy.value = true
  try {
    const res = await dataImportService.upload(operation.value.id, selectedFile.value)
    operation.value = res.operation
    inspection.value = res.inspection
    mappingSelection.value = {}
    const mappings = res.inspection?.suggestions?.mappings || {}
    Object.entries(mappings).forEach(([idx, m]: any) => { mappingSelection.value[idx] = m.field || '' })
    mappingCheck.value = { duplicates: res.inspection?.suggestions?.duplicates || [], missing_required: res.inspection?.suggestions?.missing_required || [] }
    step.value = 4
  } catch (e) { setError(e) } finally { busy.value = false }
}
async function saveMapping() {
  if (!operation.value) return
  clearMessages(); busy.value = true
  try {
    const payload: Record<string, string | null> = {}
    Object.entries(mappingSelection.value).forEach(([k, v]) => { payload[k] = v || null })
    const res = await dataImportService.saveMapping(operation.value.id, payload, form.strategy)
    operation.value = res.operation
    syncCorrections(res.operation)
    aiResult.value = null
    mappingCheck.value = { duplicates: res.mapping_check?.duplicates || [], missing_required: res.mapping_check?.missing_required || [] }
    if (mappingCheck.value.missing_required.length) { info.value = t('dataImports.missingRequiredInfo'); return }
    step.value = 5
  } catch (e) { setError(e) } finally { busy.value = false }
}
async function runPreview() {
  if (!operation.value) return
  clearMessages(); busy.value = true
  try {
    const storeId = form.storeIdInput.trim() ? Number(form.storeIdInput.trim()) : undefined
    const res = await dataImportService.preview(operation.value.id, {
      strategy: form.strategy,
      store_id: storeId,
      confirm_opening_balance: form.type === 'inventory' ? form.confirmOpeningBalance : undefined,
    })
    previewResult.value = res
    operation.value = res.operation
    syncCorrections(res.operation)
    // Suggestions and the "needs preview" notice describe the previous
    // invalid set; a fresh preview supersedes both.
    correctionsNotice.value = ''
    aiResult.value = null
    aiError.value = ''
    await loadResults()
  } catch (e) { setError(e) } finally { busy.value = false }
}
async function loadResults() { if (!operation.value) return; try { const res = await dataImportService.results(operation.value.id, { per_page: 100 }); previewRows.value = res.data || [] } catch { /* ignore */ } }
async function downloadErrorReport(): Promise<void> {
  if (!operation.value) return
  clearMessages(); busy.value = true
  try {
    await dataImportService.downloadErrorReport(operation.value.id)
    info.value = t('dataImports.errorReportStarted')
  } catch (e) { setError(e) } finally { busy.value = false }
}

function syncCorrections(op: DataImportOperation) {
  corrections.value = (op.row_corrections ?? []).map((c) => ({ row: c.row, field: c.field, value: c.value }))
}
function addOrReplaceCorrection(correction: RowCorrection) {
  const index = corrections.value.findIndex((c) => c.row === correction.row && c.field === correction.field)
  if (index >= 0) corrections.value.splice(index, 1, correction)
  else corrections.value.push(correction)
  corrections.value.sort((a, b) => a.row - b.row || a.field.localeCompare(b.field))
}
function addCorrection() {
  correctionsError.value = ''
  const row = Number(correctionDraft.row.trim())
  const maxRow = (operation.value?.total_rows || 0) + 1
  if (!Number.isInteger(row) || row < 2 || row > maxRow) {
    correctionsError.value = t('dataImports.correctionInvalidRow', { max: maxRow })
    return
  }
  if (!correctionDraft.field) {
    correctionsError.value = t('dataImports.correctionFieldRequired')
    return
  }
  const value = correctionDraft.value.trim()
  addOrReplaceCorrection({ row, field: correctionDraft.field, value: value === '' ? null : value })
  correctionsNotice.value = ''
  correctionDraft.row = ''
  correctionDraft.value = ''
}
function removeCorrection(index: number) {
  corrections.value.splice(index, 1)
  correctionsNotice.value = ''
}
async function saveCorrections() {
  if (!operation.value) return
  correctionsError.value = ''
  correctionsNotice.value = ''
  clearMessages(); busy.value = true
  try {
    const res = await dataImportService.saveCorrections(operation.value.id, corrections.value, true)
    operation.value = res.operation
    syncCorrections(res.operation)
    // The server discarded the preview when the corrections changed.
    previewResult.value = null
    previewRows.value = []
    aiResult.value = null
    info.value = t('dataImports.correctionsSaved')
    correctionsNotice.value = t('dataImports.correctionsNeedPreview')
  } catch (e) { correctionsError.value = errorMessage(e) } finally { busy.value = false }
}
async function clearCorrections() {
  if (!operation.value) return
  correctionsError.value = ''
  correctionsNotice.value = ''
  clearMessages(); busy.value = true
  try {
    const res = await dataImportService.clearCorrections(operation.value.id)
    operation.value = res.operation
    syncCorrections(res.operation)
    previewResult.value = null
    previewRows.value = []
    aiResult.value = null
    info.value = t('dataImports.correctionsCleared')
    correctionsNotice.value = t('dataImports.correctionsNeedPreview')
  } catch (e) { correctionsError.value = errorMessage(e) } finally { busy.value = false }
}
async function requestAiSuggestions() {
  if (!operation.value) return
  aiLoading.value = true
  aiError.value = ''
  try {
    aiResult.value = await dataImportService.aiSuggestions(operation.value.id)
  } catch (e) {
    aiResult.value = null
    aiError.value = aiErrorMessage(e, t)
  } finally { aiLoading.value = false }
}
function applyMappingSuggestion(suggestion: AiImportMappingSuggestion) {
  mappingSelection.value[String(suggestion.header_index)] = suggestion.field
  correctionsNotice.value = ''
  info.value = t('dataImports.aiMappingApplied', { header: suggestion.header, field: suggestion.field })
  step.value = 4
}
function addSuggestionToCorrections(suggestion: AiImportRowCorrection) {
  addOrReplaceCorrection({ row: suggestion.row, field: suggestion.field, value: suggestion.value })
  correctionsError.value = ''
  correctionsNotice.value = t('dataImports.aiCorrectionAdded', { row: suggestion.row, field: suggestion.field })
}
async function executeImport() {
  if (!operation.value) return
  clearMessages(); busy.value = true
  try {
    const payload: Record<string, string | null> = {}
    Object.entries(mappingSelection.value).forEach(([k, v]) => { payload[k] = v || null })
    await dataImportService.saveMapping(operation.value.id, payload, form.strategy)
    operation.value = await dataImportService.execute(operation.value.id)
    step.value = 7
    startPolling()
  } catch (e) { setError(e) } finally { busy.value = false }
}
async function poll() { if (!operation.value) return; try { const op = await dataImportService.get(operation.value.id); operation.value = op; if (!isRunning.value) { stopPolling(); await loadResults() } } catch { /* ignore */ } }
function startPolling() { stopPolling(); pollTimer = window.setInterval(poll, 2500) }
function stopPolling() { if (pollTimer) { clearInterval(pollTimer); pollTimer = undefined } }
function goToResults() { stopPolling(); step.value = 8; void loadHistory(); void loadResults() }
async function cancelImport() { if (!operation.value) return; clearMessages(); busy.value = true; try { operation.value = await dataImportService.cancel(operation.value.id); stopPolling(); await loadHistory() } catch (e) { setError(e) } finally { busy.value = false } }
async function retryImport() { if (!operation.value) return; clearMessages(); busy.value = true; try { operation.value = await dataImportService.retry(operation.value.id); step.value = 7; startPolling() } catch (e) { setError(e) } finally { busy.value = false } }
async function loadHistory() { try { const res = await dataImportService.list({ per_page: 20 }); history.value = res.data || [] } catch { /* ignore */ } }
async function openOperation(op: DataImportOperation) {
  clearMessages(); operation.value = await dataImportService.get(op.id); form.type = (op.type as DataImportType) || form.type; form.strategy = (op.strategy as DataImportStrategy) || form.strategy; writeConfirmed.value = false; uploadIssue.value = null; archiveIssue.value = null; inspection.value = null; syncCorrections(operation.value); correctionsNotice.value = ''; correctionsError.value = ''; aiResult.value = null; aiError.value = ''; await loadResults()
  if (['completed','completed_with_errors','failed','cancelled','expired'].includes(op.status)) step.value = 8
  else if (['queued','processing'].includes(op.status)) { step.value = 7; startPolling() }
  else if (op.status === 'awaiting_confirmation') step.value = 6
  else step.value = Math.max(2, step.value)
}
onMounted(() => { void loadCapabilities(); void loadHistory() })
onBeforeUnmount(stopPolling)
</script>
