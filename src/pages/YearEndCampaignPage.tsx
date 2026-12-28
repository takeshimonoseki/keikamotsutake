import React, { useRef, useState } from 'react';
import { LINE_FRIEND_ADD_URL, LOGO_IMAGE_URL } from '../constants';
import { campaignActive, campaignFare } from '../lib/yearEndCampaign';
import { campaignLineInquiry, campaignCargoDetail, campaignCargoChoiceLabel, CARGO_CHOICES, type CargoChoice } from '../lib/campaignInquiry';
import { generateReceiptNo, generateCorrelationId, generateIdempotencyKey, submitToGas, buildLineMessageUrl } from '../lib/helpers';

const base = import.meta.env.BASE_URL;
const linkClass = 'flex min-h-[52px] items-center justify-center rounded-lg px-4 py-3 text-center text-base font-bold bg-[#FACC15] hover:bg-[#EAB308] text-[#231B00] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#002E19]';
const fieldClass = 'mt-1 w-full min-h-[48px] rounded-lg border border-slate-400 bg-white px-3 py-2 text-base text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#002E19]';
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
  return <div className="min-h-screen bg-[#F8FAF5] text-[#192f27] font-sans" style={{fontFamily:'"Noto Sans JP", "Hiragino Sans", "Yu Gothic UI", "Yu Gothic", system-ui, sans-serif'}}>
    <header className="mx-auto flex max-w-[1344px] items-center gap-3 px-4 py-4 sm:px-8 lg:py-5">
      <img src={LOGO_IMAGE_URL} className="h-12 w-12 rounded-full lg:h-14 lg:w-14" alt="軽貨物TAKE ロゴ" />
      <span className="text-xl font-black lg:text-2xl">軽貨物TAKE</span>
      <span className="ml-auto text-sm font-bold text-slate-700 lg:text-base">山口県下関市</span>
    </header>
    <main className="mx-auto max-w-[1344px] space-y-8 px-4 pb-12 sm:px-8 lg:space-y-10">
      <div data-layout="campaign-top" className="grid grid-cols-1 lg:grid-cols-[minmax(0,0.94fr)_minmax(0,1.06fr)] gap-5 lg:gap-6 items-stretch">
      <section aria-label="年末年始の緊急配送" className="flex flex-col rounded-[20px] border-t-[7px] border-[#FACC15] bg-[#002E19] px-5 py-6 text-white sm:px-8 sm:py-8 lg:px-9 lg:py-8">
        <p className="mb-4 self-start rounded-md bg-[#FACC15] px-3 py-2 text-sm font-bold text-[#231B00] lg:text-base">2026年12月28日〜2027年1月3日限定</p>
        <h1 className="text-[clamp(2rem,7.5vw,3rem)] font-black leading-[1.15] tracking-tight lg:text-[clamp(2.6rem,4.4vw,4rem)]"><span className="block">年末年始</span><span className="block">緊急軽貨物配送</span></h1>
        <p className="mt-4 text-base font-bold leading-relaxed lg:text-lg">地域を問わず、まずは見積相談。軽バン貸切・小口優先・長距離も相談可。</p>
        <div className="mt-5 border-y border-[#FACC15]/50 py-4 leading-snug lg:py-5">
          <p className="text-lg font-black text-[#FACC15] lg:text-[1.35rem]">LINEなら選んで送るだけ・文章入力不要</p>
          <p className="mt-1 text-sm leading-relaxed text-white lg:text-base">相談文を自動入力。内容を確認して送信してください。</p>
          <p className="mt-4 text-lg font-bold text-white lg:text-[1.25rem]">メールはアドレスだけで相談OK</p>
          <p className="mt-1 text-sm leading-relaxed text-white lg:text-base">同意して送信。詳しい荷物の内容は後から確認します。</p>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden">
          <a href="#email-estimate" className="flex min-h-[52px] items-center justify-center rounded-lg bg-white px-4 py-3 text-center text-base font-bold text-[#002E19] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">メールでかんたん相談</a>
          <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className={linkClass}>LINEでかんたん相談</a>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-[#e6f0e7] lg:mt-auto lg:pt-5 lg:text-base">緊急配送のみの期間限定受付です。空き状況・集荷場所・ドライバー手配状況・積載条件を確認し、対応可否と総額をご案内します。即時対応の保証はありません。</p>
      </section>
      <section id="campaign-estimator" className="min-w-0 rounded-[20px] border border-[#cad8d0] bg-white px-5 py-6 shadow-sm sm:px-7 lg:py-7">
        <h2 className="text-2xl font-black leading-tight lg:text-[1.75rem]">概算料金を確認する（任意）</h2>
        <p className="mt-2 text-base leading-snug text-slate-700">小口の参考概算です。距離・荷物量・配送条件に応じて、必要な費用を含む総額を事前にご案内します。荷室を大きく使う場合は個別見積です。</p>
        <label className="mt-4 block text-base font-bold">配送距離（km・分かる場合）<input value={distance} onChange={e=>setDistance(e.target.value)} type="number" min="0" step="any" inputMode="decimal" className={fieldClass} placeholder="配送距離を入力" /></label>
        <p className="mt-2 rounded-lg bg-[#edf4ee] px-3 py-2 text-lg font-black text-[#002E19] lg:text-[1.35rem]" aria-live="polite">{fare === null ? '距離が分からなくても見積相談できます。' : '小口の参考概算：'+yen(fare)}</p>
        <fieldset className="mt-4">
          <legend className="text-base font-bold">荷物の量（任意・目安）</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {CARGO_CHOICES.map(item=><label key={item.value} className={'flex min-h-[52px] cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm font-bold lg:text-base '+(cargoChoice===item.value?'border-[#0B462B] bg-[#0B462B] text-white':'border-[#9DB7A8] bg-white text-[#002E19]')}>
              <input type="radio" name="campaign-load" value={item.value} checked={cargoChoice===item.value} onChange={()=>setCargoChoice(item.value)} className="h-5 w-5 shrink-0 accent-[#FACC15]"/>{item.label}
            </label>)}
          </div>
          <p className="mt-2 text-sm leading-snug text-slate-700">積載可否・確定料金は荷物の実寸や条件で確認します。</p>
        </fieldset>
        <div id="estimate-contact" className="mt-4 grid gap-2 sm:grid-cols-2">
          <a href="#email-estimate" className="flex min-h-[52px] items-center justify-center rounded-lg border-2 border-[#0B462B] bg-white px-4 py-3 text-center text-base font-bold text-[#002E19] lg:text-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#002E19]">メールでかんたん相談</a>
          <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className="flex min-h-[52px] items-center justify-center rounded-lg bg-[#FACC15] px-3 py-3 text-center text-base font-black text-[#231B00] lg:text-lg hover:bg-[#EAB308] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#002E19]">LINEでかんたん相談</a>
        </div>
        <p className="mt-3 text-sm leading-snug text-slate-700">LINEは相談文を入力済みで開きます。内容を確認して送信してください。備考はトークで直接追記できます。開けない場合は <a href={LINE_FRIEND_ADD_URL} target="_blank" rel="noopener noreferrer" className="underline">公式LINEを開く</a>。メールでは入力済みの概算距離・物量を引き継ぎます。</p>
        <details className="mt-2 text-sm text-slate-700">
          <summary className="cursor-pointer underline">経路・総額のお見積条件</summary>
          <p className="mt-2">高速道路の利用を含む経路は当方で判断します。特定の経路指定はその条件を含めて見積もります。下道の指定による値引きは原則ありません。ご依頼確定前に総額をご確認ください。</p>
        </details>
      </section>
      </div>
      <section id="email-estimate" className="mx-auto max-w-5xl scroll-mt-4 rounded-[20px] border border-[#cad8d0] bg-white p-5 shadow-sm sm:p-8 lg:p-10">
        <h2 className="text-2xl font-black lg:text-3xl">緊急配送の見積相談（メール返信）</h2>
        <p className="mt-2 text-base leading-relaxed text-slate-700">メールアドレスだけでも相談できます。未入力の条件・荷物の実寸は返信で伺います。相談は配送確定ではありません。</p>
        {status === 'success' ? <div role="status" className="mt-5 rounded-xl bg-green-100 p-4">見積相談を受け付けました。受付番号：{receipt}。返信後にご判断ください。</div> :
        status === 'uncertain' ? <div role="alert" className="mt-5 rounded-xl bg-amber-100 p-4">送信結果を確認できませんでした。重複を避けるため自動再送はしません。受付番号：{receipt} を添えて公式LINEからご確認ください。</div> :
        status === 'expired' ? <p role="alert">期間が終了しました。受付は休止中です。</p> :
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <label className="block text-base font-bold">メールアドレス（必須）<input type="email" name="email" required autoComplete="email" maxLength={254} className={fieldClass}/></label>
          {(fare !== null || cargoChoice) && <div className="rounded-xl bg-[#edf4ee] p-3 text-sm">引き継いだ内容：{fare !== null ? distance+'km・小口参考 '+yen(fare) : '距離未確認'} ／ {campaignCargoChoiceLabel(cargoChoice)} <a href="#estimate-contact" className="underline">変更</a></div>}
          <label className="block text-base font-bold">備考（任意）<textarea name="memo" rows={2} maxLength={1000} placeholder="伝えたいことがあればご入力ください" className={fieldClass}/></label>
          <details className="rounded-xl border border-slate-300 p-3">
            <summary className="cursor-pointer font-bold">荷物・配送の詳細（すべて任意）</summary>
            <div className="mt-3 space-y-4">
          <label className="block text-base font-bold">集荷先（市町村・町名等）<input name="origin" maxLength={300} className={fieldClass}/></label>
          <label className="block text-base font-bold">納品先（市町村・町名等）<input name="destination" maxLength={300} className={fieldClass}/></label>
          <label className="block text-base font-bold">荷物の内容<textarea name="cargoDetail" placeholder="例：段ボール・書類" maxLength={500} rows={2} className={fieldClass}/></label>
          <label className="block text-base font-bold">個数（概算可）<input name="cargoCount" placeholder="例：1個" maxLength={100} className={fieldClass}/></label>
          <label className="block text-base font-bold">寸法（縦×横×高さ、概算可）<input name="cargoDimensions" placeholder="例：30×40×20cm" maxLength={100} className={fieldClass}/></label>
          <label className="block text-base font-bold">重量（概算可）<input name="cargoWeight" placeholder="例：約5kg" maxLength={100} className={fieldClass}/></label>
          <label className="block text-base font-bold">希望日時<input name="preferredDate" placeholder="例：12月31日 午後3時まで" maxLength={100} className={fieldClass}/></label>
          <label className="block text-base font-bold">お名前（任意）<input name="name" autoComplete="name" maxLength={100} className={fieldClass}/></label>
            </div>
          </details>
          <label className="flex items-start gap-2 text-base"><input type="checkbox" name="consent" required className="mt-1 h-5 w-5"/><span><a className="underline" href={base+'?page=terms'} target="_blank" rel="noopener noreferrer">利用案内</a>と<a className="underline" href={base+'?page=privacy'} target="_blank" rel="noopener noreferrer">プライバシーポリシー</a>を確認し、見積相談を送信することに同意します。</span></label>
          <button type="submit" disabled={status ==='sending'} className="w-full rounded-xl bg-[#002E19] px-5 py-4 font-bold text-white disabled:opacity-50">{status==='sending'?'送信中…':'見積相談を送信する'}</button>
        </form>}
        <a href={lineInquiryUrl} target="_blank" rel="noopener noreferrer" className={'mt-5 '+linkClass}>LINEでかんたん相談</a>
      </section>
    </main>
    <footer className="mx-auto max-w-[1344px] space-y-3 px-4 pb-8 text-center text-sm text-slate-700">
      <p>軽貨物TAKE | 山口県下関市</p>
      <div className="flex flex-wrap justify-center gap-4 underline">
        <a href={base+'?page=terms'}>利用案内</a><a href={base+'?page=privacy'}>プライバシーポリシー</a><a href={base+'sct/'}>特定商取引法に基づく表記</a><a href={base+'?page=notice'}>ご利用上の注意</a>
      </div>
    </footer>
  </div>;
}
