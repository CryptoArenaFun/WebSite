import test from 'node:test'
import assert from 'node:assert/strict'
import {clock,day,detailZone,utcCandle} from './localTime.ts'

function inZone(zone, fn) {
  const prior=process.env.TZ
  try { process.env.TZ=zone; fn() }
  finally { if(prior===undefined)delete process.env.TZ;else process.env.TZ=prior }
}
test('local midnight with a fractional offset preserves the UTC reference',()=>inZone('Asia/Tehran',()=>{
  const t=Date.parse('2026-12-31T20:15Z')
  assert.equal(clock(t),'23:45')
  assert.equal(clock(t+900000,true),'00:00:00')
  assert.equal(day(t+900000),'2027-01-01')
  assert.equal(day(t+900000,1),'2026-12-31')
  assert.equal(utcCandle(t,t+900000),'2026-12-31 · 20:15–20:30')
}))
test('calendar filters cross 23 and 25 hour days',()=>inZone('Europe/Amsterdam',()=>{
  assert.equal(day(Date.parse('2026-03-29T22:15Z'),1),'2026-03-29')
  assert.equal(day(Date.parse('2026-10-25T22:45Z'),1),'2026-10-24')
  assert.equal(day(Date.parse('2026-03-29T22:15Z'),6),'2026-03-24')
  assert.equal(day(Date.parse('2026-10-25T22:45Z'),29),'2026-09-26')
}))
test('repeated hour is disambiguated by offsets',()=>inZone('America/New_York',()=>{
  const t=Date.parse('2026-11-01T05:45Z')
  assert.equal(clock(t),clock(t+3600000))
  assert.equal(detailZone(t,t+900000),'UTC−04:00 → UTC−05:00')
  assert.equal(day(Date.parse('2026-01-01T02:00Z')),'2025-12-31')
}))
