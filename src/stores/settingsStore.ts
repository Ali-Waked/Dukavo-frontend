import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { ApiError } from '@/lib/axiosClient'
import { fetchSettingsCatalogue } from '@/services/settingsService'
import type {
  SettingsCategorySummary,
  SettingsPermissions,
} from '@/types/settings'

/**
 * The signed-in operator's view of the settings surface.
 *
 * The catalogue is fetched once per session so the section navigation, the
 * permission checks and the hub cards all agree with the server. Deeper pages
 * still fetch their own section: a definition can change (for example after a
 * deployment) and the form must render the current one.
 *
 * These checks are a UX affordance only. Every endpoint re-authorises the
 * caller, so hiding a control never stands in for a missing permission.
 */

const EMPTY_PERMISSIONS: SettingsPermissions = {
  view: false,
  update: false,
  secrets: false,
  test: false,
  security: false,
  security_view: false,
  features: false,
  features_view: false,
}

export const useSettingsStore = defineStore('platformSettings', () => {
  const categories = ref<SettingsCategorySummary[]>([])
  const permissions = ref<SettingsPermissions>({ ...EMPTY_PERMISSIONS })
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<string | null>(null)

  const canView = computed(
    () =>
      permissions.value.view ||
      permissions.value.security ||
      permissions.value.security_view ||
      permissions.value.features ||
      permissions.value.features_view,
  )

  function category(key: string): SettingsCategorySummary | null {
    return categories.value.find((entry) => entry.category === key) ?? null
  }

  function sectionVisible(key: string): boolean {
    if (key === 'security' || key === 'maintenance') {
      return permissions.value.security_view || permissions.value.security
    }

    if (key === 'features') {
      return permissions.value.features_view || permissions.value.features
    }

    return permissions.value.view
  }

  async function load(force = false): Promise<void> {
    if (loaded.value && !force) {
      return
    }

    loading.value = true
    error.value = null

    try {
      const result = await fetchSettingsCatalogue()

      categories.value = result.categories
      permissions.value = { ...EMPTY_PERMISSIONS, ...result.permissions }
      loaded.value = true
    } catch (caught) {
      error.value = caught instanceof ApiError && caught.message ? caught.message : 'Unable to load settings.'
    } finally {
      loading.value = false
    }
  }

  return {
    categories,
    permissions,
    loading,
    loaded,
    error,
    canView,
    category,
    sectionVisible,
    load,
  }
})
