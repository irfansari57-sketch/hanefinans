import { useParams, useNavigate, Link } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft, Landmark, ExternalLink, BarChart3, StickyNote, Trash2, AlertCircle, Radio, TrendingUp,
 Lock } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { EmptyState } from '@/components/ui/EmptyState';
import { NoteButton } from '@/components/domain/NoteButton';
import { AlertButton } from '@/components/domain/AlertButton';
import { ShareButton } from '@/components/ui/ShareButton';
import { MiniAreaChart } from '@/components/domain/PanelStyleChart';
import { fundsRepo, notesRepo, activityRepo } from '@/data/repositories';
import type { FundEntry } from '@/data/db';
import { formatDateTR, formatRelative } from '@/lib/date';
import { useIsMobile } from '@/hooks/useIsMobile';
import { X } from 'lucide-react';
import { useEffect, useState, useMemo } from 'react';
import { fetchTefasFund, isTefasWorkerConfigured, type TefasFundDetail } from '@/data/api/tefasWorker';
import { fetchTefasFundByCode, isTefasGithubConfigured, computeTefasOpenClient, type TefasFundData } from '@/data/api/tefasGithub';
import { readRiskProfile, evaluateFundSuitability, type SuitabilityLevel } from '@/lib/riskProfile';
import { CheckCircle2, AlertTriangle, XCircle, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import { resolveFundRisk } from '@/lib/fundRisk';
import { liquidationOf, subscribeSpkRegistry } from '@/data/liquidatedManagers';
import { FundClusterBubbleChart, FundStripBubbleChart } from './FundClusterBubbleChart';
import { EligibilityBadge } from '@/components/domain/EligibilityBadge';
import { eligibilityOf, QUALIFIED_RULE_NOTE } from '@/lib/investorEligibility';
import { MiniMarkdown } from '@/lib/miniMarkdown';
import { FundComparisonChart } from '@/components/domain/FundComparisonChart';

export function FundDetailPage() {
  const { code = '' } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const fundCode = code.toUpperCase();
  const [, setSpkTick] = useState(0);
  useEffect(() => subscribeSpkRegistry(() => setSpkTick((t) => t + 1)), []); // SPK yetki kaydı → tasfiye/iptal uyarısı

  const watchedFund = useLiveQuery(async () => {
    const list = await fundsRepo.list();
    return list.find((f) => f.code === fundCode) ?? null;
  }, [fundCode]);

  const [liveData, setLiveData] = useState<TefasFundDetail | null>(null);
  const [githubData, setGithubData] = useState<TefasFundData | null>(null);
  const [liveLoading, setLiveLoading] = useState(false);
  // Portföy Ağı tab için /api/funds/{code}/distribution verisi.
  // 21 Eki 2026: kaynak kendi TEFAS feed'imiz (varlık sınıfı dağılımı: `allocation`).
  // Hisse-bazli `items` (KAP aylık rapor) için kaynak geçici olarak yok -> boş dizi,
  // `itemsAvailable: false`. Şema eski FVT sürümüyle geriye uyumlu.
  interface DistributionItem {
    kod: string; ad: string; sektor: string;
    agirlik: number; eskiAgirlik: number; fark: number;
    etf: boolean; yabanci: boolean;
  }
  interface DistributionPayload {
    ok: boolean;
    aciklamaTarihi: string | null;
    oncekiAy: number | null; oncekiYil: number | null;
    itemCount: number;
    items: DistributionItem[];
    sektorler: Array<{ ad: string; pct: number }>;
    /** Yeni alanlar (TEFAS feed sürümü); eski yanıtlarda bulunmayabilir. */
    itemsAvailable?: boolean;
    note?: string | null;
    allocationAvailable?: boolean;
    allocation?: Array<{ label: string; pct: number }> | null;
    navDate?: string | null;
    /** 24 Eki 2026: KAP aylık rapor dönemi ("2026-09") ve önceki dönem */
    period?: string | null;
    previousPeriod?: string | null;
    kapSource?: string | null;
    coverage?: number | null;
  }
  const [distribution, setDistribution] = useState<DistributionPayload | null>(null);
  const [distributionLoading, setDistributionLoading] = useState(false);
  // 23 Eki 2026 (E+I): seçili balon → yan panel (masaüstü sağ / mobil alt tabaka)
  const [selectedBubble, setSelectedBubble] = useState<string | null>(null);
  const isMobile = useIsMobile();
  // Tab yapisi — A+B hibrit (kullanici talebi 12 Eyl 2026):
  // Ozet (kapsamli) + Portfoy Agi (network diagram bize ozgu) + Getiri + Bilgi
  type FundTab = 'ozet' | 'agi' | 'getiri' | 'bilgi';
  const [activeTab, setActiveTab] = useState<FundTab>('ozet');

  // Watchlist'te değilse canlı feed'den sentetik bir entry üret —
  // detay sayfası yine de açılsın (yükleniyor ekranında takılmasın)
  const fund = useMemo<FundEntry | null | undefined>(() => {
    if (watchedFund === undefined) return undefined; // hala yükleniyor
    if (watchedFund) return watchedFund;
    if (githubData) {
      return {
        code: githubData.code,
        name: githubData.name,
        category: githubData.category,
        addedAt: Date.now(),
      } as FundEntry;
    }
    if (liveLoading) return undefined; // feed yüklenirken bekle
    if (!isTefasGithubConfigured() && !isTefasWorkerConfigured()) return null;
    // Feed konfigüre ama bu fon yok
    return null;
  }, [watchedFund, githubData, liveLoading]);

  const notes = useLiveQuery(() => notesRepo.bySymbol(fundCode), [fundCode]) ?? [];

  useEffect(() => {
    activityRepo.log({ type: 'page-view', symbol: fundCode, detail: `/fund/${fundCode}` }).catch(() => {});
    if (!fundCode) return;
    setLiveLoading(true);
    // 3-adim fetch chain:
    //   1. GitHub tefas.json feed (regular yatirim fonlari)
    //   2. TEFAS Cloudflare Worker (opsiyonel canli)
    //   3. /api/befas/live — BES fonlari icin FVT proxy (325+ BES fonu, tam veri)
    (async () => {
      try {
        if (isTefasGithubConfigured()) {
          const g = await fetchTefasFundByCode(fundCode);
          if (g) {
            setGithubData(g);
            return;
          }
        }
        if (isTefasWorkerConfigured()) {
          const w = await fetchTefasFund(fundCode);
          if (w?.nav) {
            setLiveData(w);
            return;
          }
        }
        // BES fallback: /api/befas/live'dan bu fonu ara
        try {
          const r = await fetch(`/api/befas/live?t=${Date.now()}`);
          if (r.ok) {
            const j = await r.json() as { ok: boolean; funds: Array<{
              code: string; name: string; besKategori: string; founder: string;
              nav: number | null; navDate: string;
              returns: Record<string, number | null>;
              risk?: Record<string, number | null>;
              size?: Record<string, number | null>;
              fees?: Record<string, number | null>;
              meta?: Record<string, string | null>;
              description?: string;
            }> };
            const match = j.ok && j.funds?.find((f) => f.code === fundCode);
            if (match) {
              // BES fonu icin TefasFundData'ya mapleyip goster
              const mapped: TefasFundData = {
                code: match.code,
                name: match.name,
                category: 'Emeklilik',
                tefasOpen: false,
                befasOpen: true,
                founder: match.founder,
                nav: match.nav ?? 0,
                date: match.navDate ?? new Date().toISOString().slice(0, 10),
                marketCap: match.size?.totalValue ?? undefined,
                investorCount: match.size?.investorCount ?? undefined,
                returns: {
                  '1d':  match.returns['1d']  ?? null,
                  '1w':  match.returns['1w']  ?? null,
                  '1m':  match.returns['1m']  ?? null,
                  '3m':  match.returns['3m']  ?? null,
                  '6m':  match.returns['6m']  ?? null,
                  ytd:   match.returns.ytd    ?? null,
                  '1y':  match.returns['1y']  ?? null,
                },
                history: [],
                isin: match.meta?.isin ?? undefined,
                riskValue: match.risk?.value ?? undefined,
                managementFeeYearly: match.fees?.managementFee ?? undefined,
                publicOfferDate: match.meta?.establishedDate ?? undefined,
              };
              setGithubData(mapped);
            }
          }
        } catch (e) {
          console.warn('[fund-detail] /api/befas/live fail:', e);
        }
      } finally {
        setLiveLoading(false);
      }
    })();
  }, [fundCode]);

  // Portföy Ağı tab için /api/funds/:code/distribution (1h edge cache).
  // items dolu -> bubble chart + hisse tablosu; items boş -> varlık sınıfı donut'u
  // (yanıttaki `allocation`, yoksa githubData/liveData allocation) + dürüst not.
  useEffect(() => {
    if (!fundCode) return;
    let cancelled = false;
    setDistribution(null);
    setDistributionLoading(true);
    (async () => {
      try {
        const r = await fetch(`/api/funds/${encodeURIComponent(fundCode)}/distribution`, {
          headers: { Accept: 'application/json' },
        });
        if (!r.ok) return; // 404/503 -> donut fallback (githubData/liveData allocation)
        const ct = r.headers.get('content-type') ?? '';
        if (!ct.includes('json')) return; // CF hata sayfası (HTML) -> JSON.parse'a girme
        const j = (await r.json()) as DistributionPayload;
        if (cancelled) return;
        if (j && j.ok) {
          setDistribution({
            ...j,
            items: Array.isArray(j.items) ? j.items : [],
            sektorler: Array.isArray(j.sektorler) ? j.sektorler : [],
            itemCount: typeof j.itemCount === 'number' ? j.itemCount : (j.items?.length ?? 0),
          });
        }
      } catch {
        /* kaynak yok / ağ hatası - silent, Portföy Ağı donut'u korur */
      } finally {
        if (!cancelled) setDistributionLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [fundCode]);

  const tefasUrl = `https://www.tefas.gov.tr/FonAnaliz.aspx?FonKod=${encodeURIComponent(fundCode)}`;
  const tefasComp = `https://www.tefas.gov.tr/FonKarsilastirma.aspx?FonKod=${encodeURIComponent(fundCode)}`;
  // Fintables link geri getirildi (kullanici talebi 12 Eyl 2026):
  // detayli portfoy analizi + risk skoru icin external kaynak, TEFAS'a bir alternatif.
  const fintablesUrl = `https://fintables.com/fonlar/${fundCode}`;
  // BEFAS URLleri — BES (Emeklilik) fonlari icin. TEFAS'in emeklilik karsiligi.
  // EGM (Emeklilik Gozetim Merkezi) fonperformans.egm.org.tr fon detay sayfasini host eder.
  const befasUrl = `https://fonperformans.egm.org.tr/#/fonperformans/${encodeURIComponent(fundCode)}`;
  const befasHomeUrl = 'https://www.takasbank.com.tr/tr/urun-ve-hizmetler/faaliyet-alanlarimiz/bireysel-emeklilik-fon-alim-satim-platformu-befas';
  // BES tespiti — SIKI kaynak: backend befasOpen === true VEYA category === 'Emeklilik'.
  // Isim substring "EMEKLİLİK" YAPILMAZ — Serbest kategorideki hayat sigortasi
  // urunleri (ornek: IMH = "IS PORTFOY ANADOLU HAYAT EMEKLILIK SERBEST") BEFAS
  // urunu degildir, TEFAS'ta ayri bir kategoridir.
  const isBesFund = (() => {
    if (githubData?.befasOpen === true) return true;
    const cat = (githubData?.category ?? fund?.category ?? '').toString();
    return cat === 'Emeklilik';
  })();

  if (fund === undefined) {
    return <div className="p-6 text-center text-sm text-slate-500">Yükleniyor…</div>;
  }

  if (fund === null || !fund) {
    return (
      <>
        <button onClick={() => navigate(-1)} className="btn-ghost mb-3">
          <ArrowLeft size={14} /> Geri
        </button>
        <EmptyState
          icon={<AlertCircle size={28} />}
          title="Fon bulunamadı"
          description={`"${fundCode}" listende yok. Fonlar sayfasından ekleyebilirsin.`}
          action={
            <Link to="/funds" className="btn-primary">
              <Landmark size={16} /> Fonlara git
            </Link>
          }
        />
      </>
    );
  }

  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <button onClick={() => navigate(-1)} className="btn-ghost">
          <ArrowLeft size={14} /> Geri
        </button>
        <div className="flex items-center gap-1">
          <AlertButton
            fund={{
              code: fundCode,
              name: githubData?.name ?? fund?.name,
              nav: githubData?.nav ?? liveData?.nav ?? 0,
            }}
          />
          <NoteButton symbol={fundCode} hint={`${fundCode} fonu için not`} />
          <ShareButton
            title={`${fundCode} — ${githubData?.name ?? fund?.name ?? 'Fon'} | InvestliQ`}
            text={`${fundCode} fon detayı: NAV, performans, portföy dağılımı`}
          />
        </div>
      </div>

      {/* Hero */}
      <div className="card relative mb-4 overflow-hidden p-6">
        <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-warning/10 blur-3xl" />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="grid h-10 w-10 place-items-center rounded-lg bg-warning/15 text-warning">
                <Landmark size={20} />
              </span>
              <h1 className="font-mono text-3xl font-bold tracking-tight text-slate-100">{fundCode}</h1>
              {fund.category && (
                <span className="rounded-md border border-border bg-bg-soft px-2 py-0.5 text-xs text-slate-300">
                  {fund.category}
                </span>
              )}
              {/* 28 Eki 2026: yatırımcı uygunluğu — SPK 50 milyon TL nitelikli yatırımcı eşiği */}
              {!isBesFund && <EligibilityBadge name={githubData?.name ?? fund.name} category={fund.category} size="md" showGenel />}
              {(() => {
                // BES fonlari: BEFAS acik/kapali rozeti (TEFAS'in emeklilik karsiligi)
                if (isBesFund) {
                  const befasOpen = githubData?.befasOpen;
                  if (befasOpen === true) {
                    return (
                      <span
                        className="rounded-md border border-success/40 bg-success/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-success"
                        title="Bu fon BEFAS (Bireysel Emeklilik Fon Alim Satim Platformu) uzerinden islem gorur."
                      >
                        BEFAS'ta İşlem Görüyor
                      </span>
                    );
                  }
                  if (befasOpen === false) {
                    return (
                      <span
                        className="rounded-md border border-danger/40 bg-danger/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-danger"
                        title="Bu fon BEFAS'ta islem gormez. Sadece kurucu emeklilik sirketinin kendi kanallari uzerinden alinabilir."
                      >
                        BEFAS'ta Kapalı
                      </span>
                    );
                  }
                  return null;
                }
                // TEFAS Kapali rozet: backend tefasOpen false VEYA client heuristic false
                const cat = githubData?.category ?? fund.category ?? '';
                const name = githubData?.name ?? fund.name ?? '';
                const backendOpen = githubData?.tefasOpen;
                const clientOpen = computeTefasOpenClient(cat, name);
                const isClosed = backendOpen === false || clientOpen === false;
                if (!isClosed) return null;
                return (
                  <span
                    className="rounded-md border border-danger/40 bg-danger/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-danger"
                    title="Bu fon TEFAS'ta islem gormez. SPK nitelikli yatirimci kosulu (10M TL+ net varlik) veya banka ozel fon olabilir. Fon kuruculusunun kendi platformundan veya yetkili araci kurumdan alinir."
                  >
                    TEFAS'ta Kapali
                  </span>
                );
              })()}
            </div>
            {fund.name && <p className="mt-2 text-base text-slate-300">{fund.name}</p>}
            <p className="mt-1 text-[11px] text-slate-500">
              Eklendi {formatDateTR(new Date(fund.addedAt).toISOString())}
            </p>
          </div>
          <div className="text-right">
            <a
              href={isBesFund ? befasUrl : tefasUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary"
            >
              <ExternalLink size={14} /> {isBesFund ? "BEFAS'ta canlı veri" : "TEFAS'ta canlı veri"}
            </a>
          </div>
        </div>
      </div>

      {/* Risk Profili Uygunluk Rozeti — kullanici risk profili kaydetmisse */}
      {(() => {
        const saved = readRiskProfile();
        if (!saved) return null;
        const cat = githubData?.category ?? fund.category ?? '';
        const name = githubData?.name ?? fund.name ?? fundCode;
        const open = (githubData?.tefasOpen !== undefined)
          ? githubData.tefasOpen
          : (computeTefasOpenClient(cat, name) ?? undefined);
        const s = evaluateFundSuitability(cat, name, open, saved.profile);
        const styles: Record<SuitabilityLevel, { bg: string; border: string; text: string; Icon: typeof Info }> = {
          good:     { bg: 'bg-success/10',  border: 'border-success/40',  text: 'text-success',  Icon: CheckCircle2 },
          caution:  { bg: 'bg-warning/10',  border: 'border-warning/40',  text: 'text-warning',  Icon: AlertTriangle },
          mismatch: { bg: 'bg-orange-500/10', border: 'border-orange-500/40', text: 'text-orange-300', Icon: AlertTriangle },
          blocked:  { bg: 'bg-danger/10',   border: 'border-danger/40',   text: 'text-danger',   Icon: XCircle },
        };
        const cfg = styles[s.level];
        const labels: Record<SuitabilityLevel, string> = {
          good: 'Profilinize Uygun',
          caution: 'Profil Dışı — Çeşitlilik için olabilir',
          mismatch: 'Katılım İlkenizle Uyumsuz Olabilir',
          blocked: 'Şu Anda Alamazsınız',
        };
        return (
          <div className={cn('mb-4 flex items-start gap-3 rounded-lg border p-3', cfg.bg, cfg.border)}>
            <cfg.Icon size={20} className={cn('shrink-0 mt-0.5', cfg.text)} />
            <div className="flex-1 text-xs">
              <div className={cn('font-bold text-sm', cfg.text)}>{labels[s.level]}</div>
              <div className="mt-0.5 text-slate-300 leading-relaxed">{s.message}</div>
              <Link to="/risk-profili" className="mt-1 inline-block text-[11px] underline text-slate-400 hover:text-slate-200">
                Risk profilim ({saved.profile.label})
              </Link>
            </div>
          </div>
        );
      })()}

      {/* 28 Eki 2026: Nitelikli yatırımcı uyarısı (serbest/özel/GYF/GSYF) */}
      {!isBesFund && eligibilityOf(githubData?.name ?? fund.name, fund.category).kind === 'nitelikli' && (
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-warning/40 bg-warning/[0.07] p-3 text-[12px]">
          <Lock size={16} className="mt-0.5 shrink-0 text-warning" />
          <div>
            <div className="font-semibold uppercase tracking-wide text-warning">Yalnız nitelikli yatırımcı</div>
            <p className="mt-0.5 text-fg-2">
              {eligibilityOf(githubData?.name ?? fund.name, fund.category).reason}. {QUALIFIED_RULE_NOTE} Nitelikli yatırımcı tespiti aracı kurumunuz tarafından yapılır; bu sayfa yatırım tavsiyesi değildir.
            </p>
          </div>
        </div>
      )}
      {/* 24 Eki 2026: Tasfiye uyarısı — kurucu SPK tasfiye kapsamındaysa fon TEFAS'ta işlem görmez */}
      {(() => {
        const liq = liquidationOf(githubData?.name ?? fund.name, fund.code);
        if (!liq) return null;
        return (
          <div className="mb-4 flex items-start gap-3 rounded-xl border border-danger/50 bg-danger/10 p-3 text-[12px]">
            <AlertCircle size={16} className="mt-0.5 shrink-0 text-danger" />
            <div>
              <div className="font-semibold uppercase tracking-wide text-danger">{liq.status === 'Tasfiye' ? 'Tasfiye halinde' : liq.status === 'İşleme kapalı' ? 'Alım satıma kapalı' : `Kurucu yetkisi: ${liq.status}`}</div>
              <p className="mt-0.5 text-fg-2">
                {liq.manager === 'TASFİYE'
                  ? 'Bu fon TEFAS kayıtlarında tasfiye sürecinde görünüyor.'
                  : liq.status === 'Tasfiye'
                    ? `Bu fon SPK kararıyla tasfiyeye alındı (kurucu: ${liq.manager}${liq.since ? `, ${liq.since}` : ''}).`
                    : liq.status === 'İşleme kapalı'
                      ? `Kurucu ${liq.manager} fonları SPK kararıyla alım satıma kapatıldı; bu fon tasfiye listesinde değil, kurucunun tasfiyedeki fonlarının tasfiyesi tamamlanınca yeniden işleme açılabilir.`
                    : `Kurucu ${liq.manager} için SPK yetki belgesi durumu "${liq.status}"${liq.since ? ` (${liq.since})` : ''}.`}
                {' '}Fon TEFAS'ta işlem görmüyor olabilir; gösterilen NAV ve getiriler bilgi amaçlıdır. Pay sahipleri için süreç SPK ve kurucu duyurularıyla yürütülür.
              </p>
              <div className="mt-1 text-[10px] text-fg-3">Kaynak: {liq.source}</div>
            </div>
          </div>
        );
      })()}
      {/* Tab strip — Ozet / Getiri Detayi / Portfoy Dagilimi / Bilgi */}
      <div className="mb-4 -mx-4 sm:mx-0">
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-4 sm:px-0 pb-1.5">
          {([
            { k: 'ozet',    label: 'Özet',           icon: '📊' },
            { k: 'agi',     label: 'Portföy Ağı',    icon: '🕸️' },
            { k: 'getiri',  label: 'Getiri Detayı',  icon: '📈' },
            { k: 'bilgi',   label: 'Bilgiler',       icon: 'ℹ️' },
          ] as Array<{ k: FundTab; label: string; icon: string }>).map((t) => {
            const isActive = activeTab === t.k;
            return (
              <button
                key={t.k}
                type="button"
                onClick={() => setActiveTab(t.k)}
                className={cn(
                  'shrink-0 rounded-lg border px-3 py-1.5 text-xs font-semibold transition',
                  isActive
                    ? 'border-accent/50 bg-accent/15 text-accent'
                    : 'border-border bg-bg-card/50 text-slate-300 hover:border-accent/30',
                )}
              >
                <span className="mr-1.5">{t.icon}</span>{t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* OZET TAB — Kapsamli dashboard (kompakt, tek ekran).
          Yapı: NAV + 6 period + Skor tek satir | Chart (sol) + Yandaki karlar (sag) | Getiri tablosu alt */}
      {activeTab === 'ozet' && githubData ? (
        <>
        {/* Ust seride: NAV big + 6 periyot + InvestliQ Skor kucuk chip */}
        <div className="mb-3 card p-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* NAV */}
            <div>
              <div className="text-[9px] uppercase tracking-wider text-slate-500 leading-none">NAV</div>
              <div className="mt-0.5 text-lg font-bold tabular-nums text-slate-100">
                {githubData.nav.toLocaleString('tr-TR', { maximumFractionDigits: 4 })}₺
              </div>
              <div className="text-[9px] text-slate-500">{githubData.date}</div>
            </div>
            <div className="h-8 w-px bg-border" />
            {/* Period returns compact */}
            <div className="flex flex-1 flex-wrap items-center gap-1.5">
              {[
                { k: '1w', l: '1 HAFTA' },
                { k: '1m', l: '1 AY' },
                { k: '3m', l: '3 AY' },
                { k: '6m', l: '6 AY' },
                { k: 'ytd', l: 'YTD' },
                { k: '1y', l: '1 YIL' },
              ].map(({ k, l }) => {
                const v = (githubData.returns as Record<string, number | null>)[k];
                const t = v == null ? 'text-slate-600' : v >= 0 ? 'text-success' : 'text-danger';
                return (
                  <div key={k} className="rounded border border-border bg-bg-soft/50 px-2 py-1 min-w-[70px]">
                    <div className="text-[8px] uppercase tracking-wider text-slate-500 leading-none">{l}</div>
                    <div className={cn('mt-0.5 text-xs font-semibold tabular-nums', t)}>
                      {v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* InvestliQ Skor kompakt chip */}
            {(() => {
              const ret1y = githubData.returns['1y'] ?? 0;
              const size = githubData.marketCap ? Math.min(30, Math.log10(githubData.marketCap / 1_000_000) * 10) : 5;
              const investors = githubData.investorCount ? Math.min(20, Math.log10(githubData.investorCount) * 5) : 5;
              const returnPart = Math.max(0, Math.min(35, ret1y / 3));
              const cat = (githubData.category ?? '').toLowerCase();
              const riskPenalty = cat.includes('serbest') || cat.includes('hisse') ? 5 : 0;
              const iqScore = Math.max(0, Math.min(100, Math.round(returnPart + size + investors + 15 - riskPenalty)));
              const iqTone = iqScore >= 70 ? 'text-success border-success/40 bg-success/10'
                : iqScore >= 40 ? 'text-warning border-warning/40 bg-warning/10'
                : 'text-danger border-danger/40 bg-danger/10';
              return (
                <div className={cn('rounded border px-2.5 py-1', iqTone)}>
                  <div className="text-[8px] uppercase tracking-wider leading-none opacity-80">InvestliQ Skor</div>
                  <div className="mt-0.5 flex items-baseline gap-1">
                    <span className="text-base font-bold tabular-nums">{iqScore}</span>
                    <span className="text-[9px] opacity-70">/100</span>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        {/* Orta grid: Chart (sol) + Yandaki kartlar (sag) */}
        <div className="mb-3 grid gap-3 lg:grid-cols-3">
          {/* Chart */}
          <div className="card p-3 lg:col-span-2">
            <FundPerformanceChart fund={githubData} isBes={isBesFund} />
          </div>
          {/* Sag column: Meta bilgi kartlari
              (Varlık Dağılımı mini kart kaldirildi — Portföy Ağı tab'inda detayli radial
              bubble + hisse-bazli tablo zaten var, burada placeholder'a gerek yok.) */}
          <div className="space-y-3">
            {/* Kategori + Yönetim + Stopaj */}
            <div className="card p-3 space-y-2 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Kategori</span>
                <span className="font-semibold text-slate-200">{githubData.category || '—'}</span>
              </div>
              {/* Risk seviyesi — TEFAS resmî değeri varsa o, yoksa kategori tahmini (açıkça işaretli) */}
              {(() => {
                const r = resolveFundRisk(githubData.riskValue, githubData.category, githubData.name);
                const riskTone = r.estimated ? 'text-slate-400' : r.value <= 2 ? 'text-success' : r.value <= 4 ? 'text-warning' : r.value <= 5 ? 'text-orange-300' : 'text-danger';
                return (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Risk Seviyesi</span>
                    <span className={cn('font-semibold tabular-nums', riskTone)} title={r.estimated ? 'Kategoriye göre tahmin — TEFAS resmî değeri yüklenince güncellenir' : 'TEFAS resmî Fon Risk Değeri'}>
                      {r.estimated ? '~' : ''}{r.value}/7 · {r.label}{r.estimated ? ' (tahmini)' : ''}
                    </span>
                  </div>
                );
              })()}
              {githubData.marketCap && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Fon Büyüklüğü</span>
                  <span className="font-semibold tabular-nums text-slate-200">
                    {(githubData.marketCap / 1_000_000).toLocaleString('tr-TR', { maximumFractionDigits: 1 })}M ₺
                  </span>
                </div>
              )}
              {githubData.investorCount && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Yatırımcı</span>
                  <span className="font-semibold tabular-nums text-slate-200">
                    {githubData.investorCount.toLocaleString('tr-TR')}
                  </span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Stopaj</span>
                <span className="font-semibold text-slate-200">%17.5</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">{isBesFund ? 'BEFAS' : 'TEFAS'}</span>
                {(() => {
                  if (isBesFund) {
                    const bo = githubData.befasOpen;
                    if (bo === true) return <span className="font-semibold text-success">✓ Açık</span>;
                    if (bo === false) return <span className="font-semibold text-danger">✗ Kapalı</span>;
                    return <span className="font-semibold text-slate-400">—</span>;
                  }
                  const backendOpen = githubData.tefasOpen;
                  const clientOpen = computeTefasOpenClient(githubData.category ?? '', githubData.name ?? '');
                  const isOpen = backendOpen !== false && clientOpen !== false;
                  return isOpen
                    ? <span className="font-semibold text-success">✓ Açık</span>
                    : <span className="font-semibold text-danger">✗ Kapalı</span>;
                })()}
              </div>
              {/* 28 Eki 2026: Yatırımcı uygunluğu satırı (SPK 50 mn TL nitelikli yatırımcı eşiği) */}
              {!isBesFund && (
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Yatırımcı</span>
                  <EligibilityBadge name={githubData.name ?? fund.name} category={githubData.category ?? fund.category} showGenel />
                </div>
              )}
              {/* Katılım endeksi uygunluğu — kategori/isim ile hızlı kontrol */}
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Katılım Endeksi</span>
                {(() => {
                  const catName = `${githubData.category ?? ''} ${githubData.name ?? ''}`.toLowerCase();
                  const isKatilim = catName.includes('katılım') || catName.includes('katilim');
                  return isKatilim
                    ? <span className="font-semibold text-success">✓ Uyumlu</span>
                    : <span className="font-semibold text-slate-400">— Uyumsuz</span>;
                })()}
              </div>
              {/* Risk profil uygunlugu — kullanici risk profili kaydetmisse */}
              {(() => {
                const saved = readRiskProfile();
                if (!saved) {
                  return (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Profil Uyumu</span>
                      <Link to="/risk-profili" className="text-[10px] text-accent hover:underline">Profil oluştur →</Link>
                    </div>
                  );
                }
                const cat = githubData.category ?? '';
                const name = githubData.name ?? githubData.code;
                const open = githubData.tefasOpen ?? computeTefasOpenClient(cat, name) ?? undefined;
                const s = evaluateFundSuitability(cat, name, open, saved.profile);
                const cfg: Record<SuitabilityLevel, { text: string; label: string }> = {
                  good:     { text: 'text-success',  label: '✓ Uygun' },
                  caution:  { text: 'text-warning',  label: '△ Dikkat' },
                  mismatch: { text: 'text-orange-300', label: '△ Uyumsuz' },
                  blocked:  { text: 'text-danger',   label: '✗ Alınamaz' },
                };
                const c = cfg[s.level];
                return (
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Profil Uyumu</span>
                    <span className={cn('font-semibold', c.text)} title={s.message}>
                      {c.label}
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>

        {/* ==== BES/BEFAS Enrichment — EGM raporu benzeri kurumsal + ucret + benchmark ==== */}
        {isBesFund && (
          <BesEnrichmentSection fund={githubData} />
        )}
        </>
      ) : activeTab === 'ozet' && isTefasWorkerConfigured() ? (
        liveLoading ? (
          <div className="mb-4 rounded-xl border border-accent/30 bg-accent/5 p-4 text-xs text-slate-400">
            TEFAS canlı veri çekiliyor (Cloudflare Worker → headless Chrome → TEFAS)…
          </div>
        ) : liveData?.nav ? (
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="card p-4">
              <div className="flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Birim Pay Değeri (NAV)</div>
                <></>
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-slate-100">
                {liveData.nav.toLocaleString('tr-TR', { maximumFractionDigits: 6 })}₺
              </div>
              {liveData.fetchedAt && (
                <div className="mt-0.5 text-[11px] text-slate-500">
                  {formatRelative(liveData.fetchedAt)}{liveData.fromCache ? ' (cache)' : ''}
                </div>
              )}
            </div>
            {liveData.perf && Object.keys(liveData.perf).length > 0 && (
              <div className="card sm:col-span-2 p-4">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Performans</div>
                <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 text-xs">
                  {Object.entries(liveData.perf).slice(0, 8).map(([k, v]) => (
                    <div key={k} className="rounded bg-bg-soft px-2 py-1">
                      <div className="text-[10px] text-slate-500">{k}</div>
                      <div className={cn('tabular-nums font-medium', v >= 0 ? 'text-success' : 'text-danger')}>
                        {v >= 0 ? '+' : ''}{v.toFixed(2)}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {liveData.allocation && liveData.allocation.length > 0 && (
              <div className="card sm:col-span-3 p-4">
                <div className="text-[10px] uppercase tracking-wider text-slate-500">Varlık Dağılımı</div>
                <div className="mt-2 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                  {liveData.allocation.map((a) => (
                    <div key={a.label} className="flex items-center justify-between rounded bg-bg-soft px-2.5 py-1.5">
                      <span className="text-slate-300">{a.label}</span>
                      <span className="tabular-nums text-accent">%{a.pct.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="mb-4 rounded-xl border border-warning/30 bg-warning/5 p-4 text-xs text-warning">
            TEFAS Worker yapılandırıldı ama bu fon için veri alınamadı. Worker log'larını kontrol et.
          </div>
        )
      ) : activeTab === 'ozet' ? (
        <div className="mb-4 rounded-xl border border-accent/30 bg-accent/5 p-4 text-xs leading-relaxed text-slate-300">
          <strong>İpucu:</strong> GitHub Actions feed'i kurarsan bu sayfada canlı NAV ve performans gözükür.{' '}
          Projedeki <code className="rounded bg-bg-card px-1 font-mono">SETUP_GITHUB_TEFAS.md</code> dosyasını
          takip et (10 dk, ücretsiz, sadece GitHub hesabı yeter).
        </div>
      ) : null}

      {/* GETIRI DETAYI TAB — Fon-BIST/Doviz/Altin karsilastirma grafigi */}
      {activeTab === 'getiri' && githubData && (
        <div className="mb-4">
          <FundComparisonChart
            fundCode={githubData.code}
            fundName={githubData.name}
            fundReturns={{
              '1w': githubData.returns['1w'] ?? null,
              '1m': githubData.returns['1m'] ?? null,
              '3m': githubData.returns['3m'] ?? null,
              '6m': githubData.returns['6m'] ?? null,
              ytd: githubData.returns.ytd ?? null,
              '1y': githubData.returns['1y'] ?? null,
            }}
          />
        </div>
      )}
      {activeTab === 'getiri' && !githubData && (
        <div className="mb-4 rounded-xl border border-border bg-bg-soft/50 p-6 text-center text-xs text-slate-500">
          Getiri karşılaştırma için TEFAS verisi bekleniyor.
        </div>
      )}

      {/* PORTFOY AGI TAB — Varlık Dağılımı Donut (FVT tarzı).
          Allocation datası varsa gerçek TEFAS oranları, yoksa fon kategorisine
          göre tahmini dağılım — kullanıcı her fonda görsel geribildirim alır. */}
      {activeTab === 'agi' && (() => {
        const hasItems = !!distribution && distribution.items.length > 0;
        // Varlık sınıfı dağılımı: önce distribution yanıtı (TEFAS feed), sonra
        // githubData / liveData allocation. Hepsi aynı { label, pct } şeması.
        const distAlloc = distribution?.allocation;
        const assetAlloc: Array<{ label: string; pct: number }> =
          (distAlloc && distAlloc.length > 0 ? distAlloc : null)
          ?? githubData?.allocation
          ?? liveData?.allocation
          ?? [];
        // Hisse-bazli kaynak yok notu: yanıt geldi ama items boş
        const itemsUnavailable = !!distribution && !hasItems;
        return (
        <div className="mb-4 card p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-slate-200">
              Portföy Ağı
              <span className="ml-2 text-[10px] font-normal text-slate-500">
                {hasItems ? `${distribution!.itemCount} varlık · hisse-bazli ağırlık ve değişim` : 'varlık dağılımı'}
              </span>
            </h2>
            {!hasItems && assetAlloc.length > 0 && (
              <span className="text-[10px] text-slate-500">
                {assetAlloc.length} varlık sınıfı · {isBesFund ? 'BEFAS' : 'TEFAS'}
              </span>
            )}
          </div>

          {/* 23 Eki 2026 (kullanıcı kararı: E): Donut (varlık sınıfı) + Balon halkası BİRLİKTE.
              Balon halkası hisse-bazlı items varsa onları, yoksa varlık sınıflarını balon olarak
              çizer (kısa kod + %; fark bilgisi yok → gri). Uydurma hisse listesi gösterilmez. */}
          {distributionLoading && assetAlloc.length === 0 && !hasItems ? (
            <div className="h-48 skeleton rounded" />
          ) : (
            <>
              {/* 24 Eki 2026 (kullanıcı): donut kaldırıldı — yalnız balon görünümü + kompakt lejant. */}
              {!hasItems && assetAlloc.length > 0 && (
                <div className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                  {assetAlloc.map((a) => (
                    <span key={a.label} className="text-slate-400">
                      {a.label} <span className="font-semibold tabular-nums text-slate-200">%{a.pct.toFixed(2)}</span>
                    </span>
                  ))}
                </div>
              )}
              {(hasItems || assetAlloc.length > 0) && (
                <div>
                  <h3 className="mb-2 text-sm font-semibold text-slate-200">
                    Ağırlık Balonları
                    <span className="ml-2 text-[10px] font-normal text-slate-500">
                      {hasItems ? 'tür kümeleri · hisse bazlı · balon alanı = ağırlık' : 'varlık sınıfı bazlı · balon alanı = ağırlık'}
                    </span>
                  </h3>
                  {(() => {
                    const bubbleItems: DistItem[] = hasItems ? distribution!.items : allocToItems(assetAlloc);
                    const sel = selectedBubble ? bubbleItems.find((x) => x.kod === selectedBubble) ?? null : null;
                    const panel = sel && (
                      <HoldingPanel
                        item={sel}
                        mode={hasItems ? 'stock' : 'class'}
                        navDate={distribution?.navDate ?? null}
                        hasPrev={!!distribution?.previousPeriod}
                        periodLabel={distribution?.period ? periodLabelTr(distribution.period) : null}
                        onClose={() => setSelectedBubble(null)}
                      />
                    );
                    return (
                      <div className={cn('grid gap-4', !isMobile && sel ? 'lg:grid-cols-[1fr_320px]' : 'grid-cols-1')}>
                        {hasItems && isMobile ? (
                          /* 28 Eki 2026: mobilde model E (tür şeritleri) — dar ekranda en okunur */
                          <FundStripBubbleChart
                            fundCode={fundCode}
                            items={bubbleItems}
                            selected={selectedBubble}
                            onSelect={(k) => setSelectedBubble((cur) => (cur === k ? null : k))}
                          />
                        ) : hasItems ? (
                          /* 28 Eki 2026 (kullanıcı kararı D): hisse bazlı veri varsa TÜR KÜMELERİ modeli */
                          <FundClusterBubbleChart
                            fundCode={fundCode}
                            oneYearReturn={githubData?.returns?.['1y'] ?? null}
                            items={bubbleItems}
                            selected={selectedBubble}
                            onSelect={(k) => setSelectedBubble((cur) => (cur === k ? null : k))}
                          />
                        ) : (
                          <FundDistributionBubbleChart
                            fundCode={fundCode}
                            oneYearReturn={githubData?.returns?.['1y'] ?? null}
                            items={bubbleItems}
                            selected={selectedBubble}
                            onSelect={(k) => setSelectedBubble((cur) => (cur === k ? null : k))}
                          />
                        )}
                        {sel && !isMobile && <div className="self-start">{panel}</div>}
                        {sel && isMobile && (
                          <div className="fixed inset-0 z-50 flex items-end bg-black/50" onClick={() => setSelectedBubble(null)}>
                            <div className="w-full rounded-t-2xl border-t border-border bg-bg-soft p-4 pb-[calc(env(safe-area-inset-bottom,0px)+1rem)]" onClick={(e) => e.stopPropagation()}>
                              {panel}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })()}
                  {!selectedBubble && <p className="mt-2 text-center text-[10px] text-slate-500">Bir balona tıklayarak ayrıntısını aç.</p>}
                  <p className="mt-3 text-[10px] text-slate-500 leading-relaxed text-center">
                    {hasItems
                      ? `Balon alanı varlığın fondaki ağırlığıyla orantılı (KAP "Fon Toplam Değeri"ne göre); küçük sayı = önceki aya göre fark (puan). Yeşil = pozisyon arttı, kırmızı = azaldı.${distribution?.period ? ` Dönem: ${periodLabelTr(distribution.period)}` : ''}${distribution?.aciklamaTarihi ? ` · KAP'ta ${new Date(distribution.aciklamaTarihi).toLocaleDateString('tr-TR')} açıklandı.` : '.'}${distribution?.previousPeriod ? '' : ' Önceki rapor henüz yok; farklar bir sonraki raporla gelir.'}${distribution?.coverage != null && distribution.coverage < 90 ? ` Rapor satırlarının %${distribution.coverage.toFixed(0)}'ı ayrıştırıldı; mevduat/katılım hesabı gibi kalemler listede olmayabilir.` : ''}`
                      : 'Balon alanı varlık sınıfının fondaki ağırlığıyla orantılı. Bu fon için KAP aylık portföy dağılım raporu henüz işlenmedi; işlendiğinde balonlar hisse bazına geçer.'}
                    {!hasItems && distribution?.navDate && ` Veri tarihi: ${new Date(distribution.navDate).toLocaleDateString('tr-TR')}.`}
                  </p>
                </div>
              )}
              {!hasItems && assetAlloc.length === 0 && (
                <p className="py-6 text-center text-[12px] text-slate-500">Bu fon için dağılım verisi henüz yok.</p>
              )}
            </>
          )}

          {/* Detayli hisse tablosu — bubble chart'in altina gelsin */}
          <FundDistributionDetails
            loading={distributionLoading}
            data={distribution}
          />
        </div>
        );
      })()}

      {/* BILGI TAB — Dis kaynaklar + Notlarim */}
      {activeTab === 'bilgi' && (
        <>
          <section className="mb-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-200">Detaylı Bilgi Kaynakları</h2>
            <div className="grid gap-2 sm:grid-cols-3">
              {isBesFund ? (
                <>
                  <ExtLink
                    title="EGM — Fon Performansı"
                    description="Emeklilik Gözetim Merkezi resmi: NAV, getiri, portföy dağılımı"
                    url={befasUrl}
                  />
                  <ExtLink
                    title="Takasbank — BEFAS"
                    description="BEFAS platformu tanıtım, işlem gören fonlar listesi"
                    url={befasHomeUrl}
                  />
                  <ExtLink
                    title="Fintables (Premium)"
                    description="Detaylı portföy analizi, risk skoru, en büyük pozisyonlar"
                    url={fintablesUrl}
                  />
                </>
              ) : (
                <>
                  <ExtLink
                    title="TEFAS — Fon Analizi"
                    description="Resmi: NAV, getiri, fon büyüklüğü, yatırımcı sayısı, varlık dağılımı"
                    url={tefasUrl}
                  />
                  <ExtLink
                    title="TEFAS — Karşılaştırma"
                    description="Benchmark karşılaştırma, getiri grafikleri"
                    url={tefasComp}
                  />
                  <ExtLink
                    title="Fintables (Premium)"
                    description="Detaylı portföy analizi, risk skoru, en büyük pozisyonlar"
                    url={fintablesUrl}
                  />
                </>
              )}
            </div>
          </section>

          {/* Notlarım — sadece Bilgi tab'inda */}
          <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <StickyNote size={12} /> Notlarım
          </h3>
          <span className="text-[10px] text-slate-500">{notes.length}</span>
        </div>
        {notes.length === 0 ? (
          <p className="px-4 py-4 text-center text-xs text-slate-500">Not yok — sağ üstteki "Not" butonundan ekleyebilirsin.</p>
        ) : (
          <div className="grid divide-y divide-border md:grid-cols-2 md:divide-y-0 md:divide-x">
            {notes.slice(0, 6).map((n) => (
              <div key={n.id} className="p-3">
                <MiniMarkdown text={n.body} className="space-y-1 text-xs text-slate-300" />
                <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                  <span>{formatDateTR(new Date(n.updatedAt).toISOString())}</span>
                  <button
                    onClick={() => n.id && notesRepo.remove(n.id)}
                    className="text-danger/70 hover:text-danger"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
        </>
      )}
    </>
  );
}

// Kategori bazli renk paleti - donut/network/legend hepsi kullanir
const CATEGORY_COLOR: Record<string, string> = {
  'hisse senedi':               '#a855f7',
  'hisse':                       '#a855f7',
  'yatırım fonları katılma payları': '#10b981',
  'fon':                          '#10b981',
  'katılım':                      '#14b8a6',
  'mevduat (tl)':                 '#94a3b8',
  'mevduat':                      '#94a3b8',
  'kkm':                          '#64748b',
  'ters repo':                    '#0ea5e9',
  'repo':                         '#0ea5e9',
  'kira sertifikası':             '#22c55e',
  'kira sertifikaları':           '#22c55e',
  'finansman bonosu':             '#f97316',
  'kamu borçlanma senedi':        '#3b82f6',
  'özel sektör borçlanma araçları': '#3b82f6',
  'devlet tahvili':               '#3b82f6',
  'hazine bonosu':                '#3b82f6',
  'eurobond':                     '#6366f1',
  'döviz':                        '#f59e0b',
  'altın':                        '#eab308',
  'gümüş':                        '#cbd5e1',
  'takasbank para piyasası':      '#8b5cf6',
  'vaad':                         '#ec4899',
  'diğer':                        '#78716c',
};

function allocationColor(label: string): string {
  const key = label.toLowerCase().trim();
  if (CATEGORY_COLOR[key]) return CATEGORY_COLOR[key];
  // partial match
  for (const [k, v] of Object.entries(CATEGORY_COLOR)) {
    if (key.includes(k) || k.includes(key)) return v;
  }
  return '#22c55e';
}

// NOT: inferAllocationFromCategory (tahmini dağılım fallback) 13 Eyl 2026'da
// KALDIRILDI — kategori bazlı tahmin FVT gerçek datasından %10-15 sapıyordu,
// yanlış bilgi riski var. Sadece TEFAS resmi verisi gösterilir, yoksa empty state.

/**
 * FundAllocationDonut — TEFAS varlık dağılımı donut chart.
 * 24 Eki 2026: Portföy Ağı sekmesinden kaldırıldı (kullanıcı: balon görünümü yeterli).
 * Bileşen Özet sekmesi / ileride tekrar kullanım için tutuluyor.
 * SADECE gerçek TEFAS datası varsa gösterilir. Tahmini dağılım kaldırıldı —
 * kategori bazlı tahmin gerçek dağılımdan %10-15 sapabiliyor, yanlış bilgi
 * riski var. Data yoksa empty state gösterilir, kullanıcı TEFAS güncellemesi
 * bekler (cron her saat başı çalışır).
 */
function FundAllocationDonut({ fundCode, allocation, navReturn, category: _category, isBes }: {
  fundCode: string;
  allocation: Array<{ label: string; pct: number }>;
  navReturn: number | null;
  category?: string;
  isBes?: boolean;
}) {
  // Sadece gerçek TEFAS/BEFAS datası — tahmini dağılım YANLIŞ BİLGİ riski nedeniyle
  // devre dışı. Data yok = empty state, kullanıcıyı yanıltmıyoruz.
  if (allocation.length === 0) {
    const platformName = isBes ? 'BEFAS' : 'TEFAS';
    const platformUrl = isBes
      ? `https://fonperformans.egm.org.tr/#/fonperformans/${encodeURIComponent(fundCode)}`
      : `https://www.tefas.gov.tr/FonAnaliz.aspx?FonKod=${fundCode}`;
    return (
      <div className="grid place-items-center py-16 text-xs text-slate-500">
        <div className="text-center max-w-sm">
          <div className="text-4xl mb-3">📊</div>
          <div className="text-slate-300 font-medium">
            {platformName} varlık dağılımı bekleniyor
          </div>
          <div className="mt-2 text-[11px] leading-relaxed">
            Bu fon için {platformName}'ın açıkladığı resmi varlık dağılımı henüz veri kaynağımıza yansımadı.
            Otomatik güncelleme günde iki kez (sabah ve akşam) çalışır — bir sonraki güncellemede bu ekran dolacaktır.
          </div>
          <div className="mt-3">
            <a
              href={platformUrl}
              target="_blank" rel="noreferrer"
              className="text-accent hover:underline text-[11px]"
            >
              {platformName}'ta görüntüle →
            </a>
          </div>
        </div>
      </div>
    );
  }
  const data = allocation;
  const total = data.reduce((s, a) => s + a.pct, 0) || 1;
  const items = data.map((a) => ({ ...a, color: allocationColor(a.label) }));

  // Donut geometrisi
  const W = 260;
  const H = 260;
  const cx = W / 2;
  const cy = H / 2;
  const outerR = 110;
  const innerR = 68;

  let cumAngle = -Math.PI / 2; // start top
  const arcs = items.map((it) => {
    const frac = it.pct / total;
    const startAngle = cumAngle;
    const endAngle = cumAngle + frac * Math.PI * 2;
    cumAngle = endAngle;
    // arc path
    const largeArc = endAngle - startAngle > Math.PI ? 1 : 0;
    const x1 = cx + Math.cos(startAngle) * outerR;
    const y1 = cy + Math.sin(startAngle) * outerR;
    const x2 = cx + Math.cos(endAngle) * outerR;
    const y2 = cy + Math.sin(endAngle) * outerR;
    const xi1 = cx + Math.cos(endAngle) * innerR;
    const yi1 = cy + Math.sin(endAngle) * innerR;
    const xi2 = cx + Math.cos(startAngle) * innerR;
    const yi2 = cy + Math.sin(startAngle) * innerR;
    const d = [
      `M ${x1} ${y1}`,
      `A ${outerR} ${outerR} 0 ${largeArc} 1 ${x2} ${y2}`,
      `L ${xi1} ${yi1}`,
      `A ${innerR} ${innerR} 0 ${largeArc} 0 ${xi2} ${yi2}`,
      'Z',
    ].join(' ');
    return { ...it, d };
  });

  const centerReturn = navReturn != null
    ? `${navReturn >= 0 ? '+' : ''}${navReturn.toFixed(1)}%`
    : fundCode;
  const centerColor = navReturn != null && navReturn < 0 ? '#ef4444' : '#22c55e';

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-center sm:gap-8">
      {/* Donut SVG */}
      <div className="relative shrink-0">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{ display: 'block' }}>
          {arcs.map((a) => (
            <path
              key={a.label}
              d={a.d}
              fill={a.color}
              fillOpacity={0.9}
              stroke="rgba(15,23,42,0.6)"
              strokeWidth="1"
            >
              <title>{`${a.label}: %${a.pct.toFixed(2)}`}</title>
            </path>
          ))}
          {/* Center label */}
          <text
            x={cx} y={cy - 4}
            fill={navReturn != null ? centerColor : '#f1f5f9'}
            fontSize="18" fontWeight="700" textAnchor="middle"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {centerReturn}
          </text>
          <text
            x={cx} y={cy + 14}
            fill="rgba(148,163,184,0.9)" fontSize="10" textAnchor="middle"
            fontFamily="Inter, system-ui, sans-serif"
          >
            {navReturn != null ? '1Y' : ''}
          </text>
        </svg>
      </div>

      {/* Legend */}
      <div className="w-full sm:w-auto sm:min-w-[280px] max-w-md">
        <div className="space-y-1.5">
          {items.map((it) => (
            <div key={it.label} className="flex items-center gap-2 text-xs">
              <div className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ background: it.color }} />
              <div className="min-w-0 flex-1 truncate text-slate-300">{it.label}</div>
              <div className="tabular-nums font-semibold text-slate-100">%{it.pct.toFixed(2)}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 text-[10px] text-slate-500 leading-relaxed">
          Fon: <span className="text-slate-300 font-mono">{fundCode}</span>
          {' · Kaynak: TEFAS resmi varlık dağılımı'}
        </div>
      </div>
    </div>
  );
}

/**
 * BesEnrichmentSection — BES (Emeklilik) fonlari icin EGM/BEFAS raporu benzeri
 * kurumsal + ucret + benchmark bilgi kartlari. TEFAS BindHistoryInfo endpoint'i
 * scraper tarafinda per-fund cekilir ve TefasFundData'ya yazilir.
 *
 * Alanlar bos ise ilgili satir "—" veya kart hic gorunmez (bilgi kirlligi olmasin).
 */
function BesEnrichmentSection({ fund }: { fund: TefasFundData }) {
  // Karsilastirma olcutunu parse et: "BIST KATILIM 100 %90 + BIST-KYD 1 AYLIK KAR PAYI TL %5"
  const benchmarkItems: Array<{ label: string; pct: number | null }> = (() => {
    if (!fund.benchmark) return [];
    const parts = fund.benchmark.split(/\+|,/);
    return parts.map((p) => {
      const s = p.trim();
      const m = s.match(/^(.+?)\s*[%\s]([\d.,]+)\s*%?$/);
      if (m) return { label: m[1].trim(), pct: parseFloat(m[2].replace(',', '.')) };
      return { label: s, pct: null };
    }).filter((x) => x.label.length > 0);
  })();

  const hasCorporate = !!(fund.founder || fund.manager || fund.isin || fund.spkCode || fund.publicOfferDate || fund.riskValue);
  const hasFees = !!(fund.managementFeeYearly != null || fund.totalExpenseRatio != null);
  const hasBenchmark = benchmarkItems.length > 0;

  if (!hasCorporate && !hasFees && !hasBenchmark) {
    return (
      <div className="mb-4 rounded-lg border border-border/50 bg-bg-soft/30 p-3 text-[11px] text-slate-500">
        <Info className="mr-1 inline" size={12} />
        Kurumsal detaylar TEFAS'tan senkronize ediliyor — bir sonraki güncellemede burada görünecek.
        {' '}
        <a
          href={`https://www.egm.org.tr/befas/fon-listesi?fonKodu=${encodeURIComponent(fund.code)}`}
          target="_blank" rel="noreferrer"
          className="text-accent hover:underline"
        >
          EGM'de görüntüle →
        </a>
      </div>
    );
  }

  return (
    <div className="mb-4 grid gap-3 lg:grid-cols-3">
      {/* Kurumsal Bilgi */}
      {hasCorporate && (
        <div className="card p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Landmark size={12} /> Kurumsal Bilgi
          </h3>
          <dl className="space-y-1.5 text-[11px]">
            {fund.founder && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 shrink-0">Kurucu</dt>
                <dd className="text-right font-medium text-slate-200">{fund.founder}</dd>
              </div>
            )}
            {fund.manager && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500 shrink-0">Portföy Yöneticisi</dt>
                <dd className="text-right font-medium text-slate-200">{fund.manager}</dd>
              </div>
            )}
            {fund.spkCode && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">SPK Kodu</dt>
                <dd className="font-mono text-slate-200">{fund.spkCode}</dd>
              </div>
            )}
            {fund.isin && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">ISIN</dt>
                <dd className="font-mono text-slate-200">{fund.isin}</dd>
              </div>
            )}
            {fund.publicOfferDate && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">Halka Arz</dt>
                <dd className="tabular-nums text-slate-200">
                  {new Date(fund.publicOfferDate).toLocaleDateString('tr-TR')}
                </dd>
              </div>
            )}
            {typeof fund.riskValue === 'number' && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">Risk Değeri</dt>
                <dd>
                  <span className={cn(
                    'font-bold tabular-nums',
                    fund.riskValue <= 2 ? 'text-success'
                    : fund.riskValue <= 4 ? 'text-warning'
                    : fund.riskValue <= 5 ? 'text-orange-300'
                    : 'text-danger',
                  )}>
                    {fund.riskValue}/7
                  </span>
                </dd>
              </div>
            )}
            {typeof fund.isInterestFree === 'boolean' && (
              <div className="flex items-baseline justify-between gap-2">
                <dt className="text-slate-500">Faiz İçeriği</dt>
                <dd className={cn('font-medium', fund.isInterestFree ? 'text-success' : 'text-slate-300')}>
                  {fund.isInterestFree ? 'Faiz İçermez ✓' : 'Faiz İçerir'}
                </dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Fon Ucretleri */}
      {hasFees && (
        <div className="card p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <Info size={12} /> Fon Ücretleri
          </h3>
          <dl className="space-y-2 text-[11px]">
            {fund.managementFeeYearly != null && (
              <div>
                <div className="flex items-baseline justify-between">
                  <dt className="text-slate-500">Yönetim Ücreti (Yıllık)</dt>
                  <dd className="text-lg font-bold tabular-nums text-slate-100">
                    %{fund.managementFeeYearly.toFixed(2)}
                  </dd>
                </div>
                <div className="mt-1 h-1 rounded-full bg-bg-soft overflow-hidden">
                  <div
                    className={cn(
                      'h-full',
                      fund.managementFeeYearly <= 1.5 ? 'bg-success'
                      : fund.managementFeeYearly <= 2.5 ? 'bg-warning'
                      : 'bg-danger',
                    )}
                    style={{ width: `${Math.min(100, (fund.managementFeeYearly / 3) * 100)}%` }}
                  />
                </div>
                <div className="mt-1 text-[10px] text-slate-500">
                  {fund.managementFeeYearly <= 1.5 ? 'Düşük ücretli — iyi'
                    : fund.managementFeeYearly <= 2.5 ? 'Piyasa ortalaması'
                    : 'Yüksek ücret — dikkat'}
                </div>
              </div>
            )}
            {fund.totalExpenseRatio != null && (
              <div className="border-t border-border/40 pt-2">
                <div className="flex items-baseline justify-between">
                  <dt className="text-slate-500">Toplam Gider Kesintisi</dt>
                  <dd className="font-semibold tabular-nums text-slate-200">
                    %{fund.totalExpenseRatio.toFixed(2)}
                  </dd>
                </div>
                <div className="mt-1 text-[10px] text-slate-500 leading-relaxed">
                  Yıllık toplam yansıyan gider — yönetim + saklama + denetim vb.
                </div>
              </div>
            )}
          </dl>
        </div>
      )}

      {/* Karsilastirma Olcutu (Benchmark) */}
      {hasBenchmark && (
        <div className="card p-4">
          <h3 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <BarChart3 size={12} /> Karşılaştırma Ölçütü
          </h3>
          <div className="space-y-2 text-[11px]">
            {benchmarkItems.map((b, i) => (
              <div key={`${b.label}-${i}`}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-slate-300 truncate">{b.label}</span>
                  {b.pct != null && (
                    <span className="font-semibold tabular-nums text-accent shrink-0">%{b.pct.toFixed(0)}</span>
                  )}
                </div>
                {b.pct != null && (
                  <div className="mt-1 h-1 rounded-full bg-bg-soft overflow-hidden">
                    <div className="h-full bg-accent" style={{ width: `${Math.min(100, b.pct)}%` }} />
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="mt-2 text-[10px] text-slate-500 leading-relaxed">
            Fon performansı bu ölçütle karşılaştırılır (aşarsa alfa üretmiş demektir).
          </p>
        </div>
      )}
    </div>
  );
}

function ExtLink({ title, description, url }: { title: string; description: string; url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="card group flex items-start gap-3 p-4 hover:border-accent/40"
    >
      <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-accent/15 text-accent group-hover:bg-accent/25">
        <BarChart3 size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 text-sm font-medium text-slate-100">
          {title}
          <ExternalLink size={11} className="text-slate-500 group-hover:text-accent" />
        </div>
        <p className="mt-0.5 text-xs text-slate-400">{description}</p>
      </div>
    </a>
  );
}

/**
 * Fonun NAV performansını anchor noktalardan reconstruct edip çizgi grafik çizer.
 * Veri = bugünkü NAV + 1H/1A/3A/6A/YTD/1Y geri yansıtmalar.
 * Önce TEFAS sadece bu anchor return'leri verdiği için tam günlük history yok;
 * yine de eğilim ve büyüklük hakkında net bir görsel sağlar.
 */
function FundPerformanceChart({ fund, isBes }: { fund: TefasFundData; isBes?: boolean }) {
  // Hisse detay chart'in aynisi (PanelStyleChart tarzi) — period switcher + MiniAreaChart.
  // NAV history: TEFAS'in gunluk history feed'i yok, bu yuzden anchor noktalar
  // kullaniyoruz (7 noktadan interpolate). Kullanici period sec, o araligi gorur.
  type PeriodKey = '1H' | '1A' | '3A' | '6A' | 'YTD' | '1Y';
  const [period, setPeriod] = useState<PeriodKey>('1Y');
  const today = new Date();
  const allPoints: Array<{ label: string; nav: number; ts: number }> = [];

  const addPoint = (label: string, daysAgo: number, returnPct: number | null) => {
    if (returnPct == null) return;
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const pastNav = fund.nav / (1 + returnPct / 100);
    if (!Number.isFinite(pastNav) || pastNav <= 0) return;
    allPoints.push({ label, nav: pastNav, ts: d.getTime() });
  };
  const ytdDays = Math.floor((today.getTime() - new Date(today.getFullYear(), 0, 1).getTime()) / 86_400_000);
  addPoint('1Y önce',  365, fund.returns['1y']);
  addPoint('Yılbaşı',  ytdDays, fund.returns.ytd);
  addPoint('6A önce',  180, fund.returns['6m']);
  addPoint('3A önce',   90, fund.returns['3m']);
  addPoint('1A önce',   30, fund.returns['1m']);
  addPoint('1H önce',    7, fund.returns['1w']);
  allPoints.push({ label: 'Bugün', nav: fund.nav, ts: today.getTime() });
  allPoints.sort((a, b) => a.ts - b.ts);

  // Period'a gore aralik cutoff (gun cinsinden)
  const PERIOD_DAYS: Record<PeriodKey, number> = {
    '1H': 7, '1A': 30, '3A': 90, '6A': 180, YTD: ytdDays, '1Y': 365,
  };
  const cutoff = today.getTime() - PERIOD_DAYS[period] * 86_400_000;
  const filteredPoints = allPoints.filter((p) => p.ts >= cutoff);
  const points = filteredPoints.length >= 2
    ? filteredPoints
    : allPoints.slice(-2); // en az 2 nokta garanti

  if (points.length < 2) {
    return (
      <div className="text-center text-xs text-slate-500 py-8">
        Performans verisi yetersiz — grafik çizilemiyor.
      </div>
    );
  }

  const firstNav = points[0].nav;
  const lastNav = points[points.length - 1].nav;
  const totalReturn = ((lastNav - firstNav) / firstNav) * 100;
  const isPositive = totalReturn >= 0;

  // MiniAreaChart formati {date, close}
  const chartData = points.map((p) => ({ date: p.ts, close: p.nav }));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-200">
          <TrendingUp size={14} className="text-accent" />
          NAV Performans Eğrisi
        </h3>
        <div className="flex items-baseline gap-2">
          <span className={cn('text-xs font-semibold tabular-nums', isPositive ? 'text-success' : 'text-danger')}>
            {isPositive ? '+' : ''}{totalReturn.toFixed(2)}%
          </span>
          {/* Period switcher — hisse detay chart ile ayni gorsel */}
          <div className="flex gap-1">
            {(['1H', '1A', '3A', '6A', 'YTD', '1Y'] as PeriodKey[]).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={cn(
                  'rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider transition',
                  period === p
                    ? 'bg-accent/15 text-accent ring-1 ring-accent/30'
                    : 'text-slate-400 hover:bg-bg-soft hover:text-slate-200',
                )}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>
      <MiniAreaChart
        data={chartData}
        positive={isPositive}
        formatValue={(v) => v.toLocaleString('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
      />
      <p className="mt-2 text-[10px] text-slate-500 leading-relaxed">
        ℹ️ Grafik anchor noktalardan interpolate edilir. Günlük NAV detayı için
        {' '}<a
          href={isBes
            ? `https://fonperformans.egm.org.tr/#/fonperformans/${encodeURIComponent(fund.code)}`
            : `https://www.tefas.gov.tr/FonAnaliz.aspx?FonKod=${fund.code}`}
          target="_blank" rel="noreferrer" className="text-accent hover:underline"
        >{isBes ? 'BEFAS' : 'TEFAS'}</a>.
      </p>
    </div>
  );
}

/**
 * Fund line chart artik PanelStyleChart'in MiniAreaChart component'ini kullaniyor —
 * sitedeki tum grafiklerle bire bir ayni gorsel (emerald/red area + Y-axis + hover tooltip).
 * Anchor points {ts, nav} formatindan {date, close} formatina cevirip pass edilir.
 */
function FundLineSvg({
  points,
  isPositive,
}: {
  points: Array<{ date: string; label: string; nav: number; ts: number }>;
  minNav: number;
  maxNav: number;
  pad: number;
  firstNav: number;
  isPositive: boolean;
}) {
  const chartData = points.map((p) => ({ date: p.ts, close: p.nav }));
  return (
    <MiniAreaChart
      data={chartData}
      positive={isPositive}
      formatValue={(v) => v.toLocaleString('tr-TR', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
    />
  );
}

/** Varlık sınıfı dağılımını balon halkası girdisine çevirir (kısa kod + tam ad). Fark bilgisi yok → 0 (gri). */
const ALLOC_SHORT: Array<[RegExp, string]> = [
  [/hisse/i, 'HİSSE'], [/ters\s*repo/i, 'T.REPO'], [/repo/i, 'REPO'], [/devlet\s*tahvil|kamu\s*borç|dibs|hazine\s*bonosu/i, 'DİBS'],
  [/özel\s*sektör\s*(borç|tahvil|bono)/i, 'ÖST'], [/kira\s*sertifika/i, 'KİRA S.'], [/katılma\s*hesab/i, 'KATILMA'],
  [/vadeli\s*mevduat|mevduat/i, 'MEVDUAT'], [/takasbank\s*para|para\s*piyasas/i, 'TPP'], [/borsa\s*yatırım\s*fonu|\bbyf\b/i, 'BYF'],
  [/yabancı\s*yatırım\s*fonu|yabancı\s*byf/i, 'Y.FON'], [/yabancı\s*hisse/i, 'Y.HİSSE'], [/yabancı\s*borç/i, 'Y.TAHVİL'],
  [/yatırım\s*fonu|fon\s*katılma/i, 'FON'], [/altın/i, 'ALTIN'], [/gümüş/i, 'GÜMÜŞ'], [/kıymetli/i, 'K.MADEN'],
  [/vadeli\s*işlem|viop|türev/i, 'VİOP'], [/döviz/i, 'DÖVİZ'], [/gayrimenkul/i, 'GYO'], [/girişim/i, 'GSYF'],
];
function allocToItems(alloc: Array<{ label: string; pct: number }>) {
  return alloc
    .filter((a) => Number.isFinite(a.pct) && a.pct > 0)
    .map((a) => {
      const hit = ALLOC_SHORT.find(([re]) => re.test(a.label));
      const kod = hit ? hit[1] : a.label.toUpperCase().slice(0, 7);
      return { kod, ad: a.label, sektor: '', agirlik: a.pct, eskiAgirlik: a.pct, fark: 0, etf: false, yabanci: false };
    });
}

/**
 * FundDistributionBubbleChart — Radial bubble görsel (v2, 15 Eki 2026).
 *
 * Kodlama (kullanıcı kararı: "balonlarda ağırlık dağılımı görünsün"):
 *   - Balon ALANI ∝ ağırlık (yarıçap ∝ √ağırlık) → %9,8'lik hisse %1'likten ~10× alan
 *   - Balon içi: KOD + %AĞIRLIK (birincil) + aylık fark (ikincil, renkli)
 *   - Renk = aylık fark yönü (yeşil arttı / kırmızı azaldı / gri değişmedi)
 *   - Açısal yerleşim: her balon çapı kadar yay alır → büyükler sıkışmaz; sığmazsa
 *     tüm yarıçaplar orantılı küçültülür. Saat 12'den başlayarak ağırlığa göre sıralı.
 *   - Merkez: fon kodu, 1Y getiri, gösterilen top-N toplamı ve "diğer" payı
 *
 * TOP-N (25) hisse — kalanlar tabloda.
 */
type DistItem = { kod: string; ad: string; sektor: string; agirlik: number; eskiAgirlik: number; fark: number; etf: boolean; yabanci: boolean; yeni?: boolean };

/** "2026-09" → "Eylül 2026" · "2026-W41" → "41. hafta 2026" (serbest fonlar haftalık rapor verir) */
function periodLabelTr(p: string): string {
  const w = /^(\d{4})-W(\d{2})$/.exec(p);
  if (w) return `${Number(w[2])}. hafta ${w[1]}`;
  const m = /^(\d{4})-(\d{2})$/.exec(p);
  if (!m) return p;
  if (Number(m[2]) > 12) return `${Number(m[2])}. hafta ${m[1]}`; // eski kayıt biçimi (W öneksiz hafta no)
  const ay = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'][Number(m[2]) - 1];
  return ay ? `${ay} ${m[1]}` : p;
}

/**
 * HoldingPanel — seçili balonun ayrıntısı (I tasarımı, 23 Eki 2026).
 *  mode 'stock': hisse-bazlı satır (ağırlık, önceki ay, fark, hisse sayfası linki)
 *  mode 'class': varlık sınıfı — enstrüman listesi için kaynak henüz yok; dürüstçe söylenir
 */
function HoldingPanel({ item, mode, navDate, hasPrev, periodLabel, onClose }: { item: DistItem; mode: 'stock' | 'class'; navDate: string | null; hasPrev?: boolean; periodLabel?: string | null; onClose: () => void }) {
  const tone = item.fark > 0.05 ? 'text-success' : item.fark < -0.05 ? 'text-danger' : 'text-fg-2';
  const isBist = mode === 'stock' && !item.yabanci && item.sektor === 'Hisse (BIST)' && /^[A-Z0-9]{3,6}$/.test(item.kod);
  return (
    <div className="rounded-xl border border-border bg-bg-card p-3 text-[12px]">
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[15px] font-bold text-fg">{item.kod}</div>
          {item.ad && item.ad !== item.kod && <div className="truncate text-[11px] text-fg-2" title={item.ad}>{item.ad}</div>}
          {item.sektor && <div className="text-[10px] text-fg-3">{item.sektor}</div>}
        </div>
        <button type="button" onClick={onClose} aria-label="Kapat" className="rounded p-1 text-fg-2 hover:text-fg"><X size={14} /></button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-lg border border-border bg-bg-soft p-2">
          <div className="text-[10px] uppercase tracking-wider text-fg-3">Fondaki ağırlık</div>
          <div className="mt-0.5 font-mono text-[16px] font-bold text-fg">%{item.agirlik.toFixed(2)}</div>
        </div>
        {mode === 'stock' && (
          <div className="rounded-lg border border-border bg-bg-soft p-2">
            <div className="text-[10px] uppercase tracking-wider text-fg-3">Önceki ay</div>
            {hasPrev ? (
              item.yeni ? (
                <div className="mt-0.5 text-[12px] font-semibold text-success">Yeni pozisyon</div>
              ) : (
                <>
                  <div className="mt-0.5 font-mono text-[16px] font-bold text-fg">%{item.eskiAgirlik.toFixed(2)}</div>
                  <div className={cn('font-mono text-[11px]', tone)}>{item.fark > 0 ? '+' : ''}{item.fark.toFixed(2)} puan</div>
                </>
              )
            ) : (
              <div className="mt-0.5 text-[11px] text-fg-3">Önceki rapor henüz yok</div>
            )}
          </div>
        )}
      </div>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded bg-bg-soft">
        <div className="h-full rounded bg-accent" style={{ width: `${Math.min(100, item.agirlik)}%` }} />
      </div>
      {mode === 'stock' ? (
        <div className="mt-3 flex items-center gap-2">
          {isBist && <Link to={`/stock/${item.kod}`} className="btn-secondary h-7 px-2 text-[11px]">Hisse sayfası →</Link>}
          <span className="text-[10px] text-fg-3">Kaynak: KAP aylık Portföy Dağılım Raporu{periodLabel ? ` · ${periodLabel}` : navDate ? ` · ${new Date(navDate).toLocaleDateString('tr-TR')}` : ''}</span>
        </div>
      ) : (
        <p className="mt-3 text-[11px] leading-relaxed text-fg-2">
          Bu sınıfın içindeki enstrümanlar için KAP aylık portföy dağılım raporu bu fonda henüz işlenmedi; TEFAS yalnız varlık sınıfı toplamını yayınlar.
          Rapor işlendiğinde balonlar hisse/varlık bazına geçer.
          {navDate ? ` Veri tarihi: ${new Date(navDate).toLocaleDateString('tr-TR')}.` : ''}
        </p>
      )}
    </div>
  );
}
function FundDistributionBubbleChart({
  fundCode, oneYearReturn, items, selected, onSelect,
}: {
  fundCode: string;
  oneYearReturn: number | null | undefined;
  items: DistItem[];
  /** 23 Eki 2026 (E+I): seçili balon vurgulanır; tıklama yan paneli açar */
  selected?: string | null;
  onSelect?: (kod: string) => void;
}) {
  const TOP_N = 25;
  const all = [...items].sort((a, b) => b.agirlik - a.agirlik);
  const sorted = all.slice(0, TOP_N);
  if (sorted.length === 0) return null;
  const shownTotal = sorted.reduce((a, x) => a + x.agirlik, 0);
  const restTotal = all.slice(TOP_N).reduce((a, x) => a + x.agirlik, 0);

  // 23 Eki 2026: az öğede (varlık sınıfı modu, <8) halka daraltılır — balonlar seyrek durmasın
  const compact = sorted.length < 8;
  const SIZE = compact ? 480 : 640;
  const CX = SIZE / 2;
  const CY = SIZE / 2;
  const CENTER_R = compact ? 60 : 70;
  const RING_R = compact ? 160 : 236;
  const GAP = 6;
  // Fark bilgisi yoksa (eski = yeni ağırlık, varlık sınıfı modu) fark satırı yazılmaz
  const hasFark = sorted.some((x) => x.eskiAgirlik !== x.agirlik);

  // Yarıçap ∝ √ağırlık (alan ∝ ağırlık). 14..62 px aralığı, sonra sığdırma ölçeği.
  const maxW = Math.max(...sorted.map((x) => x.agirlik));
  const R_MIN = 14, R_MAX = 62;
  const baseR = (w: number) => (maxW > 0 ? R_MIN + Math.sqrt(Math.max(w, 0) / maxW) * (R_MAX - R_MIN) : 24);
  const circumference = 2 * Math.PI * RING_R;
  const need = sorted.reduce((a, x) => a + 2 * baseR(x.agirlik) + GAP, 0);
  const fit = need > circumference ? circumference / need : 1;
  const radii = sorted.map((x) => baseR(x.agirlik) * fit);

  // Açısal yerleşim: her balon kendi çapı + boşluk kadar yay alır
  const spans = radii.map((r) => (2 * r + GAP * fit) / RING_R);
  const totalSpan = spans.reduce((a, b) => a + b, 0);
  const pad = Math.max(0, (2 * Math.PI - totalSpan) / sorted.length);
  const angles: number[] = [];
  let acc = -Math.PI / 2;
  for (let i = 0; i < sorted.length; i++) { angles.push(acc + spans[i] / 2); acc += spans[i] + pad; }

  const colorFor = (fark: number): { fill: string; stroke: string; text: string } => {
    if (fark > 0.05) return { fill: 'rgb(var(--c-success) / 0.14)', stroke: 'rgb(var(--c-success))', text: 'rgb(var(--c-success))' };
    if (fark < -0.05) return { fill: 'rgb(var(--c-danger) / 0.14)', stroke: 'rgb(var(--c-danger))', text: 'rgb(var(--c-danger))' };
    return { fill: 'rgb(var(--c-neutral) / 0.14)', stroke: 'rgb(var(--c-neutral))', text: 'rgb(var(--c-text-2))' };
  };
  const centerIsPositive = (oneYearReturn ?? 0) >= 0;
  const centerColor = centerIsPositive ? 'rgb(var(--c-success))' : 'rgb(var(--c-danger))';
  const fmtPct = (v: number, d = 1) => `%${v.toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d })}`;

  return (
    <div className="flex justify-center">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className={cn('w-full h-auto', compact ? 'max-w-[440px]' : 'max-w-[600px]')} role="img" aria-label={`${fundCode} portföy ağı — ${sorted.length} hisse, balon alanı ağırlıkla orantılı`}>
        {/* Bağlantılar — kalınlık ağırlıkla orantılı */}
        {sorted.map((it, i) => {
          const a = angles[i], r = radii[i];
          const nx = Math.cos(a), ny = Math.sin(a);
          const c = colorFor(it.fark);
          return (
            <line key={`e-${it.kod}-${i}`}
              x1={CX + nx * (CENTER_R + 2)} y1={CY + ny * (CENTER_R + 2)}
              x2={CX + nx * (RING_R - r - 2)} y2={CY + ny * (RING_R - r - 2)}
              style={{ stroke: c.stroke }} strokeOpacity="0.28" strokeWidth={Math.max(0.6, (it.agirlik / maxW) * 3)} />
          );
        })}

        {/* Merkez */}
        <circle cx={CX} cy={CY} r={CENTER_R + 8} style={{ fill: centerColor }} fillOpacity="0.08" />
        <circle cx={CX} cy={CY} r={CENTER_R} style={{ fill: centerColor, stroke: centerColor }} fillOpacity="0.14" strokeWidth="2" />
        <text x={CX} y={CY - 14} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-1))' }} fontSize="16" fontWeight="700" fontFamily="Inter, system-ui">{fundCode}</text>
        {Number.isFinite(oneYearReturn ?? NaN) ? (
          <>
            <text x={CX} y={CY + 6} textAnchor="middle" style={{ fill: centerColor }} fontSize="18" fontWeight="800" fontFamily="JetBrains Mono, monospace">
              {centerIsPositive ? '+' : ''}{(oneYearReturn ?? 0).toFixed(2)}%
            </text>
            <text x={CX} y={CY + 20} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-3))' }} fontSize="9" fontFamily="Inter, system-ui">1Y getiri</text>
          </>
        ) : null}
        <text x={CX} y={CY + 36} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-2))' }} fontSize="9" fontFamily="Inter, system-ui">
          ilk {sorted.length}: {fmtPct(shownTotal)}{restTotal > 0.05 ? ` · diğer ${fmtPct(restTotal)}` : ''}
        </text>

        {/* Balonlar — alan ∝ ağırlık */}
        {sorted.map((it, i) => {
          const a = angles[i], r = radii[i];
          const bx = CX + RING_R * Math.cos(a);
          const by = CY + RING_R * Math.sin(a);
          const c = colorFor(it.fark);
          const sign = it.fark > 0 ? '+' : '';
          const big = r >= 34, mid = r >= 22;
          const kodFs = big ? 11 : mid ? 9.5 : 8;
          const wFs = big ? 14 : mid ? 11 : 8.5;
          return (
            <g
              key={`b-${it.kod}-${i}`}
              onClick={onSelect ? () => onSelect(it.kod) : undefined}
              style={onSelect ? { cursor: 'pointer' } : undefined}
              opacity={selected && selected !== it.kod ? 0.45 : 1}
            >
              <title>{hasFark ? `${it.kod}${it.ad ? ' — ' + it.ad : ''}\nAğırlık: %${it.agirlik.toFixed(2)}\nÖnceki ay: %${it.eskiAgirlik.toFixed(2)}\nFark: ${sign}${it.fark.toFixed(2)} puan` : `${it.kod}${it.ad ? ' — ' + it.ad : ''}\nAğırlık: %${it.agirlik.toFixed(2)}`}</title>
              <circle cx={bx} cy={by} r={r} style={{ fill: c.fill, stroke: selected === it.kod ? 'rgb(var(--c-accent))' : c.stroke }} strokeWidth={selected === it.kod ? 3 : big ? 1.8 : 1.3} />
              {mid ? (
                <>
                  <text x={bx} y={by - (big ? 9 : 5)} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-1))' }} fontSize={kodFs} fontWeight="700" fontFamily="Inter, system-ui">{it.kod}</text>
                  <text x={bx} y={by + (big ? 6 : 6)} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-1))' }} fontSize={wFs} fontWeight="800" fontFamily="JetBrains Mono, monospace">{fmtPct(it.agirlik, big ? 2 : 1)}</text>
                  {big && hasFark && (
                    <text x={bx} y={by + 20} textAnchor="middle" style={{ fill: c.text }} fontSize="9" fontWeight="600" fontFamily="JetBrains Mono, monospace">{sign}{it.fark.toFixed(2)}</text>
                  )}
                </>
              ) : (
                <>
                  <text x={bx} y={by - 1} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-1))' }} fontSize={kodFs} fontWeight="700" fontFamily="Inter, system-ui">{it.kod}</text>
                  <text x={bx} y={by + 8} textAnchor="middle" style={{ fill: 'rgb(var(--c-text-2))' }} fontSize={wFs} fontWeight="700" fontFamily="JetBrains Mono, monospace">{fmtPct(it.agirlik, 1)}</text>
                </>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/**
 * FundDistributionDetails — FVT distribution verisinden detayli hisse-bazli
 * portfoy icerigi. SPK aylik aciklamadan derlendigi icin genel-amac fonlar icin
 * guncel 1-30 gun gerililer olabilir, intraday revize olmaz.
 *
 * Gosterir: TOP-20 hisse (ad, sektor, mevcut agirlik %, onceki ay %, fark)
 *           + sektorel dagilim ozeti.
 */
function FundDistributionDetails({ loading, data }: {
  loading: boolean;
  data: {
    aciklamaTarihi: string | null;
    oncekiAy: number | null; oncekiYil: number | null;
    itemCount: number;
    items: Array<{ kod: string; ad: string; sektor: string; agirlik: number; eskiAgirlik: number; fark: number; etf: boolean; yabanci: boolean; }>;
    sektorler: Array<{ ad: string; pct: number }>;
  } | null;
}) {
  if (loading) {
    return (
      <div className="mt-5 border-t border-border pt-5">
        <div className="h-32 skeleton rounded" />
      </div>
    );
  }
  if (!data || data.items.length === 0) return null;

  const topItems = data.items.slice(0, 20);
  const toplam = data.items.reduce((s, x) => s + x.agirlik, 0);
  const AY_ADI = ['', 'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
    'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const oncekiAyLabel = data.oncekiAy && data.oncekiYil
    ? `${AY_ADI[data.oncekiAy] ?? ''} ${data.oncekiYil}`
    : 'önceki ay';

  return (
    <div className="mt-5 border-t border-border pt-5">
      <div className="mb-3 flex items-baseline justify-between flex-wrap gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-200">Portföy İçeriği (Hisse Bazlı)</h3>
          <p className="text-[10px] text-slate-500">
            SPK aylık açıklama · {data.itemCount} varlık · toplam %{toplam.toFixed(2)}
            {data.aciklamaTarihi && ' · ' + new Date(data.aciklamaTarihi).toLocaleDateString('tr-TR')}
          </p>
        </div>
      </div>

      {/* Sektörel özet chip'ler */}
      {data.sektorler.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-1.5">
          {data.sektorler.slice(0, 10).map((s) => (
            <span
              key={s.ad}
              className="inline-flex items-center gap-1 rounded-md border border-border bg-bg-soft px-2 py-0.5 text-[10px] text-slate-300"
              title={`${s.ad}: %${s.pct.toFixed(2)}`}
            >
              <span className="font-medium">{s.ad}</span>
              <span className="font-mono tabular-nums text-slate-400">%{s.pct.toFixed(1)}</span>
            </span>
          ))}
        </div>
      )}

      {/* Detaylı hisse tablosu */}
      <div className="overflow-x-auto -mx-4 sm:mx-0">
        <table className="w-full min-w-[640px] text-xs">
          <thead className="border-b border-border bg-bg-soft text-[10px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-2 py-2 text-left">#</th>
              <th className="px-2 py-2 text-left">Kod</th>
              <th className="px-2 py-2 text-left">Şirket / Sektör</th>
              <th className="px-2 py-2 text-right">Ağırlık</th>
              <th className="px-2 py-2 text-right">Önceki Ay</th>
              <th className="px-2 py-2 text-right">Fark</th>
            </tr>
          </thead>
          <tbody>
            {topItems.map((it, i) => {
              const positive = it.fark > 0;
              const negative = it.fark < 0;
              return (
                <tr key={it.kod + i} className="border-b border-border/60 hover:bg-bg-card/40">
                  <td className="px-2 py-2 text-[10px] text-slate-500 tabular-nums">{i + 1}</td>
                  <td className="px-2 py-2">
                    <Link
                      to={`/stock/${it.kod}`}
                      className="font-mono text-xs font-bold text-slate-100 hover:text-accent"
                    >
                      {it.kod}
                    </Link>
                    {it.etf && <span className="ml-1 text-[9px] text-accent">ETF</span>}
                    {it.yabanci === true && <span className="ml-1 text-[9px] text-slate-500">YAB</span>}
                  </td>
                  <td className="px-2 py-2">
                    <div className="truncate max-w-[280px] text-[11px] text-slate-200" title={it.ad}>{it.ad}</div>
                    {it.sektor && <div className="text-[9px] text-slate-500">{it.sektor}</div>}
                  </td>
                  <td className="px-2 py-2 text-right font-mono text-xs font-semibold tabular-nums text-slate-100">
                    %{it.agirlik.toFixed(2)}
                  </td>
                  <td className="px-2 py-2 text-right font-mono text-[11px] tabular-nums text-slate-500">
                    %{it.eskiAgirlik.toFixed(2)}
                  </td>
                  <td className={cn(
                    'px-2 py-2 text-right font-mono text-[11px] font-semibold tabular-nums whitespace-nowrap',
                    positive ? 'text-success' : negative ? 'text-danger' : 'text-slate-500',
                  )}>
                    {positive ? '+' : ''}{it.fark.toFixed(2)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data.items.length > 20 && (
        <p className="mt-2 text-[10px] text-slate-500 text-center">
          İlk 20 varlık gösteriliyor · Toplam {data.items.length} varlık
        </p>
      )}

      <p className="mt-3 text-[9px] text-slate-500 leading-relaxed">
        Önceki Ay = {oncekiAyLabel} dönemi portföy ağırlıkları. Fark pozitif ise fon o hissedeki pozisyonunu artırmış, negatif ise azaltmıştır.
        Veri kaynağı: KAP/SPK aylık portföy açıklamaları.
      </p>
    </div>
  );
}
