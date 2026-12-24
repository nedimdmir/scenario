import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Bold,
  ChevronDown,
  Clapperboard,
  FileDown,
  Film,
  Heading2,
  Highlighter,
  Italic,
  LayoutGrid,
  List,
  ListOrdered,
  Maximize2,
  Minimize2,
  Minus,
  Quote,
  Search,
  Strikethrough,
  Trash2,
  Underline,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Chapter, ChapterStatus, Language, Project, Sheet } from '../types/project';
import { t } from '../i18n';
import { countWords } from '../utils/exporters';
import {
  findEntityMatch,
  findEntityMatchAtOffset,
  findEntitySuggestions,
  markdownToRichHtml,
  stripHtml,
} from '../utils/entityTracker';
import { analyzeNovel } from '../utils/storyAnalytics';
import { EntityHoverCard, useEntityHover } from './EntityHoverCard';

interface Props {
  project: Project;
  lang: Language;
  jumpChapterId?: string | null;
  onClearJump?: () => void;
  onChangeChapters: (chapters: Chapter[]) => void;
  onChangeNovelStyle: (style: NonNullable<Project['novelStyle']>) => void;
  onOpenSheet: (sheetId: string) => void;
  onConvertToScreenplay: () => void;
  onAutoStoryboardFromBook?: () => void;
  onExportMarkdown: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
}

const FONTS = [
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: '"Palatino Linotype", Palatino, serif', label: 'Palatino' },
  { value: '"Times New Roman", serif', label: 'Times New Roman' },
  { value: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif', label: 'Sans / Inter' },
  { value: '"Courier New", monospace', label: 'Courier New' },
];

export function NovelView({
  project,
  lang,
  jumpChapterId,
  onClearJump,
  onChangeChapters,
  onChangeNovelStyle,
  onOpenSheet,
  onConvertToScreenplay,
  onAutoStoryboardFromBook,
  onExportMarkdown,
  onExportDocx,
  onExportPdf,
}: Props) {
  const [activeId, setActiveId] = useState<string>(project.chapters[0]?.id ?? '');
  const [novelView, setNovelView] = useState<'editor' | 'cards'>('editor');
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [showMeta, setShowMeta] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [textColor, setTextColor] = useState('#1c1d22');
  const [hlColor, setHlColor] = useState('#fef08a');
  const [sessionBaseWords] = useState(() =>
    project.chapters.reduce((s, c) => s + countWords(c.content), 0)
  );

  // @ / prefix mention autocomplete state
  const [mentionQuery, setMentionQuery] = useState<string | null>(null);
  const [mentionRange, setMentionRange] = useState<{ node: Text; start: number; end: number } | null>(null);
  const [mentionIdx, setMentionIdx] = useState(0);

  const editorRef = useRef<HTMLDivElement | null>(null);
  const loadedChapterRef = useRef<string | null>(null);
  const lastTabRef = useRef<{ time: number; speaker: string | null }>({ time: 0, speaker: null });
  const { hovered, showHover, scheduleClose, cancelClose, clearHover } = useEntityHover();

  const novelStyle = project.novelStyle ?? {
    fontFamily: 'Georgia, serif',
    fontSize: 16,
    lineHeight: 1.85,
  };

  useEffect(() => {
    if (jumpChapterId && project.chapters.some((c) => c.id === jumpChapterId)) {
      setActiveId(jumpChapterId);
      onClearJump?.();
    }
  }, [jumpChapterId, project.chapters, onClearJump]);

  const active = project.chapters.find((c) => c.id === activeId) ?? project.chapters[0];

  // Hydrate contentEditable only when switching chapters to avoid resetting caret
  useEffect(() => {
    if (!active || !editorRef.current) return;
    if (loadedChapterRef.current !== active.id) {
      editorRef.current.innerHTML = markdownToRichHtml(active.content);
      loadedChapterRef.current = active.id;
      setMentionQuery(null);
      setMentionRange(null);
    }
  }, [active]);

  const characters = useMemo(() => project.sheets.filter((s) => s.category === 'character'), [project.sheets]);
  const locations = useMemo(() => project.sheets.filter((s) => s.category === 'location'), [project.sheets]);

  const suggestions = useMemo(() => {
    if (mentionQuery === null) return [];
    return findEntitySuggestions(project.sheets, mentionQuery, 7);
  }, [mentionQuery, project.sheets]);

  const novelAnalytics = useMemo(() => analyzeNovel(project), [project]);

  const toggleReadAloud = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !active) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const plain = stripHtml(active.content || '');
    if (!plain) return;
    const utt = new SpeechSynthesisUtterance(plain.slice(0, 8000));
    utt.lang = lang === 'tr' ? 'tr-TR' : lang === 'de' ? 'de-DE' : lang === 'es' ? 'es-ES' : lang === 'fr' ? 'fr-FR' : 'en-US';
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    setIsSpeaking(true);
  };

  useEffect(() => () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  }, []);

  const totalWords = project.chapters.reduce((s, c) => s + countWords(c.content), 0);
  const sessionDelta = Math.max(0, totalWords - sessionBaseWords);
  const chapterWords = active ? countWords(active.content) : 0;
  const pct = project.wordGoal > 0 ? Math.min(100, Math.round((totalWords / project.wordGoal) * 100)) : 0;

  // Detected sheets inside the currently active chapter
  const detectedEntities = useMemo(() => {
    if (!active) return [];
    const plain = stripHtml(active.content);
    if (!plain) return [];
    return project.sheets.filter((s) => {
      const toks = [s.name.trim().toLocaleLowerCase('tr-TR')];
      const parts = s.name.trim().split(/\s+/).filter((w) => w.length >= 3);
      if (parts.length > 1) toks.push(parts[parts.length - 1].toLocaleLowerCase('tr-TR'));
      return findEntityMatch(plain, toks) !== null;
    });
  }, [active, project.sheets]);

  const updateChapter = (id: string, patch: Partial<Chapter>) => {
    onChangeChapters(project.chapters.map((c) => (c.id === id ? { ...c, ...patch } : c)));
  };

  const addChapter = () => {
    const ch: Chapter = {
      id: `ch_${Date.now().toString(36)}`,
      part: active?.part || (lang === 'tr' ? 'Kısım I' : 'Part I'),
      title: `${lang === 'tr' ? 'Bölüm' : 'Chapter'} ${project.chapters.length + 1}`,
      synopsis: '',
      content: '',
      status: 'draft',
      notes: '',
    };
    onChangeChapters([...project.chapters, ch]);
    loadedChapterRef.current = null;
    setActiveId(ch.id);
  };

  const moveChapter = (id: string, dir: -1 | 1) => {
    const idx = project.chapters.findIndex((c) => c.id === id);
    const nextIdx = idx + dir;
    if (idx < 0 || nextIdx < 0 || nextIdx >= project.chapters.length) return;
    const copy = [...project.chapters];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    onChangeChapters(copy);
  };

  const deleteChapter = (id: string) => {
    if (project.chapters.length <= 1) return;
    const remaining = project.chapters.filter((c) => c.id !== id);
    onChangeChapters(remaining);
    if (activeId === id) {
      loadedChapterRef.current = null;
      setActiveId(remaining[0]?.id ?? '');
    }
  };

  const syncHtml = () => {
    if (!active || !editorRef.current) return;
    updateChapter(active.id, { content: editorRef.current.innerHTML });
  };

  const exec = (cmd: string, value?: string) => {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value);
    syncHtml();
  };

  const detectMention = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) {
      setMentionQuery(null);
      return;
    }
    const node = sel.anchorNode;
    if (!node || node.nodeType !== Node.TEXT_NODE) {
      setMentionQuery(null);
      return;
    }
    const textNode = node as Text;
    const offset = sel.anchorOffset;
    const before = (textNode.nodeValue || '').slice(0, offset);

    // 1. Explicit "@query" mention
    const atMatch = before.match(/(?:^|\s)@([^\s@]{0,24})$/);
    if (atMatch) {
      const q = atMatch[1];
      setMentionRange({ node: textNode, start: offset - q.length - 1, end: offset });
      setMentionQuery(q);
      setMentionIdx(0);
      return;
    }

    // 2. Bare word prefix (>= 2 chars) matching any Story Bible entity
    const wordMatch = before.match(/(?:^|\s)([A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüßÉÈÀéèà]{2,24})$/);
    if (wordMatch) {
      const q = wordMatch[1];
      const matches = findEntitySuggestions(project.sheets, q, 5);
      if (matches.length > 0) {
        setMentionRange({ node: textNode, start: offset - q.length, end: offset });
        setMentionQuery(q);
        setMentionIdx(0);
        return;
      }
    }

    setMentionQuery(null);
    setMentionRange(null);
  };

  const MENTION_COLORS: Record<Sheet['category'], { fg: string; bg: string }> = {
    character: { fg: '#b45309', bg: 'rgba(245, 180, 75, 0.22)' },
    location: { fg: '#047857', bg: 'rgba(16, 185, 129, 0.18)' },
    item: { fg: '#0369a1', bg: 'rgba(56, 189, 248, 0.20)' },
    world: { fg: '#7e22ce', bg: 'rgba(168, 85, 247, 0.18)' },
    lore: { fg: '#c2410c', bg: 'rgba(249, 115, 22, 0.18)' },
  };

  const applyMention = (sheet: Sheet) => {
    if (!mentionRange) return;
    try {
      const range = document.createRange();
      range.setStart(mentionRange.node, Math.max(0, mentionRange.start));
      range.setEnd(mentionRange.node, Math.min((mentionRange.node.nodeValue || '').length, mentionRange.end));
      const sel = window.getSelection();
      if (sel) {
        sel.removeAllRanges();
        sel.addRange(range);
        const palette = MENTION_COLORS[sheet.category];
        const fg = sheet.color ? sheet.color : palette.fg;
        const safeName = sheet.name
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const html = `<span data-sheet-id="${sheet.id}" style="color: ${fg}; background-color: ${palette.bg}; font-weight: 600; padding: 1px 5px; border-radius: 4px">${safeName}</span>&#8203;&nbsp;`;
        document.execCommand('insertHTML', false, html);
        syncHtml();
        lastTabRef.current = {
          time: Date.now(),
          speaker: sheet.category === 'character' ? sheet.name : null,
        };
      }
    } catch {
      // Ignore stale range edge cases
    }
    setMentionQuery(null);
    setMentionRange(null);
  };

  const handleEditorMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const targetEl = e.target as HTMLElement | null;
    const mentionEl = targetEl?.closest?.('[data-sheet-id]') as HTMLElement | null;
    if (mentionEl) {
      const sid = mentionEl.getAttribute('data-sheet-id');
      const matched = sid ? project.sheets.find((s) => s.id === sid) : undefined;
      if (matched) {
        const r = mentionEl.getBoundingClientRect();
        if (e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3) {
          showHover(matched, r);
          return;
        }
      }
    }
    const doc = document as Document & {
      caretRangeFromPoint?: (x: number, y: number) => Range | null;
      caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    };
    let node: Node | null = null;
    let offset = 0;
    if (doc.caretRangeFromPoint) {
      const range = doc.caretRangeFromPoint(e.clientX, e.clientY);
      if (range) {
        node = range.startContainer;
        offset = range.startOffset;
      }
    } else if (doc.caretPositionFromPoint) {
      const pos = doc.caretPositionFromPoint(e.clientX, e.clientY);
      if (pos) {
        node = pos.offsetNode;
        offset = pos.offset;
      }
    }
    if (node && node.nodeType === Node.TEXT_NODE && editorRef.current?.contains(node)) {
      const hit = findEntityMatchAtOffset(project.sheets, node.nodeValue || '', offset);
      if (hit) {
        const wr = document.createRange();
        wr.setStart(node, hit.start);
        wr.setEnd(node, hit.end);
        const r = wr.getBoundingClientRect();
        if (e.clientX >= r.left - 3 && e.clientX <= r.right + 3 && e.clientY >= r.top - 3 && e.clientY <= r.bottom + 3) {
          showHover(hit.sheet, r);
          return;
        }
      }
    }
    scheduleClose();
  };

  const getCurrentBlockElement = (): HTMLElement | null => {
    const sel = window.getSelection();
    let node: Node | null = sel?.anchorNode ?? null;
    while (node && node !== editorRef.current) {
      if (node.nodeType === Node.ELEMENT_NODE) {
        const tag = (node as HTMLElement).tagName;
        if (tag === 'P' || tag === 'DIV' || tag === 'BLOCKQUOTE' || tag === 'H1' || tag === 'H2') {
          return node as HTMLElement;
        }
      }
      node = node.parentNode;
    }
    return null;
  };

  const startBookDialogue = () => {
    const editor = editorRef.current;
    if (!editor) return;
    const block = getCurrentBlockElement();
    const rawLine = (block?.textContent || '').replace(/\u200B/g, '').trim();
    const speaker =
      lastTabRef.current.speaker ||
      characters.find((c) => c.name.toLocaleLowerCase('tr-TR') === rawLine.toLocaleLowerCase('tr-TR'))?.name ||
      null;
    lastTabRef.current = { time: 0, speaker: null };

    const p = document.createElement('p');
    p.setAttribute('data-dialogue', 'true');
    p.setAttribute('style', 'margin-left: 28px; padding-left: 12px; border-left: 3px solid #c77d0f');
    const prefixText = speaker && rawLine.toLocaleLowerCase('tr-TR') === speaker.toLocaleLowerCase('tr-TR')
      ? `${speaker}: — `
      : '— ';
    p.textContent = prefixText;

    if (block && block !== editor && (!rawLine || (speaker && rawLine.toLocaleLowerCase('tr-TR') === speaker.toLocaleLowerCase('tr-TR')))) {
      block.replaceWith(p);
    } else if (block && block !== editor) {
      block.after(p);
    } else {
      editor.appendChild(p);
    }

    const sel = window.getSelection();
    if (sel) {
      const range = document.createRange();
      range.selectNodeContents(p);
      range.collapse(false);
      sel.removeAllRanges();
      sel.addRange(range);
    }
    syncHtml();
  };

  const handleEditorKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (mentionQuery !== null && suggestions.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setMentionIdx((i) => (i + 1) % suggestions.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setMentionIdx((i) => (i - 1 + suggestions.length) % suggestions.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        applyMention(suggestions[mentionIdx] || suggestions[0]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setMentionQuery(null);
        setMentionRange(null);
        return;
      }
    }

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const now = Date.now();
      if (now - lastTabRef.current.time < 600) {
        startBookDialogue();
      } else {
        lastTabRef.current = { time: now, speaker: null };
      }
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      const block = getCurrentBlockElement();
      if (block && block.getAttribute('data-dialogue') === 'true') {
        const cleaned = (block.textContent || '').replace(/[\u200B—–-]/g, '').trim();
        if (!cleaned) {
          e.preventDefault();
          const normalP = document.createElement('p');
          normalP.innerHTML = '<br />';
          block.replaceWith(normalP);
          const sel = window.getSelection();
          if (sel) {
            const r = document.createRange();
            r.setStart(normalP, 0);
            r.collapse(true);
            sel.removeAllRanges();
            sel.addRange(r);
          }
          syncHtml();
        }
      }
    }
  };

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return project.chapters;
    return project.chapters.filter(
      (ch) =>
        ch.title.toLowerCase().includes(q) ||
        ch.synopsis.toLowerCase().includes(q) ||
        ch.part.toLowerCase().includes(q) ||
        stripHtml(ch.content).toLowerCase().includes(q)
    );
  }, [project.chapters, search]);

  const grouped = useMemo(() => {
    const map = new Map<string, Chapter[]>();
    for (const ch of filteredChapters) {
      const k = ch.part || '—';
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(ch);
    }
    return Array.from(map.entries());
  }, [filteredChapters]);

  const editorBody = active && (
    <div className={focusMode ? 'focus-overlay' : 'novel-editor-wrap'}>
      <div
        className="novel-paper"
        style={focusMode ? { padding: '24px 18px', overflowY: 'auto', maxWidth: 840 } : undefined}
      >
        {/* Rich Formatting Toolbar */}
        <div className="rich-toolbar">
          <select
            className="select select-compact"
            title={t(lang, 'fmt_font')}
            value={novelStyle.fontFamily}
            onChange={(e) => onChangeNovelStyle({ ...novelStyle, fontFamily: e.target.value })}
          >
            {FONTS.map((f) => (
              <option key={f.value} value={f.value}>{f.label}</option>
            ))}
          </select>
          <select
            className="select select-compact"
            title={t(lang, 'fmt_size')}
            value={novelStyle.fontSize}
            onChange={(e) => onChangeNovelStyle({ ...novelStyle, fontSize: Number(e.target.value) })}
          >
            {[14, 15, 16, 17, 18, 20, 22].map((sz) => (
              <option key={sz} value={sz}>{sz}px</option>
            ))}
          </select>
          <select
            className="select select-compact"
            title={t(lang, 'fmt_lineHeight')}
            value={novelStyle.lineHeight}
            onChange={(e) => onChangeNovelStyle({ ...novelStyle, lineHeight: Number(e.target.value) })}
          >
            <option value={1.5}>1.5×</option>
            <option value={1.85}>1.85×</option>
            <option value={2.1}>2.1×</option>
          </select>

          <div className="toolbar-sep" />

          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('bold'))} title={t(lang, 'novel_fmtBold')}><Bold size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('italic'))} title={t(lang, 'novel_fmtItalic')}><Italic size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('underline'))} title={t(lang, 'fmt_underline')}><Underline size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('strikeThrough'))} title={t(lang, 'fmt_strike')}><Strikethrough size={13} /></button>

          <label className="btn btn-sm btn-icon" title={t(lang, 'fmt_color')} style={{ gap: 2, cursor: 'pointer' }}>
            <span style={{ fontWeight: 700, fontSize: 12, borderBottom: `2px solid ${textColor}` }}>A</span>
            <input type="color" value={textColor} onChange={(e) => { setTextColor(e.target.value); exec('foreColor', e.target.value); }} style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} />
          </label>
          <label className="btn btn-sm btn-icon" title={t(lang, 'fmt_highlight')} style={{ cursor: 'pointer' }}>
            <Highlighter size={13} color={hlColor === '#fef08a' ? 'var(--accent)' : hlColor} />
            <input type="color" value={hlColor} onChange={(e) => { setHlColor(e.target.value); exec('hiliteColor', e.target.value); }} style={{ width: 0, height: 0, opacity: 0, position: 'absolute' }} />
          </label>

          <div className="toolbar-sep" />

          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('justifyLeft'))} title={t(lang, 'fmt_alignLeft')}><AlignLeft size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('justifyCenter'))} title={t(lang, 'fmt_alignCenter')}><AlignCenter size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('justifyRight'))} title={t(lang, 'fmt_alignRight')}><AlignRight size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('justifyFull'))} title={t(lang, 'fmt_alignJustify')}><AlignJustify size={13} /></button>

          <div className="toolbar-sep" />

          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('formatBlock', '<h2>'))} title={t(lang, 'novel_fmtHeading')}><Heading2 size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('formatBlock', '<blockquote>'))} title={t(lang, 'novel_fmtQuote')}><Quote size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('insertUnorderedList'))} title={t(lang, 'fmt_bulletList')}><List size={13} /></button>
          <button className="btn btn-sm btn-icon" onMouseDown={(e) => (e.preventDefault(), exec('insertOrderedList'))} title={t(lang, 'fmt_numList')}><ListOrdered size={13} /></button>
          <button className="btn btn-sm" onMouseDown={(e) => (e.preventDefault(), exec('insertHTML', '<p style="text-align:center">* * *</p><p></p>'))} title={t(lang, 'novel_fmtBreak')}><Minus size={12} /> ***</button>

          <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
            <button className="btn btn-sm" onClick={() => setFocusMode((v) => !v)}>
              {focusMode ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
              {focusMode ? t(lang, 'novel_exitFocus') : t(lang, 'novel_focusMode')}
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 11.5, color: 'var(--text-dim)', padding: '0 2px', flexWrap: 'wrap', gap: 6 }}>
          <span>{t(lang, 'mention_hint')} · {t(lang, 'novel_doubleTabHint')}</span>
          <span>
            {chapterWords.toLocaleString()} {t(lang, 'novel_words')} · ~{Math.max(1, Math.round(chapterWords / 220))} {t(lang, 'novel_readTime')}
            {sessionDelta > 0 ? ` · +${sessionDelta} ${t(lang, 'fmt_sessionWords')}` : ''}
          </span>
        </div>

        {!focusMode && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <input
              className="input"
              style={{ fontSize: 18, fontWeight: 700, border: 'none', background: 'transparent', padding: '4px 2px', flex: 1 }}
              value={active.title}
              placeholder={t(lang, 'novel_chapterTitle')}
              onChange={(e) => updateChapter(active.id, { title: e.target.value })}
            />
            <button className={`btn btn-sm ${showMeta ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setShowMeta((v) => !v)}>
              {t(lang, 'ui_chapterMeta')} <ChevronDown size={12} />
            </button>
          </div>
        )}

        {!focusMode && showMeta && (
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 8 }}>
              <div>
                <label className="field-label">{t(lang, 'novel_chapterTitle')}</label>
                <input className="input" value={active.title} onChange={(e) => updateChapter(active.id, { title: e.target.value })} />
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_part')}</label>
                <input className="input" value={active.part} onChange={(e) => updateChapter(active.id, { part: e.target.value })} />
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_status')}</label>
                <select className="select" value={active.status} onChange={(e) => updateChapter(active.id, { status: e.target.value as ChapterStatus })}>
                  <option value="draft">{t(lang, 'novel_statusDraft')}</option>
                  <option value="revised">{t(lang, 'novel_statusRevised')}</option>
                  <option value="final">{t(lang, 'novel_statusFinal')}</option>
                </select>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 2fr', gap: 8 }}>
              <div>
                <label className="field-label">{t(lang, 'novel_pov')}</label>
                <select className="select" value={active.povCharacterId || ''} onChange={(e) => updateChapter(active.id, { povCharacterId: e.target.value || undefined })}>
                  <option value="">{t(lang, 'action_none')}</option>
                  {characters.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                </select>
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_location')}</label>
                <select className="select" value={active.locationId || ''} onChange={(e) => updateChapter(active.id, { locationId: e.target.value || undefined })}>
                  <option value="">{t(lang, 'action_none')}</option>
                  {locations.map((l) => (<option key={l.id} value={l.id}>{l.name}</option>))}
                </select>
              </div>
              <div>
                <label className="field-label">{t(lang, 'novel_synopsis')}</label>
                <input className="input" value={active.synopsis} onChange={(e) => updateChapter(active.id, { synopsis: e.target.value })} />
              </div>
            </div>
          </div>
        )}

        {/* WYSIWYG Paper with Floating @ / Tab Entity Suggestions */}
        <div style={{ position: 'relative', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            className="novel-rich-editor"
            data-placeholder={t(lang, 'novel_editorPlaceholder')}
            style={{
              fontFamily: novelStyle.fontFamily,
              fontSize: `${novelStyle.fontSize}px`,
              lineHeight: novelStyle.lineHeight,
            }}
            onInput={() => {
              syncHtml();
              detectMention();
            }}
            onKeyUp={(e) => {
              if (!['ArrowDown', 'ArrowUp', 'Tab', 'Enter', 'Escape'].includes(e.key)) {
                detectMention();
              }
            }}
            onKeyDown={handleEditorKeyDown}
            onMouseDown={clearHover}
            onMouseMove={handleEditorMouseMove}
            onMouseLeave={scheduleClose}
            onBlur={() => {
              syncHtml();
              setTimeout(() => setMentionQuery(null), 150);
            }}
          />

          {mentionQuery !== null && suggestions.length > 0 && (
            <div className="autocomplete-box" style={{ top: 12, left: 16, minWidth: 250 }}>
              <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '2px 8px 4px' }}>
                {t(lang, 'mention_hint')}
              </div>
              {suggestions.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  className={`autocomplete-item ${idx === mentionIdx ? 'highlighted' : ''}`}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applyMention(s);
                  }}
                >
                  <span style={{ fontWeight: 600 }}>{s.name}</span>
                  <span className="badge" style={{ fontSize: 9.5 }}>{t(lang, `cat_badge_${s.category}` as const)}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Detected Entities Strip */}
        {detectedEntities.length > 0 && !focusMode && (
          <div className="card" style={{ padding: '10px 14px', display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-dim)', textTransform: 'uppercase', marginRight: 4 }}>
              {t(lang, 'usage_detectedInChapter')}:
            </span>
            {detectedEntities.map((s) => (
              <button
                key={s.id}
                className="badge"
                style={{ cursor: 'pointer', padding: '4px 9px', borderColor: s.color || 'var(--border)' }}
                onMouseEnter={(e) => showHover(s, e.currentTarget.getBoundingClientRect())}
                onMouseLeave={scheduleClose}
                onClick={() => { clearHover(); onOpenSheet(s.id); }}
              >
                <span style={{ color: s.color || 'var(--accent)' }}>●</span> {s.name}
              </button>
            ))}
          </div>
        )}

        {!focusMode && (
          <div>
            <label className="field-label">{t(lang, 'novel_notes')}</label>
            <textarea className="textarea" rows={2} value={active.notes} onChange={(e) => updateChapter(active.id, { notes: e.target.value })} />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_novel')}</h2>
          <span className="badge">
            {totalWords.toLocaleString()} / {project.wordGoal.toLocaleString()} {t(lang, 'novel_words')} ({pct}%)
          </span>
        </div>
        <div className="toolbar-group">
          <button className={`btn btn-sm ${novelView === 'editor' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setNovelView('editor')}>
            {t(lang, 'novel_viewEditor')}
          </button>
          <button className={`btn btn-sm ${novelView === 'cards' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setNovelView('cards')}>
            <LayoutGrid size={13} /> {t(lang, 'novel_viewOutliner')}
          </button>
          <button className="btn btn-sm btn-ghost" onClick={() => setShowAnalytics(true)}>
            <BarChart3 size={13} /> {t(lang, 'analytics_title')}
          </button>
          {typeof window !== 'undefined' && 'speechSynthesis' in window && (
            <button className={`btn btn-sm ${isSpeaking ? 'btn-primary' : 'btn-ghost'}`} onClick={toggleReadAloud} title={t(lang, 'analytics_readAloud')}>
              {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
          )}
          <div className="dropdown">
            <button className="btn btn-sm" onClick={() => setToolsOpen((v) => !v)}>
              {t(lang, 'ui_tools')} <ChevronDown size={12} />
            </button>
            {toolsOpen && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onConvertToScreenplay(); }}><Clapperboard size={13} /> {t(lang, 'convert_bookToScript')}</button>
                {onAutoStoryboardFromBook && (
                  <button className="dropdown-item" onClick={() => { setToolsOpen(false); onAutoStoryboardFromBook(); }}><Film size={13} /> {t(lang, 'board_autoFromChapters')}</button>
                )}
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportMarkdown(); }}><FileDown size={13} /> .md</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportDocx(); }}><FileDown size={13} /> .docx</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportPdf(); }}><FileDown size={13} /> PDF</button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="split-pane">
        <aside className="pane-left">
          <div className="pane-left-header">
            <strong style={{ fontSize: 12.5 }}>{t(lang, 'novel_binder')}</strong>
            <button className="btn btn-sm btn-primary" onClick={addChapter}>{t(lang, 'novel_addChapter')}</button>
          </div>
          <div style={{ padding: '8px 8px 4px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
              <input
                className="input"
                style={{ padding: '5px 8px 5px 26px', fontSize: 12 }}
                placeholder={t(lang, 'search_chapters')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="pane-list">
            {grouped.map(([part, chapters]) => (
              <div key={part} style={{ marginBottom: 8 }}>
                <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-dim)', padding: '6px 8px 3px' }}>{part}</div>
                {chapters.map((ch) => (
                  <div
                    key={ch.id}
                    className={`list-row ${active?.id === ch.id ? 'active' : ''}`}
                    onClick={() => {
                      loadedChapterRef.current = null;
                      setActiveId(ch.id);
                    }}
                    style={{ flexDirection: 'column', alignItems: 'stretch', gap: 3 }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={`status-dot status-${ch.status}`} />
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5, fontWeight: 500 }}>
                        {ch.title || 'Untitled'}
                      </span>
                      <span style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>{countWords(ch.content)}</span>
                    </div>
                    {active?.id === ch.id && (
                      <div style={{ display: 'flex', gap: 3, justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-icon" onClick={(e) => { e.stopPropagation(); moveChapter(ch.id, -1); }}><ArrowUp size={12} /></button>
                        <button className="btn btn-ghost btn-icon" onClick={(e) => { e.stopPropagation(); moveChapter(ch.id, 1); }}><ArrowDown size={12} /></button>
                        <button className="btn btn-ghost btn-icon btn-danger" onClick={(e) => { e.stopPropagation(); deleteChapter(ch.id); }} disabled={project.chapters.length <= 1}><Trash2 size={12} /></button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ padding: 10, borderTop: '1px solid var(--border)' }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
              <span>{t(lang, 'dash_progress')}</span>
              <span>{pct}%</span>
            </div>
            <div className="progress-bar"><div className="progress-fill" style={{ width: `${pct}%` }} /></div>
          </div>
        </aside>

        {novelView === 'cards' ? (
          <div className="scroll-area">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
              {filteredChapters.map((ch) => {
                const wc = countWords(ch.content);
                const pov = ch.povCharacterId ? characters.find((c) => c.id === ch.povCharacterId)?.name : '';
                return (
                  <div
                    key={ch.id}
                    className="card"
                    style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, borderTop: `3px solid ${ch.status === 'final' ? 'var(--success)' : ch.status === 'revised' ? 'var(--accent)' : 'var(--border-strong)'}` }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span className="badge" style={{ fontSize: 10 }}>{ch.part || '—'}</span>
                      <span style={{ fontSize: 11, color: 'var(--text-dim)' }}>{wc} {t(lang, 'novel_words')}</span>
                    </div>
                    <input className="input" style={{ fontWeight: 700, padding: '5px 8px' }} value={ch.title} onChange={(e) => updateChapter(ch.id, { title: e.target.value })} />
                    <textarea className="textarea" rows={3} style={{ fontSize: 12, padding: '5px 8px' }} placeholder={t(lang, 'novel_synopsis')} value={ch.synopsis} onChange={(e) => updateChapter(ch.id, { synopsis: e.target.value })} />
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 'auto' }}>
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {pov || t(lang, ch.status === 'final' ? 'novel_statusFinal' : ch.status === 'revised' ? 'novel_statusRevised' : 'novel_statusDraft')}
                      </span>
                      <button className="btn btn-sm btn-primary" onClick={() => { loadedChapterRef.current = null; setActiveId(ch.id); setNovelView('editor'); }}>
                        {t(lang, 'action_open')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : editorBody}
      </div>
      {showAnalytics && (
        <div className="modal-backdrop" onClick={() => setShowAnalytics(false)}>
          <div className="modal-box" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong><BarChart3 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t(lang, 'analytics_title')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowAnalytics(false)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'novel_words')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>{novelAnalytics.totalWords.toLocaleString()}</div>
                </div>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'analytics_dialogueRatio')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--success)' }}>{novelAnalytics.dialoguePct}%</div>
                </div>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'analytics_avgSentence')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--info)' }}>{novelAnalytics.avgSentenceWords}</div>
                </div>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'novel_readTime')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700 }}>{novelAnalytics.readMinutes}</div>
                </div>
              </div>
              <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div className="field-label">{t(lang, 'novel_binder')} — Pacing</div>
                {novelAnalytics.chapterPacing.map((cp) => {
                  const maxW = Math.max(1, ...novelAnalytics.chapterPacing.map((x) => x.words));
                  return (
                    <div key={cp.id} style={{ display: 'grid', gridTemplateColumns: '190px 1fr 56px', gap: 8, alignItems: 'center', fontSize: 12 }}>
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cp.title}</span>
                      <div className="progress-bar" style={{ marginTop: 0 }}><div className="progress-fill" style={{ width: `${Math.round((cp.words / maxW) * 100)}%` }} /></div>
                      <span style={{ textAlign: 'right', color: 'var(--text-dim)' }}>{cp.words}</span>
                    </div>
                  );
                })}
              </div>
              {novelAnalytics.repeatedWords.length > 0 && (
                <div className="card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="field-label">{t(lang, 'analytics_repeatedWords')}</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {novelAnalytics.repeatedWords.map((rw) => (
                      <span key={rw.word} className="badge">{rw.word} <strong>×{rw.count}</strong></span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      {hovered && (
        <EntityHoverCard
          sheet={hovered.sheet}
          anchor={hovered.anchor}
          lang={lang}
          onMouseEnter={cancelClose}
          onMouseLeave={scheduleClose}
          onOpenSheet={(id) => {
            clearHover();
            onOpenSheet(id);
          }}
        />
      )}
    </div>
  );
}
