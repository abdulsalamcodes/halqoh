import test from 'node:test'
import assert from 'node:assert/strict'
import { safeLink, ilikeValue } from '../src/lib/safe-url.js'

test('only http(s) join links are rendered', () => {
  assert.equal(safeLink('https://zoom.us/j/1'), 'https://zoom.us/j/1')
  assert.equal(safeLink('http://meet.example/x'), 'http://meet.example/x')
  assert.equal(safeLink('zoom.us/j/1'), 'https://zoom.us/j/1')
  assert.equal(safeLink('javascript:alert(1)'), null)
  assert.equal(safeLink(' JavaScript:alert(1)'), null)
  assert.equal(safeLink('data:text/html,<script>alert(1)</script>'), null)
  assert.equal(safeLink('vbscript:x'), null)
  assert.equal(safeLink(''), null)
  assert.equal(safeLink(undefined), null)
})

test('search text is quoted so it cannot change the filter', () => {
  const v = decodeURIComponent(ilikeValue('a,b),status.eq.draft'))
  assert.equal(v, '"*a,b),status.eq.draft*"')
  assert.equal(decodeURIComponent(ilikeValue('say "hi" \\')), '"*say \\"hi\\" \\\\*"')
})
