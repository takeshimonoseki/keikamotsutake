// 受付休止中に、フォームの上へ出すお知らせ（constants.ts の INTAKE_PAUSED が true のときだけ表示）
import React from 'react';
import { INTAKE_PAUSED, LINE_FRIEND_ADD_URL } from '../constants';

export default function IntakePausedNotice() {
  if (!INTAKE_PAUSED) return null;
  return (
    <div
      role="status"
      className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-5 text-left shadow-sm"
    >
      <p className="text-base md:text-lg font-black text-amber-900 mb-2">
        ただいま新規の受付を休止しているため、このフォームは送信できません
      </p>
      <p className="text-sm text-amber-900 leading-relaxed mb-4">
        受付の再開は、このページとLINEでお知らせします。気になることがあれば、LINEで気軽に送ってください（ひとりで動いているので、できることは限られます）。
      </p>
      <a
        href={LINE_FRIEND_ADD_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block rounded-xl bg-[#06C755] px-5 py-3 text-sm font-bold text-white hover:bg-[#05b34c]"
      >
        LINEで再開のお知らせを受け取る
      </a>
    </div>
  );
}
