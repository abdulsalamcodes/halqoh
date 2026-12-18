import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  plainName, initials, slugify, teacherSlug, sessionSlug, parseSharePath, dayPhrase, timeRange, modeLabel,
} from '../src/lib/links.js'

const data = JSON.parse(readFileSync(new URL('../src/data/sessions.json', import.meta.url), 'utf8')).sessions

test('every session has its own link', () => {
  assert.equal(new Set(data.map(sessionSlug)).size, data.length)
})

test('no two teachers share a link', () => {
  const byslug = new Map()
  for (const s of data) byslug.set(teacherSlug(s.lecturer), new Set([...(byslug.get(teacherSlug(s.lecturer)) || []), s.lecturer]))
  for (const [slug, names] of byslug) assert.equal(names.size, 1, `${slug}: ${[...names].join(' / ')}`)
})

test('names and slugs read well', () => {
  assert.equal(plainName('As-Shaykh Dr. Sharafuddeen Raaji'), 'Sharafuddeen Raaji')
  assert.equal(initials('Shaykh Abu Abdis-Salaam Al-Mufty'), 'AM')
  assert.equal(teacherSlug('Shaykh Abu Hanoon'), 'abu-hanoon')
  assert.equal(slugify("Abu Ja'far — Nāsir"), 'abu-jafar-nasir')
})

test('share addresses are recognised', () => {
  assert.deepEqual(parseSharePath('/teachers/abu-hanoon'), { kind: 'teacher', slug: 'abu-hanoon' })
  assert.deepEqual(parseSharePath('/sessions/assalatu-hour-499e3f/'), { kind: 'session', slug: 'assalatu-hour-499e3f' })
  assert.equal(parseSharePath('/calendar.html'), null)
})

test('days and times are written for people', () => {
  assert.equal(dayPhrase([5]), 'Every Friday')
  assert.equal(dayPhrase([1, 2, 3, 4, 5]), 'Mon – Fri')
  assert.equal(dayPhrase([0, 6]), 'Sat & Sun')
  assert.equal(dayPhrase([0, 1, 2, 3, 4, 5, 6]), 'Daily')
  assert.equal(timeRange('19:00', '20:30'), '7:00 – 8:30 PM')
  assert.equal(timeRange('11:30', '12:30'), '11:30 AM – 12:30 PM')
  assert.equal(modeLabel('offline-online'), 'Online & in person')
})
