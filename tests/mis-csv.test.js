'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const {readReports} = require('../scripts/build-mis-csv.js');

function exportCSV(outlet, year, month, dayTarget = 125) {
  const dates = Array.from({length:new Date(Date.UTC(year, month, 0)).getUTCDate()},
    (_, i) => new Date(Date.UTC(year, month - 1, i + 1)));
  const format = (date, options) => date.toLocaleString('en-GB', {...options, timeZone:'UTC'});
  return ['DAILY REVENUE UPDATE', 'LOCATION: ,' + outlet,
    ['', ...dates.map(d => format(d, {weekday:'long'}))].join(','),
    ['TOTAL SYSTEM', ...dates.map(d => d.getUTCDate() + '-' + format(d, {month:'short'})), '1-Jun'].join(','),
    ['Net Sales - Target', ...dates.map(() => dayTarget), 999].join(','),
    ['MTD Net Sales - Target', ...dates.map((_, i) => (i + 1) * dayTarget), 999].join(','),
    'DELIVERY', 'Net Sales - Actual', 'Net Sales - Target', 'MTD Net Sales - Target'].join('\n');
}

test('MIS CSV replacement discovers files, resolves New Year and leap days, and rejects partial sets', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mis-csv-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const outlets = ReportStore.OUTLETS;
  const write = (name, csv) => fs.writeFileSync(path.join(dir, name), csv);
  const read = () => readReports(dir, () => 2027);
  for (const outlet of outlets) write(outlet + '.csv', exportCSV(outlet, 2026, 12));
  const previous = read();
  assert.equal(previous.Matara.period, '2026-12');
  for (const name of fs.readdirSync(dir)) fs.unlinkSync(path.join(dir, name));
  outlets.forEach((outlet, i) => write('new ' + i + '.CSV', exportCSV(outlet, 2028, 2, i + 1)));
  const next = read();
  for (const [i, outlet] of outlets.entries()) {
    assert.equal(next[outlet].period, '2028-02');
    assert.equal(next[outlet].filename, 'new ' + i + '.CSV');
    assert.equal(Object.keys(next[outlet].data).length, 29);
    assert.equal(next[outlet].data['2028-02-29'].mtd, 29 * (i + 1));
  }
  write('new 0.CSV', exportCSV(outlets[0], 2028, 2, 999));
  assert.notEqual(read()[outlets[0]].revision, next[outlets[0]].revision);
  write('duplicate.csv', exportCSV(outlets[0], 2028, 2));
  assert.throws(read, /Multiple CSVs/);
  fs.unlinkSync(path.join(dir, 'duplicate.csv'));
  write('new 0.CSV', exportCSV(outlets[0], 2027, 1));
  assert.throws(read, /same month and year/);
  write('new 0.CSV', exportCSV(outlets[0], 2028, 2).replace('Net Sales - Target,125', 'Net Sales - Target,'));
  assert.throws(read, /missing a daily or MTD target/);
  fs.unlinkSync(path.join(dir, 'new 0.CSV'));
  assert.throws(read, /Missing MIS CSV reports/);
});
