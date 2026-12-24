import type { Project, Sheet, StoryboardPanel } from '../types/project.ts';
import { findEntitiesInText, stripHtml } from './entityTracker.ts';

export type StoryboardDensity = 'compact' | 'standard' | 'detailed';

export interface AutoStoryboardOptions {
  density?: StoryboardDensity;
  targetChapterId?: string;
  targetSceneHeading?: string;
}

type SceneEnv = 'interior' | 'city' | 'nature' | 'space' | 'vehicle';
type TimeMood = 'day' | 'sunset' | 'night';

function escXml(s: string): string {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function wordCount(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

function detectTimeMood(text: string): TimeMood {
  const l = text.toLocaleLowerCase('tr-TR');
  if (/(gece|karanlık|ay ışığı|fener|gölge|loş|zindan|night|dark|moon|midnight|shadow|dim)/.test(l)) {
    return 'night';
  }
  if (/(gün batım|akşam|kızıl|alacakaranlık|şafak|sunset|dusk|dawn|twilight|evening)/.test(l)) {
    return 'sunset';
  }
  return 'day';
}

function detectEnvironment(text: string): SceneEnv {
  const l = text.toLocaleLowerCase('tr-TR');
  if (/(uzay|yörünge|gemi|istasyon|kokpit|galaksi|gezegen|space|ship|station|orbit|cockpit|planet|star)/.test(l)) {
    return 'space';
  }
  if (/(araba|araç|otomobil|tren|uçak|otobüs|taksi|car|vehicle|train|plane|bus|taxi|cockpit|wheel)/.test(l)) {
    return 'vehicle';
  }
  if (/(orman|dağ|deniz|sahil|plaj|nehir|çöl|yağmur|tarla|göl|dış\.|ext\.|forest|mountain|sea|beach|river|desert|rain|field|lake)/.test(l)) {
    return 'nature';
  }
  if (/(sokak|cadde|şehir|bina|çatı|meydan|köprü|bulvar|alley|street|city|roof|bridge|square|road|town)/.test(l)) {
    return 'city';
  }
  return 'interior';
}

function drawBackdrop(env: SceneEnv, mood: TimeMood): string {
  const sky = mood === 'night' ? '#0b1020' : mood === 'sunset' ? '#2c1824' : '#1b2434';
  const ground = mood === 'night' ? '#0f1626' : mood === 'sunset' ? '#221720' : '#242c3c';
  const accentLight = mood === 'night' ? '#60a5fa' : mood === 'sunset' ? '#f59e0b' : '#cbd5e1';

  if (env === 'space') {
    const stars = [
      [70, 58], [134, 92], [210, 44], [296, 82], [388, 52], [472, 98], [556, 62], [588, 128], [110, 148], [440, 142],
    ].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 === 0 ? 1.8 : 1.1}" fill="#e2e8f0" opacity="0.7"/>`).join('');
    return `
      <rect width="640" height="360" fill="#070a14"/>
      ${stars}
      <circle cx="485" cy="145" r="78" fill="#1e293b" stroke="${accentLight}" stroke-opacity="0.35" stroke-width="2"/>
      <path d="M407 145 Q485 110 563 145" fill="none" stroke="${accentLight}" stroke-opacity="0.22" stroke-width="1.5"/>
      <polygon points="0,0 130,0 90,260 0,360" fill="#111726" stroke="#334155" stroke-opacity="0.5"/>
      <polygon points="640,0 510,0 550,260 640,360" fill="#111726" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="0" y="254" width="640" height="106" fill="#121827" stroke="#334155" stroke-opacity="0.45"/>
      <line x1="0" y1="254" x2="640" y2="254" stroke="${accentLight}" stroke-opacity="0.3"/>`;
  }

  if (env === 'city') {
    return `
      <rect width="640" height="225" fill="${sky}"/>
      <rect y="225" width="640" height="135" fill="${ground}"/>
      <rect x="28" y="102" width="74" height="123" fill="#121826" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="112" y="68" width="68" height="157" fill="#141c2c" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="192" y="128" width="58" height="97" fill="#121826" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="392" y="114" width="66" height="111" fill="#121826" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="468" y="76" width="80" height="149" fill="#151d2e" stroke="#334155" stroke-opacity="0.5"/>
      <rect x="558" y="118" width="64" height="107" fill="#121826" stroke="#334155" stroke-opacity="0.5"/>
      <polygon points="320,225 40,360 600,360" fill="#161c29" stroke="${accentLight}" stroke-opacity="0.16"/>
      <line x1="320" y1="225" x2="320" y2="360" stroke="${accentLight}" stroke-opacity="0.22" stroke-dasharray="10 10" stroke-width="2"/>`;
  }

  if (env === 'nature') {
    const sunColor = mood === 'night' ? '#e2e8f0' : mood === 'sunset' ? '#fb923c' : '#fde68a';
    return `
      <rect width="640" height="218" fill="${sky}"/>
      <circle cx="496" cy="96" r="28" fill="${sunColor}" opacity="0.26"/>
      <circle cx="496" cy="96" r="18" fill="${sunColor}" opacity="0.5"/>
      <polygon points="0,218 118,128 242,218 358,142 478,218 594,136 640,180 640,218" fill="#141c2b" stroke="#334155" stroke-opacity="0.45"/>
      <rect y="218" width="640" height="142" fill="${ground}"/>
      <line x1="0" y1="218" x2="640" y2="218" stroke="${accentLight}" stroke-opacity="0.28"/>
      <path d="M0 286 Q320 246 640 288" fill="none" stroke="${accentLight}" stroke-opacity="0.16" stroke-width="1.5"/>`;
  }

  if (env === 'vehicle') {
    return `
      <rect width="640" height="360" fill="#0d121d"/>
      <polygon points="62,48 578,48 612,212 28,212" fill="${sky}" stroke="#334155" stroke-width="3"/>
      <line x1="320" y1="145" x2="120" y2="212" stroke="${accentLight}" stroke-opacity="0.28"/>
      <line x1="320" y1="145" x2="520" y2="212" stroke="${accentLight}" stroke-opacity="0.28"/>
      <circle cx="170" cy="282" r="56" fill="none" stroke="#475569" stroke-width="8"/>
      <circle cx="170" cy="282" r="14" fill="#1e293b" stroke="#475569" stroke-width="2"/>
      <rect x="0" y="212" width="640" height="148" fill="#131926" opacity="0.58"/>`;
  }

  // Interior perspective room with doorway/window light shaft
  return `
    <rect width="640" height="360" fill="${sky}"/>
    <rect x="148" y="64" width="344" height="184" fill="#131a29" stroke="#475569" stroke-opacity="0.45" stroke-width="1.5"/>
    <line x1="0" y1="0" x2="148" y2="64" stroke="#475569" stroke-opacity="0.4"/>
    <line x1="640" y1="0" x2="492" y2="64" stroke="#475569" stroke-opacity="0.4"/>
    <line x1="0" y1="360" x2="148" y2="248" stroke="#475569" stroke-opacity="0.4"/>
    <line x1="640" y1="360" x2="492" y2="248" stroke="#475569" stroke-opacity="0.4"/>
    <rect x="272" y="106" width="96" height="142" fill="#0d1320" stroke="${accentLight}" stroke-opacity="0.32" stroke-width="1.5"/>
    <polygon points="272,248 368,248 456,360 184,360" fill="${accentLight}" opacity="0.06"/>`;
}

function drawFigure(cx: number, cy: number, scale: number, color: string, label?: string): string {
  const safeLabel = label ? escXml(label.slice(0, 14)) : '';
  return `
    <g transform="translate(${cx},${cy}) scale(${scale})">
      <circle cx="0" cy="-62" r="18" fill="#1e2638" stroke="${color}" stroke-width="2.2"/>
      <path d="M-28 -26 Q0 -40 28 -26 L34 42 L-34 42 Z" fill="#1e2638" stroke="${color}" stroke-width="2.2"/>
      ${safeLabel ? `<rect x="-46" y="48" width="92" height="18" rx="4" fill="#0c1018" stroke="${color}" stroke-opacity="0.65"/><text x="0" y="61" fill="${color}" font-family="sans-serif" font-size="10.5" font-weight="700" text-anchor="middle">${safeLabel}</text>` : ''}
    </g>`;
}

function drawSubjectLayer(framing: string, chars: Sheet[], items: Sheet[]): string {
  const c1 = chars[0]?.color || '#dfa03f';
  const c2 = chars[1]?.color || '#38bdf8';
  const n1 = chars[0]?.name;
  const n2 = chars[1]?.name;

  if (framing === 'INS') {
    const ic = items[0]?.color || '#38bdf8';
    const il = items[0]?.name ? escXml(items[0].name.slice(0, 18)) : 'DETAIL';
    return `
      <circle cx="320" cy="176" r="68" fill="#0c1018" fill-opacity="0.45" stroke="${ic}" stroke-width="2" stroke-dasharray="6 4"/>
      <rect x="278" y="138" width="84" height="76" rx="10" fill="#1a2234" stroke="${ic}" stroke-width="2.5"/>
      <text x="320" y="181" fill="${ic}" font-family="sans-serif" font-size="12" font-weight="700" text-anchor="middle">${il}</text>`;
  }

  if (framing === 'OTS') {
    return `
      <g opacity="0.88">
        <circle cx="112" cy="194" r="62" fill="#080b12" stroke="#475569" stroke-width="2"/>
        <path d="M12 360 Q112 248 228 360 Z" fill="#080b12" stroke="#475569" stroke-width="2"/>
      </g>
      ${drawFigure(404, 198, 1.35, c2, n2 || n1)}`;
  }

  if (framing === 'CU' || framing === 'ECU') {
    const sc = framing === 'ECU' ? 2.15 : 1.75;
    return `
      <g transform="translate(320,254) scale(${sc})">
        <circle cx="0" cy="-64" r="24" fill="#1b2334" stroke="${c1}" stroke-width="2"/>
        <path d="M-46 -12 Q0 -34 46 -12 L52 38 L-52 38 Z" fill="#1b2334" stroke="${c1}" stroke-width="2"/>
      </g>
      <line x1="250" y1="142" x2="390" y2="142" stroke="${c1}" stroke-opacity="0.35" stroke-dasharray="4 4"/>
      ${n1 ? `<rect x="252" y="256" width="136" height="20" rx="4" fill="#0c1018" stroke="${c1}" stroke-opacity="0.7"/><text x="320" y="270" fill="${c1}" font-family="sans-serif" font-size="11" font-weight="700" text-anchor="middle">${escXml(n1.slice(0, 18))}</text>` : ''}`;
  }

  if (framing === 'MCU') {
    return chars.length >= 2
      ? `${drawFigure(238, 224, 1.25, c1, n1)}${drawFigure(404, 224, 1.25, c2, n2)}`
      : drawFigure(320, 226, 1.38, c1, n1);
  }

  if (framing === 'WS' || framing === 'EWS') {
    const sc = framing === 'EWS' ? 0.56 : 0.78;
    return chars.length >= 2
      ? `${drawFigure(258, 228, sc, c1, n1)}${drawFigure(386, 228, sc, c2, n2)}`
      : drawFigure(320, 228, sc, c1, n1);
  }

  // MS / MLS
  return chars.length >= 2
    ? `${drawFigure(246, 222, 1.0, c1, n1)}${drawFigure(394, 222, 1.0, c2, n2)}`
    : drawFigure(320, 222, 1.08, c1, n1);
}

function drawMoveArrow(movement: string): string {
  if (movement === 'PAN' || movement === 'TRACK') {
    return '<g stroke="#38bdf8" stroke-width="2.2" fill="#38bdf8"><line x1="506" y1="36" x2="594" y2="36"/><polygon points="598,36 588,30 588,42"/></g>';
  }
  if (movement === 'TILT') {
    return '<g stroke="#38bdf8" stroke-width="2.2" fill="#38bdf8"><line x1="588" y1="92" x2="588" y2="30"/><polygon points="588,26 582,36 594,36"/></g>';
  }
  if (movement === 'DOLLY' || movement === 'ZOOM') {
    return '<g stroke="#38bdf8" stroke-width="2" fill="none"><rect x="46" y="42" width="548" height="236" rx="4" stroke-dasharray="7 5" opacity="0.5"/><line x1="62" y1="54" x2="96" y2="82"/><line x1="578" y1="54" x2="544" y2="82"/></g>';
  }
  if (movement === 'HANDHELD') {
    return '<path d="M510 36 Q524 24 538 36 T566 36 T594 36" fill="none" stroke="#f59e0b" stroke-width="2.2"/>';
  }
  return '';
}

export function renderStoryboardFrameSvg(opts: {
  shotNumber: string;
  framing: string;
  lens: string;
  movement: string;
  env: SceneEnv;
  mood: TimeMood;
  title: string;
  section: string;
  characters: Sheet[];
  items: Sheet[];
}): string {
  const slate = escXml(`#${opts.shotNumber} | ${opts.framing} | ${opts.lens} | ${opts.mood.toUpperCase()}`);
  const safeTitle = escXml((opts.title || 'Shot').slice(0, 48));
  const safeSec = escXml((opts.section || '').slice(0, 42));

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  ${drawBackdrop(opts.env, opts.mood)}
  <g stroke="#ffffff" stroke-opacity="0.07" stroke-width="1">
    <line x1="213" y1="0" x2="213" y2="300"/>
    <line x1="427" y1="0" x2="427" y2="300"/>
    <line x1="0" y1="100" x2="640" y2="100"/>
    <line x1="0" y1="200" x2="640" y2="200"/>
  </g>
  ${drawSubjectLayer(opts.framing, opts.characters, opts.items)}
  ${drawMoveArrow(opts.movement)}
  <rect x="18" y="16" width="224" height="25" rx="5" fill="#0b0f18" fill-opacity="0.88" stroke="#dfa03f" stroke-opacity="0.55"/>
  <text x="30" y="32" fill="#dfa03f" font-family="sans-serif" font-size="11" font-weight="700">${slate}</text>
  <rect x="0" y="294" width="640" height="66" fill="#080b12" fill-opacity="0.9"/>
  <line x1="0" y1="294" x2="640" y2="294" stroke="#dfa03f" stroke-opacity="0.35"/>
  <text x="20" y="320" fill="#eef1f5" font-family="sans-serif" font-size="14" font-weight="600">${safeTitle}</text>
  <text x="20" y="341" fill="#8b95ad" font-family="sans-serif" font-size="11">${safeSec} · ${escXml(opts.movement)}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function splitLongParagraph(para: string, maxLen: number): string[] {
  if (para.length <= maxLen) return [para];
  const sentences = para.split(/(?<=[.!?…])\s+/).map((s) => s.trim()).filter(Boolean);
  if (sentences.length <= 1) return [para];
  const chunks: string[] = [];
  let buf = '';
  for (const s of sentences) {
    if (!buf) buf = s;
    else if (buf.length + s.length + 1 <= maxLen && !/[:—–"“«]/.test(s) && !/[:—–"“«]/.test(buf)) {
      buf = `${buf} ${s}`;
    } else {
      chunks.push(buf);
      buf = s;
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

export function extractVisualBeats(raw: string, density: StoryboardDensity): string[] {
  const plain = stripHtml(raw || '');
  if (!plain) return [];
  const rawParas = plain
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter((p) => p && !/^#+\s/.test(p));

  const maxLen = density === 'detailed' ? 120 : density === 'standard' ? 190 : 280;
  const expanded: string[] = [];
  for (const p of rawParas) {
    if (/^(\*\*\*|\* \* \*|---)$/.test(p)) {
      expanded.push('__BREAK__');
      continue;
    }
    expanded.push(...splitLongParagraph(p, maxLen));
  }

  const realCount = expanded.filter((b) => b !== '__BREAK__').length;
  if (density === 'compact' && realCount > 3) {
    const clean = expanded.filter((b) => b !== '__BREAK__');
    const mid = Math.floor(clean.length / 2);
    return [clean[0], clean[mid], clean[clean.length - 1]];
  }
  const cap = density === 'detailed' ? 30 : 12;
  const out: string[] = [];
  let kept = 0;
  for (const b of expanded) {
    if (b === '__BREAK__') {
      out.push(b);
      continue;
    }
    if (kept >= cap) break;
    out.push(b);
    kept += 1;
  }
  return out;
}

function classifyBeat(
  text: string,
  allSheets: Sheet[],
  isOpening: boolean,
  altToggle: number
): {
  framing: string;
  angle: string;
  movement: string;
  lens: string;
  durationSec: number;
  audio: string;
  chars: Sheet[];
  items: Sheet[];
  env: SceneEnv;
  mood: TimeMood;
} {
  const lower = text.toLocaleLowerCase('tr-TR');
  const mentioned = findEntitiesInText(allSheets, text);
  const chars = mentioned.filter((s) => s.category === 'character');
  const items = mentioned.filter((s) => s.category === 'item');
  const env = detectEnvironment(text);
  const mood = detectTimeMood(text);

  const colonM = text.match(/^([A-ZÇĞİÖŞÜÄÖßÉÈÀ][A-ZÇĞİÖŞÜÄÖßÉÈÀa-zçğıöşüäößéèà\s'.]{1,28}):\s*(.+)$/);
  const quoteM = text.match(/["“«]([^"”»]{2,})["”»]/);
  const isDashDlg = /^[—–-]\s+/.test(text);
  const hasDialogue = Boolean(colonM || quoteM || isDashDlg);

  let audio = '';
  if (colonM) audio = `${colonM[1].trim()}: ${colonM[2].replace(/^[—–-]\s*/, '').trim()}`;
  else if (quoteM) audio = quoteM[1].trim();
  else if (isDashDlg) audio = text.replace(/^[—–-]\s+/, '').trim();

  if (isOpening) {
    return { framing: 'WS', angle: 'EYE', movement: /(dön|bak|look|pan)/.test(lower) ? 'PAN' : 'STATIC', lens: '24mm', durationSec: 5, audio, chars, items, env, mood };
  }
  if (hasDialogue && chars.length >= 2) {
    return {
      framing: altToggle % 2 === 0 ? 'OTS' : 'MCU',
      angle: 'EYE',
      movement: 'STATIC',
      lens: '50mm',
      durationSec: Math.max(3, Math.min(8, Math.round(wordCount(audio) / 2.5))),
      audio,
      chars,
      items,
      env,
      mood,
    };
  }
  if (hasDialogue) {
    const pushIn = /(fısılda|ağla|kork|şok|whisper|cry|fear|shock)/.test(lower);
    return {
      framing: pushIn ? 'CU' : 'MCU',
      angle: 'EYE',
      movement: pushIn ? 'DOLLY' : 'STATIC',
      lens: pushIn ? '85mm' : '50mm',
      durationSec: Math.max(3, Math.min(8, Math.round(wordCount(audio) / 2.5))),
      audio,
      chars,
      items,
      env,
      mood,
    };
  }
  if (items.length > 0 && !/(koş|kaç|kavga|run|fight)/.test(lower)) {
    return { framing: 'INS', angle: 'HIGH', movement: 'STATIC', lens: '85mm', durationSec: 3, audio: '', chars, items, env, mood };
  }
  if (/(saldır|düş|kavga|patla|silah|fight|fall|explode|gun|chase|kaç|koş|run)/.test(lower)) {
    return { framing: 'MS', angle: /(düş|dev|fall|tower|tehlike)/.test(lower) ? 'DUTCH' : 'LOW', movement: 'HANDHELD', lens: '35mm', durationSec: 3, audio: '', chars, items, env, mood };
  }
  if (/(yürü|gir|çık|aç|ilerle|dön|walk|enter|exit|open|move|turn)/.test(lower)) {
    return { framing: 'MLS', angle: 'EYE', movement: 'TRACK', lens: '35mm', durationSec: 4, audio: '', chars, items, env, mood };
  }
  return { framing: 'MS', angle: 'EYE', movement: 'STATIC', lens: '35mm', durationSec: 4, audio: '', chars, items, env, mood };
}

export function generateStoryboardFromChapters(
  project: Project,
  opts: AutoStoryboardOptions = {}
): StoryboardPanel[] {
  const density = opts.density ?? 'standard';
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const targetChapters = opts.targetChapterId
    ? project.chapters.filter((c) => c.id === opts.targetChapterId)
    : project.chapters;
  const out: StoryboardPanel[] = [];

  targetChapters.forEach((ch, chIdx) => {
    const secName = (ch.title || `${project.language === 'tr' ? 'Bölüm' : 'Chapter'} ${chIdx + 1}`).trim();
    const beats = extractVisualBeats(ch.content, density);
    const finalBeats = beats.some((b) => b !== '__BREAK__')
      ? beats
      : [ch.synopsis?.trim() || secName];

    let shotIdx = 0;
    let nextIsOpening = true;
    const chMood = detectTimeMood(`${ch.title} ${ch.synopsis} ${stripHtml(ch.content).slice(0, 300)}`);
    const locObj = ch.locationId ? project.sheets.find((s) => s.id === ch.locationId) : undefined;
    const chEnv = detectEnvironment(`${locObj?.name || ''} ${ch.title} ${ch.synopsis} ${stripHtml(ch.content).slice(0, 300)}`);

    for (const b of finalBeats) {
      if (b === '__BREAK__') {
        nextIsOpening = true;
        continue;
      }
      const spec = classifyBeat(b, project.sheets, nextIsOpening, shotIdx);
      nextIsOpening = false;
      const env = spec.env !== 'interior' ? spec.env : chEnv;
      const mood = spec.mood !== 'day' ? spec.mood : chMood;
      const shotNumber = `${chIdx + 1}${letters[shotIdx] || shotIdx + 1}`;
      const shortTitle = b.replace(/\s+/g, ' ').slice(0, 44) + (b.length > 44 ? '…' : '');
      out.push({
        id: uid('pan_auto'),
        shotNumber,
        sceneRef: secName,
        section: secName,
        title: shortTitle,
        image: renderStoryboardFrameSvg({
          shotNumber,
          framing: spec.framing,
          lens: spec.lens,
          movement: spec.movement,
          env,
          mood,
          title: shortTitle,
          section: secName,
          characters: spec.chars,
          items: spec.items,
        }),
        aspectRatio: project.storyboardAspect,
        framing: spec.framing,
        angle: spec.angle,
        movement: spec.movement,
        lens: spec.lens,
        durationSec: spec.durationSec,
        action: b,
        audio: spec.audio,
        notes: '',
        completed: false,
        equipment: '',
      });
      shotIdx += 1;
    }
  });

  return out;
}

export function generateStoryboardFromScript(
  project: Project,
  opts: AutoStoryboardOptions = {}
): StoryboardPanel[] {
  const density = opts.density ?? 'standard';
  const maxPerScene = density === 'compact' ? 3 : density === 'detailed' ? 24 : 10;
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  const out: StoryboardPanel[] = [];

  let sceneIdx = 0;
  let shotIdx = 0;
  let currentScene = '';
  let lastChar = '';
  let sceneEnv: SceneEnv = 'interior';
  let sceneMood: TimeMood = 'day';

  const shouldIncludeScene = () =>
    !opts.targetSceneHeading || currentScene.trim().toUpperCase() === opts.targetSceneHeading.trim().toUpperCase();

  const pushShot = (text: string, audio: string, isOpening: boolean) => {
    if (!currentScene) {
      sceneIdx = 1;
      currentScene = project.language === 'tr' ? 'SAHNE 1' : 'SCENE 1';
    }
    if (!shouldIncludeScene() || shotIdx >= maxPerScene) return;
    const spec = classifyBeat(audio || text, project.sheets, isOpening, shotIdx);
    const env = spec.env !== 'interior' ? spec.env : sceneEnv;
    const mood = spec.mood !== 'day' ? spec.mood : sceneMood;
    const shotNumber = `${sceneIdx}${letters[shotIdx] || shotIdx + 1}`;
    const shortTitle = (text || audio || currentScene).replace(/\s+/g, ' ').slice(0, 44);
    out.push({
      id: uid('pan_sc'),
      shotNumber,
      sceneRef: currentScene,
      section: currentScene,
      title: shortTitle,
      image: renderStoryboardFrameSvg({
        shotNumber,
        framing: spec.framing,
        lens: spec.lens,
        movement: spec.movement,
        env,
        mood,
        title: shortTitle,
        section: currentScene,
        characters: spec.chars,
        items: spec.items,
      }),
      aspectRatio: project.storyboardAspect,
      framing: spec.framing,
      angle: spec.angle,
      movement: spec.movement,
      lens: spec.lens,
      durationSec: spec.durationSec,
      action: text,
      audio: audio || spec.audio,
      notes: '',
      completed: false,
      equipment: '',
    });
    shotIdx += 1;
  };

  for (const blk of project.script) {
    const txt = blk.text.trim();
    if (!txt) continue;
    if (blk.type === 'scene') {
      sceneIdx += 1;
      shotIdx = 0;
      currentScene = txt;
      lastChar = '';
      sceneEnv = detectEnvironment(txt);
      sceneMood = detectTimeMood(txt);
      pushShot(txt, '', true);
    } else if (blk.type === 'character') {
      lastChar = txt;
    } else if (blk.type === 'dialogue') {
      const line = lastChar ? `${lastChar}: ${txt}` : txt;
      pushShot(lastChar ? `${lastChar} — ${txt.slice(0, 32)}` : txt, line, false);
    } else if (blk.type === 'action' || blk.type === 'shot') {
      pushShot(txt, '', false);
    }
  }

  return out;
}
