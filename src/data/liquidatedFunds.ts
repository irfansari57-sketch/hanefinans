/**
 * SPK kararıyla TASFİYEYE alınan fonlar — FON KODU bazında (29 Kas 2026).
 *
 * NEDEN KOD BAZLI: 7 kurucunun (A1 Capital, Atlas, Bulls, Hedef, Pardus, Pusula, Tera) TÜM fonları tasfiyede değil.
 * Kurucu adıyla eşleştirmek hem eksik (Atlas/Hedef/Pardus/Bulls/A1 hiç işaretlenmiyordu) hem fazla işaretleme üretir.
 *
 * KAYNAK:
 *  - SPK Bülteni 2026/61 (17 Eyl 2026): 131 fon — A1 Capital 9, Atlas 16, Bulls 15, Hedef 31, Pardus 42, Pusula 12, Tera 6.
 *    Kodlar iki bağımsız derlemeyle çapraz doğrulandı (yatirimci.ai/fon/tasfiye-edilen-fonlar ve
 *    hukukcularevi.com 131 fon listesi → 131/131 aynı).
 *  - SPK Bülteni 2026/75 (26 Eki 2026): Pusula 7 + Tera 6 fon daha (toplam 144). Bu 13 kod tek derlemeden (yatirimci.ai).
 * Bülten PDF'leri doğrudan okunamadı (spk.gov.tr erişimi) → ikincil kaynak; SPK yeni karar yayımladıkça elle güncellenir.
 * Güncelleme kontrolü: yatirimci.ai sayfasındaki fon sayısı (144) değişirse bu dosya yeniden üretilir.
 */
export interface LiquidatedFundGroup { manager: string; bulletin: string; since: string; codes: readonly string[] }

export const LIQUIDATED_FUNDS_AS_OF = '2026-11-29';

export const LIQUIDATED_FUND_GROUPS: readonly LiquidatedFundGroup[] = [
  { manager: 'A1 Capital Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['AJ1', 'BHN', 'BYZ', 'CAH', 'CBD', 'CHY', 'P1A', 'PAB', 'SEH'] },
  { manager: 'Atlas Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['ABG', 'AP4', 'AP5', 'BAC', 'BSH', 'BTJ', 'DFI', 'GCD', 'KHD', 'KLH', 'LAI', 'LGO', 'PPT', 'PSE', 'SNY', 'UHS'] },
  { manager: 'Bulls Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['BBN', 'BBO', 'BDO', 'BI5', 'BIK', 'BLA', 'BMU', 'BOH', 'BOS', 'BP5', 'BPZ', 'BSN', 'BUC', 'IHY', 'YLZ'] },
  { manager: 'Hedef Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['DUH', 'FNT', 'HAT', 'HBV', 'HDA', 'HDH', 'HDK', 'HEH', 'HFI', 'HGH', 'HGJ', 'HIM', 'HIN', 'HKJ', 'HKM', 'HKP', 'HLR', 'HMK', 'HMV', 'HPF', 'HPH', 'HPI', 'HPL', 'HPP', 'HPZ', 'HVA', 'HVB', 'HVC', 'HYV', 'KSA', 'NFK'] },
  { manager: 'Pardus Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['AC4', 'AC5', 'AC7', 'AC8', 'AP6', 'BDI', 'BHH', 'BRT', 'BSE', 'BST', 'CSH', 'DHI', 'DRH', 'IAU', 'KHA', 'KRH', 'MGE', 'OHI', 'PAO', 'PBY', 'PCH', 'PDH', 'PGE', 'PHY', 'PKU', 'PMH', 'PMP', 'PO7', 'PO8', 'PO9', 'POB', 'POF', 'POI', 'POS', 'POU', 'PPO', 'PSR', 'PST', 'PYD', 'PYI', 'PYR', 'SHI'] },
  { manager: 'Pusula Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['PBH', 'PCS', 'PDC', 'PDG', 'PGH', 'PHB', 'PHN', 'PKD', 'PKM', 'PKZ', 'PNU', 'PRY'] },
  { manager: 'Pusula Portföy', bulletin: '2026/75', since: '2026-10-26', codes: ['PA2', 'PBE', 'PBR', 'PDE', 'PHE', 'PKL', 'PUK'] },
  { manager: 'Tera Portföy', bulletin: '2026/61', since: '2026-09-17', codes: ['DOH', 'T3B', 'THF', 'TLV', 'TLY', 'TP2'] },
  { manager: 'Tera Portföy', bulletin: '2026/75', since: '2026-10-26', codes: ['FSU', 'MLK', 'TMM', 'TMV', 'TRJ', 'TRU'] },
];

const BY_CODE: ReadonlyMap<string, LiquidatedFundGroup> = new Map(
  LIQUIDATED_FUND_GROUPS.flatMap((g) => g.codes.map((c) => [c, g] as const)),
);

export const LIQUIDATED_FUND_COUNT = BY_CODE.size;

export function liquidatedFundGroupOf(code: string | null | undefined): LiquidatedFundGroup | null {
  if (!code) return null;
  return BY_CODE.get(code.trim().toUpperCase()) ?? null;
}
