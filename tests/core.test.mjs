import test from 'node:test';
import assert from 'node:assert/strict';
import { LOCALES } from '../src/i18n/locales.ts';
import {
  convertBookToScreenplay,
  countWords,
  estimateScriptPages,
  exportFDX,
  exportFloorPlanSvg,
  exportFountain,
  exportGraphSvg,
  exportNovelHtml,
  exportNovelMarkdown,
  exportScreenplayHtml,
  exportShootingScheduleCsv,
  exportShootingScheduleHtml,
  exportShotListCsv,
  exportStoryboardHtml,
  generateStoryboardFromChapters,
  generateStoryboardFromScript,
  importFountain,
} from '../src/utils/exporters.ts';
import {
  analyzeNovel,
  analyzeScreenplay,
} from '../src/utils/storyAnalytics.ts';
import {
  analyzeEntityUsages,
  findEntitiesInText,
  findEntityAtOffset,
  findEntityMatchAtOffset,
  findEntitySuggestions,
  markdownToRichHtml,
  sanitizeRichHtml,
  stripHtml,
} from '../src/utils/entityTracker.ts';
import {
  generateBibleDocx,
  generateNovelDocx,
  generateScreenplayDocx,
} from '../src/utils/docxExporter.ts';
import {
  defaultCharacterDesign,
  renderCharacterSvg,
} from '../src/utils/characterSvg.ts';

function makeFixture() {
  return {
    schemaVersion: 1,
    id: 'test_1',
    title: 'Test <Script> & "Book"',
    author: 'Nedim & Co',
    logline: 'A hero faces <b>danger</b>.',
    genre: 'Sci-Fi',
    type: 'hybrid',
    language: 'tr',
    wordGoal: 10000,
    updatedAt: '2026-01-01T00:00:00.000Z',
    script: [
      { id: '1', type: 'scene', text: 'İÇ. AVALON-7 - GECE' },
      { id: '2', type: 'action', text: 'Karanlık koridor sessizdir.' },
      { id: '3', type: 'character', text: 'DENİZ' },
      { id: '4', type: 'parenthetical', text: '(sessizce)' },
      { id: '5', type: 'dialogue', text: 'Burada biri var.' },
      { id: '6', type: 'transition', text: 'KESME:' },
    ],
    chapters: [
      {
        id: 'ch1',
        part: 'Kısım I',
        title: 'Başlangıç <1>',
        synopsis: 'Özet',
        content: 'İlk **kalın** ve *italik* paragraf.\n\n***\n\n> Bir alıntı.',
        status: 'draft',
        notes: '',
      },
    ],
    sheets: [],
    storyboard: [
      {
        id: 'p1',
        shotNumber: '1A',
        sceneRef: 'İÇ. AVALON-7 - GECE',
        title: 'Wide, "Dramatic"',
        aspectRatio: '16:9',
        framing: 'WS',
        angle: 'LOW',
        movement: 'DOLLY',
        lens: '24mm',
        durationSec: 4,
        action: 'Hero enters <room> & looks up',
        audio: 'SFX: Hum',
        notes: 'Keep cold tones',
      },
    ],
    storyboardAspect: '16:9',
    graph: {
      nodes: [
        { id: 'n1', label: 'Deniz', category: 'character', x: 100, y: 100, color: '#f5b44b' },
        { id: 'n2', label: 'Aras & Co', category: 'character', x: 300, y: 150, color: '#ef4444' },
      ],
      edges: [
        { id: 'e1', fromId: 'n1', toId: 'n2', label: 'Rival <1>', relationType: 'enemy', color: '#ef4444' },
      ],
    },
    worldMaps: [],
    moodboard: [],
    plotlines: [],
    beats: [],
  };
}

test('all 5 locales have identical translation keys and non-empty values', () => {
  const enKeys = Object.keys(LOCALES.en).sort();
  for (const lang of ['tr', 'en', 'de', 'es', 'fr']) {
    const keys = Object.keys(LOCALES[lang]).sort();
    assert.deepEqual(keys, enKeys, `Locale ${lang} key mismatch`);
    for (const k of keys) {
      assert.equal(typeof LOCALES[lang][k], 'string', `Locale ${lang}.${k} must be string`);
      assert.ok(LOCALES[lang][k].length > 0, `Locale ${lang}.${k} must not be empty`);
    }
  }
});

test('exportFountain and importFountain round-trip preserves structure', () => {
  const p = makeFixture();
  const ftn = exportFountain(p);
  assert.match(ftn, /Title: Test <Script> & "Book"/);
  assert.match(ftn, /İÇ\. AVALON-7 - GECE/);
  const parsed = importFountain(ftn);
  const types = parsed.map((b) => b.type);
  assert.deepEqual(types, ['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition']);
  assert.equal(parsed[0].text, 'İÇ. AVALON-7 - GECE');
  assert.equal(parsed[4].text, 'Burada biri var.');
});

test('exportFDX escapes XML special characters safely', () => {
  const p = makeFixture();
  const xml = exportFDX(p);
  assert.ok(xml.startsWith('<?xml version="1.0"'));
  assert.ok(xml.includes('&lt;Script&gt; &amp; &quot;Book&quot;'));
  assert.ok(xml.includes('<Paragraph Type="Scene Heading">'));
  assert.ok(xml.includes('<Paragraph Type="Dialogue">'));
});

test('exportShotListCsv escapes commas and double quotes per RFC 4180', () => {
  const p = makeFixture();
  const csv = exportShotListCsv(p);
  assert.ok(csv.includes('"Wide, ""Dramatic"""'));
  assert.ok(csv.includes('1A'));
});

test('HTML and SVG exporters escape user HTML/script content', () => {
  const p = makeFixture();
  const scriptHtml = exportScreenplayHtml(p);
  assert.ok(!scriptHtml.includes('<Script>'));
  assert.ok(scriptHtml.includes('&lt;Script&gt;'));

  const novelHtml = exportNovelHtml(p);
  assert.ok(!novelHtml.includes('<b>danger</b>'));
  assert.ok(novelHtml.includes('&lt;b&gt;danger&lt;/b&gt;'));
  assert.ok(novelHtml.includes('<strong>kalın</strong>'));
  assert.ok(novelHtml.includes('<em>italik</em>'));

  const boardHtml = exportStoryboardHtml(p);
  assert.ok(!boardHtml.includes('<room>'));
  assert.ok(boardHtml.includes('&lt;room&gt;'));

  const md = exportNovelMarkdown(p);
  assert.ok(md.includes('## Başlangıç <1>'));

  const svg = exportGraphSvg(p);
  assert.ok(svg.includes('Aras &amp; Co'));
  assert.ok(svg.includes('Rival &lt;1&gt;'));
});

test('word count and script page estimate handle empty and populated text', () => {
  assert.equal(countWords(''), 0);
  assert.equal(countWords('   hello   world  '), 2);
  assert.equal(estimateScriptPages([]), 0);
  assert.ok(estimateScriptPages(makeFixture().script) >= 1);
});

test('Word (.docx) exporters produce valid OpenXML ZIP documents', async () => {
  const p = {
    ...makeFixture(),
    sheets: [
      {
        id: 's1',
        category: 'character',
        name: 'Deniz',
        subtitle: 'Captain',
        tags: [],
        summary: 'Lead protagonist',
        fields: { role: 'Protagonist' },
        customFields: [{ id: 'cf1', key: 'Ship', value: 'Avalon' }],
        gallery: [],
        linkedIds: [],
      },
    ],
  };
  for (const fn of [generateScreenplayDocx, generateNovelDocx, generateBibleDocx]) {
    const bytes = await fn(p);
    assert.ok(bytes instanceof Uint8Array);
    assert.ok(bytes.length > 2000, 'docx buffer should be substantial');
    assert.equal(bytes[0], 0x50); // P
    assert.equal(bytes[1], 0x4b); // K
    assert.equal(bytes[2], 0x03);
    assert.equal(bytes[3], 0x04);
  }
});

test('character SVG builder generates valid 4:5 vertical SVG markup', () => {
  const d = defaultCharacterDesign(true);
  const svg = renderCharacterSvg(d);
  assert.ok(svg.startsWith('<svg'));
  assert.ok(svg.includes('viewBox="0 0 320 400"'));
  assert.ok(svg.includes('</svg>'));
  assert.ok(svg.includes(d.outfitPrimary));
});

test('rich HTML sanitizer strips scripts and preserves safe styles', () => {
  const dirty = '<p style="text-align: center; color: #ff0000" onclick="alert(1)">Hello <script>evil()</script><span style="color: #b45309; background-color: rgba(245,180,75,0.2); padding: 1px 5px; border-radius: 4px"><strong>World</strong></span></p>';
  const clean = sanitizeRichHtml(dirty);
  assert.ok(!clean.includes('<script>'));
  assert.ok(!clean.includes('onclick'));
  assert.ok(clean.includes('text-align: center'));
  assert.ok(clean.includes('padding: 1px 5px'));
  assert.ok(clean.includes('border-radius: 4px'));
  assert.ok(clean.includes('<strong>World</strong>'));
  assert.equal(stripHtml(clean), 'Hello World');
  assert.equal(countWords(dirty), 2);
});

test('markdownToRichHtml converts markdown safely', () => {
  const html = markdownToRichHtml('## Title\n\nHello **bold** *italic*');
  assert.ok(html.includes('<h2>Title</h2>'));
  assert.ok(html.includes('<strong>bold</strong>'));
  assert.ok(html.includes('<em>italic</em>'));
});

test('convertBookToScreenplay parses chapters, scene breaks, and dialogue', () => {
  const p = {
    ...makeFixture(),
    sheets: [
      { id: 'c1', category: 'character', name: 'Kaptan Deniz', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
      { id: 'l1', category: 'location', name: 'Avalon-7', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
    ],
    chapters: [
      {
        id: 'ch1',
        part: 'Part I',
        title: 'Bölüm 1',
        synopsis: '',
        locationId: 'l1',
        content: '<p>Deniz koridorda yürüdü.</p><p>Deniz fısıldayarak "Burada biri var." dedi.</p><p>***</p><p>ARAS: Hemen dur!</p>',
        status: 'draft',
        notes: '',
      },
    ],
  };
  const blocks = convertBookToScreenplay(p);
  assert.ok(blocks.some((b) => b.type === 'scene' && b.text.includes('AVALON-7')));
  assert.ok(blocks.some((b) => b.type === 'character' && b.text.includes('DENİZ')));
  assert.ok(blocks.some((b) => b.type === 'dialogue' && b.text.includes('Burada biri var')));
  assert.ok(blocks.some((b) => b.type === 'transition'));
  assert.ok(blocks.some((b) => b.type === 'character' && b.text === 'ARAS'));
});

test('analyzeEntityUsages tracks first appearance across script, novel HTML, and storyboard', () => {
  const sheet = { id: 'c1', category: 'character', name: 'Kaptan Deniz', subtitle: 'Pilot', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] };
  const p = { ...makeFixture(), sheets: [sheet] };
  p.chapters[0].content = '<p><strong>Deniz</strong> kapıyı açtı.</p>';
  p.storyboard[0].action = 'Deniz looks at the console';
  const report = analyzeEntityUsages(p, sheet);
  assert.ok(report.totalCount >= 3);
  assert.equal(report.firstAppearance?.source, 'screenplay');
  assert.ok(report.usages.some((u) => u.source === 'novel'));
  assert.ok(report.usages.some((u) => u.source === 'storyboard'));
  assert.equal(findEntitySuggestions([sheet], 'den')[0]?.id, 'c1');
});

test('exportGraphSvg renders custom freehand drawings and generateNovelDocx handles rich HTML', async () => {
  const p = {
    ...makeFixture(),
    graph: {
      ...makeFixture().graph,
      drawings: [
        { id: 'd1', kind: 'freehand', color: '#f5b44b', width: 3, points: [{ x: 10, y: 10 }, { x: 80, y: 90 }] },
      ],
    },
    chapters: [
      {
        id: 'ch1',
        part: 'Part I',
        title: 'Rich Chapter',
        synopsis: '',
        content: '<h2 style="text-align: center">Heading</h2><p style="text-align: right; color: #b91c1c"><strong>Styled</strong> line</p>',
        status: 'draft',
        notes: '',
      },
    ],
  };
  const svg = exportGraphSvg(p);
  assert.ok(svg.includes('<polyline'));
  assert.ok(svg.includes('10,10 80,90'));
  const docx = await generateNovelDocx(p);
  assert.equal(docx[0], 0x50);
  assert.equal(docx[1], 0x4b);
});

test('sanitizeRichHtml preserves safe data-sheet-id and entity hover helpers match characters/items', () => {
  const dirty = '<span data-sheet-id="sh_char_1" onclick="evil()" style="color: #b45309">Kaptan Deniz</span>';
  const clean = sanitizeRichHtml(dirty);
  assert.ok(clean.includes('data-sheet-id="sh_char_1"'));
  assert.ok(!clean.includes('onclick'));

  const badId = '<span data-sheet-id="bad\\"id">Test</span>';
  assert.ok(!sanitizeRichHtml(badId).includes('data-sheet-id'));

  const sheets = [
    { id: 'c1', category: 'character', name: 'Kaptan Deniz', subtitle: 'Pilot', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
    { id: 'i1', category: 'item', name: 'Antik Pusula', subtitle: 'Eşya', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
    { id: 'l1', category: 'location', name: 'İstasyon', subtitle: 'Mekan', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
  ];
  const line = 'Deniz masadaki Pusula nesnesini aldı, istasyonlar sessizdi.';
  const found = findEntitiesInText(sheets, line);
  // Word-boundary check: "istasyonlar" must NOT match "İstasyon"
  assert.deepEqual(found.map((s) => s.id), ['c1', 'i1']);

  assert.equal(findEntityAtOffset(sheets, line, 2)?.id, 'c1');
  assert.equal(findEntityAtOffset(sheets, line, line.indexOf('Pusula') + 2)?.id, 'i1');
  assert.equal(findEntityAtOffset(sheets, line, line.indexOf('masadaki') + 2), null);

  const rangeHit = findEntityMatchAtOffset(sheets, line, line.indexOf('Pusula') + 2);
  assert.equal(rangeHit?.start, line.indexOf('Pusula'));
  assert.equal(rangeHit?.end, line.indexOf('Pusula') + 'Pusula'.length);
});

test('dialogue HTML styles survive sanitizer and auto storyboard generates offline SVG panels', () => {
  const dlgHtml = '<p data-dialogue="true" style="margin-left: 28px; padding-left: 12px; border-left: 3px solid #c77d0f">Kaptan Deniz: — Merhaba.</p>';
  const cleanDlg = sanitizeRichHtml(dlgHtml);
  assert.ok(cleanDlg.includes('data-dialogue="true"'));
  assert.ok(cleanDlg.includes('border-left: 3px solid #c77d0f'));
  assert.ok(cleanDlg.includes('margin-left: 28px'));

  const p = {
    ...makeFixture(),
    sheets: [
      { id: 'c1', category: 'character', name: 'Kaptan Deniz', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
      { id: 'i1', category: 'item', name: 'Pusula', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
    ],
    chapters: [
      {
        id: 'ch1',
        part: 'Part I',
        title: 'Bölüm 1 — Başlangıç',
        synopsis: 'Açılış',
        content: '<p>Uzun karanlık koridor sessizdir.</p><p>Kaptan Deniz: — Pusula nerede?</p><p>Masadaki Pusula hafifçe parlıyor.</p><p>***</p><p>Deniz kapıya doğru koştu.</p>',
        status: 'draft',
        notes: '',
      },
    ],
  };

  const scriptBlocks = convertBookToScreenplay(p);
  const dmgLine = scriptBlocks.find((b) => b.type === 'dialogue');
  assert.ok(dmgLine && !dmgLine.text.startsWith('—'));

  const chPanels = generateStoryboardFromChapters(p);
  assert.ok(chPanels.length >= 4);
  assert.equal(chPanels[0].section, 'Bölüm 1 — Başlangıç');
  assert.equal(chPanels[0].framing, 'WS');
  assert.ok(chPanels[0].image?.startsWith('data:image/svg+xml;charset=utf-8,'));
  assert.ok(chPanels.some((x) => x.audio.includes('Pusula nerede')));
  assert.ok(chPanels.some((x) => x.framing === 'INS'));

  const scPanels = generateStoryboardFromScript(p);
  assert.ok(scPanels.length >= 3);
  assert.equal(scPanels[0].framing, 'WS');
  assert.ok(scPanels.some((x) => x.audio.includes('DENİZ')));
});

test('cinematic auto-storyboard splits long paragraphs, respects density & scope, and production/analytics helpers work', () => {
  const p = {
    ...makeFixture(),
    sheets: [
      { id: 'c1', category: 'character', name: 'Deniz', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [], color: '#dfa03f' },
      { id: 'c2', category: 'character', name: 'Aras', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [], color: '#38bdf8' },
      { id: 'i1', category: 'item', name: 'Pusula', subtitle: '', tags: [], summary: '', fields: {}, customFields: [], gallery: [], linkedIds: [] },
    ],
    chapters: [
      {
        id: 'ch1',
        part: 'Part I',
        title: 'Uzay İstasyonu',
        synopsis: '',
        content: '<p>Deniz gece karanlığında uzay istasyonunun koridorunda sessizce yürüdü. Metal kapı aniden açıldı ve alarm ışıkları yandı. Aras elindeki tabancayı kaldırdı ve ona doğru baktı. Deniz ile Aras arasındaki gerilim büyüdü. "Bu Pusula benim!" diye fısıldadı Aras. Deniz masaya doğru yavaşça yaklaştı.</p>',
        status: 'draft',
        notes: '',
      },
      {
        id: 'ch2',
        part: 'Part I',
        title: 'Bölüm 2',
        synopsis: 'Kısa özet',
        content: '<p>Deniz gemiden ayrıldı.</p>',
        status: 'draft',
        notes: '',
      },
    ],
    shootingSchedule: [
      {
        id: 'st1', shootDay: 1, order: 1, sceneNumber: '1', sceneHeading: 'İÇ. <İSTASYON> - GECE',
        intExt: 'INT', timeOfDay: 'NIGHT', location: 'Avalon', cast: ['Deniz', 'Aras'],
        estMinutes: 60, status: 'planned', equipment: 'ARRI', notes: '',
      },
    ],
  };

  const compact = generateStoryboardFromChapters(p, { density: 'compact', targetChapterId: 'ch1' });
  const detailed = generateStoryboardFromChapters(p, { density: 'detailed', targetChapterId: 'ch1' });
  assert.ok(compact.length <= 3);
  assert.ok(detailed.length >= 4, 'Long single paragraph must split into multiple shots');
  assert.ok(detailed.every((s) => s.section === 'Uzay İstasyonu'));
  assert.ok(detailed.some((s) => s.image?.includes('ellipse') || s.image?.includes('circle') || s.image?.includes('path')));

  const schedHtml = exportShootingScheduleHtml(p);
  assert.ok(schedHtml.includes('&lt;İSTASYON&gt;'));
  assert.ok(!schedHtml.includes('<İSTASYON>'));
  const schedCsv = exportShootingScheduleCsv(p);
  assert.ok(schedCsv.includes('"Deniz; Aras"'));

  const fpSvg = exportFloorPlanSvg({
    id: 'fp1', name: 'Test Plan', sceneRef: '1',
    items: [
      { id: 'f1', kind: 'camera', label: 'CAM A', x: 100, y: 200, rotation: 0, color: '#dfa03f', lens: '24mm' },
      { id: 'f2', kind: 'actor', label: 'Deniz <1>', x: 300, y: 200, rotation: 180, color: '#38bdf8' },
    ],
  });
  assert.ok(fpSvg.includes('<svg'));
  assert.ok(fpSvg.includes('Deniz &lt;1&gt;'));

  const sp = analyzeScreenplay(p);
  assert.ok(sp.scenePacing.length >= 1);
  assert.ok(sp.dialoguePct > 0);

  const nv = analyzeNovel(p);
  assert.ok(nv.totalWords > 20);
  assert.ok(nv.dialoguePct > 0);
  assert.ok(nv.avgSentenceWords > 0);
});
