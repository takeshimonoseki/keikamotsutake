// 期間は日本時間。通常受付の停止フラグは変更しない。
export const CAMPAIGN_START = Date.parse('2026-12-28T00:00:00+09:00');
export const CAMPAIGN_END = Date.parse('2027-01-04T00:00:00+09:00');
export const CAMPAIGN_TITLE = '年末年始 緊急軽貨物配送・急配相談（12/28〜1/3） | 軽貨物TAKE';
export const CAMPAIGN_DESCRIPTION = '2026年12月28日〜2027年1月3日限定。山口県下関市を拠点に、地域を問わず緊急配送のご相談を受付。軽バン1台・小口優先・長距離も相談可。集荷場所・空き状況・ドライバー手配状況を確認し、対応可否と総額を事前にお知らせします。公式LINE・メールで相談。';
export function campaignActive(now = Date.now()): boolean {
  return now >= CAMPAIGN_START && now < CAMPAIGN_END;
}
export function campaignFare(distance: number): number | null {
  if (!Number.isFinite(distance) || distance < 0) return null;
  const km = Math.ceil(distance);
  const total = 8000 + Math.max(0, Math.min(km, 50) - 10) * 280
    + Math.max(0, Math.min(km, 100) - 50) * 240
    + Math.max(0, km - 100) * 200;
  return Number.isSafeInteger(total) ? Math.round(total / 100) * 100 : null;
}
