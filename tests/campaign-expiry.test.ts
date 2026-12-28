import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanupExpiredCampaignHtml, campaignBuildExpired } from '../src/lib/campaignExpiryBuild.ts';
const read = (p:string) => readFileSync(p,'utf8');
test('build gate ends exactly midnight JST', () => {
 assert.equal(campaignBuildExpired(Date.parse('2027-01-03T14:59:59.999Z')),false);
 assert.equal(campaignBuildExpired(Date.parse('2027-01-03T15:00:00Z')),true);
 assert.equal(campaignBuildExpired(Date.parse('2028-01-03T15:00:00Z')),true);
});
test('expired root restores original SEO, schema and paused notice',()=>{
 const html=cleanupExpiredCampaignHtml(read('index.html'));
 assert.match(html,/<title>下関の軽貨物配送相談・協力ドライバー募集・黒ナンバー相談/);
 assert.match(html,/<script type="application\/ld\+json" id="normal-structured-data">/);
 assert.doesNotMatch(html,/campaign-preview|campaign-structured-data|campaign-boot|data-normal-content|年末年始 緊急軽貨物配送/);
 assert.match(html,/受付を休止しています/);
});
test('all old landing and MPA routes lose campaign-only markup and retain legal',()=>{
 for(const file of ['request/index.html','driver/index.html','simulator/index.html','public/delivery/index.html','public/driver-entry/index.html','public/faq/index.html','public/sct/index.html']){
  const html=cleanupExpiredCampaignHtml(read(file));
  assert.doesNotMatch(html,/campaign-legacy-redirect|campaign-legal-note|campaign-faq-note|data-normal-title|data-normal-content|data-campaign-canonical/);
  assert.match(html,/<title>/);
 }
 assert.match(cleanupExpiredCampaignHtml(read('public/sct/index.html')),/特定商取引法/);
});
