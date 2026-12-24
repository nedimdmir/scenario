import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  FileDown,
  FileText,
  FileUp,
  Film,
  Hash,
  Plus,
  Search,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type { Language, NavSection, Project, ScriptBlock, ScriptBlockType, Sheet } from '../types/project';
import { t } from '../i18n';
import { estimateScriptPages } from '../utils/exporters';
import { findEntitiesInText, findEntitySuggestions } from '../utils/entityTracker';
import { analyzeScreenplay } from '../utils/storyAnalytics';
import { EntityHoverCard, useEntityHover } from './EntityHoverCard';

interface Props {
  project: Project;
  lang: Language;
  jumpBlockId?: string | null;
  onClearJump?: () => void;
  onChangeScript: (blocks: ScriptBlock[]) => void;
  onChangeMeta: (patch: Partial<Project>) => void;
  onNavigate: (sec: NavSection) => void;
  onOpenSheet: (sheetId: string) => void;
  onSyncStoryboard: () => void;
  onConvertFromBook: () => void;
  onImportFountain: () => void;
  onExportFountain: () => void;
  onExportFdx: () => void;
  onExportDocx: () => void;
  onExportPdf: () => void;
}

const BLOCK_ORDER: ScriptBlockType[] = [
  'scene',
  'action',
  'character',
  'parenthetical',
  'dialogue',
  'transition',
  'shot',
  'note',
];

function nextTypeAfterEnter(current: ScriptBlockType): ScriptBlockType {
  switch (current) {
    case 'scene': return 'action';
    case 'action': return 'action';
    case 'character': return 'dialogue';
    case 'parenthetical': return 'dialogue';
    case 'dialogue': return 'character';
    case 'transition': return 'scene';
    case 'shot': return 'action';
    case 'note': return 'action';
  }
}

function makeId() {
  return `blk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

export function ScreenplayView({
  project,
  lang,
  jumpBlockId,
  onClearJump,
  onChangeScript,
  onChangeMeta,
  onNavigate,
  onOpenSheet,
  onSyncStoryboard,
  onConvertFromBook,
  onImportFountain,
  onExportFountain,
  onExportFdx,
  onExportDocx,
  onExportPdf,
}: Props) {
  const [focusId, setFocusId] = useState<string | null>(project.script[0]?.id ?? null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const [showStages, setShowStages] = useState(false);
  const [showTreatment, setShowTreatment] = useState(false);
  const [showSceneNums, setShowSceneNums] = useState(true);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [sceneSearch, setSceneSearch] = useState('');
  const [suggIdx, setSuggIdx] = useState(0);
  const [suggDismissed, setSuggDismissed] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const scriptAnalytics = useMemo(() => analyzeScreenplay(project), [project]);

  const toggleTableRead = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    const text = project.script.map((b) => b.text.trim()).filter(Boolean).join('. ');
    if (!text) return;
    const utt = new SpeechSynthesisUtterance(text.slice(0, 8000));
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

  const moveSceneGroup = (sceneIdxInList: number, dir: -1 | 1) => {
    const targetIdx = sceneIdxInList + dir;
    if (sceneIdxInList < 0 || targetIdx < 0 || targetIdx >= scenes.length) return;
    const ranges = scenes.map((sc, i) => ({
      start: sc.idx,
      end: i + 1 < scenes.length ? scenes[i + 1].idx : project.script.length,
    }));
    const prefix = project.script.slice(0, ranges[0].start);
    const groups = ranges.map((r) => project.script.slice(r.start, r.end));
    [groups[sceneIdxInList], groups[targetIdx]] = [groups[targetIdx], groups[sceneIdxInList]];
    onChangeScript([...prefix, ...groups.flat()]);
  };

  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const lastTabRef = useRef<{ time: number; blockId: string }>({ time: 0, blockId: '' });
  const { hovered, showHover, scheduleClose, cancelClose, clearHover } = useEntityHover();

  const scenes = useMemo(
    () =>
      project.script
        .map((b, idx) => ({ block: b, idx }))
        .filter((x) => x.block.type === 'scene'),
    [project.script]
  );

  const filteredScenes = useMemo(() => {
    const q = sceneSearch.trim().toLowerCase();
    if (!q) return scenes;
    return scenes.filter(({ block }) => block.text.toLowerCase().includes(q));
  }, [scenes, sceneSearch]);

  // Build scene number lookup for rendering margin numbers
  const sceneNumMap = useMemo(() => {
    const m = new Map<string, number>();
    scenes.forEach((s, i) => m.set(s.block.id, i + 1));
    return m;
  }, [scenes]);

  const breakdown = useMemo(() => {
    const castCounts = new Map<string, number>();
    let intCount = 0;
    let extCount = 0;
    let dayCount = 0;
    let nightCount = 0;
    let currentChar = '';
    for (const b of project.script) {
      const txt = b.text.trim().toUpperCase();
      if (b.type === 'scene') {
        if (/^(INT\.|İÇ\.|INNEN)/.test(txt)) intCount++;
        if (/^(EXT\.|DIŞ\.|AUSSEN)/.test(txt)) extCount++;
        if (/(DAY|GÜNDÜZ|TAG|DÍA|JOUR)/.test(txt)) dayCount++;
        if (/(NIGHT|GECE|NACHT|NOCHE|NUIT)/.test(txt)) nightCount++;
        currentChar = '';
      } else if (b.type === 'character' && txt) {
        currentChar = txt;
      } else if (b.type === 'dialogue' && currentChar) {
        castCounts.set(currentChar, (castCounts.get(currentChar) || 0) + 1);
      }
    }
    return { cast: Array.from(castCounts.entries()).sort((a, b) => b[1] - a[1]), intCount, extCount, dayCount, nightCount };
  }, [project.script]);

  const pages = estimateScriptPages(project.script);

  useEffect(() => {
    for (const id of Object.keys(inputRefs.current)) {
      const el = inputRefs.current[id];
      if (el) {
        el.style.height = 'auto';
        el.style.height = `${el.scrollHeight}px`;
      }
    }
  }, [project.script]);

  useEffect(() => {
    if (jumpBlockId) {
      setFocusId(jumpBlockId);
      setTimeout(() => {
        const el = inputRefs.current[jumpBlockId];
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          el.focus();
        }
      }, 60);
      onClearJump?.();
    }
  }, [jumpBlockId, onClearJump]);

  const updateBlock = (id: string, patch: Partial<ScriptBlock>) => {
    onChangeScript(project.script.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const insertBlockAfter = (afterId: string | null, type: ScriptBlockType, text = '') => {
    const nb: ScriptBlock = { id: makeId(), type, text };
    const next = [...project.script];
    const idx = afterId ? next.findIndex((b) => b.id === afterId) : -1;
    if (idx >= 0) next.splice(idx + 1, 0, nb);
    else next.push(nb);
    onChangeScript(next);
    setFocusId(nb.id);
    setSuggDismissed(false);
    setTimeout(() => inputRefs.current[nb.id]?.focus(), 25);
  };

  const convertToCharacterAndStartDialogue = (block: ScriptBlock, charName?: string) => {
    const name = (charName ?? block.text).trim().toUpperCase();
    const dlgId = makeId();
    const next: ScriptBlock[] = [];
    for (const b of project.script) {
      if (b.id === block.id) {
        next.push({ ...b, type: 'character', text: name });
        next.push({ id: dlgId, type: 'dialogue', text: '' });
      } else {
        next.push(b);
      }
    }
    onChangeScript(next);
    setFocusId(dlgId);
    setSuggDismissed(true);
    setTimeout(() => inputRefs.current[dlgId]?.focus(), 25);
  };

  const deleteBlock = (id: string) => {
    if (project.script.length <= 1) {
      updateBlock(id, { text: '' });
      return;
    }
    const idx = project.script.findIndex((b) => b.id === id);
    const prev = project.script[Math.max(0, idx - 1)];
    onChangeScript(project.script.filter((b) => b.id !== id));
    if (prev) {
      setFocusId(prev.id);
      setTimeout(() => inputRefs.current[prev.id]?.focus(), 20);
    }
  };

  const cycleType = (block: ScriptBlock, dir = 1) => {
    const i = BLOCK_ORDER.indexOf(block.type);
    const nextType = BLOCK_ORDER[(i + dir + BLOCK_ORDER.length) % BLOCK_ORDER.length];
    updateBlock(block.id, { type: nextType });
  };

  const getSuggestions = (block: ScriptBlock): Sheet[] => {
    if (suggDismissed || focusId !== block.id) return [];
    const txt = block.text;
    // Explicit @mention inside any block
    const atM = txt.match(/(?:^|\s)@([^\s@]{0,24})$/);
    if (atM) return findEntitySuggestions(project.sheets, atM[1], 7);
    // Character block suggestion
    if (block.type === 'character') {
      const chars = project.sheets.filter((s) => s.category === 'character');
      const q = txt.trim();
      const filtered = findEntitySuggestions(chars, q, 7).filter(
        (c) => c.name.toUpperCase() !== q.toUpperCase()
      );
      return filtered;
    }
    // Action prefix match when user starts typing a known entity name
    if (block.type === 'action') {
      const wm = txt.match(/(?:^|\s)([A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüßÉÈÀéèà]{2,24})$/);
      if (wm) {
        return findEntitySuggestions(project.sheets, wm[1], 6).filter(
          (s) => s.name.toUpperCase() !== wm[1].toUpperCase()
        );
      }
    }
    return [];
  };

  const applySuggestion = (block: ScriptBlock, sheet: Sheet) => {
    const txt = block.text;
    const atM = txt.match(/(?:^|\s)(@[^\s@]{0,24})$/);
    if (atM) {
      updateBlock(block.id, { text: txt.slice(0, txt.length - atM[1].length) + sheet.name });
      setSuggDismissed(true);
      return;
    }
    if (block.type === 'character') {
      updateBlock(block.id, { text: sheet.name.toUpperCase() });
      setSuggDismissed(true);
      return;
    }
    if (block.type === 'action') {
      // If whole line is just a character prefix, turn block into character cue cleanly
      const wholePrefix = sheet.category === 'character' && txt.trim().length > 0 && txt.trim().length <= sheet.name.length;
      if (wholePrefix && !txt.trim().includes(' ')) {
        updateBlock(block.id, { type: 'character', text: sheet.name.toUpperCase() });
        setSuggDismissed(true);
        return;
      }
      const wm = txt.match(/(?:^|\s)([A-Za-zÇĞİÖŞÜçğıöşüÄÖÜäöüßÉÈÀéèà]{2,24})$/);
      if (wm) {
        updateBlock(block.id, { text: txt.slice(0, txt.length - wm[1].length) + sheet.name });
      }
      setSuggDismissed(true);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, block: ScriptBlock) => {
    const suggs = getSuggestions(block);

    // Arrow key navigation inside suggestions popup
    if (suggs.length > 0) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSuggIdx((i) => (i + 1) % suggs.length);
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSuggIdx((i) => (i - 1 + suggs.length) % suggs.length);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setSuggDismissed(true);
        return;
      }
      if (e.key === 'Tab' && !e.shiftKey) {
        e.preventDefault();
        applySuggestion(block, suggs[suggIdx] || suggs[0]);
        lastTabRef.current = { time: Date.now(), blockId: block.id };
        return;
      }
    }

    if (e.key === 'Tab' && !e.shiftKey) {
      e.preventDefault();
      const now = Date.now();
      const isDoubleTab =
        lastTabRef.current.blockId === block.id && now - lastTabRef.current.time < 500;
      lastTabRef.current = { time: now, blockId: block.id };

      if (isDoubleTab) {
        // Double-Tab jumps immediately to centered Dialogue!
        if (block.type === 'character' && block.text.trim()) {
          insertBlockAfter(block.id, 'dialogue', '');
        } else if (block.type === 'action' && block.text.trim()) {
          const matchesChar = project.sheets.some(
            (s) => s.category === 'character' && s.name.toUpperCase() === block.text.trim().toUpperCase()
          );
          if (matchesChar || (block.text.trim().length <= 28 && !block.text.trim().includes('.'))) {
            convertToCharacterAndStartDialogue(block);
          } else {
            updateBlock(block.id, { type: 'dialogue' });
          }
        } else {
          updateBlock(block.id, { type: 'dialogue' });
        }
        return;
      }
      cycleType(block, 1);
    } else if (e.key === 'Tab' && e.shiftKey) {
      e.preventDefault();
      cycleType(block, -1);
    } else if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      insertBlockAfter(block.id, nextTypeAfterEnter(block.type));
    } else if (e.key === 'Backspace' && block.text === '' && project.script.length > 1) {
      e.preventDefault();
      deleteBlock(block.id);
    }
  };

  const scrollToBlock = (id: string) => {
    setFocusId(id);
    const el = inputRefs.current[id];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el.focus();
    }
  };

  const completedStages = project.completedStages ?? [];
  const toggleStage = (id: string) => {
    const next = completedStages.includes(id)
      ? completedStages.filter((x) => x !== id)
      : [...completedStages, id];
    onChangeMeta({ completedStages: next });
  };

  const stages = [
    { id: 'idea', label: t(lang, 'stage_1_idea'), run: () => onNavigate('dashboard') },
    { id: 'treatment', label: t(lang, 'stage_2_treatment'), run: () => setShowTreatment(true) },
    { id: 'world', label: t(lang, 'stage_3_world'), run: () => onNavigate('sheets') },
    { id: 'beats', label: t(lang, 'stage_4_beats'), run: () => onNavigate('plot') },
    { id: 'script', label: t(lang, 'stage_5_script'), run: () => {} },
    { id: 'board', label: t(lang, 'stage_6_board'), run: () => onNavigate('storyboard') },
  ];

  const activeBlock = project.script.find((b) => b.id === focusId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_screenplay')}</h2>
          <span className="badge">{pages} p · ~{Math.round(pages)} {t(lang, 'dash_min')}</span>
        </div>
        <div className="toolbar-group">
          <button className="btn btn-sm btn-ghost" onClick={() => setShowStages((v) => !v)}>
            {showStages ? <ChevronUp size={13} /> : <ChevronDown size={13} />} {t(lang, 'script_stages')}
          </button>
          <div className="dropdown">
            <button className="btn btn-sm" onClick={() => setToolsOpen((v) => !v)}>
              {t(lang, 'ui_tools')} <ChevronDown size={12} />
            </button>
            {toolsOpen && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); setShowSceneNums((v) => !v); }}><Hash size={13} /> {t(lang, 'script_sceneNumbers')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); setShowTreatment(true); }}><FileText size={13} /> {t(lang, 'script_treatment')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); setShowBreakdown(true); }}><BarChart3 size={13} /> {t(lang, 'script_breakdown')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onConvertFromBook(); }}><BookOpen size={13} /> {t(lang, 'convert_bookToScript')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onImportFountain(); }}><FileUp size={13} /> {t(lang, 'import_fountain')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportFountain(); }}><FileDown size={13} /> .fountain</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportFdx(); }}><FileDown size={13} /> .fdx</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportDocx(); }}><FileDown size={13} /> .docx</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportPdf(); }}><FileDown size={13} /> PDF</button>
              </div>
            )}
          </div>
          <button className="btn btn-sm btn-primary" onClick={onSyncStoryboard}>
            <Film size={13} /> {t(lang, 'script_syncBoard')}
          </button>
        </div>
      </div>

      {/* Gentle Non-Forcing Writing Stages Guide (collapsible) */}
      {showStages && (
        <div style={{ background: 'var(--bg-elev)', borderBottom: '1px solid var(--border)', padding: '6px 16px', display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          {stages.map((st) => {
            const done = completedStages.includes(st.id);
            return (
              <div key={st.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: done ? 'rgba(16,185,129,0.12)' : 'var(--bg-panel)', border: `1px solid ${done ? 'rgba(16,185,129,0.35)' : 'var(--border)'}`, borderRadius: 999, padding: '2px 9px', fontSize: 11 }}>
                <button style={{ border: 'none', background: 'transparent', padding: 0, color: done ? 'var(--success)' : 'var(--text-dim)', display: 'flex' }} onClick={() => toggleStage(st.id)}>
                  {done ? <CheckSquare size={12} /> : <Square size={12} />}
                </button>
                <button style={{ border: 'none', background: 'transparent', padding: 0, color: done ? 'var(--success)' : 'var(--text-muted)', fontWeight: 500 }} onClick={st.run}>
                  {st.label}
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Block type quick insert bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 16px', background: 'var(--bg-panel)', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
        {BLOCK_ORDER.map((bt) => (
          <button
            key={bt}
            className={`btn btn-sm ${activeBlock?.type === bt ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              if (activeBlock) updateBlock(activeBlock.id, { type: bt });
              else insertBlockAfter(null, bt);
            }}
          >
            {t(lang, `script_block_${bt}` as const)}
          </button>
        ))}
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 4 }}>
          <button className="btn btn-sm" onClick={() => insertBlockAfter(focusId, 'scene', `${t(lang, 'slug_int')}  - ${t(lang, 'slug_day')}`)}>
            <Plus size={12} /> {t(lang, 'slug_int')}
          </button>
          <button className="btn btn-sm" onClick={() => insertBlockAfter(focusId, 'scene', `${t(lang, 'slug_ext')}  - ${t(lang, 'slug_night')}`)}>
            <Plus size={12} /> {t(lang, 'slug_ext')}
          </button>
          <button className="btn btn-sm" onClick={() => insertBlockAfter(focusId, 'transition', t(lang, 'slug_cutTo'))}>
            {t(lang, 'slug_cutTo')}
          </button>
        </div>
      </div>

      <div className="split-pane">
        <aside className="pane-left">
          <div className="pane-left-header">
            <strong style={{ fontSize: 12.5 }}>{t(lang, 'script_scenes')} ({scenes.length})</strong>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => insertBlockAfter(project.script[project.script.length - 1]?.id ?? null, 'scene', `${t(lang, 'slug_int')}  - ${t(lang, 'slug_day')}`)}
            >
              {t(lang, 'script_addScene')}
            </button>
          </div>
          <div style={{ padding: '8px 8px 4px' }}>
            <div style={{ position: 'relative' }}>
              <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
              <input
                className="input"
                style={{ padding: '5px 8px 5px 26px', fontSize: 12 }}
                placeholder={t(lang, 'search_scenes')}
                value={sceneSearch}
                onChange={(e) => setSceneSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="pane-list">
            {filteredScenes.map(({ block }) => {
              const sIdx = scenes.findIndex((s) => s.block.id === block.id);
              return (
                <div
                  key={block.id}
                  className={`list-row ${focusId === block.id ? 'active' : ''}`}
                  style={{ gap: 5, padding: '7px 8px' }}
                  onClick={() => scrollToBlock(block.id)}
                >
                  <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 11, minWidth: 18 }}>
                    {sceneNumMap.get(block.id)}
                  </span>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                    {block.text.trim() || t(lang, 'script_emptyScene')}
                  </span>
                  <div style={{ display: 'flex', gap: 1, flexShrink: 0 }}>
                    <button className="btn btn-ghost btn-icon" style={{ padding: 2 }} disabled={sIdx <= 0} onClick={(e) => { e.stopPropagation(); moveSceneGroup(sIdx, -1); }}>
                      <ChevronUp size={11} />
                    </button>
                    <button className="btn btn-ghost btn-icon" style={{ padding: 2 }} disabled={sIdx < 0 || sIdx >= scenes.length - 1} onClick={(e) => { e.stopPropagation(); moveSceneGroup(sIdx, 1); }}>
                      <ChevronDown size={11} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        <div className="script-canvas">
          <div className="script-page">
            <div style={{ fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif", fontSize: 11, color: '#64748b', marginBottom: 18, paddingBottom: 10, borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
              <span>{t(lang, 'script_hints')}</span>
              <span>{t(lang, 'script_doubleTabHint')}</span>
            </div>
            {project.script.map((block) => {
              const isFocused = focusId === block.id;
              const suggs = getSuggestions(block);
              const scNum = block.type === 'scene' ? sceneNumMap.get(block.id) : undefined;
              const matchedChar = block.type === 'character' && block.text.trim()
                ? project.sheets.find(
                    (s) => s.category === 'character' && s.name.toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US') === block.text.trim().toLocaleUpperCase(lang === 'tr' ? 'tr-TR' : 'en-US')
                  )
                : undefined;
              const blockEntities = findEntitiesInText(project.sheets, block.text);

              return (
                <div key={block.id} className={`script-block-row ${isFocused ? 'focused' : ''}`}>
                  {showSceneNums && scNum && (
                    <span style={{ position: 'absolute', left: -38, top: 18, fontSize: 11, fontWeight: 700, color: '#94a3b8' }}>
                      {scNum}
                    </span>
                  )}
                  {matchedChar && (
                    <button
                      type="button"
                      title={matchedChar.name}
                      onMouseEnter={(e) => showHover(matchedChar, e.currentTarget.getBoundingClientRect())}
                      onMouseLeave={scheduleClose}
                      onClick={() => { clearHover(); onOpenSheet(matchedChar.id); }}
                      style={{
                        position: 'absolute',
                        left: '31%',
                        top: 20,
                        width: 10,
                        height: 10,
                        padding: 0,
                        border: 'none',
                        borderRadius: '50%',
                        background: matchedChar.color || '#b45309',
                        cursor: 'pointer',
                      }}
                    />
                  )}
                  <div className="script-block-meta" style={{ left: showSceneNums && scNum ? -78 : -50 }}>
                    <button className="script-block-type-pill" onClick={() => cycleType(block, 1)} title={t(lang, `script_block_${block.type}` as const)}>
                      {block.type.slice(0, 3)}
                    </button>
                    <button className="script-block-type-pill" onClick={() => deleteBlock(block.id)} title={t(lang, 'action_delete')} style={{ color: '#b91c1c' }}>
                      <Trash2 size={9} />
                    </button>
                  </div>
                  <textarea
                    ref={(el) => { inputRefs.current[block.id] = el; }}
                    rows={1}
                    className={`script-input type-${block.type}`}
                    style={matchedChar ? { color: matchedChar.color || '#b45309' } : undefined}
                    value={block.text}
                    placeholder={t(lang, `script_placeholder_${block.type}` as const)}
                    onFocus={() => { setFocusId(block.id); setSuggDismissed(false); }}
                    onMouseDown={clearHover}
                    onChange={(e) => { updateBlock(block.id, { text: e.target.value }); setSuggDismissed(false); setSuggIdx(0); }}
                    onKeyDown={(e) => handleKeyDown(e, block)}
                  />
                  {blockEntities.length > 0 && (
                    <div className="script-entity-chips">
                      {blockEntities.map((ent) => (
                        <button
                          key={ent.id}
                          type="button"
                          className="script-entity-chip"
                          onMouseEnter={(e) => showHover(ent, e.currentTarget.getBoundingClientRect())}
                          onMouseLeave={scheduleClose}
                          onClick={() => { clearHover(); onOpenSheet(ent.id); }}
                        >
                          <span style={{ width: 6, height: 6, borderRadius: '50%', background: ent.color || '#dfa03f' }} />
                          {ent.name}
                        </button>
                      ))}
                    </div>
                  )}
                  {suggs.length > 0 && (
                    <div className="autocomplete-box">
                      <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '2px 8px 4px' }}>
                        {t(lang, 'mention_hint')}
                      </div>
                      {suggs.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`autocomplete-item ${idx === suggIdx ? 'highlighted' : ''}`}
                          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}
                          onMouseDown={(e) => { e.preventDefault(); applySuggestion(block, s); }}
                        >
                          <span style={{ fontWeight: 600 }}>{s.name}</span>
                          <span className="badge" style={{ fontSize: 9.5 }}>{t(lang, `cat_badge_${s.category}` as const)}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => insertBlockAfter(project.script[project.script.length - 1]?.id ?? null, 'action')}
              style={{ marginTop: 18, background: 'transparent', border: '1px dashed #cbd5e1', borderRadius: 6, padding: '6px 14px', color: '#64748b', fontFamily: '-apple-system, sans-serif', fontSize: 12 }}
            >
              + {t(lang, 'script_block_action')}
            </button>
          </div>
        </div>
      </div>

      {/* Treatment / Synopsis Modal */}
      {showTreatment && (
        <div className="modal-backdrop" onClick={() => setShowTreatment(false)}>
          <div className="modal-box" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'script_treatment')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowTreatment(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <textarea
                className="textarea"
                rows={14}
                value={project.treatment || ''}
                onChange={(e) => onChangeMeta({ treatment: e.target.value })}
                placeholder={t(lang, 'dash_logline')}
              />
            </div>
            <div className="modal-footer">
              <button className="btn btn-primary" onClick={() => setShowTreatment(false)}>{t(lang, 'action_done')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Breakdown & Analytics Modal */}
      {showBreakdown && (
        <div className="modal-backdrop" onClick={() => setShowBreakdown(false)}>
          <div className="modal-box" style={{ maxWidth: 660 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong><BarChart3 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t(lang, 'script_breakdown')} & {t(lang, 'analytics_title')}</strong>
              <div className="toolbar-group">
                {typeof window !== 'undefined' && 'speechSynthesis' in window && (
                  <button className={`btn btn-sm ${isSpeaking ? 'btn-primary' : ''}`} onClick={toggleTableRead}>
                    {isSpeaking ? <VolumeX size={13} /> : <Volume2 size={13} />} {isSpeaking ? t(lang, 'analytics_stopRead') : t(lang, 'analytics_readAloud')}
                  </button>
                )}
                <button className="btn btn-ghost btn-icon" onClick={() => setShowBreakdown(false)}><X size={15} /></button>
              </div>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'script_intExt')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>{breakdown.intCount} / {breakdown.extCount}</div>
                </div>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'script_dayNight')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--info)' }}>{breakdown.dayCount} / {breakdown.nightCount}</div>
                </div>
                <div className="card" style={{ padding: 12 }}>
                  <div className="field-label">{t(lang, 'analytics_dialogueRatio')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--success)' }}>{scriptAnalytics.dialoguePct}% / {scriptAnalytics.actionPct}%</div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, padding: 14 }}>
                <div className="field-label">{t(lang, 'script_scenes')} — Pacing</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 160, overflowY: 'auto' }}>
                  {scriptAnalytics.scenePacing.map((sp, idx) => {
                    const maxW = Math.max(1, ...scriptAnalytics.scenePacing.map((x) => x.words));
                    return (
                      <button
                        key={sp.blockId}
                        type="button"
                        onClick={() => { setShowBreakdown(false); scrollToBlock(sp.blockId); }}
                        style={{ display: 'grid', gridTemplateColumns: '200px 1fr 64px', gap: 8, alignItems: 'center', border: 'none', background: 'transparent', padding: '2px 0', textAlign: 'left' }}
                      >
                        <span style={{ fontSize: 11.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{idx + 1}. {sp.title}</span>
                        <div className="progress-bar" style={{ marginTop: 0 }}><div className="progress-fill" style={{ width: `${Math.round((sp.words / maxW) * 100)}%`, background: 'var(--info)' }} /></div>
                        <span style={{ fontSize: 11, textAlign: 'right', color: 'var(--text-dim)' }}>{sp.pages}p</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: 14 }}>
                <div className="field-label">{t(lang, 'script_castLines')}</div>
                {breakdown.cast.length === 0 ? (
                  <div style={{ color: 'var(--text-dim)', fontSize: 13 }}>—</div>
                ) : (
                  breakdown.cast.map(([name, count]) => {
                    const max = breakdown.cast[0][1] || 1;
                    return (
                      <div key={name} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 32px', gap: 8, alignItems: 'center' }}>
                        <strong style={{ fontSize: 12.5 }}>{name}</strong>
                        <div className="progress-bar" style={{ marginTop: 0 }}>
                          <div className="progress-fill" style={{ width: `${Math.round((count / max) * 100)}%` }} />
                        </div>
                        <span style={{ fontSize: 12, textAlign: 'right', color: 'var(--text-muted)' }}>{count}</span>
                      </div>
                    );
                  })
                )}
              </div>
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
