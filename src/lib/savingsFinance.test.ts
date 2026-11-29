import { describe, it, expect } from 'vitest';
import { computeSavingsFinance, plannedInstallments, savingsFinanceTimeValue, monthlyRate, type SfInput } from './savingsFinance';

const base: SfInput = {
  amount: 1_000_000, downPayment: 100_000, term: 30, feeRatePct: 7, feeInstallments: 1,
  model: 'planli', plan: 'esit', stepUpPct: 0, deliveryMonth: null, applyDownPaymentReduction: false,
};
const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);

describe('computeSavingsFinance', () => {
  it('referans örnek (hesap.com, 29 Kas 2026): 1.000.000 TL / 30 ay / 100.000 peşinat / %7 → 30.000 taksit, 1.070.000 toplam, 12. ay teslim', () => {
    const r = computeSavingsFinance(base);
    expect(r.firstInstallment).toBeCloseTo(30_000, 6);
    expect(r.fee).toBeCloseTo(70_000, 6);
    expect(r.totalPaid).toBeCloseTo(1_070_000, 6);
    expect(r.deliveryMonth).toBe(12); // %40 süre = 12 ay; %40 tasarruf 10. ayda doluyor
    expect(r.savingsRuleMonth).toBe(10);
    expect(r.savingsAtDelivery).toBeCloseTo(460_000, 6);
    expect(r.financedAtDelivery).toBeCloseTo(540_000, 6);
    expect(r.monthsAfterDelivery).toBe(18);
    expect(r.upfrontCash).toBeCloseTo(200_000, 6); // 100.000 + 30.000 + 70.000
  });

  it('taksitlerin toplamı = sözleşme tutarı − peşinat; son satırda borç 0', () => {
    for (const inp of [base, { ...base, plan: 'artan' as const, stepUpPct: 25, term: 60 }, { ...base, model: 'cekilisli' as const, deliveryMonth: 7 }]) {
      const r = computeSavingsFinance(inp);
      expect(sum(r.rows.map((x) => x.installment))).toBeCloseTo(900_000, 4);
      expect(r.rows[r.rows.length - 1].remainingDebt).toBeCloseTo(0, 4);
      expect(sum(r.rows.map((x) => x.fee))).toBeCloseTo(70_000, 6);
    }
  });

  it('peşinat indirimi (m.21/3): %40 süre peşinat oranı kadar kısalır ama %40 tasarruf ve 5 ödeme şartı kalır', () => {
    const r = computeSavingsFinance({ ...base, applyDownPaymentReduction: true });
    expect(r.durationRuleMonth).toBe(11); // 12 × (1 − 0,10) = 10,8 → 11
    expect(r.deliveryMonth).toBe(11);
    // %40 peşinat: süre 12×0,6 = 7,2 → 8; tasarruf şartı 1. ayda dolar; alt sınır 5 ödeme
    const big = computeSavingsFinance({ ...base, downPayment: 400_000, applyDownPaymentReduction: true });
    expect(big.durationRuleMonth).toBe(8);
    expect(big.deliveryMonth).toBe(8);
    const huge = computeSavingsFinance({ ...base, downPayment: 900_000, applyDownPaymentReduction: true });
    expect(huge.deliveryMonth).toBe(5);
  });

  it('peşinatsız planlı: tasarruf şartı süre şartıyla aynı ayda dolar (%40)', () => {
    const r = computeSavingsFinance({ ...base, downPayment: 0, term: 55 });
    expect(r.durationRuleMonth).toBe(22); // 0,4×55 = 22 (kayan nokta 22,000000000000004 → 23 olmamalı)
    expect(r.savingsRuleMonth).toBe(22);
    expect(r.deliveryMonth).toBe(22);
  });

  it('teslim ayı yasal asgarinin altına inemez, vadeyi aşamaz', () => {
    expect(computeSavingsFinance({ ...base, deliveryMonth: 3 }).deliveryMonth).toBe(12);
    expect(computeSavingsFinance({ ...base, deliveryMonth: 99 }).deliveryMonth).toBe(30);
    expect(computeSavingsFinance({ ...base, deliveryMonth: 20 }).deliveryMonth).toBe(20);
  });

  it('çekilişli: en erken 5. ay; tahsisata kadar taksit ≥ tutar/vade (m.21/4); sonrası kalan borca göre', () => {
    const r = computeSavingsFinance({ ...base, model: 'cekilisli', deliveryMonth: 1 });
    expect(r.minDeliveryMonth).toBe(5);
    expect(r.deliveryMonth).toBe(5);
    expect(r.floorApplied).toBe(true);
    expect(r.rows[0].installment).toBeCloseTo(1_000_000 / 30, 6);
    // 5 ay × 33.333,33 + 100.000 peşinat = 266.666,67 birikim → kalan 733.333,33 / 25 ay
    expect(r.savingsAtDelivery).toBeCloseTo(100_000 + (5 * 1_000_000) / 30, 4);
    expect(r.rows[5].installment).toBeCloseTo((1_000_000 - r.savingsAtDelivery) / 25, 4);
    // peşinat çekilişlide süreyi kısaltmaz
    const d = computeSavingsFinance({ ...base, model: 'cekilisli', applyDownPaymentReduction: true });
    expect(d.durationRuleMonth).toBe(12);
    expect(d.deliveryMonth).toBe(12);
  });

  it('çekilişlide artan plan uygulanmaz (eşit sayılır)', () => {
    const r = computeSavingsFinance({ ...base, model: 'cekilisli', plan: 'artan', stepUpPct: 30, downPayment: 0 });
    expect(r.rows[0].installment).toBeCloseTo(r.rows[29].installment, 6);
  });

  it('artan plan: her 12 ayda artar, toplam değişmez, %40 tasarruf şartı gecikir', () => {
    const p = plannedInstallments(900_000, 36, 'artan', 20);
    expect(sum(p)).toBeCloseTo(900_000, 4);
    expect(p[12] / p[0]).toBeCloseTo(1.2, 9);
    expect(p[24] / p[12]).toBeCloseTo(1.2, 9);
    expect(p[11]).toBeCloseTo(p[0], 9);
    const esit = computeSavingsFinance({ ...base, downPayment: 0, term: 60 });
    const artan = computeSavingsFinance({ ...base, downPayment: 0, term: 60, plan: 'artan', stepUpPct: 30 });
    expect(esit.deliveryMonth).toBe(24);
    expect(artan.savingsRuleMonth).toBeGreaterThan(24);
    expect(artan.deliveryMonth).toBe(artan.savingsRuleMonth);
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
