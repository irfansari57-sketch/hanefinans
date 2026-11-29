import { describe, it, expect } from 'vitest';
import { LIQUIDATED_FUND_GROUPS, LIQUIDATED_FUND_COUNT, liquidatedFundGroupOf } from './liquidatedFunds';
import { liquidationOf, isLiquidatedFund } from './liquidatedManagers';

describe('SPK tasfiye fon listesi (2026/61 + 2026/75)', () => {
  it('144 benzersiz kod; kurucu dağılımı bültenlerle aynı', () => {
    expect(LIQUIDATED_FUND_COUNT).toBe(144);
    const all = LIQUIDATED_FUND_GROUPS.flatMap((g) => g.codes);
    expect(new Set(all).size).toBe(all.length);
    const n = (m: string, b: string) => LIQUIDATED_FUND_GROUPS.find((g) => g.manager === m && g.bulletin === b)?.codes.length ?? 0;
    expect([n('A1 Capital Portföy', '2026/61'), n('Atlas Portföy', '2026/61'), n('Bulls Portföy', '2026/61'), n('Hedef Portföy', '2026/61'),
      n('Pardus Portföy', '2026/61'), n('Pusula Portföy', '2026/61'), n('Tera Portföy', '2026/61')]).toEqual([9, 16, 15, 31, 42, 12, 6]);
    expect([n('Pusula Portföy', '2026/75'), n('Tera Portföy', '2026/75')]).toEqual([7, 6]);
  });

  it('kod eşleşmesi: büyük/küçük harf ve boşluk duyarsız; listede olmayan → null', () => {
    expect(liquidatedFundGroupOf('tly')?.manager).toBe('Tera Portföy');
    expect(liquidatedFundGroupOf(' DOH ')?.bulletin).toBe('2026/61');
    expect(liquidatedFundGroupOf('AAL')).toBeNull();
    expect(liquidatedFundGroupOf(null)).toBeNull();
  });
});

describe('liquidationOf (kod → kurucu → ad)', () => {
  it('tasfiye listesindeki fon, kurucu adı ne olursa olsun Tasfiye', () => {
    const l = liquidationOf('ATLAS PORTFÖY BİRİNCİ SERBEST FON', 'BHN'); // BHN: A1 Capital, 2026/61
    expect(l?.status).toBe('Tasfiye');
    expect(l?.source).toBe('SPK Bülteni 2026/61');
  });

  it('Atlas/Hedef: yalnız listedeki kodlar işaretlenir; diğer fonları normal', () => {
    expect(isLiquidatedFund('ATLAS PORTFÖY BİRİNCİ HİSSE SENEDİ FONU(HİSSE SENEDİ YOĞUN)', 'AHI')).toBe(false);
    expect(isLiquidatedFund('HEDEF PORTFÖY ALTIN KATILIM FONU', 'HAM')).toBe(false);
  });

  it('A1 Capital / Bulls / Pardus: liste dışı fonlar "İşleme kapalı" (Türkçe İ ile yazım dahil)', () => {
    expect(liquidationOf('PARDUS PORTFÖY BİRİNCİ BORÇLANMA ARAÇLARI (TL) FONU', 'BBF')?.status).toBe('İşleme kapalı');
    expect(liquidationOf('BULLS PORTFÖY ALTIN FONU', 'BLT')?.status).toBe('İşleme kapalı');
    expect(liquidationOf('A1 CAPİTAL PORTFÖY HİSSE SENEDİ FONU', 'XXX')?.status).toBe('İşleme kapalı');
  });

  it('Pusula / Tera: kod listede olmasa da kurucu önekiyle Tasfiye', () => {
    expect(liquidationOf('TERA PORTFÖY YENİ FON', 'ZZ9')?.status).toBe('Tasfiye');
    expect(liquidationOf('PUSULA PORTFÖY YENİ FON')?.status).toBe('Tasfiye');
  });

  it('ilgisiz fon → null; adında TASFİYE geçen → Tasfiye', () => {
    expect(liquidationOf('AK PORTFÖY BİRİNCİ FON SEPETİ FONU', 'ARL')).toBeNull();
    expect(liquidationOf('XYZ PORTFÖY (TASFİYE HALİNDE) FON', 'QQQ')?.status).toBe('Tasfiye');
  });
});
