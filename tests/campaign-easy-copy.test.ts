import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
test('冒頭で文字入力不要のLINEとメール最小入力を明示',()=>{
 const s=readFileSync('src/pages/YearEndCampaignPage.tsx','utf8');
 const hero=s.slice(s.indexOf('<h1'),s.indexOf('<h2'));
 assert.match(hero,/LINEなら選んで送るだけ・文章入力不要/);
 assert.match(hero,/メールはアドレスだけで相談OK/);
 assert.match(hero,/相談文を自動入力/);
 assert.match(hero,/同意/);
 assert.match(hero,/>LINEでかんたん相談<\/a>/);
 assert.match(hero,/>メールでかんたん相談<\/a>/);
 assert.match(s,/内容を確認して送信してください/);
});
