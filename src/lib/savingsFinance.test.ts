import { describe, it, expect } from 'vitest';
import { computeSavingsFinance, plannedInstallments, savingsFinanceTimeValue, monthlyRate, SF_RULES, type SfInput } from './savingsFinance';

const base: SfInput = {
  amount: 1_000_000, downPayment: 100_000, term: 30, feeRatePct: 7, feeInstallments: 1,
  model: 'planli', plan: 'esit', stepUpPct: 0, deliveryMonth: null, applyDownPaymentReduction: true,
};
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

describe('SF_RULES (mevzuat sabitleri — değişirse bu test bilerek kırılır)', () => {
  it('1.7.2026 talimatı + Kurul Kararı 11537', () => {
    expect(SF_RULES.savingsRatioPct).toBe(45);
    expect(SF_RULES.durationRatioPct).toBe(40);
    expect(SF_RULES.minMonths).toBe(6);
    expect(SF_RULES.maxInstallmentRatio).toBe(3);
    expect(SF_RULES.highAmount).toEqual({ tasit: 5_000_000, konut: 12_500_000, isyeri: 12_500_000 });
    expect(SF_RULES.maxAmount).toEqual({ tasit: 6_250_000, konut: 62_500_000, isyeri: 62_500_000 });
  });
});

describe('computeSavingsFinance', () => {
  it('referans örnek (hesap.com, 29 Kas 2026): 1.000.000 TL / 30 ay / 100.000 peşinat / %7 → 30.000 taksit, 1.070.000 toplam, 12. ay teslim', () => {
    const r = computeSavingsFinance(base);
    expect(r.firstInstallment).toBeCloseTo(30_000, 6);
    expect(r.fee).toBeCloseTo(70_000, 6);
    expect(r.totalPaid).toBeCloseTo(1_070_000, 6);
    // %45 tasarruf: 100.000 + t × 30.000 ≥ 450.000 → t = 12 (bağlayıcı şart); süre şartı 30 × (%40 − %10) = 9. ay
    expect(r.savingsRuleMonth).toBe(12);
    expect(r.durationRuleMonth).toBe(9);
    expect(r.deliveryMonth).toBe(12);
    expect(r.savingsAtDelivery).toBeCloseTo(460_000, 6);
    expect(r.financedAtDelivery).toBeCloseTo(540_000, 6);
    expect(r.monthsAfterDelivery).toBe(18);
    expect(r.upfrontCash).toBeCloseTo(200_000, 6); // 100.000 + 30.000 + 70.000
    expect(r.installmentRatioOk).toBe(true);
  });

  it('ikincil kaynak örneği (evimhesaplama, Tem 2026): 1.000.000 TL, 100.000 peşinat, 50.000 taksit → 7. ay', () => {
    const r = computeSavingsFinance({ ...base, term: 18 }); // (1.000.000 − 100.000) / 50.000 = 18 ay
    expect(r.firstInstallment).toBeCloseTo(50_000, 6);
    expect(r.deliveryMonth).toBe(7);
  });

  it('taksitlerin toplamı = sözleşme tutarı − peşinat; son satırda borç 0', () => {
    for (const inp of [base, { ...base, plan: 'artan' as const, stepUpPct: 25, term: 60 }, { ...base, model: 'cekilisli' as const, deliveryMonth: 7 }]) {
      const r = computeSavingsFinance(inp);
      expect(sum(r.rows.map((x) => x.installment))).toBeCloseTo(900_000, 4);
      expect(r.rows[r.rows.length - 1].remainingDebt).toBeCloseTo(0, 4);
      expect(sum(r.rows.map((x) => x.fee))).toBeCloseTo(70_000, 6);
    }
  });

  it('yüksek peşinat teslimi 6. aydan (180 gün) öne çekemez', () => {
    // %40 peşinat: tasarruf şartı 400.000 + 3 × 20.000 ≥ 450.000 → 3. ay; alt sınır 6. ay
    const big = computeSavingsFinance({ ...base, downPayment: 400_000 });
    expect(big.savingsRuleMonth).toBe(3);
    expect(big.durationRuleMonth).toBe(1);
    expect(big.deliveryMonth).toBe(6);
    // %45 ve üstü peşinat: tasarruf şartı ilk ödemede dolar; yine 6. ay
    expect(computeSavingsFinance({ ...base, downPayment: 450_000 }).deliveryMonth).toBe(6);
    expect(computeSavingsFinance({ ...base, downPayment: 900_000 }).deliveryMonth).toBe(6);
  });

  it('peşinat indirimi kapalıyken süre şartı vade × %40 olarak bağlar', () => {
    const r = computeSavingsFinance({ ...base, downPayment: 400_000, applyDownPaymentReduction: false });
    expect(r.durationRuleMonth).toBe(12);
    expect(r.deliveryMonth).toBe(12);
  });

  it('peşinatsız planlı: bağlayıcı şart %45 tasarruf (süre %40 daha erken dolar)', () => {
    const r = computeSavingsFinance({ ...base, downPayment: 0, term: 55 });
    expect(r.durationRuleMonth).toBe(22); // 55 × %40 = 22 (kayan nokta 22,000000000000004 → 23 olmamalı)
    expect(r.savingsRuleMonth).toBe(25); // 55 × %45 = 24,75 → 25
    expect(r.deliveryMonth).toBe(25);
  });

  it('hedef teslim: seçilen ay doğal aydan erkense teslime kadar taksit yükselir, sonrası düşer; toplam değişmez', () => {
    // 1.000.000 / 30 ay / 100.000 peşinat; doğal teslim 12. ay. Hedef 8. ay: (450.000 − 100.000) / 8 = 43.750; sonra 550.000 / 22 = 25.000
    const r = computeSavingsFinance({ ...base, deliveryMonth: 8 });
    expect(r.naturalDeliveryMonth).toBe(12);
    expect(r.minDeliveryMonth).toBe(9); // süre şartı 30 × (%40 − %10) = 9 → 8 seçilemez
    expect(r.deliveryMonth).toBe(9);
    const h = computeSavingsFinance({ ...base, deliveryMonth: 9 });
    expect(h.frontLoaded).toBe(true);
    expect(h.rows[0].installment).toBeCloseTo(350_000 / 9, 4);
    expect(h.rows[9].installment).toBeCloseTo(550_000 / 21, 4);
    expect(h.savingsAtDelivery).toBeCloseTo(450_000, 4);
    expect(sum(h.rows.map((x) => x.installment))).toBeCloseTo(900_000, 4);
    expect(h.rows[h.rows.length - 1].remainingDebt).toBeCloseTo(0, 4);
    expect(h.installmentRatioOk).toBe(true); // 38.889 / 26.190 = 1,48
    // doğal ay ve sonrası: eşit plan aynen kalır
    expect(computeSavingsFinance({ ...base, deliveryMonth: 12 }).frontLoaded).toBe(false);
    expect(computeSavingsFinance({ ...base, deliveryMonth: 20 }).rows[0].installment).toBeCloseTo(30_000, 6);
  });

  it('hedef teslim: %20 peşinat + 60 ay vadede 12. ay → 1/3 kuralı sınırda denetlenir', () => {
    // süre şartı 60 × %20 = 12. ay; teslime kadar (450.000 − 200.000) / 12 = 20.833; sonra 550.000 / 48 = 11.458 → oran 1,82 uygun
    const ok = computeSavingsFinance({ ...base, downPayment: 200_000, term: 60, deliveryMonth: 12 });
    expect(ok.deliveryMonth).toBe(12);
    expect(ok.frontLoaded).toBe(true);
    expect(ok.installmentRatioOk).toBe(true);
    // peşinatsız 30 ay, hedef 12. ay (süre şartı): 450.000 / 12 = 37.500; sonra 550.000 / 18 = 30.556 → uygun
    expect(computeSavingsFinance({ ...base, downPayment: 0, deliveryMonth: 12 }).installmentRatioOk).toBe(true);
    // %35 peşinat + 120 ay, 6. ay: teslime kadar 100.000 / 6 = 16.667; sonra 550.000 / 114 = 4.825 → oran 3,45 > 3 → uygun değil
    const bad = computeSavingsFinance({ ...base, downPayment: 350_000, term: 120, deliveryMonth: 6 });
    expect(bad.deliveryMonth).toBe(6);
    expect(bad.installmentRatioOk).toBe(false);
  });

  it('teslim ayı yasal asgarinin altına inemez, vadeyi aşamaz', () => {
    expect(computeSavingsFinance({ ...base, deliveryMonth: 3 }).deliveryMonth).toBe(9);
    expect(computeSavingsFinance({ ...base, deliveryMonth: 99 }).deliveryMonth).toBe(30);
    expect(computeSavingsFinance({ ...base, deliveryMonth: 20 }).deliveryMonth).toBe(20);
  });

  it('çekilişli: en erken 6. ay (180 gün); tahsisata kadar taksit ≥ tutar/vade (m.21/4); sonrası kalan borca göre', () => {
    const r = computeSavingsFinance({ ...base, model: 'cekilisli', deliveryMonth: 1 });
    expect(r.minDeliveryMonth).toBe(6);
    expect(r.deliveryMonth).toBe(6);
    expect(r.floorApplied).toBe(true);
    expect(r.rows[0].installment).toBeCloseTo(1_000_000 / 30, 6);
    // 6 ay × 33.333,33 + 100.000 peşinat = 300.000 birikim → kalan 700.000 / 24 ay
    expect(r.savingsAtDelivery).toBeCloseTo(300_000, 4);
    expect(r.rows[6].installment).toBeCloseTo(700_000 / 24, 4);
    // peşinat çekilişlide süreyi kısaltmaz; kurada çıkmayan için %45 tasarruf (11. ay) + %40 süre (12. ay)
    const d = computeSavingsFinance({ ...base, model: 'cekilisli' });
    expect(d.durationRuleMonth).toBe(12);
    expect(d.savingsRuleMonth).toBe(11);
    expect(d.deliveryMonth).toBe(12);
  });

  it('çekilişlide artan plan uygulanmaz (eşit sayılır)', () => {
    const r = computeSavingsFinance({ ...base, model: 'cekilisli', plan: 'artan', stepUpPct: 30, downPayment: 0 });
    expect(r.rows[0].installment).toBeCloseTo(r.rows[29].installment, 6);
  });

  it('artan plan: her 12 ayda artar, toplam değişmez, tasarruf şartı gecikir', () => {
    const p = plannedInstallments(900_000, 36, 'artan', 20);
    expect(sum(p)).toBeCloseTo(900_000, 4);
    expect(p[12] / p[0]).toBeCloseTo(1.2, 9);
    expect(p[24] / p[12]).toBeCloseTo(1.2, 9);
    expect(p[11]).toBeCloseTo(p[0], 9);
    const esit = computeSavingsFinance({ ...base, downPayment: 0, term: 60 });
    const artan = computeSavingsFinance({ ...base, downPayment: 0, term: 60, plan: 'artan', stepUpPct: 30 });
    expect(esit.deliveryMonth).toBe(27); // 60 × %45
    expect(artan.savingsRuleMonth).toBeGreaterThan(27);
    expect(artan.deliveryMonth).toBe(artan.savingsRuleMonth);
  });

  it('1/3 taksit kuralı: en yüksek taksit en düşüğün 3 katını aşarsa işaretlenir (yalnız müşteri bazlı)', () => {
    // 60 ay, yıllık %30: 1,3^4 = 2,86 ≤ 3 → uygun; yıllık %50: 1,5^4 = 5,06 > 3 → uygun değil
    expect(computeSavingsFinance({ ...base, term: 60, plan: 'artan', stepUpPct: 30 }).installmentRatioOk).toBe(true);
    expect(computeSavingsFinance({ ...base, term: 60, plan: 'artan', stepUpPct: 50 }).installmentRatioOk).toBe(false);
    expect(computeSavingsFinance({ ...base, model: 'cekilisli', deliveryMonth: 6 }).installmentRatioOk).toBe(true);
  });

  it('ücret taksitli: ilk k aya eşit bölünür; toplam ödeme değişmez', () => {
    const r = computeSavingsFinance({ ...base, feeInstallments: 10 });
    expect(r.rows[0].fee).toBeCloseTo(7_000, 6);
    expect(r.rows[9].fee).toBeCloseTo(7_000, 6);
    expect(r.rows[10].fee).toBe(0);
    expect(r.totalPaid).toBeCloseTo(1_070_000, 6);
    expect(r.upfrontCash).toBeCloseTo(137_000, 6);
  });

  it('geçersiz girdi → valid=false', () => {
    expect(computeSavingsFinance({ ...base, amount: 0 }).valid).toBe(false);
    expect(computeSavingsFinance({ ...base, term: 0 }).valid).toBe(false);
  });
});

describe('savingsFinanceTimeValue', () => {
  it('oranlar 0 iken: açık yok, net maliyet = organizasyon ücreti', () => {
    const r = computeSavingsFinance(base);
    const tv = savingsFinanceTimeValue(r, base.amount, base.downPayment, 0, 0);
    expect(tv.purchasingGap).toBeCloseTo(0, 6);
    expect(tv.netCostPV).toBeCloseTo(70_000, 4);
    expect(tv.fvSelfSavings).toBeCloseTo(r.cashOutUntilDelivery, 4);
  });

  it('fiyat artışı: teslimde hedef fiyat = tutar × (1+π)^(t/12)', () => {
    const r = computeSavingsFinance(base); // t = 12
    const tv = savingsFinanceTimeValue(r, base.amount, base.downPayment, 30, 0);
    expect(tv.targetPriceAtDelivery).toBeCloseTo(1_300_000, 2);
    expect(tv.purchasingGap).toBeCloseTo(300_000, 2);
    expect(tv.realValueOfAmount).toBeCloseTo(1_000_000 / 1.3, 2);
  });

  it('bugünkü değer: elle hesapla tutarlı', () => {
    const r = computeSavingsFinance(base);
    const m = monthlyRate(30);
    let pv = 100_000 + 70_000; // peşinat + peşin ücret (0. ay)
    for (let i = 0; i < 30; i++) pv += 30_000 / Math.pow(1 + m, i);
    const tv = savingsFinanceTimeValue(r, base.amount, base.downPayment, 0, 30);
    expect(tv.pvPayments).toBeCloseTo(pv, 2);
    expect(tv.pvReceived).toBeCloseTo(1_000_000 / 1.3, 2);
    expect(tv.netCostPV).toBeCloseTo(pv - 1_000_000 / 1.3, 2);
  });

  it('geç teslim, bugünkü değerle maliyeti artırır', () => {
    const early = savingsFinanceTimeValue(computeSavingsFinance(base), base.amount, base.downPayment, 0, 30);
    const late = savingsFinanceTimeValue(computeSavingsFinance({ ...base, deliveryMonth: 24 }), base.amount, base.downPayment, 0, 30);
    expect(late.netCostPV).toBeGreaterThan(early.netCostPV);
  });
});
