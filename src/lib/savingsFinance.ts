/**
 * Tasarruf finansmanı (faizsiz, BDDK lisanslı TFŞ) hesaplama motoru — saf fonksiyonlar, UI'dan bağımsız.
 *
 * MEVZUAT (29 Kas 2026'da doğrulandı — her değişiklikte SF_RULES güncellenir):
 *  1) 6361 sayılı Kanun m.39/A; Tasarruf Finansman Şirketlerinin Kuruluş ve Faaliyet Esasları Hk. Yönetmelik
 *     (RG 7.4.2021/31447), 30.5.2025/32915 ile değişik m.17 ve m.21:
 *     - m.21/2: Tahsisat için sözleşme tutarının belirli oranı kadar tasarruf + sözleşme süresinin %40'ı.
 *     - m.21/3: Müşteri bazlı (çekilişsiz) sözleşmede asgari gün + 5 tasarruf ödemesi şartıyla %40 SÜRE, peşinatın
 *       sözleşme tutarına oranı nispetinde azaltılabilir. Çekilişlide peşinat süreyi kısaltmaz. Ara ödeme öne çekmez.
 *     - m.21/4: Çekilişlide asgari gün + 5 ödeme dolmadan tahsisat yok; tahsisata kadar her taksit ≥ tutar / vade.
 *     - m.21/5: Kurul ilave oran/sınır belirleyebilir (aşağıdaki iki karar bu yetkiye dayanır).
 *  2) BDDK'nın Finansal Kurumlar Birliği'ne talimatı, 1.7.2026'dan geçerli (kaynak: AA, 1 Tem 2026; talimat metni
 *     BDDK sitesinde yayımlanmadı → ikincil kaynak): "azami erken teslim oranı" %40 → %45, en erken teslim süresi
 *     150 → 180 gün; müşteri bazlı sözleşmelerde peşinat hariç en düşük taksit ≥ en yüksek taksitin 1/3'ü.
 *  3) BDDK Kurul Kararı 30.7.2026/11537 (1.10.2026'dan itibaren): yüksek tutarlı sözleşme sınırı taşıt 5.000.000 TL,
 *     konut/çatılı iş yeri 12.500.000 TL (bunlar çekilişli yapılamaz); azami sözleşme tutarı taşıt 6.250.000 TL,
 *     konut/iş yeri 62.500.000 TL.
 *  - Organizasyon ücreti: oran için mevzuatta üst sınır bulunamadı → kullanıcı girdisi (sözleşmeden).
 *
 * MODEL VARSAYIMLARI (hesaplayıcıda kullanıcıya gösterilir):
 *  - Toplam taksit = sözleşme tutarı − peşinat; faiz/kâr payı yok; maliyet = organizasyon ücreti.
 *  - Taksit i, (i−1). ayın başında ödenir (ilk taksit + peşinat sözleşmeyle); teslim t. ay = t taksit ödendikten sonra.
 *  - "180 gün + 5 ödeme" şartı ay bazında t ≥ 6 olarak uygulanır.
 *  - %45 oranı TASARRUF şartına uygulanır (ikincil kaynakların ortak yorumu); SÜRE şartı Yönetmelikteki %40'ta bırakıldı.
 *  - Peşinat indirimi sektör uygulamasıyla modellenir: süre şartı = vade × (%40 − peşinat/tutar). Bu durumda bağlayıcı
 *    olan çoğunlukla tasarruf şartıdır. İndirim kapatılırsa süre şartı vade × %40 olur.
 *  - Artan taksit: her 12 ayda bir yıllık artış oranı kadar artar; toplam yine sözleşme tutarı − peşinat.
 *    Çekilişlide m.21/4 taban şartı nedeniyle artan plan uygulanmaz (eşit sayılır).
 *  - Şirket ürünleri yasal asgariden DAHA GEÇ teslim öngörebilir; teslim ayı kullanıcı tarafından ayarlanabilir.
 *  - Hedef teslim planı: çekilişsiz + eşit planda kullanıcı daha erken bir ay seçerse teslime kadar taksit, o aya kadar
 *    tasarruf şartını dolduracak şekilde yükseltilir (sektördeki "yüksek başlangıç taksiti" planlarının karşılığı).
 */

export type SfModel = 'planli' | 'cekilisli';
export type SfPlan = 'esit' | 'artan';

export interface SfInput {
  /** Sözleşme (finansman) tutarı, TL */
  amount: number;
  /** Peşinat, TL (0..amount) */
  downPayment: number;
  /** Vade, ay */
  term: number;
  /** Organizasyon ücreti, sözleşme tutarının yüzdesi */
  feeRatePct: number;
  /** Ücret taksit sayısı: 1 = peşin; k > 1 → ilk k ayda eşit */
  feeInstallments: number;
  model: SfModel;
  plan: SfPlan;
  /** Artan planda yıllık artış, % */
  stepUpPct: number;
  /** Seçilen teslim ayı; boşsa varsayılan (planlı: yasal en erken, çekilişli: tasarruf+süre şartı noktası) */
  deliveryMonth?: number | null;
  /** Planlıda m.21/3 peşinat indirimi uygulansın mı */
  applyDownPaymentReduction: boolean;
}

export interface SfRow {
  month: number;
  installment: number;
  fee: number;
  /** Peşinat + o aya kadar ödenen taksitler */
  cumPaid: number;
  /** Teslimden sonra kalan borç; teslimden önce 0 */
  remainingDebt: number;
  phase: 'tasarruf' | 'finansman';
}

export interface SfResult {
  valid: boolean;
  rows: SfRow[];
  term: number;
  fee: number;
  totalInstallments: number;
  /** Sözleşme tutarı + organizasyon ücreti */
  totalPaid: number;
  firstInstallment: number;
  lastInstallment: number;
  maxInstallment: number;
  /** İlk ay gereken nakit: peşinat + ilk taksit + ilk ücret taksiti */
  upfrontCash: number;
  /** Süre şartının dolduğu ay (planlıda peşinat indirimi dahil) */
  durationRuleMonth: number;
  /** Tasarruf şartının (SF_RULES.savingsRatioPct) dolduğu ay */
  savingsRuleMonth: number;
  /** Planlı: yasal en erken teslim. Çekilişli: kurada çıkmayanlar için tasarruf+süre şartının dolduğu ay */
  ruleMonth: number;
  /** Seçilebilir en erken ay (çekilişsiz eşit plan: süre şartı + 180 gün; artan plan: ruleMonth; çekilişli: SF_RULES.minMonths) */
  minDeliveryMonth: number;
  deliveryMonth: number;
  savingsAtDelivery: number;
  /** Teslimde havuzdan sağlanan kısım = kalan borç */
  financedAtDelivery: number;
  monthsAfterDelivery: number;
  /** Teslime kadar çıkan toplam nakit (peşinat + taksitler + ücret) */
  cashOutUntilDelivery: number;
  /** Çekilişlide taban şartı nedeniyle tahsisat öncesi taksit yükseltildi mi */
  floorApplied: boolean;
  /** Müşteri bazlı planda en düşük taksit ≥ en yüksek taksit / 3 şartı sağlanıyor mu (1.7.2026) */
  installmentRatioOk: boolean;
  /** Seçilen teslim ayı için teslime kadar taksit yükseltildi mi (hedef teslim planı) */
  frontLoaded: boolean;
  /** Girilen planın (eşit/artan taksit) kendi başına ulaştığı en erken teslim ayı */
  naturalDeliveryMonth: number;
}

const EPS = 1e-6;
/** Yürürlükteki kural seti (bkz. dosya başı). Mevzuat değişince YALNIZ burası ve testler güncellenir. */
export const SF_RULES = {
  asOf: '2026-11-29',
  /** Tahsisat için asgari tasarruf / sözleşme tutarı (1.7.2026: %40 → %45) */
  savingsRatioPct: 45,
  /** Tahsisat için asgari süre / vade (Yönetmelik m.21/2) — tamsayı aritmetiği için yüzde */
  durationRatioPct: 40,
  /** En erken teslim: 180 gün (1.7.2026: 150 → 180) ≈ 6 ay; ayrıca en az 5 tasarruf ödemesi */
  minMonths: 6,
  minPayments: 5,
  /** Müşteri bazlı planda en yüksek taksit / en düşük taksit ≤ 3 (peşinat hariç) */
  maxInstallmentRatio: 3,
  /** Kurul Kararı 11537 (1.10.2026): bu tutarın üstü çekilişli yapılamaz */
  highAmount: { tasit: 5_000_000, konut: 12_500_000, isyeri: 12_500_000 },
  /** Kurul Kararı 11537 (1.10.2026): azami sözleşme tutarı */
  maxAmount: { tasit: 6_250_000, konut: 62_500_000, isyeri: 62_500_000 },
} as const;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

/** Planlanan taksit dizisi (toplamı = principal). */
export function plannedInstallments(principal: number, term: number, plan: SfPlan, stepUpPct: number): number[] {
  if (term <= 0 || principal <= 0) return Array.from({ length: Math.max(0, term) }, () => 0);
  if (plan === 'esit' || stepUpPct <= 0) return Array.from({ length: term }, () => principal / term);
  const g = 1 + stepUpPct / 100;
  const weights = Array.from({ length: term }, (_, i) => Math.pow(g, Math.floor(i / 12)));
  const sum = weights.reduce((a, b) => a + b, 0);
  return weights.map((w) => (principal * w) / sum);
}

export function computeSavingsFinance(input: SfInput): SfResult {
  const F = Math.max(0, input.amount);
  const n = Math.max(0, Math.floor(input.term));
  const D = clamp(input.downPayment, 0, F);
  const empty: SfResult = {
    valid: false, rows: [], term: n, fee: 0, totalInstallments: 0, totalPaid: 0, firstInstallment: 0, lastInstallment: 0,
    maxInstallment: 0, upfrontCash: 0, durationRuleMonth: 0, savingsRuleMonth: 0, ruleMonth: 0, minDeliveryMonth: 0,
    deliveryMonth: 0, savingsAtDelivery: 0, financedAtDelivery: 0, monthsAfterDelivery: 0, cashOutUntilDelivery: 0, floorApplied: false, installmentRatioOk: true, frontLoaded: false, naturalDeliveryMonth: 0,
  };
  if (F <= 0 || n <= 0) return empty;

  const cekilisli = input.model === 'cekilisli';
  const plan: SfPlan = cekilisli ? 'esit' : input.plan;
  const principal = F - D;
  const planned = plannedInstallments(principal, n, plan, input.stepUpPct);

  // Tahsisat ÖNCESİ taksit dizisi: çekilişlide taban = F / n (m.21/4). Kalan borcu aşamaz.
  const floor = cekilisli ? F / n : 0;
  let floorApplied = false;
  const pre: number[] = [];
  {
    let rem = principal;
    for (let i = 0; i < n; i++) {
      let a = planned[i];
      if (a < floor - EPS) { a = floor; floorApplied = true; }
      a = Math.min(a, Math.max(0, rem));
      pre.push(a);
      rem -= a;
    }
  }
  const cumPre: number[] = [];
  pre.reduce((acc, a, i) => { cumPre[i] = acc + a; return cumPre[i]; }, D);

  // Tasarruf şartı (SF_RULES.savingsRatioPct)
  let savingsRuleMonth = n;
  for (let t = 1; t <= n; t++) {
    if (cumPre[t - 1] >= (SF_RULES.savingsRatioPct / 100) * F - EPS) { savingsRuleMonth = t; break; }
  }
  // %40 süre şartı. Planlıda peşinat indirimi (m.21/3, sektör uygulaması): vade × (%40 − peşinat/tutar).
  const reducePct = !cekilisli && input.applyDownPaymentReduction ? (100 * D) / F : 0;
  const durationRuleMonth = Math.max(1, Math.ceil((n * Math.max(0, SF_RULES.durationRatioPct - reducePct)) / 100 - 1e-9));
  const minMonth = Math.min(Math.max(SF_RULES.minMonths, SF_RULES.minPayments), n);
  const ruleMonth = Math.min(n, Math.max(durationRuleMonth, savingsRuleMonth, minMonth));
  // Hedef teslim (yalnız çekilişsiz + eşit plan): kullanıcı eşit planın doğal teslim ayından DAHA ERKEN bir ay seçerse
  // teslime kadar taksit, o aya kadar tasarruf şartını dolduracak şekilde yükseltilir; kalan borç sonraki aylara eşit
  // bölünür. Mutlak alt sınır: süre şartı + 180 gün. 1/3 taksit kuralı installmentRatioOk ile denetlenir.
  const canFrontLoad = !cekilisli && plan === 'esit';
  const absMinMonth = Math.min(n, Math.max(durationRuleMonth, minMonth));
  const minDeliveryMonth = cekilisli ? minMonth : canFrontLoad ? Math.min(absMinMonth, ruleMonth) : ruleMonth;
  const wanted = input.deliveryMonth ?? ruleMonth;
  const t = clamp(Math.round(wanted), minDeliveryMonth, n);

  let installments: number[];
  let frontLoaded = false;
  if (canFrontLoad && t < ruleMonth && t < n) {
    const need = Math.max(0, (SF_RULES.savingsRatioPct / 100) * F - D);
    const aPre = Math.max(need / t, principal / n);
    const aPost = Math.max(0, principal - aPre * t) / (n - t);
    installments = [...Array.from({ length: t }, () => aPre), ...Array.from({ length: n - t }, () => aPost)];
    frontLoaded = true;
  } else {
    // Teslim sonrası: kalan borç kalan aylara eşit (çekilişli) ya da planlandığı gibi (planlı; toplam zaten tutar)
    const debt = Math.max(0, F - cumPre[t - 1]);
    const post: number[] = [];
    for (let i = t; i < n; i++) post.push(cekilisli ? debt / (n - t) : pre[i]);
    installments = [...pre.slice(0, t), ...post];
  }
  const savingsAtDelivery = D + installments.slice(0, t).reduce((x, y) => x + y, 0);
  const debtAtDelivery = Math.max(0, F - savingsAtDelivery);

  const fee = (F * Math.max(0, input.feeRatePct)) / 100;
  const k = clamp(Math.floor(input.feeInstallments) || 1, 1, n);

  const rows: SfRow[] = [];
  let cum = D;
  let cashOutUntilDelivery = D;
  for (let i = 1; i <= n; i++) {
    const a = installments[i - 1] ?? 0;
    const f = i <= k ? fee / k : 0;
    cum += a;
    if (i <= t) cashOutUntilDelivery += a + f;
    rows.push({ month: i, installment: a, fee: f, cumPaid: cum, remainingDebt: i >= t ? Math.max(0, F - cum) : 0, phase: i <= t ? 'tasarruf' : 'finansman' });
  }

  const nonZero = installments.filter((a) => a > EPS);
  const minInst = nonZero.length ? Math.min(...nonZero) : 0;
  const maxInst = installments.reduce((x, y) => Math.max(x, y), 0);
  const installmentRatioOk = cekilisli || minInst <= EPS || maxInst <= minInst * SF_RULES.maxInstallmentRatio + EPS;
  return {
    valid: true,
    rows,
    term: n,
    fee,
    totalInstallments: installments.reduce((a, b) => a + b, 0),
    totalPaid: F + fee,
    firstInstallment: installments[0] ?? 0,
    lastInstallment: nonZero.length ? nonZero[nonZero.length - 1] : 0,
    maxInstallment: installments.reduce((a, b) => Math.max(a, b), 0),
    upfrontCash: D + (installments[0] ?? 0) + fee / k,
    durationRuleMonth,
    savingsRuleMonth,
    ruleMonth,
    minDeliveryMonth,
    deliveryMonth: t,
    savingsAtDelivery,
    financedAtDelivery: debtAtDelivery,
    monthsAfterDelivery: n - t,
    cashOutUntilDelivery,
    floorApplied,
    installmentRatioOk,
    frontLoaded,
    naturalDeliveryMonth: ruleMonth,
  };
}

export interface SfTimeValue {
  /** Hedef varlığın teslim ayındaki tahmini fiyatı (bugün = sözleşme tutarı) */
  targetPriceAtDelivery: number;
  /** Teslimde alım gücü açığı = tahmini fiyat − sözleşme tutarı */
  purchasingGap: number;
  /** Sözleşme tutarının teslim ayında bugünkü fiyatlarla karşılığı */
  realValueOfAmount: number;
  /** Teslime kadarki ödemeler (peşinat+taksit+ücret) alternatif getiride değerlendirilseydi teslim ayındaki değeri */
  fvSelfSavings: number;
  /** Tüm ödemelerin bugünkü değeri */
  pvPayments: number;
  /** Teslimde alınan sözleşme tutarının bugünkü değeri */
  pvReceived: number;
  /** Bugünkü değerle net maliyet = pvPayments − pvReceived (negatifse zaman değeri ücretten büyük) */
  netCostPV: number;
}

/** Yıllık oran → aylık bileşik oran. */
export function monthlyRate(annualPct: number): number {
  return Math.pow(1 + annualPct / 100, 1 / 12) - 1;
}

/**
 * Paranın zaman değeri analizi. Zamanlama: i. taksit (i−1). ayda, peşinat 0. ayda, teslim t. ayda.
 * Oranlar kullanıcının VARSAYIMIDIR; tahmin değildir.
 */
export function savingsFinanceTimeValue(res: SfResult, amount: number, downPayment: number, annualPriceGrowthPct: number, annualAltReturnPct: number): SfTimeValue {
  const t = res.deliveryMonth;
  const g = monthlyRate(annualPriceGrowthPct);
  const r = monthlyRate(annualAltReturnPct);
  const growth = Math.pow(1 + g, t);
  const targetPriceAtDelivery = amount * growth;
  let pvPayments = clamp(downPayment, 0, amount);
  let fvSelfSavings = clamp(downPayment, 0, amount) * Math.pow(1 + r, t);
  for (const row of res.rows) {
    const time = row.month - 1;
    const c = row.installment + row.fee;
    pvPayments += c / Math.pow(1 + r, time);
    if (row.month <= t) fvSelfSavings += c * Math.pow(1 + r, t - time);
  }
  const pvReceived = amount / Math.pow(1 + r, t);
  return {
    targetPriceAtDelivery,
    purchasingGap: targetPriceAtDelivery - amount,
    realValueOfAmount: amount / growth,
    fvSelfSavings,
    pvPayments,
    pvReceived,
    netCostPV: pvPayments - pvReceived,
  };
}
