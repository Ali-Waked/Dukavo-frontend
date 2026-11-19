import assert from 'node:assert/strict'
import test from 'node:test'
import {
  SETTINGS_NAV_GROUPS,
  canOpenSettingsItem,
  isSettingsItemActive,
  visibleSettingsGroups,
} from '../src/lib/platformSettingsNavigation.ts'
import {
  buildSettingsSearchIndex,
  searchSettings,
  settingsSectionRoute,
} from '../src/lib/settingsSearch.ts'
import type {
  PlatformSetting,
  SettingsCategorySummary,
  SettingsPermissions,
} from '../src/types/settings.ts'

function setting(overrides: Partial<PlatformSetting> = {}): PlatformSetting {
  return {
    key: 'firebase.project_id',
    field: 'project_id',
    category: 'firebase',
    group: 'project',
    type: 'string',
    label: 'Firebase project ID',
    label_ar: 'معرف مشروع Firebase',
    description: 'The Firebase project that owns the apps',
    description_ar: 'مشروع Firebase الذي يملك التطبيقات',
    value: '',
    source: 'default',
    source_label: 'Application default',
    configured: false,
    editable: true,
    is_secret: false,
    secret_hint: null,
    requires_restart: false,
    options: [],
    min: null,
    max: null,
    max_length: 120,
    default: '',
    env_key: 'FIREBASE_PROJECT_ID',
    ...overrides,
  }
}

function category(
  overrides: Partial<SettingsCategorySummary> = {},
): SettingsCategorySummary {
  return {
    category: 'firebase',
    label: 'Firebase & push notifications',
    label_ar: 'Firebase والإشعارات الفورية',
    holds_secrets: true,
    settings: [setting()],
    ...overrides,
  }
}

function grants(overrides: Partial<SettingsPermissions> = {}): SettingsPermissions {
  return {
    view: false,
    update: false,
    secrets: false,
    test: false,
    security: false,
    security_view: false,
    features: false,
    features_view: false,
    ...overrides,
  }
}

test('the settings rail is grouped by operator intent without placeholder routes', () => {
  assert.deepEqual(
    SETTINGS_NAV_GROUPS.map((group) => group.key),
    [
      'overview',
      'identity',
      'messaging',
      'storage',
      'integrations',
      'access',
      'business',
      'content',
      'mobile',
      'operations',
    ],
  )

  for (const group of SETTINGS_NAV_GROUPS) {
    for (const item of group.items) {
      assert.match(item.to, /^\/(platform|tenant)/)
      assert.ok(item.labelKey.length > 0)
    }
  }
})

test('visibility follows the grant that actually opens each destination', () => {
  const viewer = visibleSettingsGroups(grants({ view: true }))
  const viewerKeys = viewer.flatMap((group) => group.items.map((item) => item.key))

  assert.ok(viewerKeys.includes('general'))
  assert.ok(viewerKeys.includes('firebase'))
  assert.ok(!viewerKeys.includes('security'))
  assert.ok(!viewerKeys.includes('features'))

  const security = visibleSettingsGroups(grants({ security_view: true }))
  assert.deepEqual(
    security.flatMap((group) => group.items.map((item) => item.key)),
    ['security', 'maintenance'],
  )

  const features = visibleSettingsGroups(grants({ features_view: true }))
  assert.deepEqual(
    features.flatMap((group) => group.items.map((item) => item.key)),
    ['features'],
  )

  // The old manage-only flags still open the same read-only shell.
  assert.equal(
    canOpenSettingsItem(SETTINGS_NAV_GROUPS[0].items[0]!, grants({ security: true })),
    false,
  )
  const maintenance = SETTINGS_NAV_GROUPS.find((group) => group.key === 'access')!.items[1]!
  assert.equal(canOpenSettingsItem(maintenance, grants({ security: true })), true)
})

test('active-link checks ignore a field fragment', () => {
  const general = SETTINGS_NAV_GROUPS.find((group) => group.key === 'identity')!.items[0]!

  assert.equal(isSettingsItemActive(general, '/platform/settings/general'), true)
  assert.equal(
    isSettingsItemActive(general, '/platform/settings/general#setting-logo_url'),
    true,
  )
  assert.equal(isSettingsItemActive(general, '/platform/settings/email'), false)

  const overview = SETTINGS_NAV_GROUPS[0].items[0]!
  assert.equal(isSettingsItemActive(overview, '/platform/settings'), true)
  assert.equal(isSettingsItemActive(overview, '/platform/settings/general'), false)
})

test('specialist sections route to their real page without a dead fragment', () => {
  assert.equal(settingsSectionRoute('features'), '/platform/settings/features')
  assert.equal(settingsSectionRoute('infrastructure'), '/platform/settings/infrastructure')
  assert.equal(settingsSectionRoute('firebase'), '/platform/settings/firebase')

  const index = buildSettingsSearchIndex([
    category(),
    category({
      category: 'features',
      settings: [setting({ key: 'features.email_notifications', field: 'email_notifications' })],
    }),
  ])

  assert.equal(index[0]?.route, '/platform/settings/firebase')
  assert.equal(index[0]?.hash, '#setting-project_id')
  assert.equal(index[1]?.route, '/platform/settings/features')
  assert.equal(index[1]?.hash, '')
})

test('search tolerates settings whose group is null', () => {
  const index = buildSettingsSearchIndex([
    category({
      category: 'infrastructure',
      settings: [
        setting({
          key: 'infrastructure.cache_store',
          field: 'cache_store',
          category: 'infrastructure',
          group: null,
          label: 'Cache store',
          label_ar: 'مخزن التخزين المؤقت',
          description: 'The cache backend',
          description_ar: 'خلفية التخزين المؤقت',
        }),
      ],
    }),
  ])

  assert.equal(index[0]?.group, null)
  assert.equal(searchSettings(index, 'cache store', 'en').length, 1)
  assert.equal(searchSettings(index, 'cache backend', 'en').length, 1)
})

test('search finds settings by English or Arabic text and focuses the field', () => {
  const index = buildSettingsSearchIndex([category()])

  const english = searchSettings(index, 'firebase project', 'en')
  assert.equal(english.length, 1)
  assert.equal(english[0]?.key, 'firebase.project_id')
  assert.equal(english[0]?.displayLabel, 'Firebase project ID')

  const arabic = searchSettings(index, 'معرف مشروع', 'ar')
  assert.equal(arabic.length, 1)
  assert.equal(arabic[0]?.displayLabel, 'معرف مشروع Firebase')
  assert.equal(arabic[0]?.displayCategory, 'Firebase والإشعارات الفورية')

  const mixed = searchSettings(index, 'firebase مشروع', 'ar')
  assert.equal(mixed.length, 1)

  // Every token must match, not just one of them.
  assert.equal(searchSettings(index, 'firebase nonexistent', 'en').length, 0)
  assert.equal(searchSettings(index, '  ', 'en').length, 0)
})
