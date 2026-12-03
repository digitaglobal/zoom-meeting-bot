'use strict'
// One person on two devices (two rows with the same exact display name) counts as ONE person for the host rule.
// Different people who both fit, and the bare-first-name rule, are unchanged.
const test = require('node:test')
const assert = require('node:assert/strict')
const { findNewHost, pickFromPanel, sameExactName } = require('../../src/participants')

const row = (userName, n, extra = {}) => ({ userId: `${userName}#${n}`, userName, isMe: false, isHost: false, waiting: false, ...extra })
const bot = { userId: 'Meeting host bot#1', userName: 'Meeting host bot', isMe: true, isHost: true, waiting: false }
const FULL = { name: 'Jordan Banks', aliases: [] }

test('two rows with the same exact name (two devices) are one person, the first row is used', () => {
  const r = findNewHost([row('Jordan Banks', 2), row('Jordan Banks', 1)], FULL)
  assert.equal(r.match.userId, 'Jordan Banks#1')
  assert.deepEqual(r.ambiguous, [])
  assert.equal(r.duplicateRows, 2)
})

test('same name apart from case and spacing is still the same person', () => {
  const r = findNewHost([row('Jordan Banks', 1), row('  jordan   banks ', 2)], FULL)
  assert.ok(r.match)
})

test('rows with different names that both fit stay ambiguous (never guessed)', () => {
  assert.equal(findNewHost([row('Jordan Banks (iPhone)', 1), row('Jordan Banks (Mac)', 1)], FULL).match, null)
  assert.equal(findNewHost([row('Jordan B', 1), row('Jordan B.', 1)], FULL).match, null)
  assert.equal(findNewHost([row('Jordan B', 1), row('Jordan B', 2), row('Jordan B.', 1)], FULL).match, null)
  assert.equal(findNewHost([row('Jordan B', 1), row('Jordan B.', 1)], FULL).ambiguous.length, 2)
})

test('bare first name rule is unchanged: a one-word hand-typed name with two identical rows is still ambiguous', () => {
  assert.equal(findNewHost([row('Jordan', 1), row('Jordan', 2)], { name: 'Jordan', aliases: [] }).match, null)
  // and a bare first name never fits a multi-word staff name, twice or not
  assert.equal(findNewHost([row('Jordan', 1), row('Jordan', 2)], FULL).match, null)
})

test('the bot itself is never one of the duplicate rows', () => {
  const r = findNewHost([bot, row('Jordan Banks', 1), row('Jordan Banks', 2)], FULL, { excludeUserId: bot.userId })
  assert.equal(r.match.userId, 'Jordan Banks#1')
})

test('one person on two devices still leaves a second staff member who fits the same row ambiguous (collision)', () => {
  const entries = [{ name: 'Jordan B', aliases: [] }, { name: 'Jordan Bishop', aliases: [] }]
  const r = pickFromPanel({ inside: [row('Jordan B', 1), row('Jordan B', 2)], outside: [], entries })
  assert.equal(r.match, null)
})

test('pickFromPanel: duplicate rows inside give a host, duplicate rows in the waiting room are let in once', () => {
  const inside = pickFromPanel({ inside: [row('Jordan Banks', 1), row('Jordan Banks', 2)], outside: [], entries: [FULL] })
  assert.equal(inside.match.userId, 'Jordan Banks#1')
  assert.equal(inside.waiting, false)
  const waiting = pickFromPanel({ inside: [], outside: [row('Jordan Banks', 1, { waiting: true }), row('Jordan Banks', 2, { waiting: true })], entries: [FULL] })
  assert.equal(waiting.match.userId, 'Jordan Banks#1')
  assert.equal(waiting.waiting, true)
})

test('a lookalike with a different name next to the duplicated real person keeps it ambiguous only at the same tier', () => {
  const r = findNewHost([row('Jordan Banks', 1), row('Jordan Banks', 2), row('Jordan B', 1)], FULL)
  // the two exact full-name rows are the best tier; the initial-form row is a lower tier and does not block them
  assert.equal(r.match.userName, 'Jordan Banks')
})

test('sameExactName: needs two rows and a real name', () => {
  assert.equal(sameExactName([row('A B', 1)]), false)
  assert.equal(sameExactName([row('', 1), row('', 2)]), false)
  assert.equal(sameExactName([row('A B', 1), row('A B', 2)]), true)
  assert.equal(sameExactName([row('A B', 1), row('A C', 2)]), false)
})
