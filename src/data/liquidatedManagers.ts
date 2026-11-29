/**
 * Faaliyeti durmuş / tasfiye halindeki portföy yönetim şirketleri (24 Eki 2026).
 *
 * İKİ KATMAN:
 *  1) RESMÎ — SPK yetki belgesi kaydı (ws.spk.gov.tr/PortfoyYetki/api/YetkiBelgesi), haftalık
 *     scraper → data/spk-pys.json. `belgedurumu` "Faaliyette" olmayan şirketler (Geçici İptal,
 *     İptal, Tasfiye…) otomatik işaretlenir. 24 Eki 2026 itibarıyla kayıtta: Beylerbeyi Portföy
 *     "Geçici İptal"; Pusula ve Tera hâlâ "Faaliyette" görünüyor (karar yetki belgesine işlenmemiş).
 *  2) MANUEL — SPK Bülteni / kullanıcı bildirimiyle tasfiye kapsamına alınan kurucular. Resmî kayıt
 *     fon bazlı tasfiye kararlarını yansıtmayabildiği için bu liste elle tutulur; her kayıtta kaynak notu.
 *
 *  3) FON KODU — SPK Bültenleri 2026/61 ve 2026/75 ile tasfiyeye alınan 144 fon (src/data/liquidatedFunds.ts).
 *     29 Kas 2026: kurucu bazlı eşleşme eksik kalıyordu (Atlas/Hedef/Pardus/Bulls/A1 fonları işaretlenmiyordu).
 *
 * Eşleşme sırası: fon kodu → kurucu adı öneki ("PUSULA PORTFÖY …") → adında "TASFİYE" geçmesi.
 * Bu modül hem istemci hem Pages Functions tarafından import edilir — yalnız saf veri/fonksiyon.
 */
import { liquidatedFundGroupOf } from './liquidatedFunds';

export interface LiquidationInfo {
  manager: string;
  status: string;      // "Tasfiye" | "Geçici İptal" | "İptal" | …
  since?: string;
  source: string;      // "SPK Bülteni" | "SPK yetki kaydı" | "TEFAS fon adı"
}

export const MANUAL_LIQUIDATED: ReadonlyArray<{ name: string; status: string; since: string; source: string }> = [
  // Tüm fonları tasfiyede (2026/61 + 2026/75): kod listesinde olmayan yeni bir kod çıkarsa da yakalansın.
  { name: 'PUSULA PORTFÖY', status: 'Tasfiye', since: '2026-10-26', source: 'SPK Bülteni 2026/75 — faaliyetleri geçici durduruldu, tüm fonları tasfiyede' },
  { name: 'TERA PORTFÖY', status: 'Tasfiye', since: '2026-10-26', source: 'SPK Bülteni 2026/75 — faaliyetleri geçici durduruldu, tüm fonları tasfiyede' },
  // Tasfiye listesinde OLMAYAN fonları da alım satıma kapalı (SPK Bülteni 2026/67 ve 6 Kas 2026 SPK duyurusu):
  // tasfiyedeki fonların tasfiyesi bitince yeniden işleme açılabilecek. Tasfiye değil → ayrı durum etiketi.
  { name: 'A1 CAPITAL PORTFÖY', status: 'İşleme kapalı', since: '2026-09-30', source: 'SPK Bülteni 2026/67 — tasfiye dışı fonlar alım satıma kapalı' },
  { name: 'BULLS PORTFÖY', status: 'İşleme kapalı', since: '2026-09-30', source: 'SPK Bülteni 2026/67 — tasfiye dışı fonlar alım satıma kapalı' },
  { name: 'PARDUS PORTFÖY', status: 'İşleme kapalı', since: '2026-09-30', source: 'SPK Bülteni 2026/67 — tasfiye dışı fonlar alım satıma kapalı' },
];

export const SPK_PYS_URL = 'https://cdn.jsdelivr.net/gh/irfansari57-sketch/hanefinans@main/data/spk-pys.json';

export function foldTr(s: string): string {
  return s
    .replace(/İ/g, 'I').replace(/ı/g, 'i').replace(/Ö/g, 'O').replace(/ö/g, 'o').replace(/Ü/g, 'U').replace(/ü/g, 'u')
    .replace(/Ş/g, 'S').replace(/ş/g, 's').replace(/Ğ/g, 'G').replace(/ğ/g, 'g').replace(/Ç/g, 'C').replace(/ç/g, 'c')
    .toUpperCase().replace(/\s+/g, ' ').trim();
}

/** "PUSULA PORTFÖY YÖNETİMİ ANONİM ŞİRKETİ" → "PUSULA PORTFOY" (fon adı önekiyle eşleşmesi için) */
function managerKey(companyName: string): string {
  const f = foldTr(companyName);
  const i = f.indexOf('PORTFOY');
  return i > 0 ? f.slice(0, i + 'PORTFOY'.length) : f;
}

type Entry = { key: string; manager: string; status: string; since?: string; source: string };
let dynamic: Entry[] = [];
let dynamicLoadedAt = 0;

const manualEntries: Entry[] = MANUAL_LIQUIDATED.map((m) => ({ key: foldTr(m.name), manager: m.name, status: m.status, since: m.since, source: m.source }));

/** SPK kaydını (data/spk-pys.json) yükler; Faaliyette olmayanları dinamik listeye alır. Hata sessiz. */
export async function loadSpkRegistry(fetchImpl: typeof fetch = fetch): Promise<Entry[]> {
  if (Date.now() - dynamicLoadedAt < 6 * 3_600_000 && dynamic.length) return dynamic;
  try {
    const r = await fetchImpl(SPK_PYS_URL, { cache: 'no-cache' });
    if (!r.ok) return dynamic;
    const j = (await r.json()) as { flagged?: Array<{ name: string; status: string; since?: string }> };
    dynamic = (j.flagged ?? []).map((c) => ({ key: managerKey(c.name), manager: c.name, status: c.status, since: c.since, source: 'SPK yetki kaydı' }));
    dynamicLoadedAt = Date.now();
  } catch { /* kaynak yok → manuel liste yeter */ }
  return dynamic;
}

/** Fonun durumunu çıkarır. Önce fon kodu (SPK tasfiye listesi), sonra kurucu (manuel → resmî kayıt), sonra TEFAS "TASFİYE" adı. */
export function liquidationOf(fundName: string | null | undefined, fundCode?: string | null): LiquidationInfo | null {
  const g = liquidatedFundGroupOf(fundCode);
  if (g) return { manager: g.manager, status: 'Tasfiye', since: g.since, source: `SPK Bülteni ${g.bulletin}` };
  if (!fundName) return null;
  const f = foldTr(fundName);
  for (const m of manualEntries) if (f.startsWith(m.key)) return { manager: m.manager, status: m.status, since: m.since, source: m.source };
  for (const d of dynamic) if (f.startsWith(d.key)) return { manager: d.manager, status: d.status, since: d.since, source: d.source };
  if (/\bTASFIYE\b/.test(f)) return { manager: 'TASFİYE', status: 'Tasfiye', source: 'TEFAS fon adı' };
  return null;
}

/** İstemci: SPK kaydı yüklendiğinde çağıranı yeniden render etmek için (React hook'u sarmalanır). */
export function subscribeSpkRegistry(onLoaded: () => void): () => void {
  let alive = true;
  loadSpkRegistry().then((d) => { if (alive && d.length) onLoaded(); });
  return () => { alive = false; };
}

export function isLiquidatedFund(fundName: string | null | undefined, fundCode?: string | null): boolean {
  return liquidationOf(fundName, fundCode) !== null;
}
