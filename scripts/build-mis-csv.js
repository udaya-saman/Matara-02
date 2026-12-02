'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');
require('../gamma-mis.js');
require('../report-store.js');

const root = path.resolve(__dirname, '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

function uploadYear(file) {
  const timestamp = execFileSync('git', ['log', '-1', '--format=%cI', '--', 'MIS CSV/' + file],
    {cwd: root, encoding: 'utf8'}).trim();
  return Number(timestamp.slice(0, 4)) || new Date().getUTCFullYear();
}

function readReports(directory, yearForFile = uploadYear) {
  const reports = {};
  const files = fs.readdirSync(directory, {withFileTypes:true})
    .filter(entry => entry.isFile() && /\.csv$/i.test(entry.name))
    .map(entry => entry.name).sort();
  for (const filename of files) {
    const bytes = fs.readFileSync(path.join(directory, filename));
    let report;
    try {
      report = GammaMIS.parse(bytes.toString('utf8'), filename, yearForFile(filename));
    } catch (error) {
      throw new Error(filename + ': ' + error.message);
    }
    if (reports[report.outlet]) throw new Error('Multiple CSVs for ' + report.outlet);
    const lastDay = new Date(Date.UTC(report.year, report.month, 0)).getUTCDate();
    if (report.days !== lastDay || Object.values(report.data).some(row => row.day == null || row.mtd == null)) {
      throw new Error(filename + ': missing a daily or MTD target');
    }
    reports[report.outlet] = {filename, period:report.period, sourceOutlet:report.outlet,
      revision:hash(bytes), data:report.data};
  }
  const missing = ReportStore.OUTLETS.filter(outlet => !reports[outlet]);
  if (missing.length) throw new Error('Missing MIS CSV reports for ' + missing.join(', '));
  if (new Set(Object.values(reports).map(report => report.period)).size !== 1) {
    throw new Error('The six MIS CSV reports must cover the same month and year');
  }
  return reports;
}

function build() {
  const reports = readReports(path.join(root, 'MIS CSV'));
  const site = path.join(root, '_site');
  const script = 'globalThis.PH_SCV_REPORTS = ' + JSON.stringify(reports) + ';\n';
  const asset = 'mis-' + hash(script).slice(0, 20) + '.js';
  fs.mkdirSync(site, {recursive:true});
  for (const name of ['manifest.json', 'report-store.js', 'icons']) {
    fs.cpSync(path.join(root, name), path.join(site, name), {recursive:true});
  }
  for (const name of ['index.html', 'sw.js']) {
    const template = fs.readFileSync(path.join(root, name), 'utf8');
    fs.writeFileSync(path.join(site, name), template.replace('mis-defaults.js', asset));
  }
  fs.writeFileSync(path.join(site, asset), script);
  console.log('Built ' + Object.values(reports)[0].period + ' reports for ' + Object.keys(reports).join(', '));
}

if (require.main === module) build();
module.exports = {readReports};
