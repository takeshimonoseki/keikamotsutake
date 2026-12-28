import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
test('existing GAS normalizes email-only estimate and creates both notices with no fake details',()=>{
 const code=readFileSync('gas/Code.gs','utf8');
 function fn(name:string){
   const start=code.indexOf('function '+name+'(');
   assert.ok(start>=0);
   const next=code.indexOf('\n}',start);
   assert.ok(next>start);
   return code.slice(start,next+2);
 }
 const mails:unknown[][]=[];
 const context=vm.createContext({getAdminEmail_:()=> 'admin@example.invalid', MailApp:{sendEmail:(...args:unknown[])=>mails.push(args)}});
 vm.runInContext(['safeStr_','normalizePayloadToCustomerCanonical_','sendAdminMailForCustomer_','sendUserMailForCustomer_'].map(fn).join('\n'),context);
 const c=context.normalizePayloadToCustomerCanonical_({type:'customer',receptionType:'見積依頼',receiptNo:'TEST-ONLY',email:'reply@example.invalid',phone:'',origin:'',destination:'',distance:'',cargoSize:'',cargoDetail:'',preferredDate:'',estimatedFare:'',memo:'未入力の条件は返信で確認、積載・配車・料金は未確定。'});
 assert.equal(c.email,'reply@example.invalid');assert.equal(c.phone,'');assert.equal(c.distance,'');assert.equal(c.estimatedFare,''); assert.equal(c.cargoDetail,'');
 assert.equal(context.sendAdminMailForCustomer_(c,'https://example.invalid/test'),true);
 assert.equal(context.sendUserMailForCustomer_(c),true);
 assert.equal(mails.length,2);
 assert.equal(mails[0][0],'admin@example.invalid');assert.equal(mails[1][0],'reply@example.invalid');
 assert.match(String(mails[0][2]),/未確定/);assert.match(String(mails[1][2]),/見積依頼/);
 assert.match(String(mails[1][2]),/折り返し/);
 assert.doesNotMatch(String(mails[1][2]),/undefined|NaN|正式依頼/);
});
