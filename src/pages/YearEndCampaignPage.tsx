import React, { useRef, useState } from 'react';
import { LINE_FRIEND_ADD_URL, LOGO_IMAGE_URL } from '../constants';
import { campaignActive, campaignFare } from '../lib/yearEndCampaign';
import { campaignLineInquiry, campaignCargoDetail, campaignCargoChoiceLabel, CARGO_CHOICES, type CargoChoice } from '../lib/campaignInquiry';
import { generateReceiptNo, generateCorrelationId, generateIdempotencyKey, submitToGas, buildLineMessageUrl } from '../lib/helpers';

const base = import.meta.env.BASE_URL;
const linkClass = 'block rounded-xl px-5 py-3 text-center font-bold text-white bg-[#087c4b] hover:bg-[#086b42]';
const fieldClass = 'mt-1 w-full rounded-lg border border-slate-400 bg-white p-3 text-slate-900';
const yen = (n:number) => '¥' + n.toLocaleString('ja-JP');

export function YearEndCampaignPage() {
  const [distance, setDistance] = useState('');
  const [cargoChoice, setCargoChoice] = useState<CargoChoice>('');
  const [status, setStatus] = useState<'idle'|'sending'|'success'|'uncertain'|'expired'>('idle');
  const [receipt, setReceipt] = useState('');
  const busy = useRef(false);
  const fare = distance.trim() === '' ? null : campaignFare(Number(distance));
  const lineInquiryUrl = buildLineMessageUrl([campaignLineInquiry(distance, fare, cargoChoice)]);
  const handleSubmit = async (e:React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!campaignActive()) { setStatus('expired'); return; }
    if (busy.current || status !== 'idle') return;
    const f = new FormData(e.currentTarget);
    const get = (key:string) => String(f.get(key) || '').trim();
    const email = get('email');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !f.get('consent')) return;
    if (distance.trim() !== '' && fare === null) return;
    const receiptNo = generateReceiptNo('T');
    const payload = {
      action: 'CREATE', apiVersion: '2026-03-14', clientVersion: 'web-app-v1',
      type: 'customer', receptionType: '見積依頼', receiptNo,
      correlationId: generateCorrelationId(), idempotencyKey: generateIdempotencyKey('delivery'),
      name: get('name'), email, phone: '', zipcode: '', address: '',
      origin: get('origin'), destination: get('destination'), distance,
      cargoSize: cargoChoice === 'small' ? '小' : cargoChoice ? campaignCargoChoiceLabel(cargoChoice) : '', cargoDetail: campaignCargoDetail(get('cargoDetail'), get('cargoCount'), get('cargoDimensions'), get('cargoWeight'), cargoChoice), preferredDate: get('preferredDate'),
      memo: ['【年末年始・緊急配送限定】軽バン1台・メール連絡希望。未入力の荷物／配送条件は返信で確認し、積載・配車・料金は未確定。', fare !== null ? '小口参考概算 ' + yen(fare) + '。距離・荷物量・配送条件に応じて事前総額を個別見積。' : '', get('memo')].filter(Boolean).join('\n'),
      estimatedFare: cargoChoice === 'full' || cargoChoice === 'half' ? '' : fare ?? '', speedType: 'お急ぎ便', options: '年末年始 緊急配送限定（軽バン1台・総額事前見積）'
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
        <p className="mt-3 text-sm font-bold sm:text-base">まずは見積相談。軽バン貸切・小口優先・長距離も相談可。</p>
        <div className="mt-4 rounded-xl border border-[#ffda85]/60 bg-[#113c30] p-3 leading-snug">
          <p className="text-base font-black text-[#ffda85] sm:text-xl">LINEなら選んで送るだけ・文章入力不要</p>
          <p className="mt-1 text-xs text-white">相談文を自動入力。内容を確認して送信してください。</p>
          <p className="mt-2 text-base font-bold text-white sm:text-lg">メールはアドレスだけで相談OK</p>
          <p className="mt-1 text-xs text-white">同意して送信。詳しい荷物の内容は後から確認します。</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <a href="#email-estimate" className="rounded-xl bg-white px-5 py-3 text-center font-bold text-[#174a3b]">メールでかんたん相談</a>
          <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>LINEでかんたん相談</a>
        </div>
        <p className="mt-3 text-sm text-[#e6f0e7]">緊急配送のみの期間限定受付です。空き状況・積載条件により対応可否と総額をご案内します。即時対応の保証はありません。</p>
      </section>
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">概算料金を確認する（任意）</h2>
        <p className="mt-2 text-sm text-slate-600">小口の参考概算です。距離・荷物量・配送条件に応じて、必要な費用を含む総額を事前にご案内します。荷室を大きく使う場合は個別見積です。</p>
        <label className="mt-5 block text-sm font-bold">配送距離（km・分かる場合）<input value={distance} onChange={e=>setDistance(e.target.value)} type="number" min="0" step="any" inputMode="decimal" className={fieldClass} placeholder="配送距離を入力" /></label>
        <p className="mt-3 text-xl font-black" aria-live="polite">{fare === null ? '距離が分からなくても見積相談できます。' : '小口の参考概算：'+yen(fare)}</p>
        <fieldset className="mt-5">
          <legend className="text-sm font-bold">荷物の量（任意・目安）</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {CARGO_CHOICES.map(item=><label key={item.value} className={'flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border p-3 text-sm font-bold '+(cargoChoice===item.value?'border-[#174a3b] bg-[#edf4ee]':'border-slate-300 bg-white')}>
              <input type="radio" name="campaign-load" value={item.value} checked={cargoChoice===item.value} onChange={()=>setCargoChoice(item.value)} className="h-4 w-4 shrink-0"/>{item.label}
            </label>)}
          </div>
          <p className="mt-2 text-xs text-slate-600">積載可否・確定料金は荷物の実寸や条件で確認します。</p>
        </fieldset>
        <div id="estimate-contact" className="mt-5 grid gap-3 sm:grid-cols-2">
          <a href="#email-estimate" className="block min-h-12 rounded-xl bg-[#174a3b] px-4 py-3 text-center font-bold text-white">メールでかんたん相談</a>
          <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className="block min-h-12 rounded-xl border-2 border-[#087c4b] px-4 py-3 text-center font-bold text-[#087c4b]">LINEでかんたん相談</a>
        </div>
        <p className="mt-3 text-xs text-slate-600">LINEは相談文を入力済みで開きます。内容を確認して送信してください。備考はトークで直接追記できます。開けない場合は <a href={LINE_FRIEND_ADD_URL} target="_blank" rel="noopener noreferrer" className="underline">公式LINEを開く</a>。メールでは入力済みの概算距離・物量を引き継ぎます。</p>
        <details className="mt-3 text-xs text-slate-600">
          <summary className="cursor-pointer underline">経路・総額のお見積条件</summary>
          <p className="mt-2">高速道路の利用を含む経路は当方で判断します。特定の経路指定はその条件を含めて見積もります。下道の指定による値引きは原則ありません。ご依頼確定前に総額をご確認ください。</p>
        </details>
      </section>
      <section id="email-estimate" className="scroll-mt-4 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-bold">緊急配送の見積相談（メール返信）</h2>
        <p className="mt-2 text-sm text-slate-600">メールアドレスだけでも相談できます。未入力の条件・荷物の実寸は返信で伺います。相談は配送確定ではありません。</p>
        {status === 'success' ? <div role="status" className="mt-5 rounded-xl bg-green-100 p-4">見積相談を受け付けました。受付番号：{receipt}。返信後にご判断ください。</div> :
        status === 'uncertain' ? <div role="alert" className="mt-5 rounded-xl bg-amber-100 p-4">送信結果を確認できませんでした。重複を避けるため自動再送はしません。受付番号：{receipt} を添えて公式LINEからご確認ください。</div> :
        status === 'expired' ? <p role="alert">期間が終了しました。受付は休止中です。</p> :
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-sm font-bold">メールアドレス（必須）<input type="email" name="email" required autoComplete="email" maxLength={254} className={fieldClass}/></label>
          {(fare !== null || cargoChoice) && <div className="rounded-xl bg-[#edf4ee] p-3 text-sm">引き継いだ内容：{fare !== null ? distance+'km・小口参考 '+yen(fare) : '距離未確認'} ／ {campaignCargoChoiceLabel(cargoChoice)} <a href="#estimate-contact" className="underline">変更</a></div>}
          <label className="block text-sm font-bold">備考（任意）<textarea name="memo" rows={2} maxLength={1000} placeholder="伝えたいことがあればご入力ください" className={fieldClass}/></label>
          <details className="rounded-xl border border-slate-300 p-3">
            <summary className="cursor-pointer font-bold">荷物・配送の詳細（すべて任意）</summary>
            <div className="mt-3 space-y-4">
          <label className="block text-sm font-bold">集荷先（市町村・町名等）<input name="origin" maxLength={300} className={fieldClass}/></label>
          <label className="block text-sm font-bold">納品先（市町村・町名等）<input name="destination" maxLength={300} className={fieldClass}/></label>
          <label className="block text-sm font-bold">荷物の内容<textarea name="cargoDetail" placeholder="例：段ボール・書類" maxLength={500} rows={2} className={fieldClass}/></label>
          <label className="block text-sm font-bold">個数（概算可）<input name="cargoCount" placeholder="例：1個" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">寸法（縦×横×高さ、概算可）<input name="cargoDimensions" placeholder="例：30×40×20cm" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">重量（概算可）<input name="cargoWeight" placeholder="例：約5kg" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">希望日時<input name="preferredDate" placeholder="例：12月31日 午後3時まで" maxLength={100} className={fieldClass}/></label>
          <label className="block text-sm font-bold">お名前（任意）<input name="name" autoComplete="name" maxLength={100} className={fieldClass}/></label>
            </div>
          </details>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="consent" required className="mt-1 h-5 w-5"/><span><a className="underline" href={base+'?page=terms'} target="_blank" rel="noopener noreferrer">利用案内</a>と<a className="underline" href={base+'?page=privacy'} target="_blank" rel="noopener noreferrer">プライバシーポリシー</a>を確認し、見積相談を送信することに同意します。</span></label>
          <button type="submit" disabled={status ==='sending'} className="w-full rounded-xl bg-[#174a3b] px-5 py-4 font-bold text-white disabled:opacity-50">{status==='sending'?'送信中…':'見積相談を送信する'}</button>
        </form>}
        <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className={'mt-5 '+linkClass}>LINEでかんたん相談</a>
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
