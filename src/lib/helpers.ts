// ストレージ・API・計算・デフォルト値など共通ヘルパー
import type {
  SimulatorInput,
  DeliveryFormData,
  DriverRegisterFormData,
  VehicleConsultFormData,
  VehicleConsultKind
} from '../types';
import { GAS_URL, LINE_BASIC_ID } from '../constants';

// --- LocalStorage ---
export function loadLocalStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

export function saveLocalStorage<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // no-op
  }
}

export function removeLocalStorage(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {
    // no-op
  }
}

// --- デバイス・入力 ---
export function isMobileDevice() {
  return /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
}

export function normalizeZip(value: string) {
  return value
    .replace(/[０-９]/g, (s) => String.fromCharCode(s.charCodeAt(0) - 0xfee0))
    .replace(/[^0-9]/g, '');
}

export async function searchAddressByZip(zipcode: string) {
  const zip = normalizeZip(zipcode);
  if (zip.length !== 7) return '';
  const res = await fetch(`https://zipcloud.ibsnet.co.jp/api/search?zipcode=${zip}`);
  const data = await res.json();
  if (!data?.results?.[0]) return '';
  const result = data.results[0];
  return `${result.address1}${result.address2}${result.address3}`;
}

// --- 受付番号・ID ---
export function generateReceiptNo(prefix: 'T' | 'D' | 'V') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === 'year')?.value ?? '';
  const m = parts.find((p) => p.type === 'month')?.value ?? '';
  const d = parts.find((p) => p.type === 'day')?.value ?? '';
  const dateStr = `${y}${m}${d}`;
  const randomNum = Math.floor(Math.random() * 100000).toString().padStart(5, '0');
  return `${prefix}-${dateStr}-${randomNum}`;
}

export function generateCorrelationId() {
  return `corr_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function generateIdempotencyKey(prefix: string) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 12)}`;
}

// --- 運賃計算器 ---
export function getOptionsSummary(input: SimulatorInput) {
  return [
    `荷物量:${input.cargoSize}`,
    `車両:${input.vehicleCount}台`,
    `追加作業員:${input.extraWorkers}名`,
    `配送スピード:${input.speedType}`,
    `天候:${input.weather}`,
    `積地階段:${input.stairsLoad}階`,
    `降地階段:${input.stairsUnload}階`,
    `積地移動:${input.walkDistLoad}m`,
    `降地移動:${input.walkDistUnload}m`,
    `積地待機:${input.waitTimeLoad}分`,
    `降地待機:${input.waitTimeUnload}分`
  ].join(' / ');
}

// 料金表（2026-12 改定案）。数字を変えるときはここだけ直す
export const FARE_TABLE = {
  baseFare: 4000, // 最低料金（10kmまで・積み下ろし30分程度まで込み）
  baseDistanceKm: 10,
  distanceSteps: [
    { upToKm: 50, yenPerKm: 140 },
    { upToKm: 100, yenPerKm: 120 },
    { upToKm: Infinity, yenPerKm: 100 }
  ],
  cargoSize: { 小: 0, 中: 1000, 大: 2500 } as Record<SimulatorInput['cargoSize'], number>,
  stairsPerFloor: 1500, // 2階以上、エレベーターなし1階ごと
  walk: { '20': 0, '50': 1000, '100': 2000 } as Record<string, number>,
  waitPer20Min: 1000,
  extraWorker: 8000,
  speed: { 通常便: 1, お急ぎ便: 1.2, 超特急便: 1.4 } as Record<SimulatorInput['speedType'], number>,
  newYear: { rate: 0.1, label: '年末年始割増（12/29〜1/3・10%増し）' } // 12月29日〜1月3日
};

/** 希望日（YYYY-MM-DD…）が12月29日〜1月3日なら true。日付がなければ false */
export function isNewYearPeriod(dateText: string): boolean {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec((dateText || '').trim());
  if (!m) return false;
  const month = Number(m[1]);
  const day = Number(m[2]);
  return (month === 12 && day >= 29) || (month === 1 && day <= 3);
}

export type FareLine = { label: string; amount: number };

/** 概算料金の内訳と合計（100円単位で四捨五入）。天候による割増はなし */
export function calculateFareBreakdown(input: SimulatorInput): { lines: FareLine[]; total: number } {
  const t = FARE_TABLE;
  const dist = Math.ceil(Math.max(Number(input.distance) || 0, 0));
  const lines: FareLine[] = [];

  lines.push({ label: `基本料金（${t.baseDistanceKm}kmまで）`, amount: t.baseFare });

  let distanceFare = 0;
  let from = t.baseDistanceKm;
  for (const step of t.distanceSteps) {
    if (dist <= from) break;
    const km = Math.min(dist, step.upToKm) - from;
    distanceFare += km * step.yenPerKm;
    from = step.upToKm;
  }
  if (distanceFare > 0) lines.push({ label: `距離加算（${dist}km）`, amount: distanceFare });

  const cargo = t.cargoSize[input.cargoSize] || 0;
  if (cargo > 0) lines.push({ label: `荷物量（${input.cargoSize}）`, amount: cargo });

  const stairs = (floor: string) => Math.max((Number(floor) || 1) - 1, 0) * t.stairsPerFloor;
  const stairsFee = stairs(input.stairsLoad) + stairs(input.stairsUnload);
  if (stairsFee > 0) lines.push({ label: '階段作業', amount: stairsFee });

  const walkFee = (t.walk[input.walkDistLoad] || 0) + (t.walk[input.walkDistUnload] || 0);
  if (walkFee > 0) lines.push({ label: '車から玄関までの距離', amount: walkFee });

  const waitFee =
    (Math.floor((Number(input.waitTimeLoad) || 0) / 20) + Math.floor((Number(input.waitTimeUnload) || 0) / 20)) *
    t.waitPer20Min;
  if (waitFee > 0) lines.push({ label: '待機時間', amount: waitFee });

  let total = lines.reduce((sum, l) => sum + l.amount, 0);

  const vehicles = Math.max(Number(input.vehicleCount) || 1, 1);
  if (vehicles > 1) {
    lines.push({ label: `車両${vehicles}台分`, amount: total * (vehicles - 1) });
    total *= vehicles;
  }

  const workers = Number(input.extraWorkers) || 0;
  if (workers > 0) {
    lines.push({ label: `作業員${workers}名追加`, amount: workers * t.extraWorker });
    total += workers * t.extraWorker;
  }

  const rate = t.speed[input.speedType] || 1;
  if (rate > 1) {
    const extra = total * (rate - 1);
    lines.push({ label: `${input.speedType}（${Math.round((rate - 1) * 100)}%増し）`, amount: extra });
    total += extra;
  }

  if (isNewYearPeriod(input.preferredDate)) {
    const extra = total * t.newYear.rate;
    lines.push({ label: t.newYear.label, amount: extra });
    total += extra;
  }

  const rounded = Math.round(total / 100) * 100;
  return { lines: lines.map((l) => ({ ...l, amount: Math.round(l.amount) })), total: rounded };
}

export function calculateFare(input: SimulatorInput) {
  return calculateFareBreakdown(input).total;
}

// --- GAS 送信 ---
/** GAS doPost の JSON 応答（Code.gs の buildJsonResponse_） */
export type GasSubmitResult = {
  result?: string;
  receipt_no?: string;
  saved?: boolean;
  message?: string;
  mail_sent?: boolean;
  line_sent?: boolean;
  debugId?: string;
  ok?: boolean;
};

function getReceiptNoFromPayload(payload: unknown): string {
  if (typeof payload === 'object' && payload !== null && 'receiptNo' in payload) {
    return String((payload as { receiptNo: unknown }).receiptNo ?? '');
  }
  return '';
}

function isGasSuccess(data: GasSubmitResult): boolean {
  return data.saved === true || data.result === 'OK';
}

function buildVerifyUrl(receiptNo: string): string {
  const sep = GAS_URL.includes('?') ? '&' : '?';
  return `${GAS_URL}${sep}type=verify&receiptNo=${encodeURIComponent(receiptNo)}`;
}

export type DistanceEstimateResult = {
  ok?: boolean;
  result?: string;
  cached?: boolean;
  origin?: string;
  destination?: string;
  distance_meters?: number;
  distance_km?: number;
  billing_distance_km?: number;
  duration_text?: string;
  provider?: string;
  message?: string;
  error_code?: string;
};

export async function fetchDistanceEstimate(origin: string, destination: string): Promise<DistanceEstimateResult> {
  const cleanOrigin = origin.trim();
  const cleanDestination = destination.trim();

  if (!cleanOrigin || !cleanDestination) {
    throw new Error('集荷先と納品先を入力してください。');
  }

  const url = new URL(GAS_URL);
  url.searchParams.set('type', 'distance');
  url.searchParams.set('origin', cleanOrigin);
  url.searchParams.set('destination', cleanDestination);
  url.searchParams.set('t', String(Date.now()));

  const res = await fetch(url.toString(), {
    method: 'GET',
    mode: 'cors',
    credentials: 'omit'
  });

  const body = await res.text();
  const data = JSON.parse(body) as DistanceEstimateResult;

  if (data.ok !== true && data.result !== 'OK') {
    throw new Error(data.message || data.error_code || '距離の自動取得に失敗しました。');
  }

  if (typeof data.billing_distance_km !== 'number') {
    throw new Error('距離の数値を取得できませんでした。距離を手入力してください。');
  }

  return data;
}

/** 受付番号がシートに現れるまで GET で確認（GAS の type=verify） */
async function pollVerifyReceipt(receiptNo: string): Promise<void> {
  for (let i = 0; i < 20; i++) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 2000));
    }
    try {
      const res = await fetch(buildVerifyUrl(receiptNo), {
        method: 'GET',
        mode: 'cors',
        credentials: 'omit'
      });
      const text = await res.text();
      const data = JSON.parse(text) as { saved?: boolean };
      if (data.saved === true) return;
    } catch {
      // 再試行
    }
  }
  throw new Error(
    '送信が完了したか確認できませんでした。スプレッドシートまたはメールをご確認ください。'
  );
}

async function tryVerifyOnly(receiptNo: string): Promise<GasSubmitResult> {
  await pollVerifyReceipt(receiptNo);
  return {
    result: 'OK',
    receipt_no: receiptNo,
    saved: true,
    message: '受付を確認しました'
  };
}

/** CORS で応答が読めない場合のフォールバック（no-cors POST → verify GET） */
async function submitNoCorsThenVerify(payload: unknown, receiptNo: string): Promise<GasSubmitResult> {
  await fetch(GAS_URL, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
    body: JSON.stringify(payload),
    keepalive: true
  });
  await new Promise((r) => setTimeout(r, 2000));
  await pollVerifyReceipt(receiptNo);
  return {
    result: 'OK',
    receipt_no: receiptNo,
    saved: true,
    message: '受付を確認しました'
  };
}

/**
 * GAS に送信し、応答 JSON で成功/失敗を判定する。
 * - 通常: mode=cors で POST、result / saved を解釈
 * - タイムアウト: 受付番号で verify GET のみ試行（二重 POST しない）
 * - CORS/ネットワーク失敗: no-cors POST 後に verify GET
 */
export async function submitToGas(payload: unknown): Promise<GasSubmitResult> {
  const receiptNo = getReceiptNoFromPayload(payload);
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    clearTimeout(timeoutId);

    const text = await res.text();
    let data: GasSubmitResult;
    try {
      data = JSON.parse(text) as GasSubmitResult;
    } catch {
      throw new Error('サーバーからの応答を読み取れませんでした。');
    }

    if (!isGasSuccess(data)) {
      throw new Error(data.message || '送信に失敗しました');
    }
    return data;
  } catch (err) {
    clearTimeout(timeoutId);
    const e = err instanceof Error ? err : new Error(String(err));

    if (e.name === 'AbortError' && receiptNo) {
      try {
        return await tryVerifyOnly(receiptNo);
      } catch {
        throw new Error(
          '送信がタイムアウトしました。スプレッドシートに受付番号があれば受付済みです。ページを閉じず、必要なら再送をご検討ください。'
        );
      }
    }

    if (e instanceof TypeError && receiptNo) {
      return submitNoCorsThenVerify(payload, receiptNo);
    }

    throw e;
  }
}

// --- 車両相談ラベル ---
export function getVehicleKindLabel(kind: VehicleConsultKind) {
  if (kind === 'purchase') return '車両購入相談';
  if (kind === 'repair') return '修理・整備相談';
  return '車検相談';
}

// --- フォームデフォルト値 ---
export function defaultSimulatorInput(): SimulatorInput {
  const d = new Date();
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 2);
  const preferredDate = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  return {
    origin: '',
    destination: '',
    distance: '',
    cargoSize: '小',
    cargoDetail: '',
    preferredDate,
    memo: '',
    vehicleCount: '1',
    extraWorkers: '0',
    speedType: '通常便',
    weather: '晴れ/曇り',
    stairsLoad: '1',
    stairsUnload: '1',
    walkDistLoad: '20',
    walkDistUnload: '20',
    waitTimeLoad: '0',
    waitTimeUnload: '0'
  };
}

export function defaultDeliveryFormData(): DeliveryFormData {
  return {
    name: '',
    email: '',
    phone: '',
    zipcode: '',
    address: ''
  };
}

export function defaultDriverRegisterFormData(): DriverRegisterFormData {
  return {
    name: '',
    furigana: '',
    phone: '',
    email: '',
    zipcode: '',
    address: '',
    maker: '',
    model: '',
    experience: '',
    workingArea: '',
    notes: '',
    agreed: false,
    lineId: '',
    city: '',
    skills: [],
    blackPlate: ''
  };
}

export function defaultVehicleConsultFormData(): VehicleConsultFormData {
  return {
    name: '',
    phone: '',
    email: '',
    maker: '',
    model: '',
    modelUndecided: false,
    purchaseBudget: '',
    purchaseDelivery: '',
    purchaseNotes: '',
    repairSymptom: '',
    repairSince: '',
    repairDrivable: '',
    repairNotes: '',
    inspectionTiming: '',
    inspectionPreference: '',
    inspectionNotes: ''
  };
}

const ALL_PREFS = ['北海道', '青森', '岩手', '宮城', '秋田', '山形', '福島', '茨城', '栃木', '群馬', '埼玉', '千葉', '東京', '神奈川', '新潟', '富山', '石川', '福井', '山梨', '長野', '岐阜', '静岡', '愛知', '三重', '滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山', '鳥取', '島根', '岡山', '広島', '山口', '徳島', '香川', '愛媛', '高知', '福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'];

/** 対応エリア（SERVICE_AREAS の県）の外の住所なら true。県名が書かれていない住所は対応エリアとみなす */
export function isOutOfServiceArea(address: string, servicePrefs: string[]): boolean {
  const text = address.trim();
  if (!text) return false;
  const found = ALL_PREFS.find((pref) => text.startsWith(pref) || text.includes(`${pref}県`) || text.includes(`${pref}府`) || text.includes(`${pref}都`) || (pref === '北海道' && text.includes(pref)));
  if (!found) return false;
  return !servicePrefs.some((servicePref) => servicePref.startsWith(found));
}


/** 公式LINEのトークを、文章が入った状態で開くURL（お客さんは送信を押すだけ） */
export function buildLineMessageUrl(lines: Array<string | [string, unknown]>): string {
  const text = lines
    .map((l) => (Array.isArray(l) ? (l[1] !== '' && l[1] != null ? `${l[0]}：${l[1]}` : '') : l))
    .filter(Boolean)
    .join('\n');
  const trimmed = text.length > 900 ? `${text.slice(0, 900)}…` : text;
  return `https://line.me/R/oaMessage/${encodeURIComponent(LINE_BASIC_ID)}/?${encodeURIComponent(trimmed)}`;
}
