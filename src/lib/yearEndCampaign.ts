// 期間は日本時間。通常受付の停止フラグは変更しない。
export const CAMPAIGN_START = Date.parse('2026-12-28T00:00:00+09:00');
export const CAMPAIGN_END = Date.parse('2027-01-04T00:00:00+09:00');
export const CAMPAIGN_TITLE = '下関・山口の年末年始 緊急軽貨物配送・急配相談（12/28〜1/3） | 軽貨物TAKE';
export const CAMPAIGN_DESCRIPTION = '2026年12月28日〜2027年1月3日限定。下関・山口の緊急配送・急ぎの小口荷物を軽バン1台で個別相談。長距離も相談可。公式LINEまたはメール返信の見積フォームから。対応可否と総額は事前にお知らせします。';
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
