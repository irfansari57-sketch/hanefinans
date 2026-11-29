import { useMemo, useState, type ReactNode } from 'react';
import {
  BookOpen, TrendingUp, Landmark, Activity, ShieldAlert, Bitcoin, Calculator, GraduationCap,
  Search, ExternalLink, ChevronRight, Briefcase, Wallet, FileSpreadsheet, PiggyBank,
} from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { BESCalculator } from '@/components/domain/BESCalculator';
import { LoanCalculator } from '@/components/domain/LoanCalculator';
import { DepositCalculator } from '@/components/domain/DepositCalculator';
import { SavingsFinanceCalculator } from '@/components/domain/SavingsFinanceCalculator';
import { cn } from '@/lib/utils';
import { SeoHead } from '@/components/seo/SeoHead';

interface Topic {
  slug: string;
  title: string;
  icon: typeof BookOpen;
  tone: 'accent' | 'success' | 'warning' | 'danger';
  description: string;
  videoQuery: string;       // YouTube search query
  keyTerms: { term: string; def: string }[];
  bullets: string[];
  externalLinks?: { label: string; url: string }[];
  /** Geniş kapsamlı yazılı anlatım — section başlıklarıyla */
  sections?: { heading: string; body: string }[];
}

const TOPICS: Topic[] = [
  {
    slug: 'borsa-temelleri',
    title: 'Borsa Temelleri (BIST)',
    icon: TrendingUp,
    tone: 'accent',
    description:
      'Borsa nedir, BIST 100/30 endeksleri neyi gösterir, hisse senedi nasıl alınır-satılır? Yatırıma yeni başlayanlar için temel bilgi.',
    videoQuery: 'borsa istanbul nedir başlangıç',
    bullets: [
      'BIST 100: Borsa İstanbul\'da işlem gören en büyük 100 hissenin değerini gösteren endeks',
      'BIST 30: En büyük 30 hisse — VIOP30 vadeli kontratının dayanağı',
      'Hisse alıp satmak için aracı kurum (broker) gerekir: Midas, Garanti BBVA Yatırım, vb.',
      'Lot: Bir hisse alma birimi (Türkiye\'de 1 lot = 1 hisse)',
      'Komisyon: Her işlemde aracı kurum keser, %0.1-0.3 arası',
    ],
    keyTerms: [
      { term: 'Endeks', def: 'Belirli hisselerin ortalama değerini gösteren sayı' },
      { term: 'Volatilite', def: 'Fiyatın dalgalanma şiddeti' },
      { term: 'Likidite', def: 'Bir varlığın hızla nakde dönüşebilme derecesi' },
      { term: 'Spread', def: 'Alış ve satış fiyatı arasındaki fark' },
    ],
    externalLinks: [
      { label: 'KAP — Kamuyu Aydınlatma', url: 'https://www.kap.org.tr' },
      { label: 'BIST Resmi Sayfa', url: 'https://www.borsaistanbul.com' },
    ],
    sections: [
      {
        heading: 'Borsa nedir ve neden vardır?',
        body: 'Borsa, şirketlerin halka açılarak finansman bulduğu ve yatırımcıların bu şirketlere küçük paylar (hisse) alarak ortak olduğu organize bir pazardır. Borsa İstanbul (BIST), Türkiye\'nin tek menkul kıymetler borsasıdır ve dünyanın 30+ ülkesindeki yabancı yatırımcılar da burada işlem yapar. Bir hisse aldığında, o şirketin küçük bir parçasının sahibi olursun: şirket kâr ederse temettü (kâr payı) alırsın, hisse değeri yükselirse aradaki farkı satarak kazanırsın. Şirket kötü giderse hissen değer kaybeder — yani borsa garantili değil, fırsat ve risk birlikte gelir.',
      },
      {
        heading: 'BIST 100 ve BIST 30 endeksleri',
        body: 'BIST 100 endeksi, Borsa İstanbul\'da işlem gören en yüksek piyasa değerine ve likiditeye sahip 100 hisse senedinin ağırlıklandırılmış ortalamasıdır. Bu endeks, "piyasa nasıl?" sorusunun cevabıdır — bir gün BIST 100 %2 yükseldi diyorsak, ortalama olarak en büyük 100 şirket o gün %2 değerlendi demektir. BIST 30 ise BIST 100\'ün içindeki en büyük 30 hisseyi içerir; bunlar genelde bankalar, holding\'ler, Tüpraş, THYAO, Aselsan, Sabancı/Koç Holding gibi devlerdir. VIOP30 (Vadeli İşlem Opsiyon Piyasası 30) sözleşmeleri, BIST 30 endeksini dayanak alarak gelecek tarihli kontrat olarak işlem görür — kısa pozisyon açma ve kaldıraçlı işlem için kullanılır.',
      },
      {
        heading: 'İlk adım: Aracı kurum seçimi',
        body: 'Borsada işlem yapabilmek için SPK (Sermaye Piyasası Kurulu) lisanslı bir aracı kuruma yatırım hesabı açman gerekir. Türkiye\'de popüler tercihler: **Midas** (sıfır komisyon, mobil odaklı, yeni başlayanlara çok uygun), **Garanti BBVA Yatırım** (banka entegrasyonu, çoğu kişide zaten var), **İş Yatırım** (kurumsal güven, geniş ürün yelpazesi), **Gedik Yatırım**, **Yapı Kredi Yatırım**. Hesap açarken kimlik, ikametgah ve banka bilgilerin yeterli — online açılır. Komisyon yapısını mutlaka karşılaştır: bazıları sıfır, bazıları %0.05-0.25 arası işlem başına keser. Yıllık üyelik veya saklama ücreti olabilir.',
      },
      {
        heading: 'İşlem nasıl yapılır?',
        body: 'BIST\'in açılış-kapanış saatleri: Hafta içi 10:00 - 18:00 (öğle arası yok, sürekli işlem). Açılış öncesi 09:40-10:00 "açılış seansı"nda emirler toplanır ve 10:00\'da tek fiyattan eşleşir. Bir hisse satın almak için aracı kurumun uygulamasına gir, sembolü ara (örn. THYAO), "Limit" veya "Piyasa" emir tipini seç (Limit\'te fiyat belirtirsin, sadece o fiyat ve altına alır; Piyasa\'da güncel fiyattan hemen işlem olur), lot adedini gir (1 lot = 1 hisse) ve onayla. Satarken aynı süreç — pozisyonu kapatırsın. Komisyon her iki tarafta da kesilir; vergisel olarak 2 yıldan az tutulan hisselerde kâr stopaja tabidir.',
      },
    ],
  },
  {
    slug: 'yatirim-fonlari',
    title: 'Yatırım Fonları (TEFAS)',
    icon: Landmark,
    tone: 'success',
    description:
      'Fonlar nedir, neden tercih edilir, getiri nasıl ölçülür, ücretler nelerdir? TEFAS sisteminde işlem nasıl yapılır?',
    videoQuery: 'yatırım fonu nedir TEFAS',
    bullets: [
      'Fon = Profesyonel yöneticinin senin paranı çeşitli varlıklara dağıtması',
      'TEFAS: Türkiye Elektronik Fon Alım Satım Platformu — tüm fonlara tek noktadan ulaş',
      'Fon türleri: Para piyasası, hisse senedi, borçlanma araçları, fon sepeti, kıymetli madenler, katılım',
      'Yıllık yönetim ücreti %0.5-3 arası — getiriden düşülür',
      'Vergi: Hisse fonlarda stopaj %0 (3 yıl elinde tut), diğerlerde %10',
    ],
    keyTerms: [
      { term: 'NAV', def: 'Net Asset Value — fonun bir biriminin değeri (Birim Pay Değeri)' },
      { term: 'Stopaj', def: 'Vergi kesintisi — banka tarafından otomatik' },
      { term: 'Şemsiye', def: 'Aynı portföy yönetim şirketinin fon kategorisi' },
      { term: 'Karşılaştırma ölçütü', def: 'Fonun başarısını ölçen referans endeks (örn. BIST 100)' },
    ],
    externalLinks: [
      { label: 'TEFAS Resmi', url: 'https://www.tefas.gov.tr' },
      { label: 'Fintables Fon Karşılaştırma', url: 'https://fintables.com/fonlar' },
    ],
    sections: [
      {
        heading: 'Yatırım fonu nedir?',
        body: 'Yatırım fonu, profesyonel bir portföy yöneticisinin senin paranı diğer yatırımcıların parasıyla birleştirip belirli bir stratejiye göre yatırım yaptığı havuzdur. Tek başına 100 farklı hisse alamazsın, ama bir hisse senedi fonu seninkilerden alarak bunu yapar. Bu sayede otomatik çeşitlendirme elde edersin ve uzman yönetimine erişirsin. Karşılığında yıllık yönetim ücreti ödersin (%0.5-3 arası). Fon büyüdükçe yönetim daha verimli olur; küçük yatırımcı için en kolay yatırım aracıdır.',
      },
      {
        heading: 'TEFAS sistemi nasıl çalışır?',
        body: 'TEFAS (Türkiye Elektronik Fon Alım Satım Platformu), Türkiye\'deki tüm yatırım fonlarına tek bir bankadan/aracı kurumdan ulaşmanı sağlar. Eskiden Garanti fonu için Garanti hesabı, İş Bankası fonu için İş Bankası hesabı gerekiyordu; artık herhangi birinden hepsine erişirsin. Fon alım emri verdiğinde işlem T+1 (bir iş günü sonrası) NAV fiyatından gerçekleşir — yani bugün verdiğin emrin fiyatı yarınki NAV\'da netleşir. Satışta T+2 yani 2 iş günü sonra paran hesabına geçer. Hisse senedi fonları ise T+1\'dir.',
      },
      {
        heading: 'Hangi fon kategorisi sana uygun?',
        body: 'Risk iştahına ve yatırım vadeye göre seçim yap: **Para Piyasası fonları** (kısa vadeli, çok düşük risk, %20-50 yıllık getiri — kasaya benzer); **Borçlanma Araçları fonları** (devlet/şirket tahvilleri, orta risk); **Hisse Senedi fonları** (BIST hisselerine yatırım, yüksek risk yüksek getiri potansiyeli); **Fon Sepeti fonları** (birden fazla fona dağıtım); **Kıymetli Madenler fonları** (altın/gümüş bazlı); **Değişken fonlar** (yöneticiye geniş yetki); **Katılım fonları** (faizsiz, İslami finans kurallarına uygun). 1-2 yıllık vadede emekli olacaksan para piyasası, 10+ yıl vadeli birikim için hisse fonu tercih et.',
      },
    ],
  },
  {
    slug: 'teknik-analiz',
    title: 'Teknik Analiz',
    icon: Activity,
    tone: 'accent',
    description:
      'RSI, MACD, Bollinger, hareketli ortalamalar... Grafiklerdeki desenleri okuma sanatı. Kısa vadeli yatırımcı için temel.',
    videoQuery: 'teknik analiz RSI MACD türkçe',
    bullets: [
      'RSI (Relative Strength Index): 0-100 arası — 70 üstü aşırı alım, 30 altı aşırı satım',
      'MACD: İki hareketli ortalamanın farkı — pozitif kesişim bullish sinyal',
      'Bollinger Bandı: Fiyatın volatiliteye göre üst/alt sınırı',
      'Destek/Direnç: Fiyatın yatay olarak takıldığı seviyeler',
      'Hacim önemli — fiyat hareketini doğrular',
    ],
    keyTerms: [
      { term: 'Trend', def: 'Fiyatın genel yönü (yükseliş/yatay/düşüş)' },
      { term: 'Mum Çubuğu', def: 'Belirli zaman aralığının open-high-low-close değerlerini gösteren grafik' },
      { term: 'Boğa (Bull)', def: 'Yükseliş eğilimi' },
      { term: 'Ayı (Bear)', def: 'Düşüş eğilimi' },
      { term: 'Fibonacci', def: 'Doğal sayı dizisi tabanlı destek/direnç seviyeleri' },
    ],
    sections: [
      {
        heading: 'Teknik analiz nedir, neden işe yarar?',
        body: 'Teknik analiz, geçmiş fiyat ve hacim verilerinden geleceği tahmin etmeye çalışan disiplindir. Temel mantık şudur: piyasa katılımcılarının kolektif davranışı tekrarlayan örüntüler oluşturur. Bir hisse her seferinde belirli bir fiyat seviyesinde dirence çarpıyorsa, oradaki satıcılar olası önümüzdeki seferde de aktif olacaktır. Teknik analiz "ne kadar zaman tutmalıyım" sorusuna değil, "şu anda almak/satmak iyi mi" sorusuna cevap arar. Temel analiz (şirketin finansalları) ile birlikte kullanılınca güçlü olur — sadece grafik bakmak yeterli değildir.',
      },
      {
        heading: 'RSI, MACD, Bollinger nasıl okunur?',
        body: '**RSI (Relative Strength Index, 14 günlük):** 0-100 arası bir göstergedir. 70 üstü "aşırı alım" — fiyat hızla yükselmiş, geri çekilme bekleyebilirsin. 30 altı "aşırı satım" — düşüş bitmiş olabilir, toparlanma sinyali. RSI tek başına alış-satış emri vermez ama trend tersine dönmeden önce uyarır. **MACD (Moving Average Convergence Divergence):** İki üstel hareketli ortalamanın (12 ve 26 günlük) farkı + 9 günlük sinyal çizgisi. MACD çizgisi sinyali yukarı keserse "bullish cross" (alış sinyali), aşağı keserse "bearish cross" (satış sinyali). **Bollinger Bantları:** 20 günlük ortalama etrafında 2 standart sapma genişliğinde bir kanal. Fiyat üst bandı geçerse aşırı alım, alt bandın altına düşerse aşırı satım. Bantlar daralırsa volatilite düşük (sıkışma) — sonra büyük hareket gelir.',
      },
      {
        heading: 'EMA pozisyonları ile trend okuma',
        body: 'EMA (Exponential Moving Average), yeni fiyatlara daha fazla ağırlık veren hareketli ortalama türüdür. InvestliQ BIST analizinde EMA 5, 8, 13, 21, 55 ve 200 kullanılır. **EMA 5-13:** Çok kısa vadeli trend (scalping). **EMA 21-55:** Kısa-orta vadeli trend (1-3 hafta). **EMA 200:** Uzun vadeli trend (yıllık). Fiyat EMA 200\'ün üstündeyse hisse "uzun vadeli boğa modunda" — düşüşler alım fırsatı. Altındaysa "uzun vadeli ayı" — yükselişler satış fırsatı olabilir. EMA 5 ve EMA 13\'ün kesişimi (golden cross / death cross) kısa vadeli trend dönüşü sinyalidir. MA8 fiyatı ise günlük (1D) 8 periyodluk basit ortalamadır — kısa vadeli swing trade için referans seviye.',
      },
      {
        heading: 'Destek-direnç ve hacim',
        body: 'Destek, fiyatın takıldığı ve aşağı geçmediği seviyedir — alıcıların güçlü olduğu yer. Direnç, fiyatın geçmediği üst seviye — satıcıların aktif olduğu yer. Bir direnç kırılırsa eski direnç yeni destek olur. Hacim her zaman doğrulayıcıdır: yüksek hacimle gelen yükseliş güvenilir, düşük hacimde olan yükseliş "boş yükseliş" olabilir. Profesyoneller hacmi takip etmeden teknik analiz yapmaz. ADX (Average Directional Index) trend gücünü ölçer: 25 üstü güçlü trend, altı kararsız piyasa demektir.',
      },
    ],
  },
  {
    slug: 'bilanco-okuryazarligi',
    title: 'Bilanço Okuryazarlığı',
    icon: FileSpreadsheet,
    tone: 'accent',
    description:
      'Üç temel tablo (bilanço, gelir tablosu, nakit akış) nasıl okunur, hangi oranlara bakılır, rakamlarla oynandığında hangi izler kalır? KAP\'taki finansal raporu kendi başına okuyabilmen için.',
    videoQuery: 'bilanço okuma rehberi temel analiz',
    bullets: [
      'Üç tablo tek hikâye anlatır: Bilanço = fotoğraf (an), Gelir tablosu = film (dönem), Nakit akış = gerçek para hareketi',
      'Kâr görüş meselesidir, nakit gerçektir: Net kâr artarken faaliyet nakit akışı düşüyorsa dur ve sor',
      'Dört kritik oran: Cari oran, Net borç/FAVÖK, Brüt kâr marjı, Faaliyet nakit akışı / Net kâr',
      'En sık hile izleri: şişen alacaklar, biriken stoklar, "diğer gelirler"le kurtarılan kâr, aktifleştirilen giderler, sürekli tek seferlik kalemler',
      'BIST şirketlerinde enflasyon muhasebesi (TMS 29) 2024\'ten beri uygulanıyor — "parasal kazanç/kayıp" satırını anlamadan net kârı yorumlama',
      'Her zaman dipnotları oku: tablolar ne olduğunu, dipnotlar neden olduğunu söyler',
    ],
    keyTerms: [
      { term: 'FAVÖK (EBITDA)', def: 'Faiz, amortisman ve vergi öncesi kâr — ana işin nakit üretme gücünün kaba ölçüsü' },
      { term: 'İşletme sermayesi', def: 'Dönen varlıklar − kısa vadeli yükümlülükler; günlük faaliyeti çeviren para' },
      { term: 'Faaliyet nakit akışı (FNA)', def: 'Ana faaliyetten kasaya gerçekten giren/çıkan para; kârdan farklı olarak manipüle etmesi zordur' },
      { term: 'Serbest nakit akışı', def: 'FNA − yatırım harcamaları (capex); ortaklara/borçlulara dağıtılabilecek gerçek para' },
      { term: 'Net borç', def: 'Toplam finansal borç − nakit ve benzerleri; borçluluğun gerçek büyüklüğü' },
      { term: 'Alacak devir süresi (DSO)', def: 'Satışın tahsil edilmesi için geçen ortalama gün; uzuyorsa ya müşteri ödemiyor ya satış şişirilmiş' },
      { term: 'Parasal kazanç/kayıp', def: 'Enflasyon muhasebesinde (TMS 29) net parasal pozisyondan doğan kalem; nakit tutan kaybeder, borçlu kazanır' },
      { term: 'Tek seferlik kalem', def: 'Tekrarlanmayan gelir/gider (varlık satışı, dava, yeniden değerleme); normalleştirilmiş kârdan çıkarılmalı' },
    ],
    externalLinks: [
      { label: 'KAP — Finansal Raporlar', url: 'https://www.kap.org.tr/tr/bildirim-sorgu' },
      { label: 'SPK — Finansal Raporlama Tebliği (II-14.1)', url: 'https://www.spk.gov.tr/' },
      { label: 'KGK — TFRS/TMS Standartları', url: 'https://www.kgk.gov.tr/' },
    ],
    sections: [
      {
        heading: 'Üç tablo, tek hikâye',
        body: 'Bir şirketin finansal raporu üç ana tablodan oluşur ve üçü birbirini doğrular. **Bilanço (finansal durum tablosu)** belirli bir günün fotoğrafıdır: şirketin neye sahip olduğu (varlıklar), kime borçlu olduğu (yükümlülükler) ve ortaklara kalanı (özkaynak). Temel eşitlik: **Varlıklar = Yükümlülükler + Özkaynak**. **Gelir tablosu (kâr/zarar)** bir dönemin filmidir: satışlardan başlayıp maliyetleri, giderleri, finansman kalemlerini ve vergiyi düşerek net kâra ulaşır. **Nakit akış tablosu** ise aynı dönemde kasaya gerçekten ne girip çıktığını üç başlıkta gösterir: faaliyet, yatırım, finansman. Neden üçü birden? Çünkü gelir tablosu "tahakkuk esası"yla çalışır — mal teslim edildiğinde satış yazılır, para tahsil edilmese bile. Nakit akış tablosu bu boşluğu kapatır. **Altın kural: kâr bir görüştür, nakit bir gerçektir.** Bir şirketin net kârı yıllarca artarken faaliyet nakit akışı zayıfsa, kâr ya tahsil edilemeyen alacaklarda ya satılamayan stoklarda birikiyordur.',
      },
      {
        heading: 'Bilanço: nereye bakılır?',
        body: 'Bilançoyu yukarıdan aşağı değil, **sorularla** oku. (1) **Likidite:** Dönen varlıklar kısa vadeli borçları karşılıyor mu? *Cari oran* = Dönen varlık / KV yükümlülük; 1,2–2,0 arası genelde sağlıklı, 1\'in altı kısa vadeli sıkışma işareti. Stokları çıkarıp bakan *asit-test oranı* daha sert bir testtir. (2) **Borçluluk:** *Net borç* = finansal borçlar − nakit. Tek başına büyüklüğü değil, kazanca oranı önemlidir: *Net borç / FAVÖK* 3\'ün üzerindeyse şirket kârının üç yılını borca ayırmak zorunda demektir; sektöre göre değişir (GYO ve enerji daha yüksek taşır). Borcun vadesi de kritik: kısa vadeli borç ağırlıklıysa yenileme (refinansman) riski var. **Döviz borcu olan bir şirkette TL geliri varsa kur riski bilançonun ortasında durur.** (3) **Varlık kalitesi:** Ticari alacaklar ve stoklar satışlara göre hangi hızla büyüyor? Alacak satıştan hızlı büyüyorsa müşteriler ödemiyor ya da satış vadeli zorlanarak yapılıyor. *Şerefiye* ve *maddi olmayan duran varlıklar* özkaynağın büyük kısmını oluşturuyorsa, özkaynak kâğıt üstünde şişmiş olabilir; değer düşüklüğü testi dipnotunu oku. (4) **Özkaynak:** Geçmiş yıl kârları birikiyor mu, yoksa sürekli sermaye artırımıyla mı ayakta duruyor? Bedelli sermaye artırımı sık tekrarlanıyorsa işletme kendi nakdini üretemiyor demektir.',
      },
      {
        heading: 'Gelir tablosu: kârın kalitesi',
        body: 'Net kâr tek bir sayıdır ama ona giden yol her şeyi anlatır. Satır satır in: **Hasılat → Brüt kâr → Esas faaliyet kârı → FAVÖK → Vergi öncesi kâr → Net kâr.** *Brüt kâr marjı* (brüt kâr / hasılat) şirketin fiyatlama gücünü gösterir; birkaç çeyrek üst üste daralıyorsa maliyet artışını müşteriye yansıtamıyordur. *Esas faaliyet kârı* ana işin kârıdır; bunun altındaki "diğer faaliyetlerden gelirler", "yatırım faaliyetlerinden gelirler" ve "finansman gelirleri" ana iş değildir. **Kârın kalitesi testi:** Net kârın ne kadarı esas faaliyetten geliyor? Esas faaliyet zararda ama net kâr pozitifse, kâr kur farkı, faiz geliri, varlık satışı ya da yeniden değerleme gibi tekrarlanmayan kaynaklardan geliyordur — bu kâra çarpan uygulamak hatadır. *Normalleştirilmiş kâr* için tek seferlik kalemleri çıkar. Çeyrekleri **bir önceki yılın aynı çeyreğiyle** kıyasla (mevsimsellik); kümülatif 12 aylık (TTM) rakam dalgalanmayı yumuşatır. Son olarak hasılat büyümesini hacim mi fiyat mı sürüklüyor? Enflasyon dönemlerinde nominal hasılat artışı yanıltıcıdır — reel büyüme için enflasyondan arındır.',
      },
      {
        heading: 'Nakit akış tablosu: gerçeğin tablosu',
        body: 'Üç bölümünü ayrı oku. **Faaliyet nakit akışı (FNA):** Ana işin ürettiği nakit. Sağlıklı şirkette FNA, net kâra yakın ya da üstündedir (amortisman gayri nakdi gider olduğu için eklenir). **FNA / Net kâr oranı sürekli 1\'in çok altındaysa** kâr nakde dönmüyordur. Bu bölümde "işletme sermayesindeki değişimler" satırına bak: alacak ve stok artışı nakdi emer. **Yatırım nakit akışı:** Negatif olması normaldir (makine, tesis, satın alma). Ama büyük pozitif yatırım nakit akışı varlık satışı demektir — şirket büyümüyor, küçülüyor olabilir. *Serbest nakit akışı* = FNA − capex; pozitif ve istikrarlıysa temettü ve borç azaltma kapasitesi vardır. **Finansman nakit akışı:** Borç alma/ödeme, temettü, sermaye artırımı. Faaliyetten nakit üretmeyip sürekli borç ve sermaye artırımıyla yaşayan şirket, finansman bölümü hep pozitif olandır. **Tehlike kombinasyonu:** FNA negatif + yatırım pozitif (varlık satışı) + finansman pozitif (borçlanma) = işletme kendi kendini finanse edemiyor, varlık satıp borçlanarak ayakta duruyor.',
      },
      {
        heading: 'Enflasyon muhasebesi (TMS 29) — 2024 sonrası BIST\'e özel',
        body: 'Türkiye\'de 2024 yılından itibaren halka açık şirketler finansal tablolarını **enflasyona göre düzeltilmiş** sunuyor. Bu, karşılaştırmalı okumayı değiştirir: önceki dönem rakamları da bugünkü satın alma gücüne çekilir, bu yüzden "geçen yıla göre %40 büyüme" gibi nominal artışlar kaybolur; gerçek (reel) büyüme görünür. Gelir tablosuna **"net parasal pozisyon kazancı/kaybı"** satırı eklenir: nakit ve alacak gibi parasal varlık tutan şirket enflasyondan kaybeder (kayıp yazar), borçlu şirket kazanır (kazanç yazar). **Dikkat:** Yüksek borçlu bir şirketin net kârı bu kalemle "parlıyor" olabilir — bu bir nakit kazanç değildir. Stoklar ve maddi duran varlıklar endekslendiği için brüt kâr marjı da önceki yıllardan farklı görünür. Pratik kural: TMS 29 sonrası raporlarda **FAVÖK ve faaliyet nakit akışını** ana ölçüt al; net kârı parasal kazanç/kayıp satırını ayırarak oku. Şirketler arası kıyasta hepsinin aynı standartla raporladığından emin ol (dönem geçişlerinde karışık raporlar oldu).',
      },
      {
        heading: 'Rakamlarla oynandığında kalan izler',
        body: 'Finansal tablolar denetimden geçer ama muhasebe standartları yorum alanı bırakır; "yaratıcı muhasebe" çoğu zaman yasal sınırda, bazen ötesindedir. Yatırımcının görevi suç tespiti değil, **tutarsızlık yakalamaktır**. En sık görülen kalıplar: **(1) Erken/şişirilmiş hasılat:** Satış artıyor ama ticari alacaklar satıştan hızlı büyüyor; alacak devir süresi uzuyor; dönem sonu (özellikle 4. çeyrek) satışları anormal yüksek. Grup içi/ilişkili taraflara satış payı artıyorsa dipnotu oku. **(2) Stok oyunu:** Stoklar satıştan hızlı büyüyor ve stok devir hızı düşüyor; eskiyen stok için karşılık ayrılmıyor → brüt marj yapay yüksek kalır. **(3) Giderin aktifleştirilmesi:** Normalde gider yazılması gereken harcama (geliştirme, yazılım, bakım) "yatırım" diye bilançoya alınır; kâr artar, nakit akışı artmaz. Maddi olmayan duran varlıkların hızlı büyümesi ipucudur. **(4) Tek seferlik kalemlerin sürekliliği:** Her çeyrek "tek seferlik" bir gelir varsa tek seferlik değildir. Varlık satış kârı, yeniden değerleme kazancı, dava geliri esas faaliyete karıştırılmış olabilir. **(5) Karşılık ve amortisman ayarı:** Şüpheli alacak karşılığı azaltılır, faydalı ömür uzatılır (amortisman düşer) → kâr artar. Muhasebe politikası değişikliği dipnotu bunu açıklar. **(6) Bilanço dışı yükümlülük:** Kefaletler, teminatlar, türev pozisyonları, iştirak borçları; "Taahhütler ve koşullu yükümlülükler" dipnotunda saklanır. **(7) İlişkili taraf işlemleri:** Ortaklara/grup şirketlerine verilen borçlar, piyasa dışı fiyatla alım-satım. Nakit ana şirkete akıyorsa azınlık ortağı kaybeder. **Yakalama yöntemi:** FNA ile net kârın yönünü kıyasla; alacak/stok/hasılat büyümelerini yan yana koy; "diğer" başlıklı kalemlerin payına bak; bağımsız denetçi görüşünü oku (*şartlı görüş*, *görüş bildirmekten kaçınma* veya *"kilit denetim konuları"*ndaki uyarılar ciddi sinyaldir); denetçi değişikliği ve mali tablo yayın gecikmesi kırmızı bayraktır.',
      },
      {
        heading: 'Beş dakikalık kontrol listesi',
        body: 'Bir KAP raporunu açtığında şu sırayla git: **1)** Bağımsız denetçi görüşü ne? Olumlu dışındaysa dur. **2)** Hasılat, brüt kâr, esas faaliyet kârı, net kâr — dördü aynı yönde mi? Ayrışıyorsa nedenini gelir tablosunun alt satırlarında bul. **3)** Faaliyet nakit akışı / net kâr: 0,8\'in üzerinde mi? **4)** Ticari alacak ve stok büyümesi hasılat büyümesinin altında mı? **5)** Net borç / FAVÖK: 3\'ün altında mı, vade yapısı nasıl, döviz borcu var mı? **6)** Özkaynak kârla mı büyüyor, sermaye artırımıyla mı? **7)** İlişkili taraf dipnotunda alacak/borç büyük mü? **8)** Son 4 çeyrekte kaç "tek seferlik" kalem var? **9)** Parasal kazanç/kayıp net kârın ne kadarı? **10)** Muhasebe politikası değişikliği var mı? Bu on sorudan üçü ya da daha fazlası "sorunlu" çıkıyorsa, hisse ucuz görünse bile neden ucuz olduğunu anlamadan karar verme. **Bu bölüm eğitim amaçlıdır; yatırım tavsiyesi değildir.** Şirket finansallarını investliQ\'da hisse detayındaki "Temel" sekmesinden, ham raporu ise KAP\'tan okuyabilirsin.',
      },
    ],
  },
  {
    slug: 'risk-yonetimi',
    title: 'Risk Yönetimi',
    icon: ShieldAlert,
    tone: 'danger',
    description:
      'Borsada kazanmaktan çok kaybetmemek önemli. Stop-loss, pozisyon büyüklüğü, çeşitlendirme nasıl yapılır?',
    videoQuery: 'risk yönetimi yatırım stop loss',
    bullets: [
      '1-2 kuralı: Tek bir işlemde sermayenin %1-2\'sinden fazlasını riske atma',
      'Stop-loss: Kayıp belirli seviyeye geldiğinde otomatik satış emri',
      'Çeşitlendirme (diversification): Tek hisseye/sektöre fazla yüklenme',
      'Risk-getiri oranı: 1:2 veya 1:3 olmalı (1 lira riske için 2-3 lira hedef)',
      'Duygusal karar verme — en büyük düşman; plan yap, plana uy',
    ],
    keyTerms: [
      { term: 'Stop-Loss', def: 'Belirli zarar seviyesinde otomatik satış' },
      { term: 'Take-Profit', def: 'Belirli kar seviyesinde otomatik satış' },
      { term: 'Drawdown', def: 'Portföyün en yüksek değerine göre en düşük noktası' },
      { term: 'Sharpe Oranı', def: 'Risk başına getiri ölçüsü' },
    ],
    sections: [
      {
        heading: 'Risk yönetimi: kazanmaktan önemli',
        body: 'Borsada uzun vadeli başarının %80\'i risk yönetimine, %20\'si analize bağlıdır. Çünkü %50 düşüşten kurtulmak için %100 kazanman gerekir — yani büyük kayıpları engellemek küçük kazançlardan kıymetlidir. Profesyonel trader\'lar her zaman "kaybedersem ne olur?" diye sorarak işleme girer. Sermayenin tamamını tek hisseye yatırmak, kaldıraçlı işlem yapmak, stop-loss kullanmamak, duygusal karar vermek — bunların hepsi kısa zamanda hesabı sıfırlar. Profesyonel risk yönetimi 4 ayak üzerinde durur: pozisyon büyüklüğü, stop-loss, çeşitlendirme ve psikolojik disiplin.',
      },
      {
        heading: 'Pozisyon büyüklüğü hesaplama',
        body: '**1-2 kuralı:** Tek bir işlemde sermayenin en fazla %1-2\'sini riske at. Örnek: 100.000₺ portföyün varsa, bir işlemde 1.000-2.000₺\'den fazla kaybetme planı yapma. Hesaplama: Pozisyon büyüklüğü = (Riske atılan tutar) / (giriş fiyatı - stop fiyatı). Örnek: THYAO\'yu 320₺\'den alıyorsun, stop seviyesi 310₺ (10₺ risk per hisse). 1.000₺ kaybetmeye razıysan: 1.000 / 10 = 100 lot. Bu hesabı yapmadan "100 lot THYAO alayım" demek, ne kadar riske attığını bilmemek demektir. Risk-getiri oranı: hedef kâr en az risk\'in 2-3 katı olmalı (1:2 veya 1:3). 1.000₺ riske at, hedefin 2.000-3.000₺ kâr olsun.',
      },
      {
        heading: 'Stop-Loss neden zorunlu?',
        body: 'Stop-loss, fiyat belirli seviyeye düştüğünde otomatik satış emridir. Borsanın en güçlü kuralı: "Önce sermayeni koru, sonra büyüt." Stop-loss kullanmayanlar genelde şöyle hata yapar: hisse %5 düşer, "biraz daha bekleyim toparlanır" derler, %15 düşer, "şimdi satarsam zarar realize olur" derler, %30 düşer ve artık çıkamazlar. Bu psikolojik tuzağı kırmanın tek yolu işleme girmeden önce stop-loss seviyesini belirleyip sisteme tanıtmaktır. Teknik stop: önemli destek seviyesinin biraz altı. Yüzde bazlı stop: girdiğin fiyatın %5-8 altı (uzun vadeli yatırımda). Volatilite bazlı stop: ATR (Average True Range) kullanarak hesapla.',
      },
      {
        heading: 'Çeşitlendirme ve sektör dağılımı',
        body: 'Tüm yumurtaları aynı sepete koyma. Sermayenin %20\'sinden fazlasını tek hisseye, %40\'tan fazlasını tek sektöre yatırma. Bankacılık tek başına portföyün yarısıysa, bir CBRT faiz kararı seni mahvedebilir. Sağlıklı bir BIST portföyü: bankacılık (%15-20), holding (%10-15), savunma sanayii (%10), enerji (%10-15), perakende-tüketici (%10), demir-çelik (%5-10), gayrimenkul (%5), ulaşım/havayolu (%5-10), nakit/altın (%10-15). Korelasyon önemli: GARAN, AKBNK, ISCTR aynı yönde hareket eder; üçünü birden almak çeşitlendirme değildir.',
      },
    ],
  },
  {
    slug: 'kripto',
    title: 'Kripto Para',
    icon: Bitcoin,
    tone: 'warning',
    description:
      'Bitcoin nedir, blockchain nasıl çalışır, altcoin/stablecoin/DeFi kavramları, kripto borsasına nasıl giriş yapılır?',
    videoQuery: 'kripto para nedir bitcoin başlangıç',
    bullets: [
      'Bitcoin (BTC): İlk ve en büyük kripto para — sınırlı arz (21M)',
      'Ethereum (ETH): Akıllı kontrat platformu — DeFi ekosisteminin temeli',
      'Stablecoin: USDT, USDC — sabit USD değeri tutan kriptolar',
      'Altcoin: Bitcoin dışındaki tüm kriptolar (ETH, SOL, ADA vb.)',
      'Kripto borsaları: Binance, Bybit, OKX — Türkiye\'de Paribu, BTCTurk',
      'Risk: Volatilite çok yüksek, regülasyon belirsiz',
    ],
    keyTerms: [
      { term: 'Cüzdan', def: 'Kriptonu sakladığın yazılım/donanım (private key sahibi)' },
      { term: 'DeFi', def: 'Decentralized Finance — aracısız finansal hizmetler' },
      { term: 'Staking', def: 'Kriptonu kilitleyip getiri kazanma' },
      { term: 'Gas fee', def: 'Ethereum işlem ücreti' },
      { term: 'NFT', def: 'Non-Fungible Token — benzersiz dijital varlık' },
    ],
    sections: [
      {
        heading: 'Bitcoin ve blockchain temelleri',
        body: 'Bitcoin (BTC), 2009\'da Satoshi Nakamoto takma adlı kişi/grup tarafından oluşturulmuş ilk merkeziyetsiz dijital paradır. Blockchain (zincir bloklar), her işlemin onaylanıp şifrelendiği ve binlerce bilgisayara dağıtıldığı bir kayıt defteridir — yani kimse bir kaydı silemez veya değiştiremez. Bitcoin\'in en kritik özelliği sınırlı arzıdır: toplam 21 milyon BTC üretilecek ve sonra hiç yenisi olmayacak. Şu an 19.7+ milyon dolaşımdadır. Bu kıtlık, Bitcoin\'i "dijital altın" yapan özelliktir. Madencilik (mining), bilgisayarların matematik problemleri çözerek yeni blok ekleme ve karşılığında yeni BTC kazanma sürecidir.',
      },
      {
        heading: 'Ethereum ve akıllı sözleşmeler',
        body: 'Ethereum (ETH), 2015\'te Vitalik Buterin tarafından kurulan, sadece para transferi değil "akıllı sözleşme" (smart contract) çalıştıran blockchain platformudur. Akıllı sözleşme, koşullar gerçekleştiğinde otomatik çalışan programdır — örnek: "Eğer X tarihinde Y olursa ödeme Z\'ye git". DeFi (decentralized finance) ekosisteminin temelidir: Uniswap (decentralized exchange), Aave (borç-mevduat), Compound, MakerDAO\'da sabitcoin DAI. Ethereum 2022\'de "Merge" güncellemesi ile Proof-of-Stake\'e geçti — artık madencilik değil staking ile blok onaylanıyor, %99 daha az enerji harcanıyor.',
      },
      {
        heading: 'Türkiye\'de kripto: borsalar ve regülasyon',
        body: 'Türkiye\'de kripto ticareti yasal ancak ödeme aracı olarak kullanmak yasaktır (2021 BDDK kararı). Yerli borsalar: **Paribu** (Türkiye\'nin en büyük kripto borsası, lira mevduat), **BTCTurk** (eski), **BiLira/BLP**. Yurtdışı: **Binance**, **Bybit**, **OKX** (TR çıkarımı zor, KYC sıkı). 2024-2026 arasında SPK kripto regülasyonu netleşmeye başladı, lisanslı borsalar listelendi. Vergi: 2026 itibariyle kripto kazançları beyana tabi tutulmaya başlandı, kazançlar gelir vergisinde olabilir — güncel mevzuatı GİB\'den takip et. Soğuk cüzdan (hardware wallet — Ledger, Trezor) büyük tutarlar için zorunlu güvenlik tedbiridir.',
      },
      {
        heading: 'Kripto yatırımının riskleri',
        body: 'Volatilite kripto dünyasının doğasıdır: bir günde %30-50 düşüş normaldir, bir ayda %80 düşüş yaşandı (örn. 2022 Luna çöküşü). Buna ek riskler: regülasyon belirsizliği (devletler yasak getirebilir), borsa iflası (FTX 2022\'de battı, kullanıcı paraları yandı), hack/scam (rugpull, fake projeler), private key kaybı (kaybedince paran sonsuza kadar gider). Tavsiye: Tüm net varlığının en fazla %5-10\'unu kriptoya ayır. Sadece BTC ve ETH ile başla (büyük çoğunluk altcoin\'lere yatırım sonunda kaybeder). Soğuk cüzdan kullan, borsada uzun süreli para tutma. "Kaybedebileceğin parayı" yatır kuralı kripto için iki kat geçerli.',
      },
    ],
  },
  {
    slug: 'vergi-mevzuat',
    title: 'Vergi & Mevzuat',
    icon: Calculator,
    tone: 'success',
    description:
      'Yatırım gelirleri nasıl vergilendirilir, beyan ne zaman gerekir, indirimler nelerdir? Türkiye için 2026 kuralları.',
    videoQuery: 'borsa vergisi türkiye stopaj',
    bullets: [
      'Hisse senedi: 2 yıldan az tutuşta kar %15 stopaj, 2+ yıl (730 gün) tutuşta vergi yok',
      'Fonlar: TEFAS hisse yoğun fon %0 · Diğer fonlar (para piyasası, borçlanma, sepet, değişken, altın) %17.5 · TEFAS dışı serbest hisse yoğun fon %17.5 (27 Mart 2026 Cumhurbaşkanlığı kararı)',
      'Mevduat TL (9 Temmuz 2025 sonrası): 6 aya kadar %17.5 · 6-12 ay %15 · 1 yıldan uzun %10',
      'Yabancı para (USD/EUR) mevduat: %20-25 arası (TL\'ye geçişi caydırma politikası)',
      'Kripto: 2026 itibariyle kazanç beyana tabi (mevzuat gelişiyor — güncel takip et)',
      'Temettü: Stopaj %10-15 · MSİ beyan sınırı 2026 için 22.000 TL',
    ],
    keyTerms: [
      { term: 'Stopaj', def: 'Kaynağında kesilen vergi' },
      { term: 'KDV', def: 'Katma Değer Vergisi (yatırım kazançlarında uygulanmaz)' },
      { term: 'Damga vergisi', def: 'Sözleşme bazlı vergi' },
      { term: 'GMSI', def: 'Gayrimenkul Sermaye İradı (kira gelirleri vergisi)' },
    ],
    externalLinks: [
      { label: 'GİB — Gelir İdaresi', url: 'https://www.gib.gov.tr' },
    ],
    sections: [
      {
        heading: 'Borsa kazançlarının vergilendirilmesi',
        body: 'Türkiye\'de hisse senedi yatırım kazançlarının vergilendirilmesi tutuş süresine göre değişir. **2 yıldan kısa süre tutulan hisseler:** Satıştan elde edilen kazanç (sermaye kazancı) %15 oranında stopaj olarak banka tarafından otomatik kesilir. **2 yıldan uzun tutulan hisseler:** İstisna kapsamında, vergi yok — uzun vadeli yatırımı teşvik eden en önemli mevzuat. Bu süre hisseyi aldığın tarihten satış tarihine kadar sayılır; FIFO (ilk giren ilk çıkar) yöntemi uygulanır. Temettüler ayrı vergilendirilir: kurumlardan gelen kar paylarında %15-20 stopaj kesilir, yıllık beyan limitini aşıyorsan ek beyan zorunluluğu doğabilir.',
      },
      {
        heading: 'Yatırım fonları vergisi',
        body: '**TEFAS\'ta işlem gören hisse senedi yoğun fonlar** (portföyünün en az %75\'i BIST hissesi): Stopaj **%0** — kesinti yok, uzun vadeli BIST yatırımı için en avantajlı araç. **TEFAS dışı serbest hisse yoğun fonlar**: 27 Mart 2026 Cumhurbaşkanlığı kararıyla %0 uygulaması kaldırıldı, artık **%17.5 stopaj**. **Diğer fonlar** (para piyasası, borçlanma araçları, fon sepeti, değişken, kıymetli madenler): 9 Temmuz 2025 sonrası alımlarda kazanç üzerinden **%17.5 stopaj** (önceki %10\'dan yükseltildi). Stopaj otomatik olarak fon kurucusu / banka tarafından yapılır, basit yatırımcı için ek beyan gerekmez. TEFAS hisse yoğun fonlar 2 yıldan uzun tutulsa bile %0 stopaj devam eder — bu istisna korunuyor.',
      },
      {
        heading: 'Mevduat ve döviz vergisi',
        body: '**TL vadeli mevduat** (9 Temmuz 2025 sonrası açılan veya yenilenen hesaplar için güncel oranlar): 6 aya kadar vadede **%17.5** · 6-12 ay vadede **%15** · 1 yıldan uzun vadede **%10** stopaj. Kısa vadeyi caydıran, uzun vade tercihini destekleyen kademeli yapı. **Döviz mevduatı**: Yabancı para (USD/EUR) mevduatlarında **%20-25** aralığında stopaj — TL\'ye geçişi teşvik eden yüksek oran. **Kur Korumalı Mevduat (KKM)**: TL mevduat gibi vadeye göre kademeli stopaj + kur farkı vergi istisnası. **Altın hesabı**: Bankada tutulan kıymetli maden hesaplarında stopaj **%0** — bozdurma anında oluşan kur farkı yıl sonu beyana girebilir. **Kira gelirleri (GMSİ)**: 2026 yıllık istisna tutarı ~47.000₺; üstü beyana tabi.',
      },
      {
        heading: 'Beyanname ne zaman gerekir?',
        body: 'Çoğu küçük yatırımcı için yıllık beyanname zorunlu değildir, çünkü stopaj kesintisi vergi yükümlülüğünü kapatır. Ancak şu durumlarda beyan vermen gerekir: (1) **Stopajsız gelirin** var ise (örn. yurtdışı borsadan kazanç, kripto kazancı — 2026 mevzuatı gelişiyor), (2) **Menkul sermaye iradı** (tevkifat ve istisna dışı) 2026 beyan sınırı olan **22.000 TL**\'yi aşıyorsa, (3) Birden fazla işverenden ücret alıyorsan ve toplamı eşiği geçtiyse, (4) **Ticari faaliyet niteliği taşıyan trading** yapıyorsan (gün içi yoğun işlem — vergi dairesi "ticari" sayabilir). Beyanname GİB e-Beyanname sisteminden Mart ayında verilir. Cezalar yüksek olduğu için şüphedeyken mali müşavire danışmak en güvenli yol.',
      },
    ],
  },
  {
    slug: 'bes-bireysel-emeklilik',
    title: 'BES — Bireysel Emeklilik',
    icon: Briefcase,
    tone: 'accent',
    description:
      'Bireysel Emeklilik Sistemi nedir, %20 devlet katkısı nasıl alınır, hangi fonlar seçilir, vergi avantajları nelerdir? Uzun vadeli birikim için 2026 rehberi.',
    videoQuery: 'bireysel emeklilik BES nedir nasıl başlanır',
    bullets: [
      'BES: Bireysel Emeklilik Sistemi — devletin %20 katkısı + vergi avantajı sağlayan uzun vadeli birikim',
      'Devlet Katkısı: Yatırdığın her 100₺\'ye 20₺ devlet ekler (2026 başında %30\'dan %20\'ye indirildi)',
      'Tavan: Yıllık brüt asgari ücret tutarı kadar katkıya devlet katkı sağlar — üstüne katkı yok',
      'Hak ediş: 3 yılda %15, 6 yılda %35, 10 yılda %60, 56 yaş + 10 yıl katılım = %100',
      'Erken çıkış: 56 yaş/10 yıl şartı sağlanmadan devlet katkısı yanar (cebine kalanın %15-25\'i bile olabilir)',
      'Fon seçimi sistemin kalbidir — agresif (hisse), dengeli (karma), muhafazakar (borçlanma), katılım, altın',
      'OKS (Otomatik): 45 yaş altı çalışan otomatik dahil edilir — istemiyorsan 2 ay içinde ücretsiz cayma hakkı',
      'Vergi: Çıkışta birikim üzerinden %5 stopaj (10 yıl + 56 yaş = %3.75\'e düşer)',
      'Yılda 12 kez ücretsiz fon değişimi yapabilirsin — altın, gümüş, hisse, mevduat temelli fonlar arasında piyasaya göre rotasyon yaparak devlet katkısı + kişisel katkı dışında ciddi ek getiri elde edebilirsin',
    ],
    keyTerms: [
      { term: 'Devlet Katkısı (DK)', def: '%20 oranında devletin yatırdığın paraya eklediği teşvik (2026 başında %30\'dan %20\'ye düşürüldü)' },
      { term: 'Hak Ediş', def: 'BES\'ten çıkışta devlet katkısının ne kadarını alabileceğin oran (yıla göre artar)' },
      { term: 'Fon Dağılımı', def: 'BES birikiminin hangi yatırım fonlarına ne oranda dağıtılacağı' },
      { term: 'OKS', def: 'Otomatik Katılım Sistemi — işverenin çalışanı otomatik kaydettiği BES' },
      { term: 'Cayma', def: 'OKS\'ye girdikten sonraki ilk 2 ay içinde ücretsiz çıkma hakkı' },
      { term: 'Aktarım', def: 'BES birikimini başka şirkete taşıma — 2 yıl sonra ücretsiz, devlet katkısı korunur' },
      { term: 'Yıllık Gelir Sigortası', def: 'Birikimi maaş gibi aylık almayı sağlayan opsiyon (vergi avantajı +)' },
    ],
    sections: [
      {
        heading: 'BES Nasıl Çalışır?',
        body: 'Bireysel Emeklilik Sistemi 2003\'te Türkiye\'de kuruldu. Mantığı basit: sen aylık veya tek seferlik bir tutar yatırırsın, devlet bunun %20\'sini hesabına ekler (2026 başı itibariyle — daha önce %30\'du, yeni mevzuatla düşürüldü), paran emeklilik şirketinin yönettiği yatırım fonlarında değerlenir. **56 yaş + 10 yıl katılım** şartını tamamladığında birikimini topluca veya aylık maaş gibi alırsın. Devlet katkısı, BES\'i normal yatırım fonlarından farklı yapan en önemli unsurdur — yıllık brüt asgari ücret tutarına kadar yapılan katkıya devlet %20 ek katar. Yatırdığın paranın üstüne sıfır risk ile %20 ek getiri demektir.',
      },
      {
        heading: '%20 Devlet Katkısı Nasıl Hesaplanır?',
        body: 'Yatırdığın her brüt tutarın %20\'si devlet katkısıdır. **Örnek:** Aylık 5.000₺ yatırırsan, devlet 1.000₺ ekler. Yıllık 60.000₺ yatırdığında devlet 12.000₺ katkı verir. Ancak yıllık brüt asgari ücret tavanı var — bu tavanın üzerine yapılan katkıya devlet ek yapmaz. 2026 brüt asgari ücret yaklaşık 33.000₺/ay olduğu için yıllık katkı tavanı yaklaşık 396.000₺/yıl, üst sınır devlet katkısı ≈ 79.200₺/yıl. **Strateji:** Bütçen elveriyorsa "her zaman tavan kadar yatır" en karlı opsiyondur. Aşağıdaki hesaplayıcı ile kendi senin için somut rakamları gör.',
      },
      {
        heading: 'Hangi Fonu Seçmeliyim?',
        body: 'BES içinde 7-10 fon arasından seçim yaparsın. **Genel rehber:** 30 yaş altıysan %70-80 hisse senedi fonu (yüksek risk, yüksek getiri), 30-45 yaş arası %50-60 hisse + %30-40 borçlanma araçları (dengeli), 45+ yaş %30 hisse + %60 borçlanma + %10 altın (muhafazakar). **Kural:** Emekliliğine "100\'den yaşını çıkararak hisse oranını belirle" yöntemi yaygındır (35 yaşında %65 hisse). Yılda 12 kez ücretsiz fon değişimi yapabilirsin — altın, gümüş, hisse, mevduat temelli fonlar arasında piyasa şartlarına göre rotasyon yaparak ciddi ek getiri elde edebilirsin (devlet katkısı ve kişisel katkının üstüne). Performansları TEFAS\'ta veya Fintables\'da karşılaştırabilirsin.',
      },
      {
        heading: 'BES vs Bireysel Yatırım Hangisi Avantajlı?',
        body: '**BES\'in 3 büyük avantajı:** (1) %20 devlet katkısı garantili (eski %30\'dan düşürülse de hala önemli), (2) %15 → %3.75 vergi avantajı (10 yıl + 56 yaş şartı), (3) Otomatik düzenli yatırım disiplini. **Dezavantajları:** (1) Likidite yok, paranı 10 yıl bağlıyorsun, (2) Yönetim ücretleri normal fonlardan biraz daha yüksek (yıllık %1-2.5), (3) Erken çıkışta devlet katkısı yanar. **Sonuç:** Disiplinli uzun vadeli birikim hedefin varsa BES kazançlıdır. Likiditeye ihtiyacın varsa veya kısa-orta vade hedefliyorsan TEFAS yatırım fonları daha mantıklı.',
      },
      {
        heading: 'OKS — Otomatik Katılım Sistemi',
        body: '2017\'den beri 45 yaş altı çalışanlar işveren tarafından otomatik BES\'e dahil ediliyor. İşveren maaşının **%3\'ünü** BES\'e yatırır (sen istemezsen 2 ay içinde cayabilirsin). 2026 itibariyle bunun üzerine devlet katkısı da var. Birçok kişi cayıyor ama **matematik açıkça gösteriyor:** uzun vadede aylık küçük rakamlar bile devlet katkısı (%20) + uzun vadeli bileşik getiriyle ciddi tutarlara dönüşür. Yukarıdaki hesaplayıcıdan kendi durumun için somut rakamı görebilirsin. Cayma kararı verirken bu büyüklüğü düşünmek gerek. OKS\'ye dahil kalmak, en hızlı zenginleşme yollarından biridir küçük gelirli için.',
      },
      {
        heading: 'Sık Yapılan 6 Hata',
        body: '(1) **"Cayayım, kendim yatırırım"** — disiplin tutmayanların büyük çoğunluğu bireysel olarak yatırım yapmıyor; %20 devlet katkısını kaçırıyorlar. (2) **Düşük getirili fonlarda kalıp değişim yapmamak** — yılda 12 ücretsiz değişim hakkını kullanmamak büyük getiri kaybı; altın/gümüş/hisse/mevduat fonları arasında piyasa şartına göre rotasyon yapmak devlet katkısı ve kişisel katkının üstüne kayda değer ek getiri sağlar. (3) **Tavan üstüne para yatırmak** — devlet katkısı yok, sadece yönetim ücreti ödüyorsun. (4) **2 yıl bekleme süresi dolmadan şirket değiştirmek** — komisyon ödüyorsun. (5) **9. yılda paniğe kapılıp çıkmak** — devlet katkısının %40\'ını feda ediyorsun. (6) **Tek bir fona yığılmak** — kıymetli madenler veya katılım fonu gibi sabit "güvenli" fona koymak, enflasyona yenik düşmek demektir. **BES\'te en büyük servet sabırdır.**',
      },
      {
        heading: 'En İyi Emeklilik Şirketleri (2026)',
        body: 'Türkiye\'deki başlıca BES şirketleri: **Katılım Emeklilik, AvivaSA, Anadolu Hayat Emeklilik, Garanti Emeklilik, Allianz Yaşam ve Emeklilik, BNP Paribas Cardif Emeklilik, NN Hayat ve Emeklilik, AGESA, Vakıf Emeklilik, Halk Emeklilik, Ziraat Emeklilik.** Şirket seçimi 3 kritere dayanır: (1) **Fon çeşitliliği** ve performans (TEFAS\'tan kontrol et), (2) **Yönetim ücretleri** (yıllık net %1.5\'in altı iyi), (3) **Online erişim ve mobil app** kalitesi. Geçmiş performans gelecek garantisi değildir ama 5-10 yıllık dönem getirilerini karşılaştırarak makul bir seçim yapabilirsin. Şirket değiştirmek istersen 2 yıl bekledikten sonra ücretsiz aktarım hakkın var, devlet katkısı korunur.',
      },
    ],
    externalLinks: [
      { label: 'EGM — Emeklilik Gözetim Merkezi', url: 'https://www.egm.org.tr' },
      { label: 'TEFAS — Emeklilik Fonları', url: 'https://www.tefas.gov.tr/EmeklilikFonu/EmeklilikFonu.aspx' },
      { label: 'Fintables — Emeklilik Fonu Karşılaştırma', url: 'https://fintables.com/fonlar' },
    ],
  },
  {
    slug: 'finansman-hesapla',
    title: 'Finansman (Kredi) Hesapla',
    icon: Wallet,
    tone: 'accent',
    description:
      'Bireysel konut, taşıt ve ihtiyaç kredisi hesaplayıcısı. KKDF ve BSMV kuralları kredi tipine göre otomatik uygulanır.',
    videoQuery: 'konut kredisi hesaplama KKDF BSMV nedir',
    bullets: [
      'Konut kredisi: KKDF %0 + BSMV %0 (istisna kapsamı) — max 240 ay',
      'Taşıt kredisi: KKDF %15 + BSMV %15 (toplam %30 vergi yükü) — max 48 ay',
      'İhtiyaç kredisi: KKDF %15 + BSMV %15 — max 36 ay',
      'Efektif faiz = Aylık taban faiz × (1 + KKDF% + BSMV%)',
      'Aylık taksit annüite formülü: A = P × r × (1+r)ⁿ / ((1+r)ⁿ - 1)',
      'Amortisman: İlk aylarda faiz yüksek, anapara düşük; vade sonuna doğru tersine döner',
    ],
    keyTerms: [
      { term: 'KKDF', def: 'Kaynak Kullanımını Destekleme Fonu — kredi faizinden alınan vergi. Konutta muaftır.' },
      { term: 'BSMV', def: 'Banka ve Sigorta Muameleleri Vergisi — banka gelirinden alınan vergi. Konut istisnası vardır.' },
      { term: 'Annüite', def: 'Vade boyunca sabit aylık taksitli geri ödeme yöntemi (Türkiye\'de standart).' },
      { term: 'Efektif Faiz', def: 'KKDF ve BSMV eklendikten sonra bankanın müşteriden aldığı gerçek aylık faiz.' },
      { term: 'Erken Kapama', def: 'Kalan anaparayı vadeden önce ödemek. Ceza %2 civarında olabilir (mevzuata göre değişir).' },
      { term: 'Dosya Masrafı', def: 'Kredi tahsis ücreti. 2024 sonrası düzenlemeyle üst limitler var.' },
    ],
    externalLinks: [
      { label: 'BDDK — Bankacılık Düzenleme', url: 'https://www.bddk.org.tr' },
      { label: 'TCMB — Faiz İstatistikleri', url: 'https://www.tcmb.gov.tr' },
      { label: 'Hesapkurdu — Kredi Karşılaştırma', url: 'https://www.hesapkurdu.com' },
    ],
    sections: [
      {
        heading: 'KKDF ve BSMV — Kredi Vergi Sistemi Nasıl Çalışır?',
        body: '**KKDF (Kaynak Kullanımını Destekleme Fonu)** ve **BSMV (Banka ve Sigorta Muameleleri Vergisi)** krediler üzerinden alınan iki ayrı vergidir. Toplam etkileri faizin görünen oranına eklenip, bankanın gerçekten kestiği "efektif faiz"i oluşturur. **Konut kredisinde:** her ikisi de sıfırdır (istisna kapsamı — 2020 sonrası düzenlemesi, konut edindirme teşviği). Yani ilan edilen faiz aynı zamanda uygulanan faizdir. **Taşıt ve ihtiyaç kredisinde:** KKDF %15 ve BSMV %15 uygulanır, toplam **%30 vergi yükü** faiz üzerine biner. Örnek: bankanın ilan ettiği aylık taban faiz %4 ise, ihtiyaç kredisinde efektif faiz = %4 × 1.30 = **%5.20**\'dir. Aylık taksit hesaplaması bu efektif faiz üzerinden yapılır. Reklamda "aylık %3.5" gördüğünde, ihtiyaç kredisi için gerçek maliyetin %3.5 × 1.30 = %4.55 olduğunu unutma. Bu oranlar 2024-2026 döneminde dolarizasyon önlemi olarak yükseltildi.',
      },
      {
        heading: 'Annuite (Eşit Taksitli) Formülü — Bankaların Nasıl Hesapladığı',
        body: 'Türkiye\'de tüm bireysel krediler eşit taksitli annuite yöntemiyle hesaplanır. **Formül:** A = P × r × (1+r)ⁿ / ((1+r)ⁿ - 1). Burada A = aylık taksit, P = anapara (kredi tutarı), r = efektif aylık faiz (ondalık), n = vade (ay sayısı). Bu formül her ay aynı taksit tutarını verir ama **taksitin içindeki faiz-anapara oranı değişir:** ilk aylarda çoğunluk faiz + az anapara, son aylarda çoğunluk anapara + az faiz. Buna **amortisman tablosu** denir ve hesaplayıcımızda görebilirsin. Pratik sonuç: kredinin ilk yıllarında erken kapatırsan çok anaparan yanmıştır (çoğunlukla faiz ödemişsin); son yıllarda kapatırsan zaten çok az anapara kalır. **Uzun vadeli konut kredisinde toplam ödeme, anaparanın 2-3 katına ulaşabilir.**',
      },
      {
        heading: 'Kredi Tipine Göre Vade ve Faiz Aralıkları (2026)',
        body: '**Konut Kredisi:** Vade 60-240 ay arası, faiz %2-4/ay aralığında (yıllık %25-50). Devlet destekli sabit faizli programlar da mevcut. Değerleme (ekspertiz), DASK ve tapu masrafları kredi tutarının %3-5\'i kadar ek maliyet demektir. **Taşıt Kredisi:** Vade 12-48 ay, faiz %3-5/ay. Kasko zorunlu (yıllık %3-8 araç değerinin). **İhtiyaç Kredisi:** Vade 3-36 ay, faiz %3.5-6/ay. Vade kısaltıldıkça faiz oranı düşer. Genel kural: **Konut** kredisi enflasyona karşı en avantajlı (uzun vade + vergi muafiyeti); **ihtiyaç** kredisi en pahalı (kısa vade + yüksek vergi yükü). İhtiyaç kredisi almadan önce mevcut mevduatı bozmak matematiksel olarak çoğu zaman daha karlıdır.',
      },
      {
        heading: 'Kredi Alırken 5 Kritik Kontrol',
        body: '(1) **Yıllık Maliyet Oranı (YMO):** Bankalar reklamda aylık faizi öne çıkarır ama KKDF+BSMV+dosya+sigortayla efektif YMO çok daha yüksek olur. Sözleşmede YMO\'yu bul ve karşılaştır. (2) **Sigorta zorunluluğu:** Kredi hayat sigortası, DASK, kasko — bunlar ayrı ödemedir, aylık taksite eklenmez. Toplam maliyeti hesapla. (3) **Erken kapama koşulu:** Ceza oranı %2\'yi geçmemeli (BDDK sınırı). Bazı bankalar sıfır uygulayabilir. (4) **Değişken faiz mi sabit mi:** Sabit faiz uzun vadede güvenli, değişken faiz TCMB indirimlerini yakalar ama riskli. (5) **Konut kredisinde ilk konut avantajı:** 40 yaş altı ilk konut alanlar bazı bankalarda düşük faizli özel paketlerden yararlanır — mutlaka sor.',
      },
    ],
  },
  {
    slug: 'tasarruf-finansman',
    title: 'Tasarruf Finansmanı Hesapla',
    icon: PiggyBank,
    tone: 'success',
    description:
      'Faizsiz ev, taşıt ve iş yeri finansmanı (tasarruf finansman şirketleri) hesaplayıcısı. Çekilişli/çekilişsiz model, peşinat, organizasyon ücreti, teslim ayı ve paranın zaman değeri.',
    videoQuery: 'tasarruf finansman sistemi nasıl çalışır çekilişli çekilişsiz',
    bullets: [
      'Faiz veya kâr payı yoktur; maliyet kalemi organizasyon ücretidir (sözleşme tutarının yüzdesi, şirkete göre değişir)',
      'Toplam ödeme = finansman tutarı + organizasyon ücreti; taksit = (tutar − peşinat) ÷ vade',
      'Çekilişsiz teslim için: tutarın %45\'i kadar birikim ve en erken 180 gün (6. ay) — 1 Temmuz 2026\'dan itibaren (önce %40 ve 150 gündü)',
      'Peşinat teslimi öne çeker ama 6. aydan erkene çekemez; çekilişlide peşinat bekleme süresini kısaltmaz',
      'Çekilişlide kurada çıkan en erken 6. ayda teslim alabilir; teslime kadar taksit tutar ÷ vade\'den az olamaz',
      'Çekilişsiz planlarda en düşük taksit, en yüksek taksitin üçte birinden az olamaz (peşinat hariç)',
      'Cayma: 14 gün içinde organizasyon ücreti dahil tam iade. Sonraki fesihte ücret iade edilmez, birikim en geç 60 günde ödenir',
      'Sözleşme tutarı sabittir: teslime kadar fiyatlar artarsa aradaki farkı kendin tamamlarsın',
      'Birikimler mevduat sigortası (TMSF) benzeri kamusal bir sigorta kapsamında değildir',
    ],
    keyTerms: [
      { term: 'Tahsisat', def: 'Finansmanın kullandırılması: sözleşme tutarının satıcıya ödenmesi (teslim).' },
      { term: 'Organizasyon Ücreti', def: 'Şirketin tasarruf finansman faaliyeti ve fon havuzu yönetimi karşılığı aldığı ücret. Peşinat değildir; birikime sayılmaz.' },
      { term: 'Tasarruf Dönemi', def: 'Sözleşmeden tahsisata kadar geçen birikim süresi. Fesih hakkı bu dönemin sonuna kadar kullanılabilir.' },
      { term: 'Finansman Dönemi', def: 'Tahsisattan sonra kalan borcun taksitlerle geri ödendiği süre. Alınan varlık genellikle ipotek/rehinle teminat gösterilir.' },
      { term: 'Çekilişsiz (Müşteri Bazlı)', def: 'Teslim tarihinin sözleşmede baştan belli olduğu planlı model.' },
      { term: 'Çekilişli', def: 'Grup içinde her ay kurayla bir kişiye tahsisat yapılan model.' },
      { term: 'Cayma Hakkı', def: 'Sözleşmeden sonraki 14 gün içinde gerekçesiz, kesintisiz vazgeçme hakkı.' },
      { term: 'Tasarruf Fon Havuzu', def: 'Müşteri birikimleri ve geri ödemelerden oluşan, şirketin kendi hesaplarından ayrı tutulan havuz.' },
    ],
    externalLinks: [
      { label: 'BDDK — Lisanslı Tasarruf Finansman Şirketleri', url: 'https://www.bddk.org.tr/Kurulus/Liste/89' },
      { label: 'BDDK — Tasarruf Finansman SSS', url: 'https://www.bddk.org.tr/Sss/Liste/117' },
      { label: 'BDDK — 6361 sayılı Kanuna İlişkin Düzenlemeler', url: 'https://www.bddk.org.tr/Mevzuat/Liste/52' },
    ],
    sections: [
      {
        heading: 'Tasarruf finansmanı nedir, nasıl çalışır?',
        body: 'Tasarruf finansmanı; konut, çatılı iş yeri veya taşıt edinmek için **önce belirli bir süre birikim yapıp sonra faizsiz finansman kullanma** esasına dayanan sistemdir. Müşteriler aslında birbirini finanse eder: bir kısmı birikim yaparken sırası gelen finansmanını alır; şirket bu organizasyonu ve havuzdaki fonu yönetir, karşılığında **organizasyon ücreti** alır. Sistem, Mart 2021\'den itibaren **6361 sayılı Kanun** kapsamında **BDDK** lisans ve denetimine tabidir; lisanssız faaliyet suçtur. Hizmet yalnızca yurt içinde tescilli konut, çatılı iş yeri ve taşıt alımı için verilebilir. Sözleşmeden en az bir gün önce şirketin sana **ön bilgilendirme formu** vermesi zorunludur — hesaplayıcıdaki rakamları o formdaki değerlerle karşılaştır.',
      },
      {
        heading: 'Çekilişsiz (planlı) ve çekilişli model',
        body: '**Çekilişsiz (müşteri bazlı) model:** Teslim tarihin sözleşmede baştan bellidir. Belirsizlik yoktur; karşılığında tutarın %45\'ini biriktirene kadar beklersin. Peşinat verirsen ya da teslime kadar taksiti yüksek tutarsan süre kısalır. **Çekilişli model:** Aynı tutar ve vadeye sahip kişiler grup oluşturur; her ay kura çekilir ve o ay bir kişi finansmanını alır. Kurada erken çıkan (en erken 6. ayda), az birikimle finansmana ulaşır; geç çıkan uzun süre bekler. Yani çekilişli modelde aynı sözleşmenin sana gerçek maliyeti **şansa bağlıdır** — hesaplayıcıdaki "kura senaryoları" tablosu bu farkı gösterir. Çekilişlide kural olarak teslime kadar ödenen her taksit, sözleşme tutarının vadeye bölümünden az olamaz ve peşinat bekleme süresini kısaltmaz. **Tutar sınırları (BDDK Kurul Kararı, 1 Ekim 2026\'dan itibaren):** taşıtta 5 milyon TL, konut ve iş yerinde 12,5 milyon TL üzerindeki sözleşmeler "yüksek tutarlı" sayılır ve çekilişli yapılamaz. Bir kişi aynı şirketle en fazla bir taşıt ve bir konut/iş yeri sözleşmesi imzalayabilir; sözleşme tutarı taşıtta 6,25 milyon TL\'yi, konut ve iş yerinde 62,5 milyon TL\'yi aşamaz.',
      },
      {
        heading: 'Teslim ne zaman? %45 birikim ve 180 gün kuralı',
        body: 'Yönetmeliğe göre tahsisat için sözleşme tutarının belirli bir oranı kadar tasarruf yapılmış ve sürenin %40\'ına ulaşılmış olmalıdır; peşinat bu süre şartını peşinat oranı kadar düşürür. BDDK\'nın **1 Temmuz 2026**\'da yürürlüğe giren talimatıyla kurallar sıkılaştı: **(1)** birikim şartı **%40\'tan %45\'e** çıktı, **(2)** en erken teslim süresi **150 günden 180 güne (6. ay)** uzadı, **(3)** çekilişsiz planlarda peşinat hariç **en düşük taksit, en yüksek taksitin üçte birinden az olamaz**. Organizasyon ücreti birikime sayılmaz. **Örnek:** 1.000.000 TL, 30 ay vade, 100.000 TL peşinat → eşit taksit 30.000 TL. Birikim şartı 450.000 TL\'dir: 100.000 + 12 × 30.000 = 460.000 TL ile **12. ayda** dolar. **Daha erken teslim istersen** teslime kadar taksiti yükseltmen gerekir: 9. ay için (450.000 − 100.000) ÷ 9 ≈ 38.900 TL öder, teslimden sonra kalan 550.000 TL\'yi 21 ayda ≈ 26.200 TL taksitle kapatırsın — hesaplayıcıda teslim ayını elle seçince bu plan otomatik çıkar. Peşinatın %45\'i aşsa bile teslim 6. aydan öne çekilemez; sonradan yapılan ara ödemeler de teslim tarihini öne çekmez. **Dikkat:** Bunlar yasal asgarilerdir; şirketler daha geç bir tarih öngörebilir. Tahsisat, sözleşmedeki tarihten itibaren 10 iş günü içinde satıcının hesabına ödenir; ekspertiz ve tapu/ruhsat işlemleri için ek süre payı bırak. **Kaynak notu:** 1 Temmuz 2026 talimatı BDDK tarafından Finansal Kurumlar Birliği\'ne gönderilmiştir (Anadolu Ajansı, 1 Temmuz 2026); güncel uygulamayı şirketinin ön bilgilendirme formundan teyit et.',
      },
      {
        heading: 'Gerçek maliyet: organizasyon ücreti ve paranın zaman değeri',
        body: '"Faizsiz" olması "bedelsiz" olduğu anlamına gelmez. Üç maliyet kalemi vardır. **(1) Organizasyon ücreti:** Sözleşme tutarının belirli bir yüzdesidir, peşin veya taksitle ödenir ve birikimine sayılmaz. Mevzuatta sabit bir oran yoktur; şirketler arasında fark eder. **(2) Bekleme döneminin getiri kaybı:** Teslime kadar yatırdığın peşinat ve taksitler getiri sağlamaz. Aynı parayı mevduat, para piyasası fonu gibi bir araçta tutsaydın getiri elde ederdin. Buna karşılık teslimden sonra kalan borcu faizsiz ödersin; bu da senin lehine bir zaman değeri yaratır. Hesaplayıcıdaki **"bugünkü değerle net maliyet"** bu iki etkiyi ve ücreti tek rakamda toplar. **(3) Fiyat artışı riski:** Sözleşme tutarı TL olarak sabittir. Bugün 1.000.000 TL\'ye alınabilen bir araç, yıllık %30 fiyat artışıyla 12 ay sonra 1.300.000 TL olur; aradaki 300.000 TL\'yi kendin tamamlaman gerekir. Tasarruf döneminde sözleşme tutarını artırma hakkın vardır (fark için ek organizasyon ücreti ödenir). Ayrıca teslimde **ekspertiz, ipotek/rehin, sigorta** gibi masraflar çıkar.',
      },
      {
        heading: 'Cayma, fesih ve güvence',
        body: '**Cayma hakkı:** Sözleşmeyi imzaladıktan sonraki **14 gün** içinde gerekçe göstermeden cayabilirsin; organizasyon ücreti dahil ödediğin her şey 14 gün içinde kesintisiz iade edilir. **Fesih:** 14 günden sonra, tasarruf dönemi bitene kadar sözleşmeyi feshedebilirsin. Bu durumda **organizasyon ücreti iade edilmez**; birikimin ise talep tarihinden itibaren **en geç 60 gün** içinde ödenir (30 Mayıs 2025 değişikliğinden önce bu süre 6 aydı — eski tarihli kaynaklarda hâlâ 6 ay yazabilir). Tasarruf döneminde senden ipotek, rehin veya senet istenemez. **Güvence:** Tasarruf fon havuzu şirketin kendi hesaplarından ayrı tutulur, başka amaçla kullanılamaz ve haczedilemez; şirketin tasfiyesi halinde süreç BDDK\'nın atayacağı tasfiye komisyonunca yürütülebilir. Ancak BDDK\'nın açıkça belirttiği gibi birikimler **herhangi bir kamusal sigorta mekanizması kapsamında değildir** — mevduattaki TMSF güvencesinin benzeri yoktur. Şirketin lisanslı olup olmadığını yalnızca BDDK\'nın resmî listesinden kontrol et.',
      },
      {
        heading: 'Banka kredisi ve katılım bankasından farkı',
        body: '**Banka kredisi / katılım bankası finansmanı:** Varlığı hemen alırsın; karşılığında faiz veya kâr payı ödersin. Gelir belgesi ve genellikle peşinat (konutta ekspertiz değerinin belirli bir oranı) gerekir. **Tasarruf finansmanı:** Faiz/kâr payı ödemezsin; karşılığında organizasyon ücreti öder ve **beklersin**. Bekleme süresince fiyat artışı riskini sen taşırsın. Hangisinin sana daha düşük maliyetli olduğu; bekleyebileceğin süreye, fiyat artışı beklentine ve birikimini değerlendirebileceğin getiriye bağlıdır — bu yüzden iki hesaplayıcıyı (Finansman ve Tasarruf Finansmanı) aynı tutar için birlikte çalıştırıp toplam ödeme ile bugünkü değerle maliyeti karşılaştırmak en sağlıklı yoldur. **İmzadan önce kontrol listesi:** organizasyon ücreti oranı ve vergiler dahil tutarı · sözleşmedeki kesin veya en geç teslim tarihi · artan taksit varsa artış oranı ve dönemi · teslimdeki ek masraflar · fesihte iade takvimi · şirketin BDDK listesinde yer alması.',
      },
    ],
  },
  {
    slug: 'mevduat-hesapla',
    title: 'Mevduat Hesapla',
    icon: Landmark,
    tone: 'success',
    description:
      'TL vadeli mevduat hesaplayıcısı. Güncel stopaj oranı %17.5 sabit uygulanır. Basit ve bileşik faiz seçenekleri.',
    videoQuery: 'TL vadeli mevduat faizi stopaj hesaplama',
    bullets: [
      'TL Vadeli Mevduat: Stopaj %17.5 (güncel oran, sabit)',
      'Klasik vade seçenekleri: 32/45/91/182/365 gün',
      'Basit faiz: Brüt = P × r × (gün/365)',
      'Bileşik faiz: Brüt = P × ((1+r)^(gün/365) - 1)',
      'Net kazanç = Brüt × (1 - 0.175)',
      'Reel getiri = Net getiri - Enflasyon (TÜFE)',
    ],
    keyTerms: [
      { term: 'Stopaj', def: 'Devlet tarafından faiz gelirinden peşin kesilen vergi. TL vadeli mevduatta güncel oran %17.5.' },
      { term: 'Bileşik Faiz', def: 'Vade içinde biriken faizin de faiz getirisine dönmesi. Basit faize göre biraz daha yüksek getiri.' },
      { term: 'TMSF Garantisi', def: 'Tasarruf Mevduatı Sigorta Fonu — 950.000 ₺\'ye kadar mevduatı garanti eder (Şubat 2024 tavan).' },
      { term: 'Reel Faiz', def: 'Enflasyondan arındırılmış net getiri. Nominal faiz %50, enflasyon %45 ise reel faiz sadece %5.' },
      { term: 'Vade Bozma', def: 'Vadeden önce mevduatı çekmek. Faiz kaybı yaşarsın, ya sıfır ya vadesiz oranından hesap edilir.' },
      { term: 'Efektif Yıllık Getiri', def: 'Bileşik faiz + stopaj kesintisi sonrası gerçek yıllık net getiri oranı.' },
    ],
    externalLinks: [
      { label: 'TCMB — Mevduat Faiz İstatistikleri', url: 'https://www.tcmb.gov.tr' },
      { label: 'TMSF — Mevduat Sigorta Fonu', url: 'https://www.tmsf.org.tr' },
      { label: 'Hesapkurdu — Mevduat Karşılaştır', url: 'https://www.hesapkurdu.com/mevduat' },
    ],
    sections: [
      {
        heading: 'TL Vadeli Mevduat — Nasıl Çalışır?',
        body: '**TL Vadeli Mevduat**, belirli bir süre için bankaya para yatırıp karşılığında sabit faiz getirisi aldığın en temel yatırım aracıdır. **Güncel stopaj oranı: %17.5** (sabit — vade fark etmez). Klasik vade seçenekleri: **32, 45, 91, 182 ve 365 gün.** Bankalar en yüksek faizi genelde 32 gün ve 91 günde verir (kısa vadede TCMB politika faizine yakın). Vadeyi bozarsan faiz kaybı yaşarsın — ya sıfırdan ya vadesiz hesap oranından hesaplanır (banka politikasına göre). Faiz vade sonunda tek ödeme (basit) veya vade içinde kartopu (bileşik) olarak biriktirilir. Türkiye\'de mevduat faizleri yüksek olduğu için bileşik ile basit arasındaki fark, uzun vadelerde ve otomatik yenilemede belirgin olur.',
      },
      {
        heading: 'Basit vs Bileşik Faiz — Fark Ne?',
        body: '**Basit faiz:** Vade boyunca sabit faiz oranından hesap yapılır. Formül: Brüt = P × r × (gün/365). Örnek: 100.000 TL, yıllık %47, 365 gün → Brüt = 47.000 TL. **Bileşik faiz:** Vade içinde biriken faiz de faiz kazanır (kartopu etkisi). Formül: Brüt = P × ((1+r)^(gün/365) - 1). Aynı örnek bileşikte: 100.000 TL × ((1.47)^1 - 1) = 47.000 TL — 1 yıllık tek vadede basit ile bileşik aynıdır. Ama **birden fazla dönem yenilendiğinde** fark büyür. 3 kez 121 gün yenilenen bileşik hesap, 365 gün basit hesaba göre belirgin daha fazla getirir. Kısa vade + otomatik yenileme = bileşik avantajı. Uzun tek vade = basit ile bileşik yaklaşık aynı.',
      },
      {
        heading: 'Nominal Faiz vs Reel Faiz — Enflasyon Tuzağı',
        body: 'Reklamda "%50 mevduat faizi" gördüğünde ilk düşündüğün "vay be, param yarı yarıya büyür" olmasın. Gerçekte iki büyük kesinti var: **(1) Stopaj %17.5.** **(2) Enflasyon:** Türkiye\'de yıllık enflasyon %35-70 arası dalgalanabiliyor (TÜFE). **Örnek hesap:** 100.000 TL yatırdın, yıllık %50 faiz aldın. Brüt kazanç 50.000 TL. Stopaj %17.5 = 8.750 TL. Net kazanç 41.250 TL, vade sonu 141.250 TL. Ama enflasyon %55 çıktıysa, 100.000 TL\'nin bugünkü alım gücüne göre 141.250 TL değil, **91.100 TL** eşdeğerine sahipsin — yani reel olarak **%8.9 kayıptasın**. **Reel faiz formülü:** (1 + nominal × (1 - stopaj)) / (1 + enflasyon) - 1. Reel getiri sağlamak için nominal faizin enflasyondan bariz yüksek olması şart. Bu şart Türkiye\'de son 5 yılda sık sık ihlal edilmiştir. Reel kayıp durumunda TÜFE-endeksli mevduat (TÜFEX) veya kıymetli metal alternatifleri değerlendirilebilir.',
      },
      {
        heading: 'Hangi Vade Seçilmeli?',
        body: '**32 gün:** En yüksek faiz genelde burada — TCMB politika faizine en yakın. Otomatik yenileme ile bileşik etki elde edersin. Likiditeye ihtiyacın olabilir diye düşünüyorsan ideal. **91 gün:** Denge — biraz daha düşük faiz ama yeniden yatırım riskini azaltır. **182 gün:** TCMB faiz indirimi bekliyorsan mantıklı, faizi 6 ay lock\'larsın. **365 gün:** Uzun lock ama TCMB faiz artışı senaryosunda dezavantaj. **Strateji:** Faiz düşüş beklentisinde uzun vade lock\'la; faiz artış beklentisinde kısa vade + yenileme. Kesin bilinmediğinde 32/91 gün en dengeli seçim. Ayrıca bankalar arası faiz farkını da kaçırma — 1-2 puan fark yıllık bazda ciddi tutar demek.',
      },
      {
        heading: 'TMSF Garantisi ve Banka Riski',
        body: '**Tasarruf Mevduatı Sigorta Fonu (TMSF)**, Türkiye\'de banka batması durumunda mevduatları garanti eden devlet kurumudur. **Güncel tavan (Şubat 2024\'ten beri): 950.000 TL.** Bu tutar bir kişi için tek bankada geçerlidir — 3 farklı bankada tek başına 950.000 TL\'lik mevduat tutabilirsin ve hepsi ayrı ayrı sigortalıdır. **Pratik strateji:** 2-3 milyon TL üstü birikimin varsa farklı bankalara böl. Alternatif olarak Hazine tahvili (T-Bond) al — bunlar zaten devlet garantili, TMSF tavanına takılmaz. **Batma senaryosu nadir** (Türkiye\'de son 20 yılda ciddi bir banka batışı olmadı) ama Argentina, Yunanistan gibi ülkelerdeki tecrübeler bu tavanın önemini hatırlatır. **Katılım bankaları (İslami bankacılık) da TMSF kapsamına dahildir.**',
      },
    ],
  },
];

/** Basit **bold** markdown render — paragraf metinlerinde <strong> üretir. */
function renderMarkdownBold(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  let last = 0;
  let key = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(<strong key={key++} className="text-slate-100">{m[1]}</strong>);
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

const toneClasses: Record<Topic['tone'], string> = {
  accent: 'bg-accent/15 text-accent',
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-danger/15 text-danger',
};

// İstenen görüntü sırası — Hesaplayıcılar en başta (yüksek pratik değer), gerisi orijinal sırada.
const PRIORITY_SLUGS = ['finansman-hesapla', 'tasarruf-finansman', 'mevduat-hesapla', 'bes-bireysel-emeklilik'];
const ORDERED_TOPICS = (() => {
  const priority = PRIORITY_SLUGS
    .map((slug) => TOPICS.find((t) => t.slug === slug))
    .filter((t): t is Topic => !!t);
  const rest = TOPICS.filter((t) => !PRIORITY_SLUGS.includes(t.slug));
  return [...priority, ...rest];
})();

export function FinancialLiteracyPage() {
  const [active, setActive] = useState<string>(ORDERED_TOPICS[0].slug);
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return ORDERED_TOPICS;
    return ORDERED_TOPICS.filter((t) =>
      (t.title + t.description + t.bullets.join(' ') + t.keyTerms.map((k) => k.term).join(' '))
        .toLowerCase()
        .includes(q),
    );
  }, [search]);

  const current = ORDERED_TOPICS.find((t) => t.slug === active) ?? ORDERED_TOPICS[0];
  const Icon = current.icon;

  return (
    <>
      <SeoHead title="Finansal Okuryazarlık" description="Borsa, fon, kripto ve bireysel yatırım için başlangıç rehberi. Kredi, tasarruf finansmanı, mevduat ve BES hesaplayıcıları; vergi ve risk yönetimi." path="/egitim" />

      <PageHeader
        title="Finansal Okuryazarlık"
        subtitle="Borsa, fonlar, teknik analiz, risk yönetimi, kripto ve vergi — bilmen gereken her şey."
      />

      {/* Mobilde konu seçici: tek satır, yatay kaydırmali chip strip (Gunun Enleri tarzi).
          Kaplama ~48px, hemen altinda hesaplayici acilir. Desktop icinde eskisi gibi
          sol sidebar. */}
      <div className="lg:hidden -mx-4 sm:mx-0 mb-3">
        <div className="scrollbar-none flex gap-1.5 overflow-x-auto px-4 sm:px-0 pb-1.5">
          {ORDERED_TOPICS.map((t) => {
            const TIcon = t.icon;
            const isActive = t.slug === active;
            return (
              <button
                key={t.slug}
                onClick={() => setActive(t.slug)}
                className={cn(
                  'flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition',
                  isActive
                    ? 'border-accent/40 bg-accent/15 text-accent'
                    : 'border-border bg-bg-card/50 text-slate-300 hover:border-accent/30',
                )}
              >
                <TIcon size={12} />
                <span className="whitespace-nowrap">{t.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-12">
        {/* Konu listesi (sadece desktop) */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="glass-card p-3">
            <div className="relative mb-3">
              <Search size={13} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                className="input pl-8 text-xs"
                placeholder="Konu ara…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <nav className="flex flex-col space-y-1">
              {filtered.map((t) => {
                const TIcon = t.icon;
                const isActive = t.slug === active;
                return (
                  <button
                    key={t.slug}
                    onClick={() => setActive(t.slug)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition',
                      isActive
                        ? 'bg-gradient-to-r from-accent/15 to-accent/5 text-accent ring-1 ring-accent/20'
                        : 'text-slate-300 hover:bg-bg-card hover:translate-x-0.5',
                    )}
                  >
                    <span
                      className={cn(
                        'grid h-6 w-6 shrink-0 place-items-center rounded-md',
                        toneClasses[t.tone],
                      )}
                    >
                      <TIcon size={12} />
                    </span>
                    <span className="font-medium truncate">{t.title}</span>
                    {isActive && <ChevronRight size={12} className="ml-auto shrink-0" />}
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <p className="px-2 py-4 text-center text-[11px] text-slate-500">Arama eşleşmiyor.</p>
              )}
            </nav>
          </div>
        </aside>

        {/* Konu detayı — hero kart kaldirildi (kullanici talebi: kompakt/hizli erisim).
            Baslik + description alani ekranin ust kismini fazla kapliyordu; hesaplayici
            direkt gorunsun. Konu tanimi zaten sol menude + chip'te (mobil) var. */}
        <main className="lg:col-span-9 space-y-4">
          {/* BES için özel hesaplayıcı — konunun başında, görsel olarak yüksek değer */}
          {current.slug === 'bes-bireysel-emeklilik' && <BESCalculator />}

          {/* Finansman (Kredi) hesaplayıcı — Konut/Taşıt/İhtiyaç sekmeleri */}
          {current.slug === 'finansman-hesapla' && <LoanCalculator />}

          {/* Tasarruf finansmanı (faizsiz, TFŞ) hesaplayıcı — 29 Kas 2026 */}
          {current.slug === 'tasarruf-finansman' && <SavingsFinanceCalculator />}

          {/* Mevduat hesaplayıcı — TL/Döviz/KKM/Altın sekmeleri */}
          {current.slug === 'mevduat-hesapla' && <DepositCalculator />}

          {/* Video — hesaplayıcının hemen altında, Detaylı Anlatım'ın üstünde */}
          <section className="glass-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
              <GraduationCap size={14} /> Video Eğitim
              <span className="ml-auto text-[10px] text-slate-500">YouTube'da güncel arama</span>
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(current.videoQuery)}`}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-lg border border-danger/30 bg-gradient-to-br from-danger/10 to-transparent p-4 transition hover:border-danger/50 hover:from-danger/20"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-danger/20 text-danger">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M23 7.5c0-1.4-1.1-2.5-2.5-2.5h-17C2.1 5 1 6.1 1 7.5v9c0 1.4 1.1 2.5 2.5 2.5h17c1.4 0 2.5-1.1 2.5-2.5v-9zM10 16V8l6 4-6 4z"/>
                  </svg>
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-100">YouTube'da Aç</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    "{current.videoQuery}" için güncel videolar
                  </div>
                </div>
                <ExternalLink size={13} className="text-slate-400 transition group-hover:text-danger" />
              </a>
              <a
                href={`https://www.youtube.com/results?search_query=${encodeURIComponent(current.title + ' başlangıç')}`}
                target="_blank"
                rel="noreferrer"
                className="group flex items-center gap-3 rounded-lg border border-accent/30 bg-gradient-to-br from-accent/10 to-transparent p-4 transition hover:border-accent/50 hover:from-accent/20"
              >
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-accent/20 text-accent">
                  <GraduationCap size={22} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-semibold text-slate-100">Başlangıç Seviyesi</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Sıfırdan öğrenmek için filtrelenmiş arama
                  </div>
                </div>
                <ExternalLink size={13} className="text-slate-400 transition group-hover:text-accent" />
              </a>
            </div>
            <p className="mt-3 text-[10px] text-slate-500">
              ℹ️ Üçüncü taraf siteler YouTube'u embed etmeye izin vermediği için doğrudan YouTube'a yönlendiriyoruz — videolar orada sorunsuz oynar.
            </p>
          </section>

          {/* Geniş kapsamlı anlatım */}
          {current.sections && current.sections.length > 0 && (
            <section className="glass-card p-5">
              <h3 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-300">
                <BookOpen size={14} /> Detaylı Anlatım
              </h3>
              <div className="space-y-5">
                {current.sections.map((s, i) => (
                  <div key={i} className="border-l-2 border-accent/40 pl-4">
                    <h4 className="text-base font-semibold text-slate-100">{s.heading}</h4>
                    <p className="mt-2 text-sm leading-relaxed text-slate-300">
                      {renderMarkdownBold(s.body)}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Anahtar noktalar */}
          <section className="glass-card p-5">
            <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-300">
              <BookOpen size={14} /> Bilmen Gereken Anahtar Noktalar
            </h3>
            <ul className="space-y-2 text-sm text-slate-200">
              {current.bullets.map((b, i) => (
                <li key={i} className="flex items-start gap-2.5">
                  <span className={cn('mt-1 h-2 w-2 shrink-0 rounded-full', `bg-${current.tone === 'accent' ? 'accent' : current.tone}`)} style={{ backgroundColor: 'currentColor' }} />
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Sözlük */}
          <section className="glass-card p-5">
            <h3 className="mb-3 text-sm font-semibold text-slate-300">Sözlük</h3>
            <dl className="grid gap-3 sm:grid-cols-2">
              {current.keyTerms.map((kt) => (
                <div key={kt.term} className="rounded-lg border border-border bg-bg-card p-3">
                  <dt className="text-xs font-semibold text-accent">{kt.term}</dt>
                  <dd className="mt-1 text-xs text-slate-400">{kt.def}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Dış kaynaklar */}
          {current.externalLinks && current.externalLinks.length > 0 && (
            <section className="glass-card p-5">
              <h3 className="mb-3 text-sm font-semibold text-slate-300">Dış Kaynaklar</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {current.externalLinks.map((l) => (
                  <a
                    key={l.url}
                    href={l.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center justify-between rounded-lg border border-border bg-bg-card px-3 py-2 text-xs text-slate-300 hover:border-accent/40 hover:text-accent"
                  >
                    {l.label}
                    <ExternalLink size={11} />
                  </a>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    </>
  );
}
