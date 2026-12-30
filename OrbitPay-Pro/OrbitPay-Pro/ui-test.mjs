import assert from 'node:assert/strict'
import {answer,monthly,parseId,month} from './backend/ui/finance.js'
const time=Date.now()
const rows=[{sender:'demo',recipient:'friend',paise:50025,posted:time},{sender:'friend',recipient:'demo',paise:62400,posted:time},{sender:'demo',recipient:'friend',paise:7500000,decision:'pending',posted:null}]
assert.deepEqual(monthly(rows,'demo',month(time)),{sent:50025,received:62400})
assert.equal(parseId('orbit:pay:anaya'),'anaya')
assert.throws(()=>parseId('upi://pay?pa=test'))
assert.match(answer('pending',{me:{handle:'demo'},history:rows}),/review · 1/)
assert.equal(month(Date.parse('2026-12-31T18:31:00Z')),'2027-01')
console.log('Monthly totals, QR validation, intent response, IST cutoff passed')
