import assert from 'node:assert/strict'
import test from 'node:test'
import { supportSearchHref } from '../src/utils/helpLinks.ts'

test('a topic becomes the help centre search term', () => {
  assert.equal(supportSearchHref('products'), '/support?q=products')
})

test('a custom base path is honoured', () => {
  assert.equal(supportSearchHref('inventory', '/help'), '/help?q=inventory')
})

test('spaces and non-latin topics are encoded so the link survives', () => {
  assert.equal(supportSearchHref('shipping zones'), '/support?q=shipping%20zones')
  assert.equal(supportSearchHref('الدفعات'), `/support?q=${encodeURIComponent('الدفعات')}`)
})

test('an empty or blank topic degrades to the help centre home', () => {
  assert.equal(supportSearchHref(''), '/support')
  assert.equal(supportSearchHref('   '), '/support')
})
