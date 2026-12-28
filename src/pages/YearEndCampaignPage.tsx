import React, { useRef, useState } from 'react';
import { LINE_FRIEND_ADD_URL, LOGO_IMAGE_URL } from '../constants';
import { campaignActive, campaignFare } from '../lib/yearEndCampaign';
import { generateReceiptNo, generateCorrelationId, generateIdempotencyKey, submitToGas } from '../lib/helpers';

const base = import.meta.env.BASE_URL;
const linkClass = 'block rounded-xl px-5 py-3 text-center font-bold text-white bg-[#087c4b] hover:bg-[#086b42]';
const fieldClass = 'mt-1 w-full rounded-lg border border-slate-400 bg-white p-3 text-slate-900';
const yen = (n:number) => '¥' + n.toLocaleString('ja-JP');

export function YearEndCampaignPage() {
  const [distance, setDistance] = useState('');
  const [status, setStatus] = useState<'idle'|'sending'|'success'|'uncertain'|'expired'>('idle');
  const [receipt, setReceipt] = useState('');
  const busy = useRef(false);
  const fare = distance.trim() === '' ? null : campaignFare(Number(distance));
  const handleSubmit = async (e:React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!campaignActive()) { setStatus('expired'); return; }
    if (busy.current || status !== 'idle') return;
    const f = new FormData(e.currentTarget);
    const get = (key:string) => String(f.get(key) || '').trim();
    const email = get('email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !get('origin') || !get('destination') || !get('cargoDetail') || !get('cargoDimensions') || !get('cargoCount') || !get('cargoWeight') || !get('preferredDate') || !f.get('consent')) return;
    if (distance.trim() !== '' && fare === null) return;
    const receiptNo = generateReceiptNo('T');
    const payload = {
      action: 'CREATE', apiVersion: '2026-03-14', clientVersion: 'web-app-v1',
      type: 'customer', receptionType: '見積依頼', receiptNo,
      correlationId: generateCorrelationId(), idempotencyKey: generateIdempotencyKey('delivery'),
      name: get('name'), email, phone: '', zipcode: '', address: '',
      origin: get('origin'), destination: get('destination'), distance,
      cargoSize: '小', cargoDetail: [get('cargoDetail'), '個数: '+get('cargoCount'), '寸法: '+get('cargoDimensions'), '重量: '+get('cargoWeight')].join(' / '), preferredDate: get('preferredDate'),
      memo: ['【年末年始・緊急配送限定】軽バン1台・小口・メール連絡希望。', get('memo')].filter(Boolean).join('\n'),
      estimatedFare: fare ?? '', speedType: 'お急ぎ便', options: '年末年始 緊急配送限定（小口1台・総額事前見積）'
    };
    busy.current = true; setReceipt(receiptNo); setStatus('sending');
    try { await submitToGas(payload); setStatus('success'); }
    catch { setStatus('uncertain'); }
    finally { busy.current = false; }
  };
  return <div className="min-h-screen bg-[#f5f7f4] text-slate-900 font-sans">
    <header className="mx-auto flex max-w-4xl items-center gap-3 px-4 py-5">
      <img src={LOGO_IMAGE_URL} className="h-12 w-12 rounded-full" alt="軽貨物TAKE ロゴ" />
      <span className="text-xl font-black">軽貨物TAKE</span>
      <span className="ml-auto text-xs font-bold text-slate-600">山口県下関市</span>
    </header>
    <main className="mx-auto max-w-4xl space-y-6 px-4 pb-12">
      <section className="rounded-3xl bg-[#174a3b] p-6 text-white shadow-lg sm:p-10">
        <p className="mb-4 inline-block rounded-full bg-[#ffda85] px-4 py-2 text-sm font-bold text-[#5b3200]">2026年12月28日〜2027年1月3日限定</p>
        <h1 className="text-3xl font-black leading-tight sm:text-5xl">下関・山口の<br/>年末年始 緊急軽貨物配送</h1>
        <p className="mt-4 text-base leading-relaxed sm:text-xl">急ぎの小口・少量の荷物を優先しています。軽バン1台で、長距離も個別にご相談いただけます。積載可否は寸法・個数・重量を確認してからお答えします。写真は公式LINEから送れます。</p>
        <p className="mt-4 text-sm text-[#e6f0e7]">通常の新規受付は休止中です。緊急配送のみ、空き状況等により個別に対応可否をご連絡します。即時返信・配車・配送を保証するものではありません。</p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          <a href="#email-estimate" className="rounded-xl bg-white px-5 py-3 text-center font-bold text-[#174a3b]">メール返信の見積フォーム</a>
          <a href={LINE_FRIEND_ADD_URL} target="_blank" rel="noopener noreferrer" className={linkClass}>公式LINEで相談</a>
        </div>
      </section>
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">緊急配送の概算料金</h2>
        <p className="mt-2 text-sm text-slate-600">通常の小口荷物・軽バン1台での総額目安です。必要な費用を含めた総額を事前にご案内します。高速道路の利用を含め、経路は当方で判断します。特定の経路の指定がある場合は、その条件を含めて見積もります。下道の指定による値引きは原則ありません。ご依頼確定前に総額をご確認ください。</p>
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[[10,8000],[15,9400],[70,24000],[75,25200],[350,81200]].map(([km,amount])=><div key={km} className="rounded-xl bg-[#edf4ee] p-3 text-center"><div className="text-sm text-slate-600">{km}km</div><div className="text-lg font-black">{yen(amount)}</div></div>)}
        </div>
        <label className="mt-5 block text-sm font-bold">配送距離（km・分かる場合）<input value={distance} onChange={e=>setDistance(e.target.value)} type="number" min="0" step="any" inputMode="decimal" className={fieldClass} placeholder="例：15" /></label>
        <p className="mt-3 text-xl font-black" aria-live="polite">{fare === null ? '概算料金：距離を入力してください' : '概算料金：'+yen(fare)}</p>
      </section>
      <section id="email-estimate" className="scroll-mt-4 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">緊急配送の見積相談（メール返信）</h2>
        <p className="mt-2 text-sm text-slate-600">送信だけでは配送確定になりません。対応可否・総額をご案内します。</p>
        {status === 'success' ? <div role="status" className="mt-5 rounded-xl bg-green-100 p-4">見積相談を受け付けました。受付番号：{receipt}。返信後にご判断ください。</div> :
        status === 'uncertain' ? <div role="alert" className="mt-5 rounded-xl bg-amber-100 p-4">送信結果を確認できませんでした。重複を避けるため自動再送はしません。受付番号：{receipt} を添えて公式LINEからご確認ください。</div> :
        status === 'expired' ? <p role="alert">期間が終了しました。受付は休止中です。</p> :
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm font-bold">お名前（任意）<input name="name" autoComplete="name" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">メールアドレス（必須）<input type="email" name="email" required autoComplete="email" maxLength={254} className={fieldClass}/></label>
          <label className="block text-sm font-bold">集荷先（市町村・町名等）<input name="origin" required maxLength={300} className={fieldClass}/></label>
          <label className="block text-sm font-bold">納品先（市町村・町名等）<input name="destination" required maxLength={300} className={fieldClass}/></label>
          <label className="block text-sm font-bold">荷物の内容<textarea name="cargoDetail" required placeholder="例：段ボール・書類" maxLength={500} rows={2} className={fieldClass}/></label>
          <label className="block text-sm font-bold">個数（概算可）<input name="cargoCount" required placeholder="例：1個" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">寸法（縦×横×高さ、概算可）<input name="cargoDimensions" required placeholder="例：30×40×20cm" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">重量（概算可）<input name="cargoWeight" required placeholder="例：約5kg" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">希望日時<input name="preferredDate" required placeholder="例：12月31日 午後3時まで" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">経路の指定・駐車や作業条件等（任意）<textarea name="memo" rows={3} maxLength={1000} className={fieldClass}/></label>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1 h-5 w-5"/><span><a className="underline" href={base+'?page=terms'} target="_blank" rel="noopener noreferrer">利用案内</a>と<a className="underline" href={base+'?page=privacy'} target="_blank" rel="noopener noreferrer">プライバシーポリシー</a>を確認し、見積相談を送信することに同意します。</span></label>
          <button type="submit" disabled={status ==='sending'} className="w-full rounded-xl bg-[#174a3b] px-5 py-4 font-bold text-white disabled:opacity-50">{status==='sending'?'送信中…':'見積相談を送信する'}</button>
        </form>}
        <a href={LINE_FRIEND_ADD_URL} target="_blank" rel="noopener noreferrer" className={'mt-5 '+linkClass}>公式LINEで相談</a>
      </section>
    </main>
    <footer className="mx-auto max-w-4xl space-y-3 px-4 pb-8 text-center text-sm text-slate-600">
      <p>軽貨物TAKE | 山口県下関市</p>
      <div className="flex flex-wrap justify-center gap-4 underline">
        <a href={base+'?page=terms'}>利用案内</a><a href={base+'?page=privacy'}>プライバシーポリシー</a><a href={base+'sct/'}>特定商取引法に基づく表記</a><a href={base+'?page=notice'}>ご利用上の注意</a>
      </div>
    </footer>
  </div>;
}
