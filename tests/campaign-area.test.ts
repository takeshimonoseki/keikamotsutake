import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CAMPAIGN_TITLE,CAMPAIGN_DESCRIPTION} from '../src/lib/yearEndCampaign.ts';
test('期間限定配送は地域限定の見出しを外し、対応可否を個別確認する',()=>{
 const s=readFileSync('src/pages/YearEndCampaignPage.tsx','utf8');
 const html=readFileSync('index.html','utf8');
 const h1=s.match(/<h1[^>]*>(.*?)<\/h1>/)?.[1] ?? '';
 assert.doesNotMatch(h1,/下関・山口/);
 assert.doesNotMatch(CAMPAIGN_TITLE,/下関・山口/);
 assert.match(CAMPAIGN_DESCRIPTION,/地域を問わず/);
 assert.match(s,/集荷場所・ドライバー手配状況/);
 assert.match(s,/山口県下関市/);
 assert.doesNotMatch(s,/全国対応|全国どこでも/);
 const schema=JSON.parse(html.match(/id="campaign-structured-data">([\s\S]*?)<\/script>/)?.[1] ?? '{}');
 assert.equal(schema.areaServed,undefined);
 assert.match(html,/data-normal-title="下関の軽貨物配送相談/);
 assert.doesNotMatch(html,/下関・山口の年末年始/);
});
