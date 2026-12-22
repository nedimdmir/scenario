import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  FileDown,
  FileUp,
  Film,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { Language, Project, ScriptBlock, ScriptBlockType } from '../types/project';
import { t } from '../i18n';
import { estimateScriptPages } from '../utils/exporters';

interface Props {
  project: Project;
  lang: Language;
  onChangeScript: (blocks: ScriptBlock[]) => void;
  onSyncStoryboard: () => void;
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
  onChangeScript,
  onSyncStoryboard,
  onImportFountain,
  onExportFountain,
  onExportFdx,
  onExportDocx,
  onExportPdf,
}: Props) {
  const [focusId, setFocusId] = useState<string | null>(project.script[0]?.id ?? null);
  const [showBreakdown, setShowBreakdown] = useState(false);
  const inputRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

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
    const cast = Array.from(castCounts.entries()).sort((a, b) => b[1] - a[1]);
    return { cast, intCount, extCount, dayCount, nightCount };
  }, [project.script]);

  const scenes = useMemo(
    () =>
      project.script
        .map((b, idx) => ({ block: b, idx }))
        .filter((x) => x.block.type === 'scene'),
    [project.script]
  );

  const charNames = useMemo(
    () =>
      Array.from(
        new Set([
          ...project.sheets.filter((s) => s.category === 'character').map((s) => s.name.toUpperCase()),
          ...project.script.filter((b) => b.type === 'character' && b.text.trim()).map((b) => b.text.trim().toUpperCase()),
        ])
      ),
    [project.sheets, project.script]
  );

  const locNames = useMemo(
    () =>
      project.sheets
        .filter((s) => s.category === 'location')
        .map((s) => s.name.toUpperCase()),
    [project.sheets]
  );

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
    setTimeout(() => inputRefs.current[nb.id]?.focus(), 20);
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

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>, block: ScriptBlock) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      cycleType(block, e.shiftKey ? -1 : 1);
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

  const activeBlock = project.script.find((b) => b.id === focusId);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_screenplay')}</h2>
          <span className="badge">{pages} p · ~{Math.round(pages)} {t(lang, 'dash_min')}</span>
          <span style={{ fontSize: 11.5, color: 'var(--text-dim)', marginLeft: 6 }}>
            {t(lang, 'script_hints')}
          </span>
        </div>
        <div className="toolbar-group">
          <button className="btn btn-sm" onClick={() => setShowBreakdown(true)}>
            <BarChart3 size={13} /> {t(lang, 'script_breakdown')}
          </button>
          <button className="btn btn-sm" onClick={onImportFountain}>
            <FileUp size={13} /> {t(lang, 'import_fountain')}
          </button>
          <button className="btn btn-sm" onClick={onExportFountain}>
            <FileDown size={13} /> .fountain
          </button>
          <button className="btn btn-sm" onClick={onExportFdx}>
            <FileDown size={13} /> .fdx
          </button>
          <button className="btn btn-sm" onClick={onExportDocx}>
            <FileDown size={13} /> .docx
          </button>
          <button className="btn btn-sm" onClick={onExportPdf}>
            <FileDown size={13} /> PDF
          </button>
          <button className="btn btn-sm btn-primary" onClick={onSyncStoryboard}>
            <Film size={13} /> {t(lang, 'script_syncBoard')}
          </button>
        </div>
      </div>

      {/* Block type quick insert bar */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 4,
          padding: '6px 16px',
          background: 'var(--bg-panel)',
          borderBottom: '1px solid var(--border)',
          flexWrap: 'wrap',
        }}
      >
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
          <button
            className="btn btn-sm"
            onClick={() =>
              insertBlockAfter(
                focusId,
                'scene',
                `${t(lang, 'slug_int')}  - ${t(lang, 'slug_day')}`
              )
            }
          >
            <Plus size={12} /> {t(lang, 'slug_int')}
          </button>
          <button
            className="btn btn-sm"
            onClick={() =>
              insertBlockAfter(
                focusId,
                'scene',
                `${t(lang, 'slug_ext')}  - ${t(lang, 'slug_night')}`
              )
            }
          >
            <Plus size={12} /> {t(lang, 'slug_ext')}
          </button>
          <button
            className="btn btn-sm"
            onClick={() => insertBlockAfter(focusId, 'transition', t(lang, 'slug_cutTo'))}
          >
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
              onClick={() =>
                insertBlockAfter(
                  project.script[project.script.length - 1]?.id ?? null,
                  'scene',
                  `${t(lang, 'slug_int')}  - ${t(lang, 'slug_day')}`
                )
              }
            >
              {t(lang, 'script_addScene')}
            </button>
          </div>
          <div className="pane-list">
            {scenes.map(({ block }, i) => (
              <button
                key={block.id}
                className={`list-row ${focusId === block.id ? 'active' : ''}`}
                onClick={() => scrollToBlock(block.id)}
              >
                <span style={{ color: 'var(--accent)', fontWeight: 700, fontSize: 11, minWidth: 20 }}>
                  {i + 1}
                </span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                  {block.text.trim() || t(lang, 'script_emptyScene')}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <div className="script-canvas">
          <div className="script-page">
            {project.script.map((block) => {
              const isFocused = focusId === block.id;
              const q = block.text.trim().toUpperCase();
              const suggestions =
                isFocused && block.type === 'character'
                  ? charNames.filter((n) => n !== q && (!q || n.includes(q))).slice(0, 6)
                  : isFocused && block.type === 'scene' && q.length <= 12
                  ? locNames
                      .map((l) => `${t(lang, 'slug_int')} ${l} - ${t(lang, 'slug_day')}`)
                      .filter((s) => s !== q)
                      .slice(0, 5)
                  : [];

              return (
                <div
                  key={block.id}
                  className={`script-block-row ${isFocused ? 'focused' : ''}`}
                >
                  <div className="script-block-meta">
                    <button
                      className="script-block-type-pill"
                      onClick={() => cycleType(block, 1)}
                      title={t(lang, `script_block_${block.type}` as const)}
                    >
                      {block.type.slice(0, 3)}
                    </button>
                    <button
                      className="script-block-type-pill"
                      onClick={() => deleteBlock(block.id)}
                      title={t(lang, 'action_delete')}
                      style={{ color: '#b91c1c' }}
                    >
                      <Trash2 size={9} />
                    </button>
                  </div>
                  <textarea
                    ref={(el) => {
                      inputRefs.current[block.id] = el;
                    }}
                    rows={1}
                    className={`script-input type-${block.type}`}
                    value={block.text}
                    placeholder={t(lang, `script_placeholder_${block.type}` as const)}
                    onFocus={() => setFocusId(block.id)}
                    onChange={(e) => updateBlock(block.id, { text: e.target.value })}
                    onKeyDown={(e) => handleKeyDown(e, block)}
                  />
                  {suggestions.length > 0 && (
                    <div className="autocomplete-box">
                      <div style={{ fontSize: 10, color: 'var(--text-dim)', padding: '2px 8px 4px' }}>
                        {t(lang, 'script_autocompleteHint')}
                      </div>
                      {suggestions.map((s) => (
                        <button
                          key={s}
                          type="button"
                          className="autocomplete-item"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            updateBlock(block.id, { text: s });
                          }}
                        >
                          {s}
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
              style={{
                marginTop: 18,
                background: 'transparent',
                border: '1px dashed #cbd5e1',
                borderRadius: 6,
                padding: '6px 14px',
                color: '#64748b',
                fontFamily: '-apple-system, sans-serif',
                fontSize: 12,
              }}
            >
              + {t(lang, 'script_block_action')}
            </button>
          </div>
        </div>
      </div>

      {showBreakdown && (
        <div className="modal-backdrop" onClick={() => setShowBreakdown(false)}>
          <div className="modal-box" style={{ maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong><BarChart3 size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />{t(lang, 'script_breakdown')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setShowBreakdown(false)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div className="card">
                  <div className="field-label">{t(lang, 'script_intExt')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent)' }}>
                    {breakdown.intCount} / {breakdown.extCount}
                  </div>
                </div>
                <div className="card">
                  <div className="field-label">{t(lang, 'script_dayNight')}</div>
                  <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--info)' }}>
                    {breakdown.dayCount} / {breakdown.nightCount}
                  </div>
                </div>
              </div>
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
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
    </div>
  );
}
