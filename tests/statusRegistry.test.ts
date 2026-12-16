import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { ar } from '../src/i18n/ar.ts'
import { en } from '../src/i18n/en.ts'

/*
 * Every backend status value has a translated label `status.<group>.<value>`
 * in English and Arabic, read by `utils/statusLabel.ts`, so Arabic pages never
 * fall back to the API's English `*_label`. Group names follow the enum name
 * (`ReturnRequestStatus` → `returnRequest`) unless listed below.
 */
const GROUP_NAME: Record<string, string> = {
  OrderStatus: 'order', CartStatus: 'cart', PaymentStatus: 'payment', ProductStatus: 'product',
  ConversationStatus: 'conversation', UserStatus: 'user', StoreStatus: 'store', TenantStatus: 'tenant',
  TenantInvitationStatus: 'invitation', TenantSubscriptionStatus: 'subscription',
  WhatsAppAccountStatus: 'whatsapp', AiActionStatus: 'aiAction', ContactStatus: 'contact',
  NewsletterStatus: 'newsletter', AppReleaseStatus: 'appRelease', BundleStatus: 'bundle',
  ExpenseStatus: 'expense', PayoutStatus: 'payout', ReconciliationStatus: 'reconciliation',
  ReturnRequestStatus: 'return', SettlementStatus: 'settlement',
}

function groupOf(enumName: string): string {
  if (GROUP_NAME[enumName]) return GROUP_NAME[enumName]!
  const base = enumName.replace(/(Status|State)$/, '')
  return base.charAt(0).toLowerCase() + base.slice(1)
}

const enumDir = new URL('../../backend/app/Enums/', import.meta.url)

test('every backend status value has an English and Arabic label', { skip: !existsSync(enumDir) }, () => {
  const enKeys = en as Record<string, string>
  const arKeys = ar as Record<string, string>
  const files = readdirSync(enumDir).filter((name) => /(Status|State)\.php$/.test(name))
  assert.ok(files.length >= 65)
  for (const file of files) {
    const group = groupOf(file.replace(/\.php$/, ''))
    const php = readFileSync(new URL(file, enumDir), 'utf8')
    for (const [, value] of php.matchAll(/case \w+ = '([a-z_]+)'/g)) {
      const key = `status.${group}.${value}`
      assert.ok(enKeys[key], `missing en ${key} (${file})`)
      assert.ok(arKeys[key], `missing ar ${key} (${file})`)
    }
  }
})
