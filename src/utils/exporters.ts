import type { Project, ScriptBlock, ScriptBlockType, StoryboardPanel } from '../types/project.ts';
import { isRichHtml, sanitizeRichHtml, stripHtml } from './entityTracker.ts';

function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function escapeHtml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeXml(str: string): string {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function escapeCsvCell(value: string | number | undefined): string {
  const s = String(value ?? '');
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function countWords(text: string): number {
  const trimmed = stripHtml(String(text ?? '')).trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function estimateScriptPages(blocks: ScriptBlock[]): number {
  let lines = 0;
  for (const b of blocks) {
    if (!b.text.trim()) continue;
    const len = b.text.length;
    if (b.type === 'scene') lines += 2;
    else if (b.type === 'character') lines += 1.5;
    else if (b.type === 'dialogue') lines += Math.max(1, Math.ceil(len / 38));
    else if (b.type === 'parenthetical') lines += 1;
    else if (b.type === 'transition') lines += 2;
    else lines += Math.max(1, Math.ceil(len / 60)) + 0.5;
  }
  return Math.max(blocks.length > 0 ? 1 : 0, Math.round((lines / 54) * 10) / 10);
}

const SCENE_HEADING_RE = /^(INT\.|EXT\.|INT\/EXT\.|I\/E\.|İÇ\.|DIŞ\.|İÇ\/DIŞ\.|INNEN\.?|AUSSEN\.?|AUSSEN\/INNEN\.?)/i;
const TRANSITION_RE = /(TO:|KESME:|KARARMA:|AÇILMA:|AUF:|A\s*:)$/i;

export function exportFountain(project: Project): string {
  const lines: string[] = [
    `Title: ${project.title}`,
    `Author: ${project.author || 'Unknown'}`,
    `Notes: ${project.logline || ''}`,
    '',
  ];

  for (let i = 0; i < project.script.length; i++) {
    const b = project.script[i];
    const text = b.text.trim();
    if (!text) continue;
    const prev = project.script[i - 1];

    switch (b.type) {
      case 'scene': {
        const prefix = SCENE_HEADING_RE.test(text) ? '' : '.';
        lines.push('', `${prefix}${text.toUpperCase()}`, '');
        break;
      }
      case 'character':
        lines.push('', text.toUpperCase());
        break;
      case 'parenthetical': {
        const wrapped = text.startsWith('(') && text.endsWith(')') ? text : `(${text})`;
        lines.push(wrapped);
        break;
      }
      case 'dialogue':
        lines.push(text);
        if (project.script[i + 1]?.type !== 'parenthetical' && project.script[i + 1]?.type !== 'dialogue') {
          lines.push('');
        }
        break;
      case 'transition': {
        const upper = text.toUpperCase();
        lines.push('', TRANSITION_RE.test(upper) ? upper : `> ${upper}`, '');
        break;
      }
      case 'shot':
        lines.push('', `!!${text.toUpperCase()}`, '');
        break;
      case 'note':
        lines.push('', `[[${text}]]`, '');
        break;
      case 'action':
      default:
        if (prev?.type === 'dialogue' || prev?.type === 'parenthetical') lines.push('');
        lines.push(text, '');
        break;
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export function importFountain(raw: string): ScriptBlock[] {
  const lines = String(raw ?? '').replace(/\r\n/g, '\n').split('\n');
  const blocks: ScriptBlock[] = [];
  let i = 0;

  // Skip optional Fountain title-page metadata block
  while (i < lines.length && /^(Title|Credit|Author|Authors|Source|Draft date|Contact|Notes|Copyright):/i.test(lines[i])) {
    i++;
  }
  while (i < lines.length && lines[i].trim() === '') i++;

  let inDialogue = false;

  for (; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) {
      inDialogue = false;
      continue;
    }

    if (line.startsWith('[[') && line.endsWith(']]')) {
      blocks.push({ id: uid('blk'), type: 'note', text: line.slice(2, -2).trim() });
      inDialogue = false;
    } else if (line.startsWith('!!')) {
      blocks.push({ id: uid('blk'), type: 'shot', text: line.slice(2).trim() });
      inDialogue = false;
    } else if (line.startsWith('.') && line.length > 1 && !line.startsWith('..')) {
      blocks.push({ id: uid('blk'), type: 'scene', text: line.slice(1).trim() });
      inDialogue = false;
    } else if (SCENE_HEADING_RE.test(line)) {
      blocks.push({ id: uid('blk'), type: 'scene', text: line });
      inDialogue = false;
    } else if (line.startsWith('>') && !line.endsWith('<')) {
      blocks.push({ id: uid('blk'), type: 'transition', text: line.slice(1).trim() });
      inDialogue = false;
    } else if (TRANSITION_RE.test(line) && line === line.toUpperCase()) {
      blocks.push({ id: uid('blk'), type: 'transition', text: line });
      inDialogue = false;
    } else if (inDialogue && line.startsWith('(') && line.endsWith(')')) {
      blocks.push({ id: uid('blk'), type: 'parenthetical', text: line });
    } else if (inDialogue) {
      blocks.push({ id: uid('blk'), type: 'dialogue', text: line });
    } else if (
      line.length <= 42 &&
      line === line.toUpperCase() &&
      /[A-ZÇĞİÖŞÜÄßÑÉÈÀ]/.test(line) &&
      i + 1 < lines.length &&
      lines[i + 1].trim() !== ''
    ) {
      blocks.push({ id: uid('blk'), type: 'character', text: line });
      inDialogue = true;
    } else {
      blocks.push({ id: uid('blk'), type: 'action', text: line });
      inDialogue = false;
    }
  }

  return blocks;
}

const FDX_TYPE_MAP: Record<ScriptBlockType, string> = {
  scene: 'Scene Heading',
  action: 'Action',
  character: 'Character',
  parenthetical: 'Parenthetical',
  dialogue: 'Dialogue',
  transition: 'Transition',
  shot: 'Shot',
  note: 'General',
};

export function exportFDX(project: Project): string {
  const paragraphs = project.script
    .map((b) => {
      const type = FDX_TYPE_MAP[b.type] ?? 'Action';
      return `    <Paragraph Type="${type}"><Text>${escapeXml(b.text)}</Text></Paragraph>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="no" ?>',
    '<FinalDraft DocumentType="Script" Template="No" Version="5">',
    '  <Content>',
    paragraphs,
    '  </Content>',
    '  <TitlePage>',
    '    <Content>',
    `      <Paragraph Type="General"><Text>${escapeXml(project.title)}</Text></Paragraph>`,
    `      <Paragraph Type="General"><Text>${escapeXml(project.author)}</Text></Paragraph>`,
    '    </Content>',
    '  </TitlePage>',
    '</FinalDraft>',
    '',
  ].join('\n');
}

export function exportNovelMarkdown(project: Project): string {
  const parts: string[] = [
    `# ${project.title}`,
    project.author ? `*${project.author}*` : '',
    project.logline ? `\n> ${project.logline}` : '',
    '',
    '---',
    '',
  ].filter((x, i) => x !== '' || i > 2);

  let lastPart = '';
  for (const ch of project.chapters) {
    if (ch.part && ch.part !== lastPart) {
      parts.push(`# ${ch.part}`, '');
      lastPart = ch.part;
    }
    parts.push(`## ${ch.title || 'Untitled Chapter'}`, '');
    if (ch.content.trim()) {
      const mdBody = isRichHtml(ch.content) ? stripHtml(ch.content) : ch.content.trim();
      parts.push(mdBody, '');
    }
    parts.push('---', '');
  }
  return parts.join('\n');
}

function renderInlineMarkdown(text: string): string {
  let s = escapeHtml(text);
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/\*(.+?)\*/g, '<em>$1</em>');
  return s;
}

function renderSimpleMarkdownToHtml(content: string): string {
  if (isRichHtml(content)) return sanitizeRichHtml(content);
  const blocks = String(content ?? '').split(/\n{2,}/);
  return blocks
    .map((raw) => {
      const b = raw.trim();
      if (!b) return '';
      if (b === '***' || b === '---') return '<p class="scene-break">* * *</p>';
      if (b.startsWith('## ')) return `<h3>${renderInlineMarkdown(b.slice(3))}</h3>`;
      if (b.startsWith('# ')) return `<h2>${renderInlineMarkdown(b.slice(2))}</h2>`;
      if (b.startsWith('> ')) return `<blockquote>${renderInlineMarkdown(b.slice(2).replace(/\n> ?/g, '<br/>'))}</blockquote>`;
      return `<p>${renderInlineMarkdown(b).replace(/\n/g, '<br/>')}</p>`;
    })
    .join('\n');
}

export function exportNovelHtml(project: Project): string {
  const chaptersHtml = project.chapters
    .map(
      (ch) => `
      <section class="chapter">
        ${ch.part ? `<div class="part-label">${escapeHtml(ch.part)}</div>` : ''}
        <h2>${escapeHtml(ch.title)}</h2>
        ${renderSimpleMarkdownToHtml(ch.content)}
      </section>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(project.language)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(project.title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; color: #1b1d22; max-width: 700px; margin: 0 auto; padding: 32px; line-height: 1.75; }
  .title-page { text-align: center; padding: 140px 20px; page-break-after: always; }
  .title-page h1 { font-size: 36px; margin-bottom: 12px; letter-spacing: 0.02em; }
  .title-page .author { font-size: 18px; color: #555; margin-bottom: 24px; }
  .title-page .logline { font-style: italic; color: #666; max-width: 480px; margin: 0 auto; }
  .chapter { page-break-before: always; }
  .chapter:first-of-type { page-break-before: auto; }
  .part-label { text-transform: uppercase; letter-spacing: 0.14em; font-size: 11px; color: #777; margin-bottom: 6px; }
  h2 { font-size: 24px; margin: 0 0 24px; }
  h3 { font-size: 18px; margin: 22px 0 10px; }
  p { margin: 0 0 14px; text-align: justify; text-indent: 1.4em; }
  blockquote { margin: 16px 24px; padding-left: 14px; border-left: 3px solid #bbb; font-style: italic; color: #444; }
  .scene-break { text-align: center; text-indent: 0; letter-spacing: 0.5em; margin: 24px 0; color: #666; }
</style>
</head>
<body>
  <div class="title-page">
    <h1>${escapeHtml(project.title)}</h1>
    <div class="author">${escapeHtml(project.author)}</div>
    ${project.logline ? `<div class="logline">${escapeHtml(project.logline)}</div>` : ''}
  </div>
  ${chaptersHtml}
</body>
</html>`;
}

export function exportScreenplayHtml(project: Project): string {
  const blocksHtml = project.script
    .map((b) => `<div class="blk ${escapeHtml(b.type)}">${escapeHtml(b.text)}</div>`)
    .join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(project.language)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(project.title)} - Screenplay</title>
<style>
  @page { size: A4; margin: 22mm 20mm 22mm 28mm; }
  body { font-family: "Courier New", Courier, monospace; font-size: 12pt; line-height: 1.25; color: #111; margin: 0; }
  .title-page { height: 230mm; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; page-break-after: always; }
  .title-page h1 { font-size: 22pt; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 16px; }
  .title-page .by { margin-bottom: 6px; }
  .title-page .author { font-size: 13pt; margin-bottom: 24px; }
  .title-page .logline { max-width: 75%; font-size: 10pt; color: #555; }
  .blk { white-space: pre-wrap; margin: 0 0 10px; }
  .blk.scene { font-weight: bold; text-transform: uppercase; margin-top: 20px; page-break-after: avoid; }
  .blk.action { margin: 10px 0; }
  .blk.character { text-transform: uppercase; margin-left: 37%; margin-top: 14px; margin-bottom: 2px; page-break-after: avoid; }
  .blk.parenthetical { margin-left: 28%; margin-right: 22%; margin-bottom: 2px; }
  .blk.dialogue { margin-left: 20%; margin-right: 16%; margin-bottom: 10px; }
  .blk.transition { text-align: right; text-transform: uppercase; margin-top: 14px; }
  .blk.shot { text-transform: uppercase; font-weight: bold; margin-top: 14px; }
  .blk.note { background: #fff9db; border-left: 3px solid #eab308; padding: 6px 10px; font-size: 10pt; color: #555; }
</style>
</head>
<body>
  <div class="title-page">
    <h1>${escapeHtml(project.title)}</h1>
    <div class="by">by</div>
    <div class="author">${escapeHtml(project.author || 'Anonymous')}</div>
    ${project.logline ? `<div class="logline">${escapeHtml(project.logline)}</div>` : ''}
  </div>
  ${blocksHtml}
</body>
</html>`;
}

export function exportStoryboardHtml(project: Project): string {
  const cards = project.storyboard
    .map(
      (p) => `
      <div class="panel">
        <div class="panel-head">
          <span><strong>#${escapeHtml(p.shotNumber)}</strong> ${escapeHtml(p.title)}</span>
          <span class="meta">${escapeHtml(String(p.durationSec))}s</span>
        </div>
        <div class="frame">
          ${
            p.image
              ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" />`
              : `<div class="no-img">No Sketch</div>`
          }
        </div>
        <div class="tags">
          <span>${escapeHtml(p.framing)}</span>
          <span>${escapeHtml(p.angle)}</span>
          <span>${escapeHtml(p.movement)}</span>
          <span>${escapeHtml(p.lens)}</span>
        </div>
        <div class="desc"><strong>Action:</strong> ${escapeHtml(p.action)}</div>
        ${p.audio ? `<div class="desc"><strong>Audio:</strong> ${escapeHtml(p.audio)}</div>` : ''}
      </div>`
    )
    .join('\n');

  return `<!doctype html>
<html lang="${escapeHtml(project.language)}">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(project.title)} - Storyboard</title>
<style>
  @page { size: A4 landscape; margin: 12mm; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #16181d; margin: 0; }
  header { display: flex; justify-content: space-between; align-items: baseline; border-bottom: 2px solid #16181d; padding-bottom: 6px; margin-bottom: 12px; }
  header h1 { font-size: 16pt; margin: 0; }
  header span { font-size: 10pt; color: #555; }
  .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
  .panel { border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; page-break-inside: avoid; break-inside: avoid; background: #fff; }
  .panel-head { display: flex; justify-content: space-between; font-size: 9.5pt; margin-bottom: 5px; }
  .panel-head .meta { color: #64748b; }
  .frame { width: 100%; aspect-ratio: 16 / 9; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 4px; overflow: hidden; display: flex; align-items: center; justify-content: center; margin-bottom: 6px; }
  .frame img { width: 100%; height: 100%; object-fit: contain; background: #111; }
  .no-img { color: #94a3b8; font-size: 9pt; }
  .tags { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 5px; }
  .tags span { font-size: 7.5pt; background: #f1f5f9; border: 1px solid #e2e8f0; border-radius: 3px; padding: 1px 5px; color: #334155; }
  .desc { font-size: 8pt; line-height: 1.35; color: #334155; margin-top: 2px; }
</style>
</head>
<body>
  <header>
    <h1>${escapeHtml(project.title)} — Storyboard</h1>
    <span>${escapeHtml(project.author)} · ${project.storyboard.length} Shots</span>
  </header>
  <div class="grid">
    ${cards}
  </div>
</body>
</html>`;
}

export function exportShotListCsv(project: Project): string {
  const header = [
    'Shot #',
    'Scene',
    'Title',
    'Framing',
    'Angle',
    'Movement',
    'Lens',
    'Duration (s)',
    'Action',
    'Audio',
    'Notes',
  ];
  const rows = project.storyboard.map((p) =>
    [
      p.shotNumber,
      p.sceneRef,
      p.title,
      p.framing,
      p.angle,
      p.movement,
      p.lens,
      p.durationSec,
      p.action,
      p.audio,
      p.notes,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  return [header.map(escapeCsvCell).join(','), ...rows].join('\r\n') + '\r\n';
}

export function exportGraphSvg(project: Project): string {
  const nodes = project.graph.nodes;
  const edges = project.graph.edges;
  if (nodes.length === 0) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500"></svg>';
  }
  const minX = Math.min(...nodes.map((n) => n.x)) - 120;
  const minY = Math.min(...nodes.map((n) => n.y)) - 80;
  const maxX = Math.max(...nodes.map((n) => n.x)) + 160;
  const maxY = Math.max(...nodes.map((n) => n.y)) + 100;
  const w = Math.max(800, maxX - minX);
  const h = Math.max(500, maxY - minY);

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edgesSvg = edges
    .map((e) => {
      const a = byId.get(e.fromId);
      const b = byId.get(e.toId);
      if (!a || !b) return '';
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${escapeXml(e.color)}" stroke-width="2" />
      <text x="${mx}" y="${my - 6}" fill="#e2e8f0" font-size="11" text-anchor="middle" font-family="sans-serif">${escapeXml(e.label)}</text>`;
    })
    .join('\n');

  const nodesSvg = nodes
    .map(
      (n) => `<g transform="translate(${n.x}, ${n.y})">
        <rect x="-70" y="-24" width="140" height="48" rx="10" fill="#1e2433" stroke="${escapeXml(n.color || '#f5b44b')}" stroke-width="2" />
        <text x="0" y="5" fill="#f8fafc" font-size="13" font-weight="600" text-anchor="middle" font-family="sans-serif">${escapeXml(n.label)}</text>
      </g>`
    )
    .join('\n');

  const drawingsSvg = (project.graph.drawings ?? [])
    .map((d) => {
      const pts = [...d.points];
      if (d.fromNodeId && pts[0]) {
        const fn = byId.get(d.fromNodeId);
        if (fn) pts[0] = { x: fn.x, y: fn.y };
      }
      if (d.toNodeId && pts.length > 0) {
        const tn = byId.get(d.toNodeId);
        if (tn) pts[pts.length - 1] = { x: tn.x, y: tn.y };
      }
      if (d.kind === 'freehand' && pts.length >= 2) {
        const pStr = pts.map((p) => `${p.x},${p.y}`).join(' ');
        return `<polyline points="${pStr}" fill="none" stroke="${escapeXml(d.color)}" stroke-width="${d.width}" stroke-linecap="round" stroke-linejoin="round" />`;
      }
      if (d.kind === 'arrow' && pts.length >= 2) {
        const a = pts[0];
        const b = pts[pts.length - 1];
        return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${escapeXml(d.color)}" stroke-width="${d.width}" />`;
      }
      if (d.kind === 'box' && pts.length >= 2) {
        const a = pts[0];
        const b = pts[pts.length - 1];
        const x = Math.min(a.x, b.x);
        const y = Math.min(a.y, b.y);
        return `<rect x="${x}" y="${y}" width="${Math.abs(b.x - a.x)}" height="${Math.abs(b.y - a.y)}" rx="10" fill="none" stroke="${escapeXml(d.color)}" stroke-width="${d.width}" stroke-dasharray="6 4" />`;
      }
      if (d.kind === 'text' && pts[0] && d.text) {
        return `<text x="${pts[0].x}" y="${pts[0].y}" fill="${escapeXml(d.color)}" font-size="14" font-weight="600" font-family="sans-serif">${escapeXml(d.text)}</text>`;
      }
      return '';
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${w} ${h}" style="background:#0f1117">
${drawingsSvg}
${edgesSvg}
${nodesSvg}
</svg>`;
}

export function convertBookToScreenplay(project: Project): ScriptBlock[] {
  const isTr = project.language === 'tr';
  const isDe = project.language === 'de';
  const upper = (s: string) => s.toLocaleUpperCase(isTr ? 'tr-TR' : 'en-US');
  const intPrefix = isTr ? 'İÇ.' : isDe ? 'INNEN.' : 'INT.';
  const dayLabel = isTr ? 'GÜNDÜZ' : isDe ? 'TAG' : project.language === 'es' ? 'DÍA' : project.language === 'fr' ? 'JOUR' : 'DAY';
  const cutLabel = isTr ? 'KESME:' : isDe ? 'SCHNITT AUF:' : project.language === 'es' ? 'CORTE A:' : project.language === 'fr' ? 'COUPER À :' : 'CUT TO:';

  const charSheets = project.sheets.filter((s) => s.category === 'character');
  const locSheets = project.sheets.filter((s) => s.category === 'location');
  const findCharByMention = (text: string): string | null => {
    const lower = text.toLocaleLowerCase('tr-TR');
    for (const c of charSheets) {
      const full = c.name.trim();
      const last = full.split(/\s+/).pop() || full;
      if (lower.includes(full.toLocaleLowerCase('tr-TR')) || (last.length >= 3 && lower.includes(last.toLocaleLowerCase('tr-TR')))) {
        return upper(full);
      }
    }
    return null;
  };

  const detectParenthetical = (text: string): string | null => {
    const l = text.toLocaleLowerCase('tr-TR');
    if (/(fısılda|kısık|sessiz|whisper|quietly|softly)/.test(l)) return isTr ? '(sessizce)' : '(quietly)';
    if (/(bağır|haykır|shout|yell|scream)/.test(l)) return isTr ? '(bağırarak)' : '(shouting)';
    if (/(gül|kahkaha|laugh|chuckle)/.test(l)) return isTr ? '(gülerek)' : '(laughing)';
    return null;
  };

  const out: ScriptBlock[] = [];

  project.chapters.forEach((ch, chIdx) => {
    const linkedLoc = ch.locationId ? locSheets.find((l) => l.id === ch.locationId) : undefined;
    const povChar = ch.povCharacterId ? charSheets.find((c) => c.id === ch.povCharacterId) : undefined;
    const locTitle = upper(linkedLoc?.name || ch.title || `BÖLÜM ${chIdx + 1}`);

    if (chIdx > 0) {
      out.push({ id: uid('blk'), type: 'transition', text: cutLabel });
    }
    out.push({ id: uid('blk'), type: 'scene', text: `${intPrefix} ${locTitle} - ${dayLabel}` });

    const plain = stripHtml(ch.content || '');
    const paragraphs = plain.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    let sceneSubCount = 1;

    for (const para of paragraphs) {
      // Scene breaks start a new scene heading
      if (/^(\*\*\*|\* \* \*|---)$/.test(para)) {
        sceneSubCount += 1;
        out.push({ id: uid('blk'), type: 'transition', text: cutLabel });
        out.push({ id: uid('blk'), type: 'scene', text: `${intPrefix} ${locTitle} (${sceneSubCount}) - ${dayLabel}` });
        continue;
      }

      // Skip markdown heading markers
      if (para.startsWith('#')) {
        const clean = para.replace(/^#+\s*/, '').trim();
        if (clean) out.push({ id: uid('blk'), type: 'note', text: clean });
        continue;
      }

      // Pattern A: "CHARACTER: dialogue"
      const colonMatch = para.match(/^([A-ZÇĞİÖŞÜÄÖßÉÈÀ][A-ZÇĞİÖŞÜÄÖßÉÈÀa-zçğıöşüäößéèà\s'.]{1,28}):\s*(.+)$/);
      if (colonMatch) {
        const speaker = upper(colonMatch[1].trim());
        const line = colonMatch[2].replace(/^[—–-]\s*/, '').replace(/^["“«]|["”»]$/g, '').trim();
        out.push({ id: uid('blk'), type: 'character', text: speaker });
        out.push({ id: uid('blk'), type: 'dialogue', text: line });
        continue;
      }

      // Pattern B: Quoted speech "..." / “...” / «...»
      const quoteMatch = para.match(/["“«]([^"”»]{2,})["”»]/);
      if (quoteMatch) {
        const spoken = quoteMatch[1].trim();
        const narrative = para.replace(quoteMatch[0], '').replace(/\s{2,}/g, ' ').trim();
        if (narrative) out.push({ id: uid('blk'), type: 'action', text: narrative });
        const speaker = findCharByMention(para) || (povChar ? upper(povChar.name) : null) || (isTr ? 'KARAKTER' : 'CHARACTER');
        out.push({ id: uid('blk'), type: 'character', text: speaker });
        const paren = detectParenthetical(narrative);
        if (paren) out.push({ id: uid('blk'), type: 'parenthetical', text: paren });
        out.push({ id: uid('blk'), type: 'dialogue', text: spoken });
        continue;
      }

      // Pattern C: Em-dash dialogue "— ..."
      if (/^[—–-]\s+/.test(para)) {
        const spoken = para.replace(/^[—–-]\s+/, '').trim();
        const speaker = (povChar ? upper(povChar.name) : null) || (isTr ? 'KARAKTER' : 'CHARACTER');
        out.push({ id: uid('blk'), type: 'character', text: speaker });
        out.push({ id: uid('blk'), type: 'dialogue', text: spoken });
        continue;
      }

      // Default: Action description (strip basic markdown markers)
      out.push({
        id: uid('blk'),
        type: 'action',
        text: para.replace(/^>\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1'),
      });
    }
  });

  if (out.length === 0) {
    out.push({ id: uid('blk'), type: 'scene', text: `${intPrefix} - ${dayLabel}` });
    out.push({ id: uid('blk'), type: 'action', text: '' });
  }
  return out;
}

export function makeAutoStoryboardSvg(
  framing: string,
  movement: string,
  title: string,
  section: string
): string {
  const safeTitle = escapeXml((title || 'Shot').slice(0, 44));
  const safeSection = escapeXml((section || '').slice(0, 38));
  const safeMeta = escapeXml(`${framing} · ${movement}`);
  const inner = framing === 'WS' || framing === 'EWS'
    ? '<rect x="52" y="48" width="536" height="248" rx="6" fill="none" stroke="#dfa03f" stroke-opacity="0.45" stroke-width="1.5" stroke-dasharray="6 4"/>'
    : framing === 'CU' || framing === 'MCU'
      ? '<circle cx="320" cy="146" r="62" fill="none" stroke="#dfa03f" stroke-opacity="0.55" stroke-width="1.8"/><path d="M236 276 Q320 202 404 276" fill="none" stroke="#dfa03f" stroke-opacity="0.45" stroke-width="1.8"/>'
      : framing === 'INS'
        ? '<rect x="210" y="96" width="220" height="148" rx="10" fill="none" stroke="#38bdf8" stroke-opacity="0.6" stroke-width="2"/>'
        : '<rect x="176" y="72" width="288" height="202" rx="8" fill="none" stroke="#dfa03f" stroke-opacity="0.4" stroke-width="1.5" stroke-dasharray="5 4"/>';
  const moveArrow = movement !== 'STATIC'
    ? '<line x1="524" y1="54" x2="588" y2="54" stroke="#38bdf8" stroke-width="2"/><polygon points="588,54 578,48 578,60" fill="#38bdf8"/>'
    : '';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360">
  <rect width="640" height="360" fill="#10141e"/>
  <g stroke="#ffffff" stroke-opacity="0.07" stroke-width="1">
    <line x1="213" y1="0" x2="213" y2="360"/>
    <line x1="427" y1="0" x2="427" y2="360"/>
    <line x1="0" y1="120" x2="640" y2="120"/>
    <line x1="0" y1="240" x2="640" y2="240"/>
  </g>
  ${inner}
  ${moveArrow}
  <rect x="22" y="20" width="128" height="26" rx="5" fill="#1a2130" stroke="#dfa03f" stroke-opacity="0.5"/>
  <text x="86" y="37" fill="#dfa03f" font-family="sans-serif" font-size="11.5" font-weight="700" text-anchor="middle">${safeMeta}</text>
  <text x="320" y="308" fill="#eef1f6" font-family="sans-serif" font-size="15" font-weight="600" text-anchor="middle">${safeTitle}</text>
  <text x="320" y="330" fill="#8b95ad" font-family="sans-serif" font-size="11.5" text-anchor="middle">${safeSection}</text>
</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function classifyBeatShot(
  text: string,
  items: { name: string }[],
  isOpening: boolean
): { framing: string; angle: string; movement: string; lens: string; durationSec: number; audio: string } {
  const lower = text.toLocaleLowerCase('tr-TR');
  const colonM = text.match(/^([A-ZÇĞİÖŞÜÄÖßÉÈÀ][A-ZÇĞİÖŞÜÄÖßÉÈÀa-zçğıöşüäößéèà\s'.]{1,28}):\s*(.+)$/);
  const quoteM = text.match(/["“«]([^"”»]{2,})["”»]/);
  const isDashDlg = /^[—–-]\s+/.test(text);

  if (isOpening) {
    return { framing: 'WS', angle: 'EYE', movement: 'STATIC', lens: '24mm', durationSec: 5, audio: '' };
  }
  if (colonM) {
    return {
      framing: 'MCU',
      angle: 'EYE',
      movement: 'STATIC',
      lens: '50mm',
      durationSec: Math.max(3, Math.min(8, Math.round(countWords(colonM[2]) / 2.6))),
      audio: `${colonM[1].trim()}: ${colonM[2].replace(/^[—–-]\s*/, '').trim()}`,
    };
  }
  if (quoteM) {
    return {
      framing: 'CU',
      angle: 'EYE',
      movement: 'STATIC',
      lens: '50mm',
      durationSec: Math.max(3, Math.min(8, Math.round(countWords(quoteM[1]) / 2.6))),
      audio: quoteM[1].trim(),
    };
  }
  if (isDashDlg) {
    const dlg = text.replace(/^[—–-]\s+/, '').trim();
    return {
      framing: 'MCU',
      angle: 'EYE',
      movement: 'STATIC',
      lens: '50mm',
      durationSec: Math.max(3, Math.min(8, Math.round(countWords(dlg) / 2.6))),
      audio: dlg,
    };
  }
  const hasItem = items.some((it) => it.name.trim().length >= 3 && lower.includes(it.name.trim().toLocaleLowerCase('tr-TR')));
  if (hasItem) {
    return { framing: 'INS', angle: 'HIGH', movement: 'STATIC', lens: '85mm', durationSec: 3, audio: '' };
  }
  if (/(koş|yürü|gir|çık|aç|kapat|dön|yaklaş|fırla|kaça|run|walk|enter|exit|open|turn|chase|drive)/.test(lower)) {
    return { framing: 'MS', angle: 'EYE', movement: 'TRACK', lens: '35mm', durationSec: 4, audio: '' };
  }
  return { framing: 'MS', angle: 'EYE', movement: 'STATIC', lens: '35mm', durationSec: 4, audio: '' };
}

export function generateStoryboardFromChapters(project: Project): StoryboardPanel[] {
  const items = project.sheets.filter((s) => s.category === 'item');
  const out: StoryboardPanel[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  project.chapters.forEach((ch, chIdx) => {
    const secName = (ch.title || `${project.language === 'tr' ? 'Bölüm' : 'Chapter'} ${chIdx + 1}`).trim();
    const plain = stripHtml(ch.content || '');
    const rawParts = plain
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter((p) => p && !/^#+\s/.test(p));

    const beats: string[] = [];
    for (const part of rawParts) {
      if (/^(\*\*\*|\* \* \*|---)$/.test(part)) {
        beats.push('__BREAK__');
        continue;
      }
      if (beats.length > 0 && beats[beats.length - 1] !== '__BREAK__' && part.length < 48 && !/[:—–"“«]/.test(part) && !/[:—–"“«]/.test(beats[beats.length - 1])) {
        beats[beats.length - 1] = `${beats[beats.length - 1]} ${part}`;
      } else {
        beats.push(part);
      }
    }

    const filtered = beats.filter((b) => b !== '__BREAK__');
    const finalBeats = filtered.length > 0
      ? beats.slice(0, 10)
      : [ch.synopsis?.trim() || secName];

    let shotIdx = 0;
    let nextIsOpening = true;
    for (const b of finalBeats) {
      if (b === '__BREAK__') {
        nextIsOpening = true;
        continue;
      }
      if (shotIdx >= 8) break;
      const spec = classifyBeatShot(b, items, nextIsOpening);
      nextIsOpening = false;
      const shortTitle = b.replace(/\s+/g, ' ').slice(0, 42) + (b.length > 42 ? '…' : '');
      const shotNumber = `${chIdx + 1}${letters[shotIdx] || shotIdx + 1}`;
      out.push({
        id: uid('pan_auto'),
        shotNumber,
        sceneRef: secName,
        section: secName,
        title: shortTitle,
        image: makeAutoStoryboardSvg(spec.framing, spec.movement, shortTitle, secName),
        aspectRatio: project.storyboardAspect,
        framing: spec.framing,
        angle: spec.angle,
        movement: spec.movement,
        lens: spec.lens,
        durationSec: spec.durationSec,
        action: b,
        audio: spec.audio,
        notes: '',
      });
      shotIdx += 1;
    }
  });

  return out;
}

export function generateStoryboardFromScript(project: Project): StoryboardPanel[] {
  const items = project.sheets.filter((s) => s.category === 'item');
  const out: StoryboardPanel[] = [];
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];

  let sceneIdx = 0;
  let shotIdx = 0;
  let currentScene = '';
  let lastChar = '';

  const pushShot = (text: string, audio: string, isOpening: boolean) => {
    if (!currentScene) {
      sceneIdx = 1;
      currentScene = project.language === 'tr' ? 'SAHNE 1' : 'SCENE 1';
    }
    if (shotIdx >= 8) return;
    const spec = classifyBeatShot(audio || text, items, isOpening);
    const title = (text || audio || currentScene).replace(/\s+/g, ' ').slice(0, 42);
    const shotNumber = `${sceneIdx}${letters[shotIdx] || shotIdx + 1}`;
    out.push({
      id: uid('pan_sc'),
      shotNumber,
      sceneRef: currentScene,
      section: currentScene,
      title,
      image: makeAutoStoryboardSvg(spec.framing, spec.movement, title, currentScene),
      aspectRatio: project.storyboardAspect,
      framing: spec.framing,
      angle: spec.angle,
      movement: spec.movement,
      lens: spec.lens,
      durationSec: spec.durationSec,
      action: text,
      audio: audio || spec.audio,
      notes: '',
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
      pushShot(txt, '', true);
    } else if (blk.type === 'character') {
      lastChar = txt;
    } else if (blk.type === 'dialogue') {
      const line = lastChar ? `${lastChar}: ${txt}` : txt;
      pushShot(lastChar ? `${lastChar} speaks` : txt, line, false);
    } else if (blk.type === 'action' || blk.type === 'shot') {
      pushShot(txt, '', false);
    }
  }

  return out;
}
