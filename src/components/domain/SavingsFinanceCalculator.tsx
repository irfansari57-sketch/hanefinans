import { useMemo, useState } from 'react';
import { Home, Car, Store, Info, Wallet, Calendar, KeyRound, Receipt, AlertTriangle, Scale, PiggyBank, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Field, StatChip, ResultCard } from '@/components/domain/LoanCalculator';
import { computeSavingsFinance, savingsFinanceTimeValue, type SfInput, type SfModel, type SfPlan } from '@/lib/savingsFinance';

/**
 * Tasarruf Finansmanı Hesaplayıcı (29 Kas 2026) — Konut / Taşıt / İş yeri, çekilişsiz (planlı) ve çekilişli.
 * Hesap motoru + mevzuat dayanağı: src/lib/savingsFinance.ts (Yönetmelik m.21, RG 30.5.2025/32915).
 * Şirket/ürün karşılaştırması YOKTUR: oranlar kullanıcının sözleşmesinden girilir. Yatırım tavsiyesi değildir.
 */

type Kind = 'konut' | 'tasit' | 'isyeri';

const KINDS: Record<Kind, { label: string; icon: typeof Home; amount: number; down: number; term: number; maxTerm: number; target: string }> = {
  konut: { label: 'Konut', icon: Home, amount: 3_000_000, down: 300_000, term: 60, maxTerm: 240, target: 'konutun' },
  tasit: { label: 'Taşıt', icon: Car, amount: 1_000_000, down: 100_000, term: 30, maxTerm: 120, target: 'taşıtın' },
  isyeri: { label: 'İş Yeri', icon: Store, amount: 3_000_000, down: 300_000, term: 60, maxTerm: 240, target: 'iş yerinin' },
};
const MIN_TERM = 10;
const DEFAULT_FEE_PCT = 7; // 29 Kas 2026: örnek piyasa teklifi (1.000.000 TL → 70.000 TL). Mevzuatta sabit oran yok; sözleşmeden girilir.

function fmt(v: number): string {
  return new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(v));
}
function pct(v: number, d = 0): string {
  return v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
}

export function SavingsFinanceCalculator() {
  const [kind, setKind] = useState<Kind>('tasit');
  const cfg = KINDS[kind];
  const [model, setModel] = useState<SfModel>('planli');
  const [plan, setPlan] = useState<SfPlan>('esit');
  const [amount, setAmount] = useState(cfg.amount);
  const [down, setDown] = useState(cfg.down);
  const [term, setTerm] = useState(cfg.term);
  const [feePct, setFeePct] = useState(DEFAULT_FEE_PCT);
  const [feeInst, setFeeInst] = useState(1);
  const [stepUp, setStepUp] = useState(20);
  const [delivery, setDelivery] = useState<number | null>(null);
  const [reduce, setReduce] = useState(false);
  const [priceGrowth, setPriceGrowth] = useState(30);
  const [altReturn, setAltReturn] = useState(30);
  const [showSchedule, setShowSchedule] = useState(false);

  const pickKind = (k: Kind) => {
    setKind(k); setAmount(KINDS[k].amount); setDown(KINDS[k].down); setTerm(KINDS[k].term); setDelivery(null);
  };
  const pickModel = (m: SfModel) => { setModel(m); setDelivery(null); if (m === 'cekilisli') setPlan('esit'); };

  const safeDown = Math.min(down, amount);
  const input: SfInput = useMemo(() => ({
    amount, downPayment: safeDown, term, feeRatePct: feePct, feeInstallments: feeInst, model, plan, stepUpPct: stepUp,
    deliveryMonth: delivery, applyDownPaymentReduction: reduce,
  }), [amount, safeDown, term, feePct, feeInst, model, plan, stepUp, delivery, reduce]);
  const res = useMemo(() => computeSavingsFinance(input), [input]);
  const tv = useMemo(() => savingsFinanceTimeValue(res, amount, safeDown, priceGrowth, altReturn), [res, amount, safeDown, priceGrowth, altReturn]);

  const cekilisli = model === 'cekilisli';
  const artan = plan === 'artan' && !cekilisli;
  const t = res.deliveryMonth;

  // Çekilişli: kura şansının etkisini göster — erken / %40 noktası / vade sonu
  const scenarios = useMemo(() => {
    if (!cekilisli || !res.valid) return [];
    const months = Array.from(new Set([res.minDeliveryMonth, res.ruleMonth, Math.max(res.ruleMonth, Math.round(term * 0.75))]));
    return months.map((m) => {
      const r = computeSavingsFinance({ ...input, deliveryMonth: m });
      const v = savingsFinanceTimeValue(r, amount, safeDown, priceGrowth, altReturn);
      return { m, r, v };
    });
  }, [cekilisli, res.valid, res.minDeliveryMonth, res.ruleMonth, term, input, amount, safeDown, priceGrowth, altReturn]);

  // "Aylık taksit" alanı vadeyi ayarlar (eşit planda). Taban: çekilişlide tutar/vade, planlıda (tutar−peşinat)/vade.
  const taksitBase = cekilisli ? amount : amount - safeDown;
  const taksitNow = term > 0 ? taksitBase / term : 0;
  const onTaksit = (v: number) => {
    if (v <= 0) return;
    setTerm(Math.max(MIN_TERM, Math.min(cfg.maxTerm, Math.round(taksitBase / v))));
  };

  return (
    <section className="glass-card p-5">
      <div className="mb-3 flex items-center gap-2">
        <PiggyBank size={18} className="text-accent" />
        <h3 className="text-base font-bold text-slate-100">Tasarruf Finansmanı Hesaplayıcısı</h3>
        <span className="ml-auto hidden text-[10px] text-slate-500 sm:inline">Faizsiz · organizasyon ücreti dahil</span>
      </div>

      {/* Finansman türü */}
      <div className="mb-2 grid grid-cols-3 gap-1.5">
        {(Object.keys(KINDS) as Kind[]).map((k) => {
          const K = KINDS[k]; const Icon = K.icon;
          return (
            <button key={k} onClick={() => pickKind(k)}
              className={cn('flex items-center justify-center gap-1.5 rounded-lg border px-2 py-2 text-xs font-medium transition',
                kind === k ? 'border-accent/40 bg-accent/10 text-accent' : 'border-slate-700/50 bg-bg-card text-slate-400 hover:border-slate-600 hover:text-slate-200')}>
              <Icon size={13} /><span className="truncate">{K.label}</span>
            </button>
          );
        })}
      </div>

      {/* Model + taksit planı */}
      <div className="mb-4 grid gap-2 sm:grid-cols-2">
        <Segmented label="Teslim modeli" value={model} onChange={(v) => pickModel(v as SfModel)}
          options={[{ v: 'planli', l: 'Çekilişsiz (planlı)' }, { v: 'cekilisli', l: 'Çekilişli' }]} />
        <Segmented label="Taksit planı" value={artan ? 'artan' : 'esit'} onChange={(v) => { setPlan(v as SfPlan); setDelivery(null); }}
          options={[{ v: 'esit', l: 'Eşit taksit' }, { v: 'artan', l: 'Artan taksit', disabled: cekilisli }]} />
      </div>

      {/* Girdiler */}
      <div className="grid gap-3 sm:grid-cols-3 [&>*]:min-w-0">
        <Field label="Finansman Tutarı" suffix="₺" value={amount} onChange={(v) => { setAmount(v); setDelivery(null); }} min={50_000} max={1_000_000_000} step={50_000} />
        <Field label="Peşinat" suffix="₺" value={safeDown} onChange={(v) => { setDown(Math.min(v, amount)); setDelivery(null); }} min={0} max={amount} step={25_000}
          hint={amount > 0 ? `%${pct((safeDown / amount) * 100)}` : undefined} />
        <Field label="Vade" suffix="ay" value={term} onChange={(v) => { setTerm(Math.round(v)); setDelivery(null); }} min={MIN_TERM} max={cfg.maxTerm} step={1} hint={`Max ${cfg.maxTerm} ay`} />
        {artan ? (
          <Field label="Yıllık Taksit Artışı" suffix="%" value={stepUp} onChange={(v) => { setStepUp(v); setDelivery(null); }} min={1} max={100} step={1} hint="Her 12 ayda bir" />
        ) : (
          <Field label="Aylık Taksit" suffix="₺" value={Math.round(taksitNow)} onChange={onTaksit} min={1} max={Math.max(1, taksitBase)} step={Math.max(1, Math.ceil(taksitNow / Math.max(1, term - 1)) + 1)} hint="Vadeyi ayarlar" />
        )}
        <Field label="Organizasyon Ücreti" suffix="%" value={feePct} onChange={setFeePct} min={0} max={20} step={0.25} decimals={2} hint="Sözleşmenden gir" />
        <Field label="Ücret Taksit Sayısı" suffix="ay" value={feeInst} onChange={(v) => setFeeInst(Math.round(v))} min={1} max={Math.max(1, term)} step={1} hint={feeInst <= 1 ? 'Peşin' : 'İlk aylara bölünür'} />
      </div>

      {/* Teslim ayı */}
      {res.valid && (
        <div className="mt-4 rounded-lg border border-slate-700/40 bg-slate-900/40 p-3">
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <label htmlFor="sf-delivery" className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              {cekilisli ? 'Kurada çıktığın ay (senaryo)' : 'Teslim ayı'}
            </label>
            <span className="text-sm font-bold tabular-nums text-accent">{t}. ay</span>
          </div>
          <input id="sf-delivery" type="range" min={res.minDeliveryMonth} max={term} step={1} value={t}
            onChange={(e) => setDelivery(Number(e.target.value))} className="w-full accent-current text-accent"
            aria-label={cekilisli ? 'Kurada çıkılan ay' : 'Teslim ayı'} />
          <div className="mt-1 flex justify-between text-[10px] text-slate-500">
            <span>{res.minDeliveryMonth}. ay {cekilisli ? '(en erken kura)' : '(yasal en erken)'}</span>
            <span>{term}. ay (vade sonu)</span>
          </div>
          {/* Tasarruf / finansman dönemi şeridi */}
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-slate-800" role="img" aria-label={`Tasarruf dönemi ${t} ay, finansman dönemi ${term - t} ay`}>
            <div className="bg-amber-500/70" style={{ width: `${(t / term) * 100}%` }} />
            <div className="bg-emerald-500/70" style={{ width: `${((term - t) / term) * 100}%` }} />
          </div>
          <div className="mt-1 flex flex-wrap justify-between gap-x-3 text-[10px]">
            <span className="text-amber-400/90">Tasarruf dönemi: {t} ay (bekleme)</span>
            <span className="text-emerald-400/90">Finansman dönemi: {term - t} ay (teslim sonrası ödeme)</span>
          </div>
          <div className="mt-2 flex items-start gap-1.5 text-[11px] text-slate-400">
            <Scale size={11} className="mt-0.5 shrink-0 text-slate-500" />
            <span>
              Yasal şart (Yönetmelik m.21): tutarın %40'ı kadar birikim (<b className="text-slate-300">{res.savingsRuleMonth}. ay</b>) ve sürenin %40'ı
              (<b className="text-slate-300">{res.durationRuleMonth}. ay</b>).{' '}
              {cekilisli
                ? `Kurada çıkarsan en az 5 ödeme ve 150 günden sonra teslim alabilirsin; çıkmazsan şirket ${res.ruleMonth}. aydan önce tahsisat yapamaz. Sözleşmendeki "en geç teslim tarihi"ni esas al.`
                : 'Şirketler bu asgariden daha geç bir teslim tarihi öngörebilir — sözleşmendeki tarihi kaydırıcıyla gir.'}
            </span>
          </div>
          {!cekilisli && safeDown > 0 && (
            <label className="mt-2 flex cursor-pointer items-start gap-2 text-[11px] text-slate-400">
              <input type="checkbox" checked={reduce} onChange={(e) => { setReduce(e.target.checked); setDelivery(null); }} className="mt-0.5 accent-current text-accent" />
              <span>Peşinat indirimi uygula: %40 süre, peşinatın tutara oranı kadar kısalabilir (m.21/3 — şirketin uygulamasına bağlı).</span>
            </label>
          )}
          {res.floorApplied && (
            <div className="mt-2 flex items-start gap-1.5 rounded-md border border-warning/30 bg-warning/10 p-2 text-[11px] text-warning">
              <AlertTriangle size={11} className="mt-0.5 shrink-0" />
              <span>Çekilişli sözleşmede teslime kadar her taksit, tutar ÷ vade'den ({fmt(amount / term)} ₺) az olamaz (m.21/4). Peşinat taksiti düşürmez; teslimden sonraki taksitleri azaltır.</span>
            </div>
          )}
        </div>
      )}

      {/* Sonuçlar */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
        <ResultCard icon={<Calendar size={14} />} label={artan ? 'İlk Taksit' : 'Aylık Taksit'} value={fmt(res.firstInstallment)} suffix="₺" color="bg-emerald-500/10 text-emerald-400 border-emerald-500/20" />
        <ResultCard icon={<Receipt size={14} />} label="Organizasyon Ücreti" value={fmt(res.fee)} suffix="₺" color="bg-orange-500/10 text-orange-400 border-orange-500/20" />
        <ResultCard icon={<Wallet size={14} />} label="Toplam Ödeme" value={fmt(res.totalPaid)} suffix="₺" color="bg-blue-500/10 text-blue-400 border-blue-500/20" />
        <ResultCard icon={<KeyRound size={14} />} label={cekilisli ? 'Teslim (senaryo)' : 'Teslim'} value={`${t}.`} suffix="ay" color="bg-accent/10 text-accent border-accent/20" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-center text-[11px] sm:grid-cols-4">
        <StatChip label="İlk ay gereken nakit" value={`${fmt(res.upfrontCash)} ₺`} accent />
        <StatChip label="Teslimde birikimin" value={`${fmt(res.savingsAtDelivery)} ₺ (%${amount > 0 ? pct((res.savingsAtDelivery / amount) * 100) : 0})`} />
        <StatChip label="Teslim sonrası borç" value={`${fmt(res.financedAtDelivery)} ₺`} />
        <StatChip label={artan ? 'Son taksit' : 'Teslim sonrası taksit'} value={`${fmt(artan ? res.lastInstallment : (res.rows[t]?.installment ?? 0))} ₺${res.monthsAfterDelivery > 0 ? ` × ${res.monthsAfterDelivery}` : ''}`} />
      </div>

      {/* Çekilişli: kura şansı senaryoları */}
      {cekilisli && scenarios.length > 0 && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-700/40">
          <table className="w-full min-w-[420px] text-[11px]">
            <caption className="bg-slate-900/60 px-2 py-1.5 text-left text-[10px] uppercase tracking-wider text-slate-500">Kura senaryoları — aynı sözleşme, farklı teslim ayı</caption>
            <thead className="bg-slate-900/40 text-slate-500">
              <tr><th className="p-2 text-left font-medium">Teslim</th><th className="p-2 text-right font-medium">Teslimde birikim</th><th className="p-2 text-right font-medium">Sonraki taksit</th><th className="p-2 text-right font-medium">Net maliyet (bugünkü değer)</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50 text-slate-300">
              {scenarios.map(({ m, r, v }) => (
                <tr key={m} className={cn(m === t && 'bg-accent/5')}>
                  <td className="p-2 font-medium">{m}. ay</td>
                  <td className="p-2 text-right tabular-nums">{fmt(r.savingsAtDelivery)} ₺</td>
                  <td className="p-2 text-right tabular-nums">{r.monthsAfterDelivery > 0 ? `${fmt(r.rows[m]?.installment ?? 0)} ₺ × ${r.monthsAfterDelivery}` : '—'}</td>
                  <td className={cn('p-2 text-right tabular-nums', v.netCostPV > 0 ? 'text-orange-400/90' : 'text-emerald-400/90')}>{fmt(v.netCostPV)} ₺</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Paranın zaman değeri */}
      <div className="mt-4 rounded-lg border border-slate-700/40 bg-slate-900/40 p-3">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          <TrendingUp size={12} /> "Faizsiz" ama bedelsiz değil — paranın zaman değeri
        </div>
        <div className="grid gap-3 sm:grid-cols-2 [&>*]:min-w-0">
          <Field label="Yıllık fiyat artışı (varsayım)" suffix="%" value={priceGrowth} onChange={setPriceGrowth} min={0} max={200} step={1} decimals={1} hint={`${cfg.label} fiyatı`} />
          <Field label="Alternatif net getiri (varsayım)" suffix="%" value={altReturn} onChange={setAltReturn} min={0} max={200} step={1} decimals={1} hint="Yıllık, vergi sonrası" />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-3 [&>*]:min-w-0">
          <MiniStat label={`${t}. ayda hedef ${cfg.target} tahmini fiyatı`} value={`${fmt(tv.targetPriceAtDelivery)} ₺`}
            note={tv.purchasingGap > 1 ? `Sözleşme tutarı sabit: ${fmt(tv.purchasingGap)} ₺ açık oluşur` : 'Fiyat artışı varsayılmadı'} tone={tv.purchasingGap > 1 ? 'warn' : 'muted'} />
          <MiniStat label="Aynı ödemeleri kendin değerlendirseydin" value={`${fmt(tv.fvSelfSavings)} ₺`}
            note={`${t}. ayda birikimin (borçsuz). Sistemde: ${fmt(amount)} ₺ alır, ${fmt(res.financedAtDelivery)} ₺ borçlanırsın`} tone="muted" />
          <MiniStat label="Bugünkü değerle net maliyet" value={`${fmt(tv.netCostPV)} ₺`}
            note={tv.netCostPV > 0 ? 'Ücret + bekleme döneminin getiri kaybı, faizsiz borcun faydasından büyük' : 'Faizsiz borcun zaman değeri, ücret ve bekleme kaybını aşıyor'} tone={tv.netCostPV > 0 ? 'warn' : 'good'} />
        </div>
        <p className="mt-2 flex items-start gap-1.5 text-[10px] text-slate-500">
          <Info size={10} className="mt-0.5 shrink-0" />
          <span>Oranlar senin varsayımındır, tahmin değildir. Net maliyet = tüm ödemelerinin bugünkü değeri − teslimde alacağın tutarın bugünkü değeri (alternatif getiri oranıyla iskonto). Oranlar %0 iken net maliyet organizasyon ücretine eşittir.</span>
        </p>
      </div>

      {/* Ödeme planı */}
      {res.valid && (
        <div className="mt-4">
          <button onClick={() => setShowSchedule((v) => !v)} className="text-[11px] font-medium text-accent hover:underline" aria-expanded={showSchedule}>
            {showSchedule ? '↑ Ödeme planını gizle' : '↓ Ödeme planını göster'}
          </button>
          {showSchedule && (
            <div className="mt-2 max-h-80 overflow-auto rounded-lg border border-slate-700/40">
              <table className="w-full min-w-[420px] text-[11px]">
                <thead className="sticky top-0 bg-slate-900 text-slate-500 uppercase tracking-wider">
                  <tr><th className="p-2 text-left">Ay</th><th className="p-2 text-right">Taksit</th><th className="p-2 text-right">Ücret</th><th className="p-2 text-right">Toplam birikim/ödeme</th><th className="p-2 text-right">Kalan borç</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50 text-slate-300">
                  {res.rows.map((row) => (
                    <tr key={row.month} className={cn(row.month === t ? 'bg-accent/10' : 'hover:bg-slate-900/40')}>
                      <td className="p-2 font-medium">{row.month}{row.month === 1 && safeDown > 0 ? ' + peşinat' : ''}{row.month === t ? ' · teslim' : ''}</td>
                      <td className="p-2 text-right tabular-nums text-emerald-400/80">{fmt(row.installment)}</td>
                      <td className="p-2 text-right tabular-nums text-orange-400/80">{row.fee > 0 ? fmt(row.fee) : '—'}</td>
                      <td className="p-2 text-right tabular-nums">{fmt(row.cumPaid)}</td>
                      <td className="p-2 text-right tabular-nums text-slate-400">{row.month >= t ? fmt(row.remainingDebt) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="mt-3 rounded-lg border border-slate-700/40 bg-slate-900/40 p-2.5 text-[11px] text-slate-400">
        <div className="flex items-start gap-1.5">
          <Info size={11} className="mt-0.5 shrink-0 text-slate-500" />
          <span>
            Organizasyon ücreti yalnız 14 günlük cayma süresinde iade edilir; sonraki fesihte birikimin (ücret hariç) en geç 60 gün içinde ödenir.
            Teslimde ekspertiz, ipotek/rehin, sigorta gibi masraflar ayrıca çıkar. Birikimler kamusal sigorta (TMSF) kapsamında değildir.
          </span>
        </div>
      </div>
      <p className="mt-3 text-center text-[10px] text-slate-500">
        Yalnızca gösterge amaçlıdır; yatırım tavsiyesi değildir. Ücret oranı, teslim kuralı ve artış yapısı şirkete göre değişir — ön bilgilendirme formu ve sözleşme esastır.
      </p>
    </section>
  );
}

function Segmented({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: Array<{ v: string; l: string; disabled?: boolean }>;
}) {
  return (
    <div>
      <div className="mb-1 text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-700/50 bg-bg-card p-1" role="group" aria-label={label}>
        {options.map((o) => (
          <button key={o.v} type="button" disabled={o.disabled} aria-pressed={value === o.v} onClick={() => onChange(o.v)}
            title={o.disabled ? 'Çekilişli sözleşmede teslime kadar taksit tabanı vardır (m.21/4); artan plan uygulanmaz' : undefined}
            className={cn('rounded-md px-2 py-1.5 text-xs font-medium transition',
              value === o.v ? 'bg-accent/15 text-accent' : 'text-slate-400 hover:text-slate-200',
              o.disabled && 'cursor-not-allowed opacity-40 hover:text-slate-400')}>
            {o.l}
          </button>
        ))}
      </div>
    </div>
  );
}

function MiniStat({ label, value, note, tone }: { label: string; value: string; note: string; tone: 'warn' | 'good' | 'muted' }) {
  return (
    <div className={cn('rounded-lg border p-2.5',
      tone === 'warn' && 'border-orange-500/20 bg-orange-500/5',
      tone === 'good' && 'border-emerald-500/20 bg-emerald-500/5',
      tone === 'muted' && 'border-slate-700/40 bg-slate-800/30')}>
      <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500">{label}</div>
      <div className={cn('mt-0.5 text-base font-bold tabular-nums', tone === 'warn' ? 'text-orange-400' : tone === 'good' ? 'text-emerald-400' : 'text-slate-200')}>{value}</div>
      <div className="mt-0.5 text-[10px] leading-snug text-slate-500">{note}</div>
    </div>
  );
}
