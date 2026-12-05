import assert from 'node:assert/strict'
import { verdict, flagsFor } from './verdict.js'

const sol = 55
const clean = { mint_authority: 'no', freeze_authority: 'no', is_honeypot: 'no', holders: { distribution_percentage: { top_10: '40' } } }

assert.equal(verdict({ uiAmount: 0, sol_usd: sol }).action, 'close')
assert.equal(verdict({ uiAmount: 5, indexed: false, sol_usd: sol }).action, 'burn')
assert.equal(verdict({ uiAmount: 5, indexed: true, price_usd: 1, quote_usd: null, sol_usd: sol }).action, 'burn')
// sells for less than the rent you get back by closing: burn
assert.equal(verdict({ uiAmount: 5, indexed: true, price_usd: 0.01, quote_usd: 0.05, sol_usd: sol, info: clean }).action, 'burn')
const s = verdict({ uiAmount: 5, indexed: true, price_usd: 3, quote_usd: 14.2, sol_usd: sol, info: clean })
assert.equal(s.action, 'sell')
assert.equal(s.flags.length, 0)
assert.equal(s.value_usd, 15)
assert.match(verdict({ uiAmount: 5, indexed: true, price_usd: 3, quote_usd: 10.5, sol_usd: sol, info: clean }).why, /\$10\.50 /)

assert.equal(flagsFor({ name: 'Visit solreward.xyz to claim', symbol: 'GIFT' }).length, 1)
assert.equal(flagsFor({ name: 'Bonk', symbol: 'Bonk', info: clean }).length, 0)
assert.equal(flagsFor({ name: 'X', symbol: 'X', info: { ...clean, freeze_authority: 'yes', holders: { distribution_percentage: { top_10: '91.2' } } } }).length, 2)
console.log('verdict ok')
