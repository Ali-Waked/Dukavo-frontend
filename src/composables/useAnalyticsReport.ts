import { onMounted, ref } from 'vue'
import { ApiError } from '@/lib/axiosClient'
import type { AnalyticsRange, AnalyticsReportParams } from '@/types/platformAnalytics'

/**
 * Shared report state: one fetcher, one range, one loading/error lifecycle.
 *
 * Every analytics report is read-only and historical while collection is
 * paused or disabled, so the pages need identical refresh behaviour and only
 * differ in how they render the returned payload.
 */
export function useAnalyticsReport<T>(fetcher: (params: AnalyticsReportParams) => Promise<T>) {
  const data = ref<T | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  const range = ref<AnalyticsRange>('30d')
  const from = ref('')
  const to = ref('')

  function params(): AnalyticsReportParams {
    return range.value === 'custom'
      ? { range: 'custom', from: from.value || undefined, to: to.value || undefined }
      : { range: range.value }
  }

  async function load(): Promise<void> {
    loading.value = true
    error.value = null
    try {
      data.value = await fetcher(params())
    } catch (caught) {
      data.value = null
      error.value = caught instanceof ApiError && caught.message ? caught.message : null
    } finally {
      loading.value = false
    }
  }

  function applyRange(next: AnalyticsRange, dates?: { from?: string; to?: string }): void {
    range.value = next
    if (next === 'custom') {
      from.value = dates?.from ?? from.value
      to.value = dates?.to ?? to.value
    }
    void load()
  }

  onMounted(load)

  return { data, loading, error, range, from, to, load, reload: load, applyRange }
}
