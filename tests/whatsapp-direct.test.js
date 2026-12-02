'use strict';
const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const html=fs.readFileSync('index.html','utf8');
assert.match(html,/onclick="sendWA\(\)"/);
assert.doesNotMatch(html,/id="previewOverlay"/);
const start=html.indexOf('function sendWA() {');
const end=html.indexOf('function openSettings() {',start);
assert.ok(start>=0 && end>start,'message button handler is present');
const source=html.slice(start,end);
const opened=[];
const outputs={
msgOutput:{value:'Daily report: 100% & outlet'}
};
let renders=0;
const ctx={
calcAndRender:()=>{renders++;},
document:{getElementById:id=>outputs[id] || null},
window:{open:(...args)=>{opened.push(args);return null;}},
toast:()=>{throw Error('Unexpected warning')}
};
vm.runInNewContext(source+'\n;sendWA();',ctx);
assert.equal(renders,1);
assert.deepEqual(opened,[['https://wa.me/?text='+encodeURIComponent(outputs.msgOutput.value),
  '_blank','noopener,noreferrer']]);
console.log('PASS: the consolidated report opens directly in WhatsApp');
