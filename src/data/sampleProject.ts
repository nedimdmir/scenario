import type { BeatCard, Language, Project, ProjectType } from '../types/project';
import { characterSvgToDataUrl, defaultCharacterDesign } from '../utils/characterSvg';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const sketchOrbital = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#131926"/>
  <circle cx="480" cy="110" r="140" fill="#7c2d12" opacity="0.65"/>
  <circle cx="480" cy="110" r="138" fill="none" stroke="#f59e0b" stroke-width="2" opacity="0.5"/>
  <ellipse cx="470" cy="120" rx="220" ry="38" fill="none" stroke="#94a3b8" stroke-width="2" opacity="0.4" transform="rotate(-14 470 120)"/>
  <path d="M90 220 L250 185 L290 198 L210 238 Z" fill="#334155" stroke="#e2e8f0" stroke-width="2.5"/>
  <path d="M210 200 L270 188 L280 200 L220 212 Z" fill="#38bdf8" opacity="0.55"/>
  <circle cx="110" cy="214" r="6" fill="#f59e0b"/>
  <circle cx="65" cy="70" r="1.8" fill="#fff" opacity="0.7"/>
  <circle cx="140" cy="40" r="1.5" fill="#fff" opacity="0.6"/>
  <circle cx="240" cy="90" r="2" fill="#fff" opacity="0.8"/>
  <circle cx="180" cy="300" r="1.5" fill="#fff" opacity="0.5"/>
  <text x="20" y="340" fill="#94a3b8" font-family="monospace" font-size="14">EST. SHOT — STATION AVALON-7</text>
</svg>`);

const sketchPortrait = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#181e2c"/>
  <line x1="0" y1="250" x2="640" y2="250" stroke="#334155" stroke-width="2"/>
  <rect x="440" y="50" width="140" height="200" fill="#0f172a" stroke="#f59e0b" stroke-width="2" opacity="0.7"/>
  <circle cx="510" cy="140" r="46" fill="#7c2d12" opacity="0.55"/>
  <circle cx="270" cy="150" r="56" fill="#475569" stroke="#e2e8f0" stroke-width="3"/>
  <path d="M165 360 C165 255 375 255 375 360" fill="#334155" stroke="#e2e8f0" stroke-width="3"/>
  <line x1="250" y1="145" x2="264" y2="145" stroke="#e2e8f0" stroke-width="3"/>
  <line x1="280" y1="145" x2="294" y2="145" stroke="#e2e8f0" stroke-width="3"/>
  <path d="M254 176 Q272 184 290 174" fill="none" stroke="#e2e8f0" stroke-width="2.5"/>
  <text x="20" y="340" fill="#f5b44b" font-family="monospace" font-size="14">MCU — KAPTAN DENIZ / COMMANDER</text>
</svg>`);

const sketchKey = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#12151e"/>
  <polygon points="320,55 415,110 415,220 320,275 225,220 225,110" fill="#1e293b" stroke="#38bdf8" stroke-width="4"/>
  <polygon points="320,85 385,125 385,205 320,245 255,205 255,125" fill="#0ea5e9" opacity="0.22" stroke="#7dd3fc" stroke-width="2"/>
  <circle cx="320" cy="165" r="24" fill="#f5b44b"/>
  <circle cx="320" cy="165" r="10" fill="#12151e"/>
  <path d="M120 300 Q220 210 290 190" fill="none" stroke="#e2e8f0" stroke-width="3" stroke-dasharray="6,6" opacity="0.6"/>
  <text x="20" y="340" fill="#7dd3fc" font-family="monospace" font-size="14">INSERT — CHRONO KEY ARTIFACT</text>
</svg>`);

const sketchCorridor = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#11131a"/>
  <polygon points="0,0 240,120 240,240 0,360" fill="#1f2937" stroke="#64748b" stroke-width="2"/>
  <polygon points="640,0 400,120 400,240 640,360" fill="#1f2937" stroke="#64748b" stroke-width="2"/>
  <rect x="240" y="120" width="160" height="120" fill="#0f172a" stroke="#f59e0b" stroke-width="2"/>
  <line x1="240" y1="120" x2="400" y2="120" stroke="#f5b44b" stroke-width="4" opacity="0.8"/>
  <circle cx="320" cy="195" r="14" fill="#e2e8f0"/>
  <path d="M298 240 L342 240 L334 208 L306 208 Z" fill="#e2e8f0"/>
  <line x1="470" y1="180" x2="400" y2="180" stroke="#f59e0b" stroke-width="3"/>
  <polygon points="400,180 416,172 416,188" fill="#f59e0b"/>
  <text x="20" y="340" fill="#94a3b8" font-family="monospace" font-size="14">TRACKING — AIRLOCK CORRIDOR</text>
</svg>`);

const coverCrimson = svgDataUrl(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 320">
  <defs>
    <linearGradient id="cbg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="55%" stop-color="#1e293b"/>
      <stop offset="100%" stop-color="#7c2d12"/>
    </linearGradient>
  </defs>
  <rect width="800" height="320" fill="url(#cbg)"/>
  <circle cx="620" cy="145" r="145" fill="#9a3412" opacity="0.65"/>
  <ellipse cx="610" cy="155" rx="235" ry="42" fill="none" stroke="#f5b44b" stroke-width="2.5" opacity="0.55" transform="rotate(-12 610 155)"/>
  <circle cx="120" cy="70" r="2" fill="#fff" opacity="0.7"/>
  <circle cx="260" cy="110" r="1.5" fill="#fff" opacity="0.5"/>
  <circle cx="380" cy="52" r="2" fill="#fff" opacity="0.8"/>
  <circle cx="210" cy="240" r="1.8" fill="#fff" opacity="0.5"/>
  <polygon points="340,180 410,164 435,174 375,196" fill="#334155" stroke="#f8fafc" stroke-width="2"/>
  <circle cx="348" cy="179" r="4" fill="#f5b44b"/>
</svg>`);

const designDeniz = (isTr: boolean) => ({
  ...defaultCharacterDesign(isTr),
  build: 'athletic' as const,
  skinColor: '#d9a786',
  faceShape: 'angular' as const,
  hairStyle: 'short' as const,
  hairColor: '#1e1b26',
  eyeStyle: 'sharp' as const,
  eyeColor: '#f5b44b',
  facialMark: 'scar' as const,
  outfit: 'jacket' as const,
  outfitPrimary: '#334155',
  outfitSecondary: '#f5b44b',
  accessory: 'badge' as const,
  bgStyle: 'amber' as const,
  palette: ['#f5b44b', '#334155', '#9a3412', '#e2e8f0'],
  arcAct1: isTr ? 'Geçmişe takılıp kalmış, kimseye güvenmeyen kaptan.' : 'Haunted captain clinging to the past, trusting no one.',
  arcAct2: isTr ? 'Krono Anahtarın bedeliyle yüzleşip kontrolü kaybetmeye başlar.' : 'Confronts the memory toll of the Chrono Key.',
  arcAct3: isTr ? 'Geçmişi geri almak yerine bugünü ve ekibini kurtarır.' : 'Lets go of yesterday to save the living.',
});

const designAras = (isTr: boolean) => ({
  ...defaultCharacterDesign(isTr),
  build: 'broad' as const,
  skinColor: '#cfa080',
  faceShape: 'angular' as const,
  hairStyle: 'short' as const,
  hairColor: '#64748b',
  eyeStyle: 'sharp' as const,
  eyeColor: '#ef4444',
  facialMark: 'stubble' as const,
  outfit: 'coat' as const,
  outfitPrimary: '#27272a',
  outfitSecondary: '#ef4444',
  accessory: 'none' as const,
  bgStyle: 'crimson' as const,
  palette: ['#ef4444', '#27272a', '#64748b', '#fca5a5'],
  arcAct1: isTr ? 'Özgürlüğünü satın almak isteyen soğuk sendika avcısı.' : 'Pragmatic syndicate enforcer buying his freedom.',
  arcAct2: isTr ? 'Deniz ile eski ortaklığın kırılma noktası yeniden açılır.' : 'Old bond with Deniz fractures under syndicate orders.',
  arcAct3: isTr ? 'Son anda kendi vicdanıyla karar vermek zorunda kalır.' : 'Forced to choose between survival and conscience.',
});

const designVera = (isTr: boolean) => ({
  ...defaultCharacterDesign(isTr),
  build: 'slim' as const,
  skinColor: '#dbeafe',
  faceShape: 'heart' as const,
  hairStyle: 'bob' as const,
  hairColor: '#0284c7',
  eyeStyle: 'cyber' as const,
  eyeColor: '#38bdf8',
  facialMark: 'visor' as const,
  outfit: 'armor' as const,
  outfitPrimary: '#1e3a8a',
  outfitSecondary: '#38bdf8',
  accessory: 'headset' as const,
  bgStyle: 'cyber' as const,
  palette: ['#38bdf8', '#1e3a8a', '#0f172a', '#e0f2fe'],
});

const avatarDeniz = characterSvgToDataUrl(designDeniz(true));
const avatarAras = characterSvgToDataUrl(designAras(true));
const avatarVera = characterSvgToDataUrl(designVera(true));

export function createBlankProject(
  language: Language = 'tr',
  type: ProjectType = 'hybrid',
  title = language === 'tr' ? 'Yeni Proje' : 'Untitled Project'
): Project {
  const isTr = language === 'tr';
  return {
    schemaVersion: 2,
    id: `proj_${Date.now()}`,
    title,
    author: '',
    logline: '',
    genre: '',
    type,
    language,
    wordGoal: 50000,
    updatedAt: new Date().toISOString(),
    snapshots: [],
    script: [
      {
        id: 'blk_1',
        type: 'scene',
        text: isTr ? 'İÇ. MEKAN - GÜNDÜZ' : 'INT. LOCATION - DAY',
      },
      {
        id: 'blk_2',
        type: 'action',
        text: isTr ? 'İlk sahnenizi buraya yazmaya başlayın...' : 'Begin writing your opening scene here...',
      },
    ],
    chapters: [
      {
        id: 'ch_1',
        part: isTr ? 'Kısım I' : 'Part I',
        title: isTr ? 'Bölüm 1' : 'Chapter 1',
        synopsis: '',
        content: '',
        status: 'draft',
        notes: '',
      },
    ],
    sheets: [],
    storyboard: [],
    storyboardAspect: '16:9',
    graph: { nodes: [], edges: [] },
    worldMaps: [
      {
        id: 'map_1',
        name: isTr ? 'Ana Dünya Haritası' : 'Main World Map',
        pins: [],
      },
    ],
    moodboard: [],
    plotlines: [
      { id: 'pl_main', name: isTr ? 'Ana Olay Örgüsü' : 'Main Plot', color: '#f5b44b' },
      { id: 'pl_sub', name: isTr ? 'Yan Hikaye' : 'Subplot', color: '#38bdf8' },
    ],
    beats: [],
  };
}

export function createSampleProject(language: Language = 'tr'): Project {
  const isTr = language === 'tr';
  return {
    schemaVersion: 2,
    id: `proj_sample_${Date.now().toString(36)}`,
    title: isTr ? 'Kızıl Yörünge' : 'Crimson Orbit',
    author: 'Nedim',
    logline: isTr
      ? 'Sönmekte olan bir Mars yörünge istasyonunda eski bir haritacı, zamanı geri sarabilen kayıp bir anahtarı bulduğunda hem geçmişiyle hem de sendikayla yüzleşmek zorunda kalır.'
      : 'Aboard a decaying Mars orbital station, a former cartographer discovers a relic key capable of rewinding time—forcing her to confront her past and the syndicate hunting it.',
    genre: isTr ? 'Bilim Kurgu / Noir' : 'Sci-Fi / Noir',
    type: 'hybrid',
    language,
    wordGoal: 40000,
    coverImage: coverCrimson,
    updatedAt: new Date().toISOString(),
    snapshots: [],
    script: [
      {
        id: 'sb_1',
        type: 'scene',
        text: isTr ? 'DIŞ. AVALON-7 İSTASYONU - GECE' : 'EXT. AVALON-7 STATION - NIGHT',
      },
      {
        id: 'sb_2',
        type: 'action',
        text: isTr
          ? 'Kızıl gezegenin devasa silüeti arkasında, paslanmış halkaları dönen Avalon-7 sessizce süzülür. Küçük bir keşif mekiği yanaşma kapısına yaklaşır.'
          : 'Silhouetted against the crimson horizon of Mars, the rusted rings of Avalon-7 slowly rotate. A battered shuttle drifts toward Airlock 4.',
      },
      {
        id: 'sb_3',
        type: 'scene',
        text: isTr ? 'İÇ. AVALON-7 / KÖPRÜ - GECE' : 'INT. AVALON-7 / BRIDGE - NIGHT',
      },
      {
        id: 'sb_4',
        type: 'action',
        text: isTr
          ? 'KAPTAN DENİZ (34), kırık gözlem camından kızıl ışığa bakar. Masasında parlayan altıgen bir metal obje durur: Krono Anahtar.'
          : 'COMMANDER DENIZ (34) watches the crimson glare through a cracked viewport. On the console hums a hexagonal relic: the Chrono Key.',
      },
      {
        id: 'sb_5',
        type: 'character',
        text: 'DENİZ',
      },
      {
        id: 'sb_6',
        type: 'parenthetical',
        text: isTr ? '(telsize, kısık sesle)' : '(quietly, into comms)',
      },
      {
        id: 'sb_7',
        type: 'dialogue',
        text: isTr
          ? 'Vera, koordinatlar doğruydu. Anahtar hâlâ çalışıyor... ama yalnız değiliz.'
          : 'Vera, the coordinates were right. The key is still active... and we are not alone.',
      },
      {
        id: 'sb_8',
        type: 'transition',
        text: isTr ? 'KESME:' : 'CUT TO:',
      },
      {
        id: 'sb_9',
        type: 'scene',
        text: isTr ? 'İÇ. HAVA KİLİDİ KORİDORU - GECE' : 'INT. AIRLOCK CORRIDOR - NIGHT',
      },
      {
        id: 'sb_10',
        type: 'action',
        text: isTr
          ? 'Acil durum ışıkları kırmızı yanıp söner. Gölgeden ARAS (42) çıkar, elinde susturuculu nabız tabancası vardır.'
          : 'Emergency strobes flood the steel corridor. ARAS (42) steps out of the haze, raising a silenced pulse sidearm.',
      },
      {
        id: 'sb_11',
        type: 'character',
        text: 'ARAS',
      },
      {
        id: 'sb_12',
        type: 'dialogue',
        text: isTr
          ? 'Geçmişi satın alamazsın Deniz. O anahtarı bana ver.'
          : 'You cannot buy back yesterday, Deniz. Hand over the key.',
      },
    ],
    chapters: [
      {
        id: 'ch_1',
        part: isTr ? 'Kısım I: Pas ve Yıldızlar' : 'Part I: Rust & Stars',
        title: isTr ? 'Bölüm 1 — Kızıl Işık' : 'Chapter 1 — Crimson Glare',
        synopsis: isTr
          ? 'Deniz terk edilmiş Avalon-7 istasyonuna girer ve Krono Anahtar ile ilk kez karşılaşır.'
          : 'Deniz boards the abandoned Avalon-7 station and discovers the humming Chrono Key.',
        content: isTr
          ? `## Yörüngede Sessizlik\n\nAvalon-7 dışarıdan bir hurda yığını gibi görünürdü ama içeri adım attığınızda **metal hâlâ nefes alıyordu**. Soğutma borularından sızan ince buhar, acil durum ışıklarının kehribar rengini havada asılı bırakıyordu.\n\nDeniz kaskının mandalını açmadı. *Bir kerelik hata yeter*, diye geçirdi içinden. Köprüye giden merdivenleri çıkarken el feneri konsolun üzerindeki altıgen silüete takıldı.\n\n> "Bazı kapılar kilitli kalmak için yapılmıştır."\n\n***\n\nKrono Anahtar beklediğinden sıcaktı.`
          : `## Silence in Orbit\n\nFrom outside, Avalon-7 looked like scrap, yet inside **the steel was still breathing**. Thin vapor from the cooling lines suspended the amber glow of emergency lights across the deck.\n\nDeniz kept her helmet sealed. *One mistake is all it takes*, she reminded herself. Climbing the bridge stairs, her beam caught the hexagonal silhouette resting on the console.\n\n> "Some doors were forged to stay locked."\n\n***\n\nThe Chrono Key was warmer than she expected.`,
        status: 'revised',
        povCharacterId: 'sh_deniz',
        locationId: 'sh_avalon',
        notes: isTr ? 'Açılışta koku ve ses detaylarını güçlendir.' : 'Emphasize sensory metallic hum and cold mist.',
      },
      {
        id: 'ch_2',
        part: isTr ? 'Kısım I: Pas ve Yıldızlar' : 'Part I: Rust & Stars',
        title: isTr ? 'Bölüm 2 — Eski Dost' : 'Chapter 2 — Old Ghost',
        synopsis: isTr
          ? 'Aras hava kilidinde Deniz’in yolunu keser. Eski ortaklıklarının gerilimi patlar.'
          : 'Aras ambushes Deniz at the airlock, reigniting the tension of their shared past.',
        content: isTr
          ? `Koridordaki alarm üç kez çaldı, sonra tamamen kesildi. Deniz gölgelerin arasından tanıdık bir ayak sesi duydu: sol topukta hafif bir aksama.\n\n**Aras.** Onu beş yıl önce Jüpiter sınırında öldü sanmıştı.`
          : `The corridor chime sounded three times, then died completely. From the shadow stepped a familiar limp on the left boot.\n\n**Aras.** She had left him for dead near the Jovian belt five years ago.`,
        status: 'draft',
        povCharacterId: 'sh_deniz',
        locationId: 'sh_avalon',
        notes: '',
      },
    ],
    sheets: [
      {
        id: 'sh_world',
        category: 'world',
        name: isTr ? 'Kızıl Sınır (2189)' : 'The Red Frontier (2189)',
        subtitle: isTr ? 'Geç Koloni Çağı' : 'Late Colonial Era',
        tags: ['sci-fi', 'noir', 'mars'],
        summary: isTr
          ? 'Dünya ile Mars arasındaki ticaret hatlarını üç dev sendika yönetir. Zaman sapması yaratan antik relikler yasaklanmıştır.'
          : 'Three mega-syndicates control the shipping lanes between Earth and Mars. Ancient relics that distort local time are strictly outlawed.',
        fields: {
          rules: isTr ? 'Sert fizik + nadir Krono Relik anomalileri (max 30 sn geri sarma).' : 'Hard physics + rare Chrono Relic anomalies (max 30s rewind).',
          magicTech: isTr ? 'İyon meşaleleri, kuantum telsizler, yasaklı zaman anahtarları.' : 'Ion torches, quantum comms, forbidden temporal keys.',
          geography: isTr ? 'Mars yüksek yörüngesi, toz fırtınalı koloniler, asteroid kuşağı.' : 'High Mars orbit, dust-swept domes, belt depots.',
          politics: isTr ? 'Helios Sendikası vs. Serbest Kaptanlar Birliği.' : 'Helios Syndicate vs. Free Captains Guild.',
          economy: isTr ? 'Su kotası, helyum-3 ve kaçak relik ticareti.' : 'Water credits, Helium-3, black-market relics.',
          history: isTr ? '2164 Sessiz Çöküşünden sonra eski istasyonlar terk edildi.' : 'After the 2164 Silent Drift, outer stations fell into decay.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_avalon', 'sh_lore'],
        color: '#a855f7',
      },
      {
        id: 'sh_deniz',
        category: 'character',
        name: 'Kaptan Deniz',
        subtitle: isTr ? 'Baş Karakter · Eski Haritacı' : 'Protagonist · Former Cartographer',
        image: avatarDeniz,
        tags: ['protagonist', 'pilot'],
        summary: isTr
          ? 'Soğukkanlı, detaycı ama kayıp kardeşi yüzünden geçmişe saplanmış bir yörünge kaptanı.'
          : 'Calm and observant orbital captain haunted by the disappearance of her brother.',
        fields: {
          role: isTr ? 'Baş Karakter (Protagonist)' : 'Protagonist',
          age: '34',
          appearance: isTr ? 'Kısa koyu saç, sol kaşta ince yara, aşınmış deri pilot ceketi.' : 'Short dark hair, thin brow scar, worn leather flight jacket.',
          personality: isTr ? 'Analitik, koruyucu, güvenmekte zorlanır.' : 'Analytical, fiercely protective, slow to trust.',
          goal: isTr ? 'Krono Anahtar ile kayboluşun gerçeğini ortaya çıkarmak.' : 'Uncover the truth behind the Silent Drift using the key.',
          flaw: isTr ? 'Suçluluk duygusu ve tek başına hareket etme eğilimi.' : 'Survivor guilt and stubborn self-reliance.',
          backstory: isTr ? 'Eski Helios haritacısı; 2184’te istasyon kazasında görevini bıraktı.' : 'Former Helios surveyor who resigned after the 2184 incident.',
          arc: isTr ? 'Kontrol saplantısından güvenmeye ve bırakmaya geçiş.' : 'Moves from clinging to the past toward accepting the present.',
          voice: isTr ? 'Kısa, keskin, gereksiz sıfat kullanmayan cümleler.' : 'Clipped, dry, precise sentences.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_aras', 'sh_vera', 'sh_key', 'sh_avalon'],
        color: '#f5b44b',
        design: designDeniz(isTr),
      },
      {
        id: 'sh_aras',
        category: 'character',
        name: 'Aras Vance',
        subtitle: isTr ? 'Karşı Karakter · Sendika Avcısı' : 'Antagonist · Syndicate Enforcer',
        image: avatarAras,
        tags: ['antagonist', 'helios'],
        summary: isTr
          ? 'Deniz’in eski ortağı; artık Helios Sendikası için yasak relikleri topluyor.'
          : 'Deniz’s former partner, now retrieving outlawed relics for the Helios Syndicate.',
        fields: {
          role: isTr ? 'Karşı Karakter (Antagonist)' : 'Antagonist',
          age: '42',
          appearance: isTr ? 'Gümüş şakaklar, ağır mekanik sol dizlik, koyu gri palto.' : 'Silver temples, subtle brace on left knee, slate overcoat.',
          personality: isTr ? 'Pragmatik, sabırlı, alaycı.' : 'Pragmatic, patient, darkly witty.',
          goal: isTr ? 'Krono Anahtarı teslim edip özgürlüğünü satın almak.' : 'Deliver the Chrono Key to buy his freedom.',
          flaw: isTr ? 'Herkesin bir fiyatı olduğuna inanır.' : 'Believes everyone has a price.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_deniz', 'sh_key'],
        color: '#ef4444',
        design: designAras(isTr),
      },
      {
        id: 'sh_vera',
        category: 'character',
        name: 'Vera',
        subtitle: isTr ? 'Müttefik · İstasyon Yapay Zekası' : 'Ally · Ship AI & Archivist',
        image: avatarVera,
        tags: ['ally', 'ai'],
        summary: isTr
          ? 'Kızıl Yörünge’nin veri tabanında yaşayan, mizah anlayışı keskin eski arşiv yapay zekası.'
          : 'Sharp-humored archivist AI housed in Deniz’s shuttle core.',
        fields: {
          role: isTr ? 'Destek Karakter' : 'Supporting Ally',
          age: isTr ? '12 (Aktif sürüm)' : '12 (Core build)',
          personality: isTr ? 'Meraklı, ironik, sadık.' : 'Curious, ironic, loyal.',
          voice: isTr ? 'Sıcak ama milisaniye hassasiyetinde.' : 'Warm yet mathematically exact.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_deniz', 'sh_lore'],
        color: '#38bdf8',
        design: designVera(isTr),
      },
      {
        id: 'sh_key',
        category: 'item',
        name: isTr ? 'Krono Anahtar' : 'Chrono Key',
        subtitle: isTr ? 'Antik Zaman Reliği' : 'Ancient Temporal Relic',
        image: sketchKey,
        tags: ['relic', 'macguffin'],
        summary: isTr
          ? 'Altıgen formda, dokunulduğunda çevredeki yerel zamanı en fazla 30 saniye geri sarabilen gizemli artefakt.'
          : 'A warm hexagonal artifact capable of rewinding local time by up to 30 seconds.',
        fields: {
          type: isTr ? 'Artefakt / Cihaz' : 'Artifact / Device',
          rarity: isTr ? 'Eşsiz (Bilinen tek örnek)' : 'Unique',
          owner: 'Kaptan Deniz',
          origin: isTr ? 'Bilinmiyor (2164 öncesi)' : 'Unknown (pre-2164)',
          powers: isTr ? '30 saniyelik zaman kayması; her kullanımda kullanıcıdan hafıza kırıntısı alır.' : '30s rewind; trades a sliver of user memory per activation.',
          lore: isTr ? 'Üçüncü bir kullanımın zihinsel yankı bıraktığı söyleniyor.' : 'Rumor says the third jump leaves a temporal echo.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_deniz', 'sh_aras', 'sh_avalon'],
        color: '#38bdf8',
      },
      {
        id: 'sh_avalon',
        category: 'location',
        name: 'Avalon-7',
        subtitle: isTr ? 'Terk Edilmiş Yörünge İstasyonu' : 'Derelict Orbital Station',
        image: sketchOrbital,
        tags: ['station', 'mars'],
        summary: isTr
          ? 'Kızıl gezegenin üst yörüngesinde dönen, paslı ve enerji dalgalanmalarıyla dolu eski araştırma istasyonu.'
          : 'A crumbling research ring hovering above Mars, plagued by power surges.',
        fields: {
          region: isTr ? 'Mars Yüksek Yörünge' : 'High Mars Orbit',
          type: isTr ? 'Araştırma İstasyonu' : 'Research Ring',
          atmosphere: isTr ? 'Metalik uğultu, soğuk buhar, kehribar acil ışık.' : 'Metallic groan, cold mist, amber emergency glow.',
          inhabitants: isTr ? 'Terk edilmiş (son zamanlarda izinsiz giriş izleri).' : 'Abandoned (recent breach traces).',
          significance: isTr ? 'Krono Anahtarın ilk keşfedildiği ve yüzleşmenin yaşandığı merkez mekan.' : 'Site of the key’s discovery and Act I confrontation.',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_world', 'sh_deniz', 'sh_key'],
        color: '#10b981',
      },
      {
        id: 'sh_lore',
        category: 'lore',
        name: isTr ? 'Sessiz Çöküş (2164)' : 'The Silent Drift (2164)',
        subtitle: isTr ? 'Tarihi Olay' : 'Historical Event',
        tags: ['history', 'mystery'],
        summary: isTr
          ? 'Yedi dış yörünge istasyonunun aynı anda 11 saniye boyunca tüm kayıtlardan silinmesi olayı.'
          : 'The unexplained 11-second blackout during which seven outer stations vanished from telemetry.',
        fields: {
          type: isTr ? 'Tarihi Anomali' : 'Historical Anomaly',
          origin: '2164',
          rules: isTr ? 'Resmi kayıtlar bu 11 saniyeyi hâlâ sansürler.' : 'Syndicate archives still redact the 11-second window.',
          figures: isTr ? 'Dr. Selin Kaya (İlk Araştırmacı)' : 'Dr. Selin Kaya (Lead Researcher)',
        },
        customFields: [],
        gallery: [],
        linkedIds: ['sh_world', 'sh_vera'],
        color: '#f97316',
      },
    ],
    storyboard: [
      {
        id: 'pan_1',
        shotNumber: '1A',
        sceneRef: isTr ? 'DIŞ. AVALON-7 İSTASYONU - GECE' : 'EXT. AVALON-7 STATION - NIGHT',
        title: isTr ? 'İstasyonun Kuruluş Planı' : 'Station Establishing',
        image: sketchOrbital,
        aspectRatio: '16:9',
        framing: 'EWS',
        angle: 'EYE',
        movement: 'DRONE',
        lens: '24mm',
        durationSec: 5,
        action: isTr ? 'Avalon-7 kızıl Mars ufku önünde yavaşça döner; küçük mekik yaklaşır.' : 'Avalon-7 slowly spins over Mars as the shuttle drifts into frame.',
        audio: isTr ? 'Derin düşük frekans uğultu, telsiz paraziti.' : 'Deep low-frequency hum, faint radio static.',
        notes: isTr ? 'Soğuk mavi ve kızıl kontrastını koru.' : 'Keep cold slate blue vs. crimson rim light.',
      },
      {
        id: 'pan_2',
        shotNumber: '2A',
        sceneRef: isTr ? 'İÇ. AVALON-7 / KÖPRÜ - GECE' : 'INT. AVALON-7 / BRIDGE - NIGHT',
        title: isTr ? 'Kaptan Deniz Pencereden Bakar' : 'Deniz at the Viewport',
        image: sketchPortrait,
        aspectRatio: '16:9',
        framing: 'MCU',
        angle: 'EYE',
        movement: 'DOLLY',
        lens: '50mm',
        durationSec: 4,
        action: isTr ? 'Kamera yavaşça Deniz’in yüzüne yaklaşır. Gözlerinde kızıl gezegen yansır.' : 'Slow push-in toward Deniz as crimson light crosses her visor.',
        audio: isTr ? 'DENİZ: "Vera, koordinatlar doğruydu..."' : 'DENIZ: "Vera, the coordinates were right..."',
        notes: '',
      },
      {
        id: 'pan_3',
        shotNumber: '2B',
        sceneRef: isTr ? 'İÇ. AVALON-7 / KÖPRÜ - GECE' : 'INT. AVALON-7 / BRIDGE - NIGHT',
        title: isTr ? 'Krono Anahtar Detay' : 'Chrono Key Insert',
        image: sketchKey,
        aspectRatio: '16:9',
        framing: 'INS',
        angle: 'HIGH',
        movement: 'STATIC',
        lens: '85mm',
        durationSec: 3,
        action: isTr ? 'Altıgen anahtarın çekirdeği hafifçe nabız gibi parlar.' : 'The hexagonal key pulses warmly against the cold console.',
        audio: isTr ? 'Saat tiktakına benzer metalik rezonans.' : 'Subtle metallic tick resonant pulse.',
        notes: '',
      },
      {
        id: 'pan_4',
        shotNumber: '3A',
        sceneRef: isTr ? 'İÇ. HAVA KİLİDİ KORİDORU - GECE' : 'INT. AIRLOCK CORRIDOR - NIGHT',
        title: isTr ? 'Koridorda Yüzleşme' : 'Corridor Confrontation',
        image: sketchCorridor,
        aspectRatio: '16:9',
        framing: 'WS',
        angle: 'LOW',
        movement: 'TRACK',
        lens: '35mm',
        durationSec: 5,
        action: isTr ? 'Kırmızı acil durum ışıkları altında Aras gölgeden çıkıp silahını doğrultur.' : 'Under pulsing red strobes, Aras steps from the shadow.',
        audio: isTr ? 'ARAS: "O anahtarı bana ver."' : 'ARAS: "Hand over the key."',
        notes: '',
      },
    ],
    storyboardAspect: '16:9',
    graph: {
      nodes: [
        { id: 'gn_deniz', sheetId: 'sh_deniz', label: 'Kaptan Deniz', category: 'character', x: 320, y: 200, color: '#f5b44b', image: avatarDeniz },
        { id: 'gn_aras', sheetId: 'sh_aras', label: 'Aras Vance', category: 'character', x: 580, y: 150, color: '#ef4444', image: avatarAras },
        { id: 'gn_vera', sheetId: 'sh_vera', label: 'Vera (AI)', category: 'character', x: 140, y: 130, color: '#38bdf8', image: avatarVera },
        { id: 'gn_key', sheetId: 'sh_key', label: 'Krono Anahtar', category: 'item', x: 440, y: 340, color: '#38bdf8' },
        { id: 'gn_avalon', sheetId: 'sh_avalon', label: 'Avalon-7', category: 'location', x: 180, y: 340, color: '#10b981' },
      ],
      edges: [
        { id: 'ge_1', fromId: 'gn_deniz', toId: 'gn_aras', label: isTr ? 'Eski Ortak / Rakip' : 'Former Partner / Rival', relationType: 'enemy', color: '#ef4444' },
        { id: 'ge_2', fromId: 'gn_deniz', toId: 'gn_vera', label: isTr ? 'Müttefik' : 'Ally', relationType: 'ally', color: '#38bdf8' },
        { id: 'ge_3', fromId: 'gn_deniz', toId: 'gn_key', label: isTr ? 'Taşıyıcısı' : 'Carries', relationType: 'owns', color: '#f5b44b' },
        { id: 'ge_4', fromId: 'gn_key', toId: 'gn_avalon', label: isTr ? 'Bulunduğu Yer' : 'Found At', relationType: 'locatedIn', color: '#10b981' },
      ],
    },
    worldMaps: [
      {
        id: 'map_mars',
        name: isTr ? 'Mars Yörünge Sektörü' : 'Mars Orbital Sector',
        pins: [
          { id: 'pin_1', xPct: 36, yPct: 42, label: 'Avalon-7', description: isTr ? 'Terk edilmiş araştırma istasyonu.' : 'Derelict research ring.', sheetId: 'sh_avalon', color: '#10b981' },
          { id: 'pin_2', xPct: 68, yPct: 28, label: isTr ? 'Helios Limanı' : 'Helios Hub', description: isTr ? 'Sendika kontrol merkezi.' : 'Syndicate command dock.', color: '#ef4444' },
          { id: 'pin_3', xPct: 52, yPct: 72, label: isTr ? 'Phobos Kapısı' : 'Phobos Gate', description: isTr ? 'Kaçakçıların geçiş rotası.' : 'Smuggler transit lane.', color: '#f5b44b' },
        ],
      },
    ],
    moodboard: [
      { id: 'mb_1', type: 'swatch', title: isTr ? 'Kızıl Ufuk' : 'Crimson Horizon', content: '#9a3412', color: '#9a3412' },
      { id: 'mb_2', type: 'swatch', title: isTr ? 'İstasyon Kehribarı' : 'Station Amber', content: '#f5b44b', color: '#f5b44b' },
      { id: 'mb_3', type: 'swatch', title: isTr ? 'Krono Mavisi' : 'Chrono Blue', content: '#38bdf8', color: '#38bdf8' },
      { id: 'mb_4', type: 'note', title: isTr ? 'Işık ve Ton' : 'Lighting & Tone', content: isTr ? 'Yüksek kontrastlı gölgeler, buhar içinde süzülen tek sıcak lamba ve soğuk çelik yansımaları.' : 'High-contrast shadows, single amber practical cutting through cold vapor and steel reflections.', color: '#1e293b' },
    ],
    plotlines: [
      { id: 'pl_main', name: isTr ? 'Krono Anahtar' : 'Chrono Key Mystery', color: '#f5b44b' },
      { id: 'pl_rel', name: isTr ? 'Deniz & Aras' : 'Deniz & Aras', color: '#ef4444' },
    ],
    beats: [
      { id: 'bt_1', act: 1, order: 1, plotlineId: 'pl_main', title: isTr ? 'Açılış Görüntüsü' : 'Opening Image', summary: isTr ? 'Avalon-7 kızıl yörüngede süzülür.' : 'Avalon-7 drifts silently above Mars.', color: '#f5b44b', status: 'final' },
      { id: 'bt_2', act: 1, order: 2, plotlineId: 'pl_main', title: isTr ? 'Tetikleyici Olay' : 'Inciting Incident', summary: isTr ? 'Deniz Krono Anahtarı bulur.' : 'Deniz discovers the active Chrono Key.', color: '#f5b44b', status: 'revised' },
      { id: 'bt_3', act: 2, order: 1, plotlineId: 'pl_rel', title: isTr ? 'İlk Yüzleşme' : 'First Confrontation', summary: isTr ? 'Aras koridorda pusu kurar.' : 'Aras ambushes Deniz in the airlock.', color: '#ef4444', status: 'draft' },
      { id: 'bt_4', act: 2, order: 2, plotlineId: 'pl_main', title: isTr ? 'Orta Nokta' : 'Midpoint', summary: isTr ? 'Anahtar ilk kez 30 saniye geri sarılır.' : 'The key rewinds 30 seconds for the first time.', color: '#f5b44b', status: 'draft' },
      { id: 'bt_5', act: 2, order: 3, plotlineId: 'pl_rel', title: isTr ? 'En Karanlık An' : 'All Is Lost', summary: isTr ? 'Hafıza bedeli ortaya çıkar; Aras anahtarı alır.' : 'The memory toll strikes; Aras takes the key.', color: '#ef4444', status: 'draft' },
      { id: 'bt_6', act: 3, order: 1, plotlineId: 'pl_main', title: isTr ? 'Final Seçim' : 'Climax & Resolution', summary: isTr ? 'Deniz geçmişi geri almak yerine geleceği kurtarır.' : 'Deniz lets go of the past to save the station.', color: '#10b981', status: 'draft' },
    ],
  };
}

export interface StoryTemplate {
  id: string;
  labelKey: 'plot_tpl_threeAct' | 'plot_tpl_saveTheCat' | 'plot_tpl_herosJourney' | 'plot_tpl_storyCircle';
  beats: (isTr: boolean) => Omit<BeatCard, 'id' | 'plotlineId' | 'status'>[];
}

export const STORY_TEMPLATES: StoryTemplate[] = [
  {
    id: 'three_act',
    labelKey: 'plot_tpl_threeAct',
    beats: (isTr) => [
      { act: 1, order: 1, title: isTr ? 'Giriş & Günlük Dünya' : 'Setup', summary: isTr ? 'Kahramanın mevcut dünyasını tanıt.' : 'Introduce protagonist and ordinary world.', color: '#f5b44b' },
      { act: 1, order: 2, title: isTr ? 'Tetikleyici Olay' : 'Inciting Incident', summary: isTr ? 'Dengeyi bozan olay.' : 'The event that disrupts the status quo.', color: '#f5b44b' },
      { act: 2, order: 1, title: isTr ? '1. Dönüm Noktası' : 'Rising Action', summary: isTr ? 'Yeni dünyaya geçiş ve engeller.' : 'Protagonist commits to the journey.', color: '#38bdf8' },
      { act: 2, order: 2, title: isTr ? 'Orta Nokta' : 'Midpoint', summary: isTr ? 'Riskler yükselir, büyük keşif.' : 'Stakes double with a major revelation.', color: '#38bdf8' },
      { act: 2, order: 3, title: isTr ? 'Kriz' : 'Dark Night', summary: isTr ? 'Her şey kaybedilmiş görünür.' : 'All hope appears lost.', color: '#ef4444' },
      { act: 3, order: 1, title: isTr ? 'Doruk & Çözüm' : 'Climax & Resolution', summary: isTr ? 'Final çatışma ve yeni denge.' : 'Final showdown and new equilibrium.', color: '#10b981' },
    ],
  },
  {
    id: 'save_the_cat',
    labelKey: 'plot_tpl_saveTheCat',
    beats: (isTr) => {
      const items: [1 | 2 | 3, string, string][] = isTr
        ? [
            [1, 'Açılış Görüntüsü', 'Başlangıçtaki atmosfer ve durum'],
            [1, 'Temanın İlanı', 'Hikayenin sorusu veya dersi'],
            [1, 'Kurulum', 'Karakterler ve eksiklikler'],
            [1, 'Katalizör', 'Her şeyi başlatan şok olay'],
            [1, 'Tereddüt', 'Kahramanın ikilemi'],
            [2, 'II. Perdeye Giriş', 'Karar ve yeni yolculuk'],
            [2, 'B Hikayesi', 'İlişki / tema taşıyıcı yan hikaye'],
            [2, 'Oyun ve Eğlence', 'Konseptin vaadi'],
            [2, 'Orta Nokta', 'Sahte zafer veya yenilgi'],
            [2, 'Kötüler Yaklaşır', 'Baskı ve çatışma artar'],
            [2, 'Her Şey Kaybedildi', 'En ağır darbe'],
            [2, 'Ruhun Karanlık Gecesi', 'İçsel hesaplaşma'],
            [3, 'III. Perdeye Giriş', 'Çözüm fikrinin doğuşu'],
            [3, 'Final', 'Tüm öğrenilenlerle büyük sınav'],
            [3, 'Final Görüntüsü', 'Değişimin kanıtı'],
          ]
        : [
            [1, 'Opening Image', 'Visual snapshot of the starting state'],
            [1, 'Theme Stated', 'Hint at the central moral question'],
            [1, 'Set-Up', 'Introduce world, cast, and flaws'],
            [1, 'Catalyst', 'Life-changing disruption'],
            [1, 'Debate', 'Protagonist hesitates'],
            [2, 'Break into Two', 'Commits to the new world'],
            [2, 'B Story', 'Emotional / thematic subplot'],
            [2, 'Fun and Games', 'Promise of the premise'],
            [2, 'Midpoint', 'False victory or false defeat'],
            [2, 'Bad Guys Close In', 'Escalating internal/external pressure'],
            [2, 'All Is Lost', 'Lowest moment'],
            [2, 'Dark Night of the Soul', 'Emotional reckoning'],
            [3, 'Break into Three', 'Finds the solution'],
            [3, 'Finale', 'Final test uniting A & B stories'],
            [3, 'Final Image', 'Mirror showing transformation'],
          ];
      return items.map(([act, title, summary], idx) => ({
        act,
        order: idx + 1,
        title,
        summary,
        color: act === 1 ? '#f5b44b' : act === 2 ? '#38bdf8' : '#10b981',
      }));
    },
  },
  {
    id: 'heros_journey',
    labelKey: 'plot_tpl_herosJourney',
    beats: (isTr) => {
      const names: [1 | 2 | 3, string][] = isTr
        ? [
            [1, 'Sıradan Dünya'],
            [1, 'Maceraya Çağrı'],
            [1, 'Çağrının Reddi'],
            [1, 'Akıl Hocasıyla Karşılaşma'],
            [1, 'İlk Eşiği Geçiş'],
            [2, 'Sınavlar, Müttefikler, Düşmanlar'],
            [2, 'En Derin Mağaraya Yaklaşım'],
            [2, 'Büyük Sınav'],
            [2, 'Ödül'],
            [3, 'Dönüş Yolu'],
            [3, 'Diriliş'],
            [3, 'İksirle Dönüş'],
          ]
        : [
            [1, 'Ordinary World'],
            [1, 'Call to Adventure'],
            [1, 'Refusal of the Call'],
            [1, 'Meeting the Mentor'],
            [1, 'Crossing the Threshold'],
            [2, 'Tests, Allies, Enemies'],
            [2, 'Approach to the Inmost Cave'],
            [2, 'The Ordeal'],
            [2, 'The Reward'],
            [3, 'The Road Back'],
            [3, 'The Resurrection'],
            [3, 'Return with the Elixir'],
          ];
      return names.map(([act, title], idx) => ({
        act,
        order: idx + 1,
        title,
        summary: '',
        color: act === 1 ? '#f5b44b' : act === 2 ? '#a855f7' : '#10b981',
      }));
    },
  },
  {
    id: 'story_circle',
    labelKey: 'plot_tpl_storyCircle',
    beats: (isTr) => {
      const names: [1 | 2 | 3, string][] = isTr
        ? [
            [1, '1. Sen (Konfor Alanı)'],
            [1, '2. İhtiyaç (Bir Arzu)'],
            [2, '3. Git (Bilinmeyen Dünya)'],
            [2, '4. Ara (Uyum & Deneme)'],
            [2, '5. Bul (Aranan Şey)'],
            [2, '6. Bedel Öde'],
            [3, '7. Dönüş'],
            [3, '8. Değişim'],
          ]
        : [
            [1, '1. You (Comfort Zone)'],
            [1, '2. Need (Desire)'],
            [2, '3. Go (Unfamiliar Situation)'],
            [2, '4. Search (Adapt)'],
            [2, '5. Find (Get What You Wanted)'],
            [2, '6. Take (Pay the Price)'],
            [3, '7. Return'],
            [3, '8. Change'],
          ];
      return names.map(([act, title], idx) => ({
        act,
        order: idx + 1,
        title,
        summary: '',
        color: act === 1 ? '#f5b44b' : act === 2 ? '#38bdf8' : '#10b981',
      }));
    },
  },
];
