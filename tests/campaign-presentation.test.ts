import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignFare} from '../src/lib/yearEndCampaign.ts';
test('相談導線が先で、固定料金例なし、実額は概算計算で確認できる',()=>{
 const page=readFileSync('src/pages/YearEndCampaignPage.tsx','utf8');
 const html=readFileSync('index.html','utf8');
 assert.doesNotMatch(page,/\[\[10,8000\]|\[15,9400\]|\[70,24000\]|\[75,25200\]|\[350,81200\]/);
 assert.doesNotMatch(html,/10km 8,000円|15km 9,400円|70km 24,000円|75km 25,200円|350km 81,200円/);
 assert.match(page,/href="#email-estimate"/);
 assert.match(page,/campaignFare\(Number\(distance\)\)/);
 assert.match(page,/yen\(fare\)/);
 assert.ok(page.indexOf('まずは見積相談')<page.indexOf('配送距離'));
 assert.equal(campaignFare(10),8000);
 assert.equal(campaignFare(15),9400);
 assert.equal(campaignFare(350),81200);
});
