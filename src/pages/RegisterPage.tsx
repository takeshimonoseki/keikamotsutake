// 協力ドライバー登録フォーム
import React, { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, CheckCircle2, Info, MessageCircle, Send, Truck, User } from 'lucide-react';
import type { ViewState } from '../types';
import type { DriverRegisterFormData } from '../types';
import IntakePausedNotice from '../components/IntakePausedNotice';
import {
  SITE_NAME,
  LINE_FRIEND_ADD_URL,
  LINE_QR_URL,
  LINE_ACCOUNT_NAME,
  INTAKE_PAUSED,
  KEI_MAKERS,
  DRIVER_SKILLS,
  DRIVER_BLACK_PLATE_CHOICES
} from '../constants';
import {
  defaultDriverRegisterFormData,
  submitToGas,
  generateReceiptNo,
  generateCorrelationId,
  generateIdempotencyKey,
  isMobileDevice,
  buildLineMessageUrl
} from '../lib/helpers';
import { scrollToFirstVisibleInvalid } from '../lib/dom';
import { SectionCard, FormInput, Modal, DevTestBar } from '../components/ui';

type SetView = (view: ViewState) => void;

export function RegisterPage({ setView }: { setView: SetView }) {
  const [formData, setFormData] = useState<DriverRegisterFormData>(defaultDriverRegisterFormData());
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [receiptNo, setReceiptNo] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const isMobile = isMobileDevice();

  const fillTestData = () => {
    setFormData({
      ...defaultDriverRegisterFormData(),
      name: 'テスト太郎',
      lineId: 'test_line_id',
      phone: '09012345678',
      city: '下関市',
      skills: ['軽貨物の配送'],
      blackPlate: 'あり',
      notes: 'テスト送信です',
      agreed: true
    });
    setSubmitError('');
    setShowErrors(false);
  };

  const toggleSkill = (skill: string) => {
    setFormData((prev) => ({
      ...prev,
      skills: prev.skills.includes(skill) ? prev.skills.filter((x) => x !== skill) : [...prev.skills, skill]
    }));
  };

  const isFormValid =
    formData.name.trim() &&
    formData.lineId.trim() &&
    formData.phone.trim() &&
    formData.city.trim() &&
    formData.skills.length > 0 &&
    formData.agreed;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (INTAKE_PAUSED) return;
    setShowErrors(true);
    setSubmitError('');
    if (!isFormValid) {
      scrollToFirstVisibleInvalid();
      return;
    }
    setIsSubmitting(true);
    try {
      const newReceiptNo = generateReceiptNo('D');
      const correlationId = generateCorrelationId();
      const idempotencyKey = generateIdempotencyKey('driver');
      const payload = {
        action: 'CREATE',
        apiVersion: '2026-03-14',
        clientVersion: 'web-app-v1',
        type: 'driver',
        receptionType: '協力ドライバー登録',
        receiptNo: newReceiptNo,
        correlationId,
        idempotencyKey,
        ...formData,
        // 今のスプレッドシートの列（住所・稼働エリア・メモ）にも入るよう、同じ内容をまとめて渡す
        address: formData.city,
        workingArea: formData.workingArea || formData.city,
        notes: [
          `LINE ID：${formData.lineId}`,
          `できること：${formData.skills.join('、')}`,
          `黒ナンバー：${formData.blackPlate || '未回答'}`,
          formData.notes ? `メモ：${formData.notes}` : ''
        ]
          .filter(Boolean)
          .join('\n'),
        files: {}
      };
      await submitToGas(payload);
      setReceiptNo(newReceiptNo);
      setSubmitSuccess(true);
      setSubmitError('');
      setFormData(defaultDriverRegisterFormData());
      window.scrollTo(0, 0);
    } catch (error) {
      console.error(error);
      setSubmitError('送信できませんでした。下の緑のボタンを押すと、入力した内容が入った状態でLINEが開きます。そのまま送信を押してください。');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-4xl mx-auto space-y-6"
    >
      <button
        type="button"
        onClick={() => setView('top')}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 text-sm"
      >
        <ArrowLeft size={16} /> トップに戻る
      </button>

      <div className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100">
        <div className="flex items-center gap-2 mb-4">
          <span className="bg-[#e6f0ec] text-[#3d7a64] text-xs px-2 py-1 rounded font-bold">委託ドライバー募集（黒ナンバー）</span>
          <span className="text-slate-500 text-xs flex items-center gap-1">
            <Info size={14} /> 送信に少し時間がかかる場合があります
          </span>
        </div>
        <h1 className="text-2xl md:text-3xl font-bold text-slate-800 mb-4">山口・北九州の軽貨物 委託ドライバー募集</h1>
        <p className="text-slate-600 text-sm mb-5">
          下関市を拠点に、山口県・北九州・福岡の配送を一緒に担ってくれる軽貨物ドライバー（黒ナンバー）を探しています。
          登録は名前・LINE・電話番号・市町村・できることの5つだけ、1分ほどで終わります。登録してもサイト上に個人を公開することはありません。
        </p>
        <div className="grid gap-3 sm:grid-cols-3 text-sm">
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-800 mb-1">エリア</p>
            <p className="text-slate-600">山口県（下関中心）・北九州・福岡</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-800 mb-1">仕事の中身</p>
            <p className="text-slate-600">小口配送・家具や家電の運搬・小さな引越しなど、スポットの配送</p>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <p className="font-bold text-slate-800 mb-1">働き方</p>
            <p className="text-slate-600">業務委託。空いた日だけ・副業でも相談できます。登録は無料</p>
          </div>
        </div>
        <p className="text-slate-500 text-xs mt-4">
          黒ナンバーをまだ取っていない方や、開業前の方の相談も受け付けています。
        </p>
      </div>

      {submitError && (
        <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
          <div className="flex items-start gap-2">
            <Info size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-bold mb-1">送信エラー</p>
              <p>{submitError}</p>
              <a
                href={buildLineMessageUrl([
                  '【軽貨物TAKE】協力ドライバー登録希望です',
                  ['お名前', formData.name],
                  ['LINE ID', formData.lineId],
                  ['電話', formData.phone],
                  ['市町村', formData.city],
                  ['できること', formData.skills.join('、')],
                  ['黒ナンバー', formData.blackPlate],
                  ['メモ', formData.notes]
                ])}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-block rounded-xl bg-[#06C755] px-5 py-3 font-bold text-white hover:bg-[#05b34c]"
              >
                LINEで送る
              </a>
            </div>
          </div>
        </div>
      )}

      {isSubmitting && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-amber-500 border-t-transparent animate-spin" />
            <div>
              <p className="font-bold">送信中です</p>
              <p className="mt-1">画面を閉じず、そのままお待ちください。</p>
            </div>
          </div>
        </div>
      )}

      <IntakePausedNotice />
      <form className="space-y-6" onSubmit={handleSubmit}>
        <SectionCard title="かんたん登録（1分）" icon={<User className="text-[#52a285]" size={22} />}>
          <DevTestBar onFill={fillTestData} />
          <div className="grid md:grid-cols-2 gap-4">
            <FormInput
              label="名前"
              required
              value={formData.name}
              onChange={(value) => setFormData((prev) => ({ ...prev, name: value }))}
              placeholder="例：山田 太郎"
              invalid={showErrors && !formData.name.trim()}
              errorText="名前を入力してください"
            />
            <div>
              <FormInput
                label="LINEのID"
                required
                value={formData.lineId}
                onChange={(value) => setFormData((prev) => ({ ...prev, lineId: value }))}
                placeholder="例：yamada_123"
                invalid={showErrors && !formData.lineId.trim()}
                errorText="LINEのIDを入力してください"
              />
              <p className="text-xs text-slate-500 mt-1">
                仕事のご連絡はLINEで送ります。LINEの設定で「IDによる友だち追加を許可」をオンにしてください。
              </p>
            </div>
            <FormInput
              label="電話番号"
              required
              type="tel"
              value={formData.phone}
              onChange={(value) => setFormData((prev) => ({ ...prev, phone: value }))}
              placeholder="例：09012345678"
              invalid={showErrors && !formData.phone.trim()}
              errorText="電話番号を入力してください"
            />
            <div>
              <FormInput
                label="住んでいる市町村"
                required
                value={formData.city}
                onChange={(value) => setFormData((prev) => ({ ...prev, city: value }))}
                placeholder="例：下関市、北九州市小倉北区"
                invalid={showErrors && !formData.city.trim()}
                errorText="市町村を入力してください"
              />
              <p className="text-xs text-slate-500 mt-1">番地までは要りません。</p>
            </div>
          </div>
          <div className="mt-5">
            <p className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2">
              できること（いくつでも）
              <span className="bg-red-50 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold border border-red-100">必須</span>
            </p>
            <div
              className={`grid grid-cols-2 md:grid-cols-3 gap-2 rounded-xl ${
                showErrors && formData.skills.length === 0 ? 'invalid-field outline outline-2 outline-red-500 outline-offset-2' : ''
              }`}
            >
              {DRIVER_SKILLS.map((skill) => (
                <label
                  key={skill}
                  className={`flex items-center gap-2 p-3 rounded-xl border cursor-pointer text-sm font-bold ${
                    formData.skills.includes(skill) ? 'border-[#52a285] bg-[#e6f0ec] text-slate-800' : 'border-slate-200 text-slate-700'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.skills.includes(skill)}
                    onChange={() => toggleSkill(skill)}
                    className="w-4 h-4 text-[#52a285]"
                  />
                  {skill}
                </label>
              ))}
            </div>
            {showErrors && formData.skills.length === 0 && (
              <p className="text-xs text-red-500 font-bold mt-1">できることを1つ以上選んでください</p>
            )}
          </div>
        </SectionCard>

        <SectionCard title="車のこと（わかる範囲で・任意）" icon={<Truck className="text-[#52a285]" size={22} />}>
          <div className="grid md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">黒ナンバー</label>
              <select
                value={formData.blackPlate}
                onChange={(e) => setFormData((prev) => ({ ...prev, blackPlate: e.target.value }))}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="">選択してください</option>
                {DRIVER_BLACK_PLATE_CHOICES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">メーカー</label>
              <select
                value={formData.maker}
                onChange={(e) => setFormData((prev) => ({ ...prev, maker: e.target.value, model: '' }))}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="">選択してください</option>
                {Object.keys(KEI_MAKERS).map((maker) => (
                  <option key={maker} value={maker}>
                    {maker}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">車種</label>
              <select
                value={formData.model}
                onChange={(e) => setFormData((prev) => ({ ...prev, model: e.target.value }))}
                disabled={!formData.maker}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">{formData.maker ? '選択してください' : 'メーカーを先に選択'}</option>
                {formData.maker &&
                  KEI_MAKERS[formData.maker]?.map((model) => (
                    <option key={model} value={model}>
                      {model}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          <div className="mt-4">
            <label className="block text-sm font-bold text-slate-800 mb-2">ひとこと（任意）</label>
            <textarea
              rows={3}
              value={formData.notes}
              onChange={(e) => setFormData((prev) => ({ ...prev, notes: e.target.value }))}
              placeholder="例：平日の昼なら動けます、土日だけ、北九州まで行けます など"
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none resize-none"
            />
          </div>
        </SectionCard>

        <SectionCard title="送信" icon={<Send className="text-[#52a285]" size={22} />}>
          <div className="bg-[#fcfaf2] border border-amber-200 rounded-xl p-6 text-sm text-slate-600 space-y-2 mb-6">
            <p className="font-bold text-slate-800">・登録しても、仕事が来るとは限りません。お願いできる仕事があるときに、こちらからLINEでご連絡します。</p>
            <p>・書類や身分証は、登録のときは要りません。実際に仕事をお願いすると決まったときに、住所と身分証を確認し、委託の約束を交わします。</p>
            <p>・サイト上に名前やプロフィールは公開しません。入力内容は連絡と仕事の割り振りのためだけに使います。</p>
            <p>・登録内容の変更や取り消しは、LINEでご連絡ください。</p>
          </div>
          <label className="flex items-start gap-3 cursor-pointer mb-6">
            <input
              type="checkbox"
              checked={formData.agreed}
              onChange={(e) => setFormData((prev) => ({ ...prev, agreed: e.target.checked }))}
              className={`mt-1 w-5 h-5 rounded border-slate-300 focus:ring-[#52a285] ${
                showErrors && !formData.agreed
                  ? 'invalid-field outline outline-2 outline-red-500 outline-offset-2'
                  : 'text-[#52a285]'
              }`}
            />
            <span className="font-bold text-slate-800">上の内容を確認して登録します</span>
          </label>
          {showErrors && !isFormValid && (
            <p className="text-xs text-red-500 font-bold mb-4 flex items-center gap-1">
              <Info size={12} />
              未入力の必須項目があります。赤枠を埋めて、もう一度押してください。
            </p>
          )}
          <button
            type="submit"
            disabled={isSubmitting || INTAKE_PAUSED}
            className={`w-full font-bold text-lg py-4 rounded-xl transition-colors shadow-md flex items-center justify-center gap-2 ${
              isSubmitting || INTAKE_PAUSED ? 'bg-slate-200 text-slate-400 cursor-not-allowed' : 'bg-[#3d7a64] text-white hover:bg-[#2d5a4a]'
            }`}
          >
            <Send size={18} />
            {INTAKE_PAUSED ? '受付休止中のため送信できません' : isSubmitting ? '送信中…' : '登録する'}
          </button>
        </SectionCard>
      </form>

      <section className="bg-white rounded-2xl p-8 shadow-sm border border-slate-100 space-y-8">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-800 mb-3">対応地域（募集エリア）</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            下関市を中心に、山口県・北九州・福岡の仕事をお願いすることを想定しています。
            お住まいの市町村とできることを見て、合いそうな仕事があるときにご連絡します。
          </p>
        </div>

        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-800 mb-4">登録の流れ</h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-bold text-slate-800 mb-1">1. かんたん登録</h3>
              <p className="text-sm text-slate-600">名前・LINE・電話番号・市町村・できることを送ります。書類は要りません。</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-bold text-slate-800 mb-1">2. 仕事があるときにLINEで連絡</h3>
              <p className="text-sm text-slate-600">合いそうな仕事が入ったときに、こちらからLINEでご連絡します。登録しても仕事が来るとは限りません。</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-bold text-slate-800 mb-1">3. 引き受けるか決める</h3>
              <p className="text-sm text-slate-600">日時や内容を見て、できるときだけ引き受けてください。断っても大丈夫です。</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h3 className="font-bold text-slate-800 mb-1">4. 初めてお願いするとき</h3>
              <p className="text-sm text-slate-600">住所と身分証を確認し、委託の約束を交わしてから仕事をお願いします。</p>
            </div>
          </div>
        </div>

        <div>
          <h2 className="text-xl md:text-2xl font-bold text-slate-800 mb-4">よくある質問</h2>
          <div className="space-y-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-bold text-slate-800 mb-1">登録条件はありますか？</h3>
              <p className="text-sm text-slate-600">
                特別な条件はありません。黒ナンバーがまだの方も登録できます。書類や身分証は、実際に仕事をお願いすると決まったときに確認します。
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-bold text-slate-800 mb-1">連絡はどのように届きますか？</h3>
              <p className="text-sm text-slate-600">
                LINEでご連絡します。急ぎのときだけ電話することがあります。
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="font-bold text-slate-800 mb-1">登録後にプロフィールは公開されますか？</h3>
              <p className="text-sm text-slate-600">
                公開しません。サイト上で個人情報を一覧表示する運用は行っていません。
              </p>
            </div>
          </div>
        </div>
      </section>

      {submitSuccess && (
        <Modal onClose={() => setView('top')}>
          <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle2 size={32} />
          </div>
          <h3 className="text-xl font-bold text-slate-800 mb-2">登録申請を送信しました</h3>
          <p className="text-slate-600 mb-4 text-sm">
            ありがとうございます。仕事をお願いできるときに、LINEでご連絡します（登録しても仕事が来るとは限りません）。
          </p>
          <p className="text-slate-600 mb-4 text-sm">
            受付番号: <span className="font-bold text-emerald-600">{receiptNo}</span>
          </p>
          <div className="border-t border-slate-100 pt-4 mb-6">
            <p className="text-xs font-bold text-slate-500 mb-3">軽貨物TAKEのLINEも友だち追加しておくと、連絡が早く届きます（任意）</p>
            {isMobile ? (
              <a
                href={LINE_FRIEND_ADD_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full bg-[#06C755] text-white font-bold py-3 rounded-xl hover:bg-[#05b34c] transition-colors flex items-center justify-center gap-2"
              >
                <MessageCircle size={20} /> LINEを開く
              </a>
            ) : (
              <div className="flex justify-center">
                <img src={LINE_QR_URL} alt={`${LINE_ACCOUNT_NAME} QR`} className="w-28 h-28 border border-slate-200 rounded-xl" />
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setView('top')}
            className="w-full bg-slate-800 text-white font-bold py-3 rounded-xl hover:bg-slate-900 transition-colors"
          >
            トップページへ戻る
          </button>
        </Modal>
      )}
    </motion.div>
  );
}
