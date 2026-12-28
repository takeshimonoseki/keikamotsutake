import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {campaignLineInquiry, campaignCargoDetail} from '../src/lib/campaignInquiry.ts';
test('LINE相談文は投稿ではなく事前入力用、概算距離と金額だけを含む',()=>{
 const m=campaignLineInquiry('350',81200);
 assert.ok(m.includes('350km'));
 assert.ok(m.includes('81,200円'));
 assert.ok(m.includes('見積'));
 assert.ok(!m.includes('確定します'));
 const blank=campaignLineInquiry('',null);
 assert.ok(blank.includes('未確認'));
 assert.ok(!blank.includes('0円'));
 assert.ok(campaignLineInquiry('350',81200,'full').includes('ほぼ満載'));
});
test('不明な荷物の情報は捏造せず、入力された詳細は保持',()=>{
 assert.equal(campaignCargoDetail('','','',''),'');
 assert.equal(campaignCargoDetail('書類','1','30×40×20cm','5kg'),'書類 / 個数: 1 / 寸法: 30×40×20cm / 重量: 5kg');
});
test('概算直後の直接導線と少ない必須入力',()=>{
 const s=readFileSync('src/pages/YearEndCampaignPage.tsx','utf8');
 assert.match(s,/id="estimate-contact"/);
 assert.match(s,/buildLineMessageUrl\(\[campaignLineInquiry\(distance, fare, cargoChoice\)\]\)/);
 assert.match(s,/href="#email-estimate"/);
 assert.match(s,/name="email" required/);
 assert.doesNotMatch(s,/name="(?:origin|destination|cargoDetail|cargoCount|cargoDimensions|cargoWeight|preferredDate)" required/);
 assert.match(s,/estimatedFare: cargoChoice === 'full' \|\| cargoChoice === 'half' \? '' : fare \?\? ''/);
 assert.match(s,/name="memo" rows=/);
 assert.match(s,/contactPref|メール連絡希望/);
});
