// 運賃計算器ページ
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowUpDown, Info, MapPin, Zap } from 'lucide-react';
import type { ViewState } from '../types';
import type { SimulatorInput } from '../types';
import { COMMON_ROUTES, PLACE_SUGGESTIONS, QUICK_PLACES, SERVICE_AREAS } from '../constants';
import {
  defaultSimulatorInput,
  calculateFareBreakdown,
  loadLocalStorage,
  saveLocalStorage,
  fetchDistanceEstimate,
  isOutOfServiceArea
} from '../lib/helpers';
import { estimateLocalDistanceKm, estimateDistanceByGsiKm } from '../lib/localDistance';
import { scrollToFirstVisibleInvalid } from '../lib/dom';
import { DevTestBar, OptionBlock } from '../components/ui';

type SetView = (view: ViewState) => void;

const SERVICE_PREFS = SERVICE_AREAS.map((area) => area.pref);

/** 県→市町村の順に選ぶ（入力しなくても選べる） */
function AreaPicker({ onPick }: { onPick: (value: string) => void }) {
  const [pref, setPref] = useState('');
  const area = SERVICE_AREAS.find((item) => item.pref === pref);
  const selectClass =
    'min-w-0 flex-1 p-2.5 text-sm font-bold rounded-xl border border-slate-200 bg-white outline-none focus:border-[#52a285]';
  return (
    <div className="flex gap-2 mt-2">
      <select aria-label="県を選ぶ" value={pref} onChange={(e) => setPref(e.target.value)} className={selectClass}>
        <option value="">県から選ぶ</option>
        {SERVICE_AREAS.map((item) => (
          <option key={item.pref} value={item.pref}>
            {item.pref}
          </option>
        ))}
        <option value="遠方">それ以外（出張・ご相談）</option>
      </select>
      {area && (
        <select
          aria-label="市町村を選ぶ"
          value=""
          onChange={(e) => e.target.value && onPick(`${area.pref}${e.target.value}`)}
          className={selectClass}
        >
          <option value="">市町村を選ぶ</option>
          {area.cities.map((city) => (
            <option key={city} value={city}>
              {city}
            </option>
          ))}
        </select>
      )}
      {pref === '遠方' && (
        <p className="flex-1 text-xs font-bold text-slate-500 self-center">住所を上に入れてください（県名から）</p>
      )}
    </div>
  );
}

export function SimulatorPage({
  setView,
  simulatorInput,
  setSimulatorInput
}: {
  setView: SetView;
  simulatorInput: SimulatorInput;
  setSimulatorInput: React.Dispatch<React.SetStateAction<SimulatorInput>>;
}) {
  const [isLocating, setIsLocating] = useState(false);
  const [isDistanceFetching, setIsDistanceFetching] = useState(false);
  const [distanceMessage, setDistanceMessage] = useState('');
  const [distanceError, setDistanceError] = useState('');
  const [showErrors, setShowErrors] = useState(false);

  const fareResult = useMemo(() => calculateFareBreakdown(simulatorInput), [simulatorInput]);
  const fare = fareResult.total;
  const outOfArea =
    isOutOfServiceArea(simulatorInput.origin, SERVICE_PREFS) ||
    isOutOfServiceArea(simulatorInput.destination, SERVICE_PREFS);
  const distanceKm = Number(simulatorInput.distance);
  const canShowFareEstimate =
    simulatorInput.distance.trim() !== '' && Number.isFinite(distanceKm) && distanceKm > 0;
  const update = (partial: Partial<SimulatorInput>) => {
    setSimulatorInput((prev) => ({ ...prev, ...partial }));
  };

  const adjustDistance = (delta: number) => {
    const raw = simulatorInput.distance.trim();
    const current = raw === '' ? 0 : Number(raw);
    const base = Number.isFinite(current) ? current : 0;
    const next = Math.max(0, base + delta);
    update({ distance: String(next) });
  };

  // 集荷先と納品先がそろったら、ボタンなしで距離を自動計算する
  const lastFetchedKey = useRef('');
  const fetchDistanceFromAddress = async (origin: string, destination: string) => {
    const key = `${origin.trim()}→${destination.trim()}`;
    lastFetchedKey.current = key;
    setIsDistanceFetching(true);
    setDistanceMessage('');
    setDistanceError('');
    const localKm = estimateLocalDistanceKm(origin, destination);
    if (localKm !== null) {
      update({ distance: String(localKm) });
      setDistanceMessage(`距離を自動で入れました：約${localKm}km（地図上の目安です）。違うときは下で直せます`);
      setIsDistanceFetching(false);
      return;
    }
    const gsiKm = await estimateDistanceByGsiKm(origin, destination);
    if (lastFetchedKey.current !== key) return;
    if (gsiKm !== null) {
      update({ distance: String(gsiKm) });
      setDistanceMessage(`距離を自動で入れました：約${gsiKm}km（地図上の目安です）。違うときは下で直せます`);
      setIsDistanceFetching(false);
      return;
    }
    try {
      const result = await fetchDistanceEstimate(origin, destination);
      if (lastFetchedKey.current !== key) return;
      update({ distance: String(result.billing_distance_km) });
      setDistanceMessage(
        `距離を自動で入れました：約${result.billing_distance_km}km${
          result.duration_text ? `（車で約${result.duration_text}）` : ''
        }。違うときは下で直せます`
      );
    } catch {
      if (lastFetchedKey.current !== key) return;
      setDistanceError('この地名では距離を自動で出せませんでした。下の欄にだいたいの距離を入れてください。');
    } finally {
      if (lastFetchedKey.current === key) setIsDistanceFetching(false);
    }
  };

  useEffect(() => {
    const origin = simulatorInput.origin.trim();
    const destination = simulatorInput.destination.trim();
    if (origin.length < 3 || destination.length < 3) return;
    const key = `${origin}→${destination}`;
    if (key === lastFetchedKey.current) return;
    const timer = window.setTimeout(() => fetchDistanceFromAddress(origin, destination), 1000);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [simulatorInput.origin, simulatorInput.destination]);

  const swapPlaces = () => {
    update({ origin: simulatorInput.destination, destination: simulatorInput.origin });
  };

  const fillTestData = () => {
    const base = defaultSimulatorInput();
    setSimulatorInput({
      ...base,
      origin: '山口県下関市竹崎町4-4-8',
      destination: '福岡県北九州市小倉北区浅野1-1-1',
      distance: '15',
      cargoSize: '中',
      cargoDetail: 'テスト荷物（段ボール2箱）',
      preferredDate: base.preferredDate,
      memo: 'テスト送信です',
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
    });
  };

  const requiredOk =
    simulatorInput.origin.trim() &&
    simulatorInput.destination.trim() &&
    simulatorInput.distance.trim() &&
    simulatorInput.preferredDate.trim();

  const invalidOrigin = showErrors && !simulatorInput.origin.trim();
  const invalidDestination = showErrors && !simulatorInput.destination.trim();
  const invalidDistance = showErrors && !simulatorInput.distance.trim();
  const invalidCargoDetail = false;
  const invalidPreferredDate = showErrors && !simulatorInput.preferredDate.trim();

  const handleProceed = (nextView: ViewState) => {
    setShowErrors(true);
    if (!requiredOk) {
      scrollToFirstVisibleInvalid('.simulator-invalid-field');
      return;
    }
    setView(nextView);
  };

  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setDistanceError('この端末では現在地を使えません。住所を入力してください。');
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const res = await fetch(
            `https://geoapi.heartrails.com/api/json?method=searchByGeoLocation&x=${pos.coords.longitude}&y=${pos.coords.latitude}`
          );
          const data = await res.json();
          const loc = data?.response?.location?.[0];
          if (loc) {
            update({ origin: `${loc.prefecture}${loc.city}${loc.town}` });
          } else {
            setDistanceError('現在地の住所が見つかりませんでした。住所を入力してください。');
          }
        } catch {
          setDistanceError('現在地を取れませんでした。住所を入力してください。');
        } finally {
          setIsLocating(false);
        }
      },
      () => {
        setDistanceError('位置情報の利用が許可されていません。住所を入力してください。');
        setIsLocating(false);
      }
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-3xl mx-auto space-y-6"
    >
      <button
        type="button"
        onClick={() => setView('top')}
        className="flex items-center gap-2 text-slate-500 hover:text-slate-800 text-sm"
      >
        <ArrowLeft size={16} /> トップに戻る
      </button>

      <div
        className="sticky top-20 z-40 rounded-2xl border border-emerald-200 bg-white/95 backdrop-blur-sm px-4 py-3 shadow-md"
        aria-live="polite"
      >
        <p className="text-[11px] font-bold text-slate-500">概算料金</p>
        {outOfArea ? (
          <p className="text-sm font-bold text-amber-700 mt-0.5">
            対応エリア（山口県・福岡県）の外なので、出張料金を上乗せしてご相談します。料金はご連絡のときにお伝えします
          </p>
        ) : canShowFareEstimate ? (
          <>
            <p className="text-2xl sm:text-3xl font-black text-[#52a285] leading-tight">
              {fare.toLocaleString()}円
            </p>
            <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
              正式料金は荷物量・作業内容・現地状況で変わります
            </p>
          </>
        ) : (
          <p className="text-sm font-bold text-slate-600 mt-0.5">
            条件を入力すると概算料金が表示されます
          </p>
        )}
      </div>

      <div className="bg-white rounded-[2rem] p-5 sm:p-8 shadow-xl border border-slate-100">
        <div className="flex items-center gap-3 mb-6">
          <div className="bg-amber-100 p-2 rounded-lg text-amber-600">
            <Zap size={24} />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-slate-800">運賃計算器</h2>
            <p className="text-sm text-slate-500">入力内容は保持されます。戻っても消えません。</p>
          </div>
        </div>

        <DevTestBar onFill={fillTestData} />

        <div className="space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-bold text-slate-500">
              地名のボタンを押すか、住所を入れてください。町名までで大丈夫です。2つそろうと距離が自動で入ります。
            </p>
            <div>
              <label htmlFor="sim-origin" className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2">
                集荷先（荷物を積む場所）
                <span className="bg-red-50 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold border border-red-100">必須</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="sim-origin"
                  type="text"
                  list="sim-place-list"
                  autoComplete="off"
                  enterKeyHint="next"
                  value={simulatorInput.origin}
                  onChange={(e) => update({ origin: e.target.value })}
                  placeholder="例：下関市長府"
                  className={`flex-1 min-w-0 p-3 text-base rounded-xl border outline-none ${
                    invalidOrigin
                      ? 'border-red-500 bg-red-50/50 simulator-invalid-field'
                      : 'border-slate-200 focus:border-[#52a285]'
                  }`}
                />
                <button
                  type="button"
                  onClick={getCurrentLocation}
                  disabled={isLocating}
                  className="shrink-0 bg-slate-100 text-slate-600 px-3 rounded-xl hover:bg-slate-200 transition-colors flex items-center gap-1 text-xs font-bold"
                >
                  <MapPin size={14} />
                  {isLocating ? '取得中' : '現在地'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_PLACES.map((place) => (
                  <button
                    key={place.label}
                    type="button"
                    onClick={() => update({ origin: place.value })}
                    className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition-all ${
                      simulatorInput.origin === place.value
                        ? 'bg-[#52a285] text-white border-[#52a285]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-[#52a285]'
                    }`}
                  >
                    {place.label}
                  </button>
                ))}
              </div>
              <AreaPicker onPick={(value) => update({ origin: value })} />
            </div>
            <div className="flex justify-center">
              <button
                type="button"
                onClick={swapPlaces}
                className="flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-[#52a285] px-3 py-1 rounded-full border border-slate-200 bg-white"
              >
                <ArrowUpDown size={14} /> 集荷先と納品先を入れかえる
              </button>
            </div>
            <div>
              <label htmlFor="sim-destination" className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2">
                納品先（荷物を届ける場所）
                <span className="bg-red-50 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold border border-red-100">必須</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="sim-destination"
                  type="text"
                  list="sim-place-list"
                  autoComplete="off"
                  enterKeyHint="next"
                  value={simulatorInput.destination}
                  onChange={(e) => update({ destination: e.target.value })}
                  placeholder="例：北九州市小倉北区"
                  className={`flex-1 min-w-0 p-3 text-base rounded-xl border outline-none ${
                    invalidDestination
                      ? 'border-red-500 bg-red-50/50 simulator-invalid-field'
                      : 'border-slate-200 focus:border-[#52a285]'
                  }`}
                />
              </div>
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_PLACES.map((place) => (
                  <button
                    key={place.label}
                    type="button"
                    onClick={() => update({ destination: place.value })}
                    className={`text-xs font-bold px-2.5 py-1.5 rounded-lg border transition-all ${
                      simulatorInput.destination === place.value
                        ? 'bg-[#52a285] text-white border-[#52a285]'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-[#52a285]'
                    }`}
                  >
                    {place.label}
                  </button>
                ))}
              </div>
              <AreaPicker onPick={(value) => update({ destination: value })} />
            </div>
            <datalist id="sim-place-list">
              {PLACE_SUGGESTIONS.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </div>

          <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
            <div className="mb-3">
              <label htmlFor="sim-distance" className="flex items-center gap-2 text-sm font-bold text-blue-900 mb-2">
                距離（km）
                <span className="bg-red-50 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold border border-red-100">必須</span>
              </label>
              {isDistanceFetching && (
                <p className="text-xs font-bold text-blue-700 mb-2">距離を計算しています…</p>
              )}
              {!isDistanceFetching && !distanceMessage && !distanceError && (
                <p className="text-xs font-bold text-blue-700 mb-2">
                  集荷先と納品先を入れると、ここに距離が自動で入ります。料金はすぐ上と下に出ます。
                </p>
              )}
              {simulatorInput.origin.trim() && simulatorInput.destination.trim() && (
                <div className="mb-2 text-right">
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
                      simulatorInput.origin
                    )}&destination=${encodeURIComponent(simulatorInput.destination)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[11px] font-bold text-blue-500 hover:text-blue-700 underline"
                  >
                    Googleマップで道のりを見る ↗
                  </a>
                </div>
              )}
            </div>
            {distanceMessage && (
              <p className="text-xs font-bold text-emerald-700 mb-3">{distanceMessage}</p>
            )}
            {distanceError && (
              <p className="text-xs font-bold text-red-600 mb-3">{distanceError}</p>
            )}
            <div className="flex flex-wrap gap-2 mb-3">
              {COMMON_ROUTES.map((route) => (
                <button
                  key={route.label}
                  type="button"
                  onClick={() =>
                    update({
                      origin: route.origin,
                      destination: route.destination,
                      distance: route.dist
                    })
                  }
                  className="text-[10px] font-bold bg-white text-blue-600 border border-blue-100 px-3 py-1.5 rounded-lg hover:bg-blue-600 hover:text-white transition-all"
                >
                  {route.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <input
                id="sim-distance"
                type="number"
                min={0}
                step={1}
                inputMode="decimal"
                value={simulatorInput.distance}
                onChange={(e) => update({ distance: e.target.value })}
                placeholder="例：15"
                className={`w-full p-3 pr-12 rounded-xl border outline-none bg-white font-mono text-lg ${
                  invalidDistance
                    ? 'border-red-500 bg-red-50/50 simulator-invalid-field'
                    : 'border-blue-200 focus:border-blue-500'
                }`}
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-blue-300 font-bold pointer-events-none select-none">
                km
              </div>
            </div>
            <div className="mt-3">
              <p className="text-[10px] font-bold text-blue-700 mb-2">距離を調整</p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => adjustDistance(-1)}
                  aria-label="距離を1km減らす"
                  className="flex-1 min-h-[44px] text-sm font-bold bg-white text-blue-600 border border-blue-200 px-4 py-2.5 rounded-xl hover:bg-blue-600 hover:text-white transition-all active:scale-[0.98]"
                >
                  −1km
                </button>
                <button
                  type="button"
                  onClick={() => adjustDistance(1)}
                  aria-label="距離を1km増やす"
                  className="flex-1 min-h-[44px] text-sm font-bold bg-white text-blue-600 border border-blue-200 px-4 py-2.5 rounded-xl hover:bg-blue-600 hover:text-white transition-all active:scale-[0.98]"
                >
                  ＋1km
                </button>
              </div>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">荷物量</label>
              <select
                value={simulatorInput.cargoSize}
                onChange={(e) => update({ cargoSize: e.target.value as SimulatorInput['cargoSize'] })}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="小">小</option>
                <option value="中">中</option>
                <option value="大">大</option>
              </select>
            </div>
            <div>
              <label className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2">
                希望日時
                <span className="bg-red-50 text-red-500 text-[10px] px-2 py-0.5 rounded font-bold border border-red-100">必須</span>
              </label>
              <input
                type="datetime-local"
                value={simulatorInput.preferredDate}
                onChange={(e) => update({ preferredDate: e.target.value })}
                className={`w-full p-3 rounded-xl border outline-none bg-white ${
                  invalidPreferredDate
                    ? 'border-red-500 bg-red-50/50 simulator-invalid-field'
                    : 'border-slate-200 focus:border-[#52a285]'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-2 text-sm font-bold text-slate-800 mb-2">
              荷物内容（任意・わかる範囲で）
            </label>
            <textarea
              rows={3}
              value={simulatorInput.cargoDetail}
              onChange={(e) => update({ cargoDetail: e.target.value })}
              placeholder="例：段ボール10箱、折りたたみ机1台、椅子2脚"
              className={`w-full p-3 rounded-xl border outline-none resize-none ${
                invalidCargoDetail
                  ? 'border-red-500 bg-red-50/50 simulator-invalid-field'
                  : 'border-slate-200 focus:border-[#52a285]'
              }`}
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-slate-800 mb-2">備考</label>
            <textarea
              rows={3}
              value={simulatorInput.memo}
              onChange={(e) => update({ memo: e.target.value })}
              placeholder="例：午前中希望、建物前に一時停車可、車両購入や修理の相談内容など"
              className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none resize-none"
            />
          </div>

          <div className="grid md:grid-cols-3 gap-4 border-t border-slate-100 pt-4">
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">配送スピード</label>
              <select
                value={simulatorInput.speedType}
                onChange={(e) => update({ speedType: e.target.value as SimulatorInput['speedType'] })}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="通常便">通常便</option>
                <option value="お急ぎ便">お急ぎ便</option>
                <option value="超特急便">超特急便</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">車両台数</label>
              <select
                value={simulatorInput.vehicleCount}
                onChange={(e) => update({ vehicleCount: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="1">1台</option>
                <option value="2">2台</option>
                <option value="3">3台</option>
                <option value="4">4台</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-bold text-slate-800 mb-2">追加作業員</label>
              <select
                value={simulatorInput.extraWorkers}
                onChange={(e) => update({ extraWorkers: e.target.value })}
                className="w-full p-3 rounded-xl border border-slate-200 focus:border-[#52a285] outline-none bg-white"
              >
                <option value="0">不要</option>
                <option value="1">1名追加</option>
                <option value="2">2名追加</option>
              </select>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <OptionBlock
              title="集荷先の状況"
              stairs={simulatorInput.stairsLoad}
              setStairs={(v) => update({ stairsLoad: v })}
              walkDistance={simulatorInput.walkDistLoad}
              setWalkDistance={(v) => update({ walkDistLoad: v })}
              waitTime={simulatorInput.waitTimeLoad}
              setWaitTime={(v) => update({ waitTimeLoad: v })}
            />
            <OptionBlock
              title="納品先の状況"
              stairs={simulatorInput.stairsUnload}
              setStairs={(v) => update({ stairsUnload: v })}
              walkDistance={simulatorInput.walkDistUnload}
              setWalkDistance={(v) => update({ walkDistUnload: v })}
              waitTime={simulatorInput.waitTimeUnload}
              setWaitTime={(v) => update({ waitTimeUnload: v })}
            />
          </div>
        </div>

        <div className="mt-8 bg-slate-900 p-6 rounded-3xl text-center text-white shadow-2xl overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-emerald-400 to-blue-500" />
          <p className="text-xs font-bold text-slate-400 mb-2">概算見積額（税込・入力に応じて更新）</p>
          {outOfArea ? (
            <p className="text-sm font-bold text-amber-300">
              対応エリア（山口県・福岡県）の外なので、出張料金を上乗せしてご相談します。このまま「この内容で申し込む」で送ってください。
            </p>
          ) : canShowFareEstimate ? (
            <>
              <div className="text-4xl sm:text-5xl font-black text-emerald-400 mb-3">¥{fare.toLocaleString()}</div>
              <ul className="mx-auto max-w-sm text-left text-xs text-slate-300 space-y-1 mb-3">
                {fareResult.lines.map((line) => (
                  <li key={line.label} className="flex justify-between gap-4">
                    <span>{line.label}</span>
                    <span className="font-mono">¥{line.amount.toLocaleString()}</span>
                  </li>
                ))}
              </ul>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                合計は100円単位です。12月29日〜1月3日は10%増しです（希望日時から自動で計算）。高速道路代・駐車場代は実費で別途いただきます。
                <br />
                ※実際の荷物量や現地状況により変動する場合があります
              </p>
            </>
          ) : (
            <p className="text-sm font-bold text-slate-300">距離を入力すると概算料金が表示されます（最低料金 ¥4,000。12月29日〜1月3日は10%増し）</p>
          )}
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={() => handleProceed('consult-delivery-order')}
            className="w-full bg-[#52a285] text-white font-black py-5 rounded-2xl hover:bg-[#3d7a64] transition-all shadow-lg shadow-emerald-100 text-lg"
          >
            この内容で申し込む（無料）
          </button>
          <p className="mt-3 text-center text-sm font-bold text-slate-600">送っても、まだ依頼は確定しません。料金と日にちをご連絡して、OKをいただいてから決まります。</p>
          <p className="text-center mt-3">
            <button
              type="button"
              onClick={() => handleProceed('consult-delivery-estimate')}
              className="text-sm font-bold text-slate-500 underline hover:text-slate-800"
            >
              まずは見積もりだけ頼む
            </button>
          </p>
        </div>
        {showErrors && !requiredOk && (
          <p className="text-xs text-red-500 font-bold mt-4 flex items-center gap-1">
            <Info size={12} />
            未入力の必須項目があります。赤枠を埋めて、もう一度押してください。
          </p>
        )}
      </div>
    </motion.div>
  );
}
