import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('横長画面の初期画面に案内と操作を並置し、モバイルは1列',()=>{
 const s=readFileSync('src/pages/YearEndCampaignPage.tsx','utf8');
 assert.match(s,/data-layout="campaign-top"/);
 assert.match(s,/grid-cols-1 lg:grid-cols-/);
 assert.match(s,/max-w-\[1344px\]/);
 assert.match(s,/id="campaign-estimator"/);
 assert.match(s,/id="estimate-contact"/);
 assert.match(s,/lg:text-\[clamp\(/);
 assert.match(s,/min-h-\[52px\]/);
 assert.match(s,/bg-\[#FACC15\]/);
 assert.ok(s.indexOf('id="campaign-estimator"') < s.indexOf('id="email-estimate"'));
});
