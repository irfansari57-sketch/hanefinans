import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Link } from 'react-router-dom';
import { Landmark, Search, Star, AlertCircle, ArrowUpDown, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { TableSkeleton } from '@/components/ui/Skeleton';
import { PremiumCard } from '@/components/ui/PremiumCard';
import { Pagination } from '@/components/ui/Pagination';
import { DoubleScrollTable } from '@/components/ui/DoubleScrollTable';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { LiveBadge } from '@/components/domain/LiveBadge';
import { fundsRepo } from '@/data/repositories';
import type { FundEntry } from '@/data/db';
import { loadFundsAsPerformanceDetailed, isTefasGithubConfigured, type TefasFeedFetchResult } from '@/data/api/tefasGithub';
import type { FundPerformance, FundCategory } from '@/data/types';
import { formatRelative } from '@/lib/date';
import { cn } from '@/lib/utils';
import { MultiSelect } from '@/components/ui/MultiSelect';
import { resolveFundRisk } from '@/lib/fundRisk';
import { liquidationOf, isLiquidatedFund, subscribeSpkRegistry } from '@/data/liquidatedManagers';
import { LIQUIDATED_FUND_COUNT, LIQUIDATED_FUNDS_AS_OF } from '@/data/liquidatedFunds';
import { EligibilityBadge } from '@/components/domain/EligibilityBadge';
import { eligibilityOf } from '@/lib/investorEligibility';
import { SeoHead } from '@/components/seo/SeoHead';

type SortKey = keyof Pick<FundPerformance, 'day' | 'week' | 'month' | 'threeMonth' | 'sixMonth' | 'ytd' | 'year'> | 'code';

export function FundsPage() {
  // 24 Eki 2026: SPK yetki kaydı (Faaliyette olmayan kurucular) yüklenince satır etiketleri güncellensin
  const [spkTick, setSpkTick] = useState(0);
  useEffect(() => subscribeSpkRegistry(() => setSpkTick((t) => t + 1)), []);
  const watched = useLiveQuery(() => fundsRepo.list(), []) ?? [];
  const watchedCodes = useMemo(() => new Set(watched.map((f) => f.code)), [watched]);

  // 3 tab: 'tefas' (TEFAS Acik, default) | 'serbest' (Nitelikli yatirimci) | 'watched' (Takipte)
  // localStorage'da kullanici tercihi tutulur.
  const [tab, setTab] = useState<'tefas' | 'serbest' | 'watched'>(() => {
    try {
      const saved = localStorage.getItem('fa.funds.tab');
      if (saved === 'tefas' || saved === 'serbest' || saved === 'watched') return saved;
    } catch { /* */ }
    return 'tefas';
  });
  useEffect(() => {
    try { localStorage.setItem('fa.funds.tab', tab); } catch { /* */ }
  }, [tab]);
  const [toDelete, setToDelete] = useState<FundEntry | null>(null);
  const [search, setSearch] = useState('');
  const [sortKey, setSortKey] = useState<SortKey>('week');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  // 21 Eki 2026: tek seçim → çoklu seçim (MultiSelect); boş dizi = tümü
  const [categoryFilter, setCategoryFilter] = useState<string[]>([]);
  const [brokerFilter, setBrokerFilter] = useState<string[]>([]);
  // 28 Eki 2026: yatırımcı uygunluğu filtresi (SPK 50 milyon TL nitelikli yatırımcı eşiği) — kalıcı tercih
  // 29 Kas 2026: 'tasfiye' — tasfiye halindeki / faaliyeti durdurulan kurucuların fonları genel listelerden ÇIKARILDI,
  // yalnız bu sekmede gösterilir (kullanıcı talebi). 'tasfiye' tercihi kalıcı yapılmaz (sayfa tasfiye listesiyle açılmasın).
  const [eligFilter, setEligFilter] = useState<'all' | 'genel' | 'nitelikli' | 'tasfiye'>(() => {
    try { const v = localStorage.getItem('iq.funds.elig'); return v === 'genel' || v === 'nitelikli' ? v : 'all'; } catch { return 'all'; }
  });
  useEffect(() => { if (eligFilter === 'tasfiye') return; try { localStorage.setItem('iq.funds.elig', eligFilter); } catch { /* noop */ } }, [eligFilter]);
  const showLiquidated = eligFilter === 'tasfiye';
  const PAGE_SIZE = 50;
  const [liveFunds, setLiveFunds] = useState<FundPerformance[] | null>(null);
  const [feedUpdatedAt, setFeedUpdatedAt] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<TefasFeedFetchResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    loadFundsAsPerformanceDetailed()
      .then((r) => {
        if (!alive) return;
        if (r.ok && r.funds && r.feed) {
          setLiveFunds(r.funds);
          setFeedUpdatedAt(r.feed.updatedAt);
          setFeedError(null);
        } else {
          setLiveFunds([]);
          setFeedError(r);
        }
      })
      .finally(() => alive && setLoading(false));
    return () => { alive = false; };
  }, []);

  const feedConfigured = isTefasGithubConfigured();
  const hasLiveData = !!liveFunds && liveFunds.length > 0;

  const universe: FundPerformance[] = useMemo(() => {
    const source = liveFunds ?? [];
    if (tab === 'watched') {
      return watched.map((w) => {
        const live = source.find((m) => m.code === w.code);
        if (live) return live;
        return {
          code: w.code,
          name: w.name,
          category: (w.category as FundCategory) ?? 'Serbest',
          tefas: true,
          day: NaN, week: NaN, month: NaN, threeMonth: NaN, sixMonth: NaN, ytd: NaN, year: NaN,
        } as FundPerformance;
      });
    }
    // 'tefas' tab: tefasOpen=true olanlar (default true varsayilir geriye uyumluluk icin)
    // 'serbest' tab: tefasOpen=false olanlar (Nitelikli yatirimci fonlari)
    // Tasfiye ayrımı: genel listelerde tasfiye fonları yok; 'Tasfiye' sekmesinde yalnız onlar var.
    // (Takipte sekmesi kullanıcının kendi listesidir — tasfiye fonu gizlenmez, kırmızı satırla işaretlenir.)
    const scope = (f: FundPerformance) => isLiquidatedFund(f.name, f.code) === showLiquidated;
    if (tab === 'tefas') {
      return source.filter((f) => f.tefasOpen !== false && scope(f));
    }
    if (tab === 'serbest') {
      return source.filter((f) => f.tefasOpen === false && scope(f));
    }
    return source;
    // spkTick: SPK kaydı yüklenince tasfiye eşleşmesi değişir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, watched, liveFunds, showLiquidated, spkTick]);

  // 3 tab sayaclari — header'da rozet olarak gosterilir.
  const tabCounts = useMemo(() => {
    const source = liveFunds ?? [];
    const active = source.filter((f) => !isLiquidatedFund(f.name, f.code));
    return {
      tefas: active.filter((f) => f.tefasOpen !== false).length,
      serbest: active.filter((f) => f.tefasOpen === false).length,
      watched: watched.length,
      // Tasfiye sayacı: etkin sekmedeki (TEFAS Açık / Kapalı) tasfiye fonları; Takipte'de kullanıcının listesindekiler
      tasfiye: (tab === 'watched' ? watched : source.filter((f) => (tab === 'serbest' ? f.tefasOpen === false : f.tefasOpen !== false)))
        .filter((f) => isLiquidatedFund(f.name, f.code)).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveFunds, watched, tab, spkTick]);

  const availableCategories = useMemo(() => {
    const counts = new Map<string, number>();
    universe.forEach((f) => {
      const c = (f.category ?? '').trim();
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0], 'tr')).map(([name, count]) => ({ name, count }));
  }, [universe]);

  /**
   * Aracı kurum (portfoy yonetim sirketi) cikarma helper'i.
   * Fon adi genelde "TERA PORTFÖY DÖRDÜNCÜ..." formatinda geliyor.
   * "PORTFÖY" veya "PORTFOY" oncesindeki kelimeleri broker olarak alir.
   * Ornekler:
   *   "TERA PORTFÖY DÖRDÜNCÜ HISSE" → "TERA"
   *   "AKTIF PORTFÖY FORTUNA SERBEST" → "AKTIF"
   *   "KUVEYT TÜRK PORTFÖY KATILIM" → "KUVEYT TÜRK"
   *   "ATLAS PORTFÖY SERBEST FON" → "ATLAS"
   */
  function extractBroker(name: string | undefined): string | null {
    if (!name) return null;
    const upper = name.toUpperCase();
    const m = upper.match(/^([A-ZÇĞİÖŞÜ]{2,}(?:\s+[A-ZÇĞİÖŞÜ]{2,})?)\s+PORTF(?:ÖY|OY)/);
    if (!m) return null;
    return m[1].trim();
  }

  const availableBrokers = useMemo(() => {
    const counts = new Map<string, number>();
    universe.forEach((f) => {
      const b = extractBroker(f.name);
      if (b) counts.set(b, (counts.get(b) ?? 0) + 1);
    });
    // Sirali: ALFABETIK (kullanici talebi — TERA/ATLAS aramayi kolaylastirir).
    return Array.from(counts.entries())
      .filter(([, c]) => c >= 2) // en az 2 fonu olan aracilari goster (spam engellemek icin)
      .sort((a, b) => a[0].localeCompare(b[0], 'tr'))
      .map(([name, count]) => ({ name, count }));
  }, [universe]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return universe.filter((f) => {
      if (categoryFilter.length > 0 && !categoryFilter.includes((f.category ?? '').trim())) return false;
      if (eligFilter === 'tasfiye') { if (!isLiquidatedFund(f.name, f.code)) return false; }
      else if (eligFilter !== 'all' && eligibilityOf(f.name, f.category).kind !== eligFilter) return false;
      if (brokerFilter.length > 0) {
        const b = extractBroker(f.name);
        if (!b || !brokerFilter.includes(b)) return false;
      }
      if (q) {
        const blob = `${f.code} ${f.name ?? ''}`.toLowerCase();
        if (!blob.includes(q)) return false;
      }
      return true;
    });
  }, [universe, search, categoryFilter, brokerFilter, eligFilter]);

  const sorted = useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      if (sortKey === 'code') {
        return sortDir === 'asc' ? a.code.localeCompare(b.code) : b.code.localeCompare(a.code);
      }
      const va = (a[sortKey] as number | undefined);
      const vb = (b[sortKey] as number | undefined);
      const aValid = Number.isFinite(va);
      const bValid = Number.isFinite(vb);
      if (!aValid && !bValid) return 0;
      if (!aValid) return 1;
      if (!bValid) return -1;
      return sortDir === 'asc' ? (va as number) - (vb as number) : (vb as number) - (va as number);
    });
    return arr;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);
  const paginated = useMemo(
    () => sorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE),
    [sorted, safePage],
  );
  useEffect(() => { setCurrentPage(1); }, [search, tab, sortKey, sortDir, categoryFilter, brokerFilter]);

  const setSort = (k: SortKey) => {
    if (sortKey === k) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(k);
      setSortDir(k === 'code' ? 'asc' : 'desc');
    }
  };

  const toggleWatch = async (fund: FundPerformance) => {
    if (watchedCodes.has(fund.code)) {
      const existing = watched.find((w) => w.code === fund.code);
      if (existing?.id) await fundsRepo.remove(existing.id);
    } else {
      await fundsRepo.add({ code: fund.code, name: fund.name, category: fund.category });
    }
  };

  return (
    <>
      <SeoHead title="TEFAS Fonları" description="TEFAS yatırım fonları liste/tablo görünümü." path="/funds" />

      {!feedConfigured && (
        <div className="card mb-4 border-warning/40 bg-warning/5 p-5">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="mt-0.5 shrink-0 text-warning" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-warning">Canlı TEFAS verisi yapılandırılmadı</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-300">
                Bu sayfa <strong>yalnızca gerçek TEFAS verisiyle</strong> çalışır.
              </p>
            </div>
          </div>
        </div>
      )}

      {feedConfigured && !loading && !hasLiveData && feedError && (
        <div className="card mb-4 border-danger/40 bg-danger/5 p-4 text-xs text-slate-300">
          <strong className="text-danger">Feed yapılandırıldı ama veri gelmiyor.</strong>
          <dl className="mt-2 grid gap-x-3 gap-y-1.5 text-[11px]" style={{ gridTemplateColumns: 'max-content 1fr' }}>
            <dt className="font-semibold text-slate-400">Hata:</dt>
            <dd className="font-mono text-danger break-all">{feedError.error ?? 'bilinmiyor'}</dd>
            {feedError.status != null && (
              <>
                <dt className="font-semibold text-slate-400">HTTP:</dt>
                <dd className="font-mono">{feedError.status}</dd>
              </>
            )}
          </dl>
        </div>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-lg border border-border bg-bg-soft p-1">
          <button
            className={cn('rounded-md px-3 py-1.5 text-sm transition', tab === 'tefas' ? 'bg-bg-card text-slate-100' : 'text-slate-400 hover:text-slate-200')}
            onClick={() => setTab('tefas')}
            title="TEFAS uzerinden alinabilen fonlar"
          >
            TEFAS Açık ({tabCounts.tefas})
          </button>
          <button
            className={cn('rounded-md px-3 py-1.5 text-sm transition', tab === 'serbest' ? 'bg-bg-card text-danger' : 'text-slate-400 hover:text-slate-200')}
            onClick={() => setTab('serbest')}
            title="Nitelikli yatirimci kosulu — SPK 2026 ocak guncel"
          >
            TEFAS Kapalı ({tabCounts.serbest})
          </button>
          <button
            className={cn('rounded-md px-3 py-1.5 text-sm transition', tab === 'watched' ? 'bg-bg-card text-slate-100' : 'text-slate-400 hover:text-slate-200')}
            onClick={() => setTab('watched')}
          >
            Takipte ({tabCounts.watched})
          </button>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {feedUpdatedAt && (
            <LiveBadge updatedAt={new Date(feedUpdatedAt).getTime()} refreshing={loading} />
          )}
          <div className="relative">
            <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              className="input pl-8 w-56"
              placeholder="Fon kodu veya adı…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* KATEGORİ + ARACI KURUM — çoklu seçim açılır listeler (21 Eki 2026, kullanıcı talebi).
          Aynı kutu içinde VEYA, kutular arası VE. Seçimler çip olarak gösterilir. */}
      {(availableCategories.length > 0 || availableBrokers.length > 0) && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-soft/60 px-3 py-2">
          <MultiSelect
            label="Kategori"
            options={availableCategories.map((c) => ({ value: c.name, label: c.name, count: c.count }))}
            selected={categoryFilter}
            onChange={setCategoryFilter}
            searchFrom={12}
          />
          <MultiSelect
            label="Aracı kurum"
            options={availableBrokers.map((b) => ({ value: b.name, label: b.name, count: b.count }))}
            selected={brokerFilter}
            onChange={setBrokerFilter}
          />
          {/* Yatırımcı uygunluğu: Genel / Nitelikli (serbest, özel, GYF, GSYF) */}
          <div className="inline-flex h-8 items-center rounded-lg border border-border bg-bg-card p-0.5 text-[11px]" role="radiogroup" aria-label="Yatırımcı uygunluğu"
            title="SPK 26 Eki 2026: nitelikli yatırımcı eşiği 50 milyon TL. Serbest/özel fonlar yalnız nitelikli yatırımcıya satılır.">
            {([['all', 'Tüm fonlar'], ['genel', 'Genel yatırımcı'], ['nitelikli', 'Nitelikli'], ['tasfiye', `Tasfiye / Kapalı (${tabCounts.tasfiye})`]] as const).map(([k, l]) => (
              <button key={k} type="button" role="radio" aria-checked={eligFilter === k} onClick={() => { setEligFilter(k); setCurrentPage(1); if (k === 'tasfiye') { setCategoryFilter([]); setBrokerFilter([]); } }}
                title={k === 'tasfiye' ? 'SPK kararıyla tasfiyeye alınan veya alım satıma kapatılan fonlar — genel listelerde gösterilmez' : undefined}
                className={cn('h-7 rounded-md px-2.5 font-medium transition', eligFilter === k ? (k === 'tasfiye' ? 'bg-danger/20 text-danger' : k === 'nitelikli' ? 'bg-warning/20 text-warning' : 'bg-accent/15 text-accent') : 'text-fg-2 hover:text-fg')}>
                {l}
              </button>
            ))}
          </div>
          <span className="text-[11px] text-fg-3">
            {categoryFilter.length === 0 && brokerFilter.length === 0 ? <>Tümü · <span className="font-mono text-fg-2">{universe.length}</span> fon</> : <><span className="font-mono text-fg-2">{filtered.length}</span> fon</>}
          </span>
          {(categoryFilter.length > 0 || brokerFilter.length > 0) && (
            <button type="button" onClick={() => { setCategoryFilter([]); setBrokerFilter([]); }} className="ml-auto text-[11px] text-fg-2 hover:text-fg">Temizle</button>
          )}
          {(categoryFilter.length > 0 || brokerFilter.length > 0) && (
            <div className="flex w-full flex-wrap gap-1">
              {categoryFilter.map((c) => (
                <button key={`c-${c}`} type="button" onClick={() => setCategoryFilter(categoryFilter.filter((x) => x !== c))} className="inline-flex h-6 items-center gap-1 rounded-md border border-accent/40 bg-accent/10 px-2 text-[11px] text-accent">{c} <span>×</span></button>
              ))}
              {brokerFilter.map((b) => (
                <button key={`b-${b}`} type="button" onClick={() => setBrokerFilter(brokerFilter.filter((x) => x !== b))} className="inline-flex h-6 items-center gap-1 rounded-md border border-border bg-bg-card px-2 text-[11px] text-fg-2">{b} <span>×</span></button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tasfiye sekmesi açıklaması */}
      {showLiquidated && (
        <div className="mb-4 rounded-xl border border-danger/40 bg-danger/5 p-3 text-xs text-fg-2">
          <b className="text-danger">Tasfiye edilen ve alım satıma kapatılan fonlar.</b>{' '}
          SPK'nın 2026/61 ve 2026/75 sayılı bültenleriyle tasfiyeye alınan {LIQUIDATED_FUND_COUNT} fon (A1 Capital, Atlas, Bulls, Hedef, Pardus, Pusula, Tera)
          ile A1 Capital, Bulls ve Pardus'un tasfiye dışında kalıp alım satıma kapatılan fonları yalnız bu sekmede listelenir; diğer listelerde gösterilmez.
          Satırdaki rozet durumu gösterir: <b className="text-danger">Tasfiye</b> ya da <b className="text-danger">İşleme kapalı</b>. Getiri sütunları geçmiş veridir.
          Liste {new Date(LIQUIDATED_FUNDS_AS_OF).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' })} itibarıyladır; kesin durum için SPK bültenleri esastır.
        </div>
      )}

      {/* TEFAS Kapalı tab uyari banner */}
      {tab === 'serbest' && (
        <div className="mb-4 rounded-xl border border-danger/40 bg-danger/5 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle size={20} className="mt-0.5 shrink-0 text-danger" />
            <div className="flex-1 text-xs leading-relaxed text-slate-300">
              <h3 className="text-sm font-semibold text-danger">TEFAS'ta İşlem Görmeyen Fonlar</h3>
              <p className="mt-1">
                Bu fonlar <strong>TEFAS üzerinden alınamaz</strong>. Aşağıdaki türler bu kategoriye girer:
              </p>
              <ul className="mt-1.5 ml-4 list-disc text-[11px] text-slate-400 space-y-0.5">
                <li><strong>Serbest fonlar:</strong> SPK nitelikli yatırımcı şartı (en az 10 milyon TL net varlık — SPK 2026 Ocak) — fonun kuruculuk portföy yönetim şirketinden alınır</li>
                <li><strong>Banka özel fonları:</strong> Sadece ilgili bankanın kendi müşterilerine açık (sepet hesap, paylaşımlı hesap vs.)</li>
                <li><strong>Emeklilik (BES), girişim sermayesi, gayrimenkul YF:</strong> Farklı platformlardan alınır</li>
              </ul>
              <p className="mt-2 text-[11px] text-slate-500">
                Listelenen veriler bilgilendirme amaçlıdır — yatırım tavsiyesi değildir.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Takipte tab — 6 ozet kart: Takipteki, Gun, 1Hafta, 1Ay, 3Ay, 1Yil (Hisseler ile ayni) */}
      {tab === 'watched' && sorted.length > 0 && (() => {
        const summarize = (key: 'day' | 'week' | 'month' | 'threeMonth' | 'year') => {
          let pos = 0, neg = 0, sum = 0, count = 0;
          for (const f of sorted) {
            const v = f[key];
            if (!Number.isFinite(v)) continue;
            if (v > 0) pos += 1;
            else if (v < 0) neg += 1;
            sum += v;
            count += 1;
          }
          return { pos, neg, avg: count > 0 ? sum / count : 0, count };
        };
        const day = summarize('day');
        const week = summarize('week');
        const month = summarize('month');
        const three = summarize('threeMonth');
        const year = summarize('year');
        const fmtAvg = (s: { avg: number; count: number }) =>
          s.count === 0 ? '—' : `${s.avg >= 0 ? '+' : ''}${s.avg.toFixed(2)}%`;
        const tone = (s: { avg: number; count: number }) =>
          s.count === 0 ? 'text-slate-500' : s.avg >= 0 ? 'text-success' : 'text-danger';

        return (
          <div className="row-stagger mb-4 grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-6">
            <PremiumCard accent="cyan" hover="lift" density="compact">
              <div className="text-[10px] font-bold uppercase tracking-wider text-accent">Takipteki</div>
              <div className="mt-1 text-xl font-semibold drop-shadow-sm">{sorted.length}</div>
              <div className="text-[10px] text-slate-500">fon</div>
            </PremiumCard>
            {[
              { label: 'Gün %', s: day },
              { label: '1 Hafta', s: week },
              { label: '1 Ay', s: month },
              { label: '3 Ay', s: three },
              { label: '1 Yıl', s: year },
            ].map(({ label, s }) => {
              const acc = s.count === 0 ? 'slate' : s.avg >= 0 ? 'success' : 'danger';
              return (
                <PremiumCard key={label} accent={acc} hover="lift" density="compact">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-accent">{label}</div>
                  <div className={cn('mt-1 text-base font-semibold tabular-nums drop-shadow-sm', tone(s))}>{fmtAvg(s)}</div>
                  <div className="text-[10px] text-slate-500">
                    <span className="text-success">{s.pos}↑</span>
                    <span className="mx-1">/</span>
                    <span className="text-danger">{s.neg}↓</span>
                  </div>
                </PremiumCard>
              );
            })}
          </div>
        );
      })()}

      {loading && sorted.length === 0 ? (
        <TableSkeleton rows={12} cols={8} />
      ) : sorted.length === 0 ? (
        <EmptyState
          icon={<Landmark size={28} />}
          title={!feedConfigured ? 'Veri bekleniyor' : showLiquidated ? 'Tasfiye halinde fon yok' : tab === 'watched' ? 'Takipte fon yok' : 'Eşleşme yok'}
          description={!feedConfigured ? 'TEFAS feed kurulumu tamamlanmalı.' : showLiquidated ? 'Bu sekmede tasfiye halinde ya da faaliyeti durdurulmuş kurucuya ait fon bulunmuyor.' : tab === 'watched' ? 'Üstteki "Tüm Fonlar"a geç, yıldıza basarak fon ekle.' : 'Arama veya kategori filtresini gevşet.'}
        />
      ) : (
        <>
          <div className="mb-3">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={sorted.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          </div>

          <DoubleScrollTable className="rounded-xl border border-border bg-bg-soft">
            <table className="density-table w-full min-w-[860px] text-base">
              <thead className="border-b border-border bg-bg-soft text-[11px] uppercase tracking-widest font-semibold text-slate-400 dark:text-slate-300">
                <tr>
                  <th className="sticky left-0 z-20 bg-bg-soft px-2 py-2.5 text-left">#</th>
                  <SortableHeader label="Kod" sortKey="code" activeKey={sortKey} dir={sortDir} onClick={setSort} align="left" className="sticky left-8 z-20 bg-bg-soft" />
                  <th className="px-2 py-2.5 text-left hidden sm:table-cell">Şemsiye / Kategori</th>
                  <th className="px-2 py-2.5 text-center" title="Risk Seviyesi 1-7 (1=en düşük, 7=en yüksek)">Risk</th>
                  <SortableHeader label="Gün %" sortKey="day" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="1 Hafta %" sortKey="week" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="1 Ay %" sortKey="month" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="3 Ay %" sortKey="threeMonth" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="6 Ay %" sortKey="sixMonth" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="YTD %" sortKey="ytd" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                  <SortableHeader label="1 Yıl %" sortKey="year" activeKey={sortKey} dir={sortDir} onClick={setSort} />
                </tr>
              </thead>
              <tbody>
                {paginated.map((f, i) => (
                  <FundTableRow
                    key={f.code}
                    fund={f}
                    rank={(safePage - 1) * PAGE_SIZE + i + 1}
                    isWatched={watchedCodes.has(f.code)}
                    onToggle={() => toggleWatch(f)}
                  />
                ))}
              </tbody>
            </table>
          </DoubleScrollTable>

          <div className="mt-3">
            <Pagination
              currentPage={safePage}
              totalPages={totalPages}
              totalItems={sorted.length}
              pageSize={PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          </div>
        </>
      )}

      {feedUpdatedAt && hasLiveData && (
        <p className="mt-3 text-[11px] text-slate-500">
          Toplam {sorted.length} fon. Veri güncelleme: {formatRelative(feedUpdatedAt)}.
        </p>
      )}

      <ConfirmDialog
        open={!!toDelete}
        title="Fonu listeden çıkar?"
        message={`"${toDelete?.code}" fonu takipten çıkarılacak.`}
        destructive
        confirmText="Çıkar"
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (toDelete?.id) await fundsRepo.remove(toDelete.id);
          setToDelete(null);
        }}
      />
    </>
  );
}

interface SortableHeaderProps {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey;
  dir: 'asc' | 'desc';
  onClick: (k: SortKey) => void;
  align?: 'left' | 'right';
  className?: string;
}

function SortableHeader({ label, sortKey, activeKey, dir, onClick, align = 'right', className }: SortableHeaderProps) {
  const active = activeKey === sortKey;
  return (
    <th
      className={cn(
        'cursor-pointer select-none whitespace-nowrap px-2 py-2.5 transition hover:text-slate-200',
        align === 'right' ? 'text-right' : 'text-left',
        active && 'text-accent',
        className,
      )}
      onClick={() => onClick(sortKey)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active ? <span className="text-[9px]">{dir === 'asc' ? '▲' : '▼'}</span> : <ArrowUpDown size={10} className="opacity-30" />}
      </span>
    </th>
  );
}

interface FundTableRowProps {
  fund: FundPerformance;
  rank: number;
  isWatched: boolean;
  onToggle: () => void;
}

function FundTableRow({ fund, rank, isWatched, onToggle }: FundTableRowProps) {
  const liq = liquidationOf(fund.name, fund.code);
  return (
    <tr className={cn('border-b border-border/60 transition hover:bg-bg-card', liq && 'bg-danger/[0.07] hover:bg-danger/10')} title={liq ? `${liq.status} — ${liq.manager}` : undefined}>
      <td className="sticky left-0 z-10 bg-bg-soft px-2 py-2 text-[11px] text-slate-500 tabular-nums">{rank}</td>
      <td className="sticky left-8 z-10 bg-bg-soft px-2 py-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onToggle(); }}
            className={cn('shrink-0 transition', isWatched ? 'text-warning' : 'text-slate-600 hover:text-warning')}
            title={isWatched ? 'Takipten çıkar' : 'Takibe al'}
          >
            <Star size={12} fill={isWatched ? 'currentColor' : 'none'} />
          </button>
          <Link to={`/fund/${fund.code}`} className="font-mono text-sm font-bold text-slate-900 dark:text-slate-100 hover:text-accent">
            {fund.code}
          </Link>
        </div>
      </td>
      <td className="hidden sm:table-cell px-2 py-2.5">
        <div className="flex items-center gap-1.5">
          {fund.category && (
            <span className="rounded border border-border bg-bg-card px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-300 whitespace-nowrap">{fund.category}</span>
          )}
          <EligibilityBadge name={fund.name} category={fund.category} />
          <span className="truncate text-[13px] font-medium text-slate-700 dark:text-slate-200 max-w-[200px]">{fund.name}</span>
          {liq && (
            <span className="shrink-0 rounded border border-danger/50 bg-danger/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-danger" title={`${liq.status} — ${liq.manager} · Kaynak: ${liq.source}`}>
              {liq.status}
            </span>
          )}
        </div>
      </td>
      <td className="px-2 py-2 text-center">
        <RiskBadge value={fund.riskValue} category={fund.category} name={fund.name} />
      </td>
      <PerfCell value={fund.day} />
      <PerfCell value={fund.week} />
      <PerfCell value={fund.month} />
      <PerfCell value={fund.threeMonth} />
      <PerfCell value={fund.sixMonth} />
      <PerfCell value={fund.ytd} />
      <PerfCell value={fund.year} />
    </tr>
  );
}

function PerfCell({ value }: { value: number | undefined }) {
  if (value == null || !Number.isFinite(value)) {
    return <td className="px-2 py-2.5 text-right font-mono text-sm tabular-nums text-slate-500 dark:text-slate-500 whitespace-nowrap">—</td>;
  }
  const tone = value >= 0 ? 'text-success' : 'text-danger';
  return (
    <td className={cn('px-2 py-2.5 text-right font-mono text-sm font-semibold tabular-nums whitespace-nowrap', tone)}>
      {value >= 0 ? '+' : ''}{value.toFixed(2)}%
    </td>
  );
}

/**
 * RiskBadge — Fon risk seviyesi (1-7 skala).
 * SPK zorunlu: her TEFAS fonu 1 (en dusuk / para piyasasi gibi) ile 7 (en yuksek /
 * kaldiracli serbest fon) arasinda bir risk degeri bildirir. Renk kodu:
 *   1-2 yesil (dusuk)  |  3-4 sari (orta)  |  5-7 kirmizi (yuksek)
 */
function RiskBadge({ value, category, name }: { value: number | undefined; category?: string; name?: string }) {
  // 22 Eki 2026: resmî TEFAS değeri yoksa kategori tahmini — soluk ve "~" ile, tooltip'te açıkça
  const r = resolveFundRisk(value, category, name);
  const v = r.value;
  const tone = r.estimated
    ? 'bg-bg-card text-fg-3 ring-border'
    : v <= 2 ? 'bg-success/15 text-success ring-success/30'
    : v <= 4 ? 'bg-warning/15 text-warning ring-warning/30'
    : 'bg-danger/15 text-danger ring-danger/30';
  return (
    <span
      title={r.estimated ? `${r.label} (${v}/7) — kategoriye göre TAHMİNİ; TEFAS resmî değeri yüklenince güncellenir` : `${r.label} (${v}/7) — TEFAS resmî risk değeri`}
      className={cn(
        'inline-flex items-center justify-center min-w-[36px] rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ring-1',
        tone,
      )}
    >
      {r.estimated ? '~' : ''}{v}/7
    </span>
  );
}
