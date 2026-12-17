// 鍵（APIキー）なしで距離の目安を出す。対応エリアの地名ごとのおおよその位置から、
// 直線距離 × 1.3（道のりの目安）で計算する。地域を足すときは PLACE_POINTS に1行足す。
const PLACE_POINTS: Record<string, [number, number]> = {
  // 山口県
  下関市: [33.9578, 130.9414], 宇部市: [33.9516, 131.2466], 山口市: [34.1783, 131.4737],
  萩市: [34.4081, 131.3989], 防府市: [34.0518, 131.5629], 下松市: [34.015, 131.8703],
  岩国市: [34.1664, 132.2192], 光市: [33.9619, 131.9422], 長門市: [34.3708, 131.1822],
  柳井市: [33.9638, 132.1015], 美祢市: [34.1667, 131.2057], 周南市: [34.0553, 131.8061],
  山陽小野田市: [34.0032, 131.1817], 周防大島町: [33.9275, 132.1958], 和木町: [34.2017, 132.2203],
  上関町: [33.8292, 132.1108], 田布施町: [33.9547, 132.0414], 平生町: [33.9383, 132.0736],
  阿武町: [34.5039, 131.4706],
  // 下関市内のよく使う地名
  長府: [33.995, 130.99], 彦島: [33.937, 130.9], 新下関: [33.998, 130.946], 唐戸: [33.957, 130.944],
  綾羅木: [33.995, 130.912], 幡生: [33.977, 130.925], 小月: [34.067, 131.039], 安岡: [34.02, 130.912],
  豊浦町: [34.15, 130.94], 豊田町: [34.18, 131.07], 菊川町: [34.1, 131.0],
  // 福岡県
  門司区: [33.945, 130.9628], 小倉北区: [33.8834, 130.8752], 小倉南区: [33.8461, 130.9006],
  戸畑区: [33.8953, 130.8294], 八幡東区: [33.8631, 130.8117], 八幡西区: [33.8636, 130.7375],
  若松区: [33.9017, 130.8094], 中間市: [33.8167, 130.7094], 遠賀郡: [33.8478, 130.6681],
  行橋市: [33.7286, 130.9831], 直方市: [33.7436, 130.7297], 飯塚市: [33.6458, 130.6914],
  宗像市: [33.8053, 130.5406], 福津市: [33.7667, 130.4914], 古賀市: [33.7286, 130.47],
  福岡市東区: [33.6178, 130.4175], 博多区: [33.5914, 130.415], 福岡市中央区: [33.5892, 130.3925],
  福岡市南区: [33.5614, 130.4258], 城南区: [33.5761, 130.37], 早良区: [33.5817, 130.35],
  福岡市西区: [33.5833, 130.3239], 久留米市: [33.3192, 130.5083],
  // 区まで書かれていないとき
  北九州市: [33.8834, 130.8752], 小倉: [33.8834, 130.8752], 門司: [33.945, 130.9628], 福岡市: [33.5914, 130.415]
};

const KEYS = Object.keys(PLACE_POINTS).sort((a, b) => b.length - a.length);

function findPoint(text: string): [number, number] | null {
  const t = text.replace(/\s/g, '');
  if (!t) return null;
  // 一番うしろに書かれた地名（＝いちばん細かい地名）を使う。例：「下関市長府」なら長府
  let best: string | null = null;
  let bestPos = -1;
  for (const k of KEYS) {
    const pos = t.lastIndexOf(k);
    if (pos > bestPos) {
      best = k;
      bestPos = pos;
    }
  }
  return best ? PLACE_POINTS[best] : null;
}

function straightKm(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** 2つの地名から道のりの目安（km、整数）を返す。わからない地名なら null */
export function estimateLocalDistanceKm(origin: string, destination: string): number | null {
  const a = findPoint(origin);
  const b = findPoint(destination);
  if (!a || !b) return null;
  const km = Math.ceil(straightKm(a, b) * 1.3);
  return Math.max(km, 5); // 同じ市内などは5kmを目安にする
}

type GsiFeature = { geometry?: { coordinates?: [number, number] } };

/** 国土地理院の住所検索（無料・鍵なし）で住所の位置を調べる。見つからなければ null */
async function gsiPoint(text: string): Promise<[number, number] | null> {
  const q = text.replace(/\s/g, '');
  if (!q) return null;
  const res = await fetch(
    `https://msearch.gsi.go.jp/address-search/AddressSearch?q=${encodeURIComponent(q)}`,
    { method: 'GET', mode: 'cors', credentials: 'omit' }
  );
  if (!res.ok) return null;
  const list = (await res.json()) as GsiFeature[];
  const c = Array.isArray(list) ? list[0]?.geometry?.coordinates : undefined;
  if (!c || c.length < 2) return null;
  return [Number(c[1]), Number(c[0])]; // [緯度, 経度]
}

/** 一覧にない地名でも、国土地理院の住所検索で道のりの目安（km）を出す。出せなければ null */
export async function estimateDistanceByGsiKm(origin: string, destination: string): Promise<number | null> {
  try {
    const [a, b] = await Promise.all([gsiPoint(origin), gsiPoint(destination)]);
    if (!a || !b) return null;
    const km = Math.ceil(straightKm(a, b) * 1.3);
    return Math.max(km, 5);
  } catch {
    return null;
  }
}
