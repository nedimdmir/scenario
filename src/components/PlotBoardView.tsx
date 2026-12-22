import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  Kanban,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import type { BeatCard, Language, Plotline, Project } from '../types/project';
import { t } from '../i18n';
import { STORY_TEMPLATES } from '../data/sampleProject';

interface Props {
  project: Project;
  lang: Language;
  onChangeBeats: (beats: BeatCard[]) => void;
  onChangePlotlines: (plotlines: Plotline[]) => void;
}

const ACTS: (1 | 2 | 3)[] = [1, 2, 3];

export function PlotBoardView({
  project,
  lang,
  onChangeBeats,
  onChangePlotlines,
}: Props) {
  const [view, setView] = useState<'cork' | 'matrix'>('cork');
  const [tplId, setTplId] = useState('');
  const [pendingTplId, setPendingTplId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dragBeatId, setDragBeatId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<
    | { kind: 'act'; act: 1 | 2 | 3 }
    | { kind: 'beat'; beatId: string }
    | { kind: 'cell'; plotlineId: string; act: 1 | 2 | 3 }
    | null
  >(null);

  const moveBeat = (
    dragId: string,
    opts: { act: 1 | 2 | 3; plotlineId?: string; beforeBeatId?: string }
  ) => {
    const dragged = project.beats.find((b) => b.id === dragId);
    if (!dragged) return;
    if (opts.beforeBeatId === dragId) return;
    const plColor = opts.plotlineId
      ? project.plotlines.find((p) => p.id === opts.plotlineId)?.color
      : undefined;
    const updated: BeatCard = {
      ...dragged,
      act: opts.act,
      plotlineId: opts.plotlineId !== undefined ? opts.plotlineId : dragged.plotlineId,
      color: plColor || dragged.color,
    };
    const rest = project.beats.filter((b) => b.id !== dragId);
    let insertIdx = rest.length;
    if (opts.beforeBeatId) {
      const idx = rest.findIndex((b) => b.id === opts.beforeBeatId);
      if (idx >= 0) insertIdx = idx;
    } else {
      for (let i = rest.length - 1; i >= 0; i--) {
        if (rest[i].act === opts.act) {
          insertIdx = i + 1;
          break;
        }
      }
    }
    rest.splice(insertIdx, 0, updated);
    const counters: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
    const reordered = rest.map((b) => ({
      ...b,
      order: ++counters[b.act],
    }));
    onChangeBeats(reordered);
  };

  const handleCardDragStart = (e: React.DragEvent, beatId: string) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') {
      e.preventDefault();
      return;
    }
    setDragBeatId(beatId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', beatId);
  };

  const clearDrag = () => {
    setDragBeatId(null);
    setDropTarget(null);
  };

  const addBeat = (act: 1 | 2 | 3, plotlineId?: string) => {
    const pl = project.plotlines.find((p) => p.id === plotlineId) ?? project.plotlines[0];
    const b: BeatCard = {
      id: `bt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      act,
      order: project.beats.filter((x) => x.act === act).length + 1,
      plotlineId: pl?.id || '',
      title: lang === 'tr' ? 'Yeni Vuruş' : 'New Beat',
      summary: '',
      color: pl?.color || '#f5b44b',
      status: 'draft',
    };
    onChangeBeats([...project.beats, b]);
  };

  const updateBeat = (id: string, patch: Partial<BeatCard>) => {
    onChangeBeats(project.beats.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const deleteBeat = (id: string) => {
    onChangeBeats(project.beats.filter((b) => b.id !== id));
  };

  const addPlotline = () => {
    const palette = ['#f5b44b', '#38bdf8', '#ef4444', '#10b981', '#a855f7', '#f97316'];
    const p: Plotline = {
      id: `pl_${Date.now().toString(36)}`,
      name: `${t(lang, 'plot_plotlineName')} ${project.plotlines.length + 1}`,
      color: palette[project.plotlines.length % palette.length],
    };
    onChangePlotlines([...project.plotlines, p]);
  };

  const commitTemplate = (id: string, replace: boolean) => {
    const tpl = STORY_TEMPLATES.find((x) => x.id === id);
    if (!tpl) return;
    const defaultPl = project.plotlines[0]?.id || '';
    const generated: BeatCard[] = tpl.beats(lang === 'tr').map((b, i) => ({
      ...b,
      id: `bt_tpl_${Date.now().toString(36)}_${i}`,
      plotlineId: defaultPl,
      status: 'draft',
    }));
    onChangeBeats(replace ? generated : [...project.beats, ...generated]);
    setPendingTplId(null);
    setTplId('');
  };

  const applyTemplate = (id: string) => {
    if (!id) return;
    if (project.beats.length > 0) {
      setPendingTplId(id);
    } else {
      commitTemplate(id, true);
    }
  };

  const scenes = project.script.filter((b) => b.type === 'scene');
  const visibleBeats = project.beats.filter((b) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return b.title.toLowerCase().includes(q) || b.summary.toLowerCase().includes(q);
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'plot_title')}</h2>
          <button
            className={`btn btn-sm ${view === 'cork' ? 'btn-primary' : ''}`}
            onClick={() => setView('cork')}
          >
            <Kanban size={13} /> {t(lang, 'plot_viewCork')}
          </button>
          <button
            className={`btn btn-sm ${view === 'matrix' ? 'btn-primary' : ''}`}
            onClick={() => setView('matrix')}
          >
            <Table2 size={13} /> {t(lang, 'plot_viewTimeline')}
          </button>
        </div>
        <div className="toolbar-group">
          <div style={{ position: 'relative', width: 160 }}>
            <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
            <input className="input" style={{ padding: '4px 8px 4px 26px', fontSize: 12 }} placeholder={t(lang, 'search_beats')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select
            className="select select-compact"
            value={tplId}
            onChange={(e) => applyTemplate(e.target.value)}
          >
            <option value="">{t(lang, 'plot_loadTemplate')}</option>
            {STORY_TEMPLATES.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>{t(lang, tpl.labelKey)}</option>
            ))}
          </select>
          <button className="btn btn-sm" onClick={addPlotline}>
            <Plus size={12} /> {t(lang, 'plot_addPlotline')}
          </button>
          <button className="btn btn-sm btn-primary" onClick={() => addBeat(1)}>
            <Plus size={12} /> {t(lang, 'plot_addBeat')}
          </button>
        </div>
      </div>

      {/* Plotline chips */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '7px 16px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-panel)',
          flexWrap: 'wrap',
        }}
      >
        {project.plotlines.map((pl) => (
          <div key={pl.id} style={{ display: 'flex', alignItems: 'center', gap: 4, background: 'var(--bg-elev)', border: '1px solid var(--border)', borderRadius: 999, padding: '2px 8px' }}>
            <input
              type="color"
              value={pl.color}
              onChange={(e) =>
                onChangePlotlines(project.plotlines.map((x) => (x.id === pl.id ? { ...x, color: e.target.value } : x)))
              }
              style={{ width: 16, height: 16, border: 'none', padding: 0, background: 'transparent' }}
            />
            <input
              style={{ background: 'transparent', border: 'none', fontSize: 12, width: 115, outline: 'none' }}
              value={pl.name}
              onChange={(e) =>
                onChangePlotlines(project.plotlines.map((x) => (x.id === pl.id ? { ...x, name: e.target.value } : x)))
              }
            />
          </div>
        ))}
        <span style={{ marginLeft: 'auto', fontSize: 11.5, color: 'var(--text-dim)' }}>{t(lang, 'plot_dragHint')}</span>
      </div>

      <div className="scroll-area">
        {view === 'cork' ? (
          <div className="plot-columns">
            {ACTS.map((act) => {
              const items = visibleBeats.filter((b) => b.act === act);
              const isActOver = dropTarget?.kind === 'act' && dropTarget.act === act;
              return (
                <div
                  key={act}
                  className={`plot-col ${isActOver ? 'drop-over' : ''}`}
                  onDragOver={(e) => {
                    if (!dragBeatId) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dropTarget?.kind !== 'act' || dropTarget.act !== act) {
                      setDropTarget({ kind: 'act', act });
                    }
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget === e.target) setDropTarget(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const id = dragBeatId || e.dataTransfer.getData('text/plain');
                    if (id) moveBeat(id, { act });
                    clearDrag();
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '2px 4px 6px' }}>
                    <strong style={{ fontSize: 13 }}>{t(lang, `plot_act${act}` as const)}</strong>
                    <button className="btn btn-sm btn-ghost" onClick={() => addBeat(act)}>
                      <Plus size={13} />
                    </button>
                  </div>
                  {items.map((b) => {
                    const pl = project.plotlines.find((p) => p.id === b.plotlineId);
                    const isDragging = dragBeatId === b.id;
                    const isDropBefore = dropTarget?.kind === 'beat' && dropTarget.beatId === b.id && dragBeatId !== b.id;
                    return (
                      <div
                        key={b.id}
                        draggable
                        onDragStart={(e) => handleCardDragStart(e, b.id)}
                        onDragEnd={clearDrag}
                        onDragOver={(e) => {
                          if (!dragBeatId || dragBeatId === b.id) return;
                          e.preventDefault();
                          e.stopPropagation();
                          e.dataTransfer.dropEffect = 'move';
                          if (dropTarget?.kind !== 'beat' || dropTarget.beatId !== b.id) {
                            setDropTarget({ kind: 'beat', beatId: b.id });
                          }
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          const id = dragBeatId || e.dataTransfer.getData('text/plain');
                          if (id) moveBeat(id, { act, beforeBeatId: b.id });
                          clearDrag();
                        }}
                        className={`beat-card ${isDragging ? 'dragging' : ''} ${isDropBefore ? 'drop-before' : ''}`}
                        style={{ borderLeftColor: pl?.color || b.color, cursor: 'grab' }}
                      >
                        <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
                          <span style={{ color: 'var(--text-dim)', display: 'flex', flexShrink: 0, cursor: 'grab' }}><GripVertical size={13} /></span>
                          <input
                            className="input"
                            style={{ fontWeight: 600, padding: '4px 6px', fontSize: 12.5 }}
                            value={b.title}
                            onChange={(e) => updateBeat(b.id, { title: e.target.value })}
                          />
                          <button className="btn btn-ghost btn-icon btn-danger" onClick={() => deleteBeat(b.id)}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                        <textarea
                          className="textarea"
                          rows={2}
                          style={{ fontSize: 12, padding: '4px 6px' }}
                          placeholder={t(lang, 'plot_beatSummary')}
                          value={b.summary}
                          onChange={(e) => updateBeat(b.id, { summary: e.target.value })}
                        />
                        <div style={{ display: 'flex', gap: 4, alignItems: 'center', flexWrap: 'wrap' }}>
                          <select
                            className="select"
                            style={{ fontSize: 11, padding: '3px 5px', flex: 1 }}
                            value={b.plotlineId}
                            onChange={(e) => {
                              const np = project.plotlines.find((p) => p.id === e.target.value);
                              updateBeat(b.id, { plotlineId: e.target.value, color: np?.color || b.color });
                            }}
                          >
                            {project.plotlines.map((p) => (
                              <option key={p.id} value={p.id}>{p.name}</option>
                            ))}
                          </select>
                          <button
                            className="btn btn-ghost btn-icon"
                            disabled={act === 1}
                            onClick={() => updateBeat(b.id, { act: (act - 1) as 1 | 2 | 3 })}
                          >
                            <ArrowLeft size={12} />
                          </button>
                          <button
                            className="btn btn-ghost btn-icon"
                            disabled={act === 3}
                            onClick={() => updateBeat(b.id, { act: (act + 1) as 1 | 2 | 3 })}
                          >
                            <ArrowRight size={12} />
                          </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 4 }}>
                          <select
                            className="select"
                            style={{ fontSize: 10.5, padding: '3px 4px' }}
                            value={b.linkedSceneId || ''}
                            onChange={(e) => updateBeat(b.id, { linkedSceneId: e.target.value || undefined })}
                          >
                            <option value="">{t(lang, 'plot_linkScene')}</option>
                            {scenes.map((sc) => (
                              <option key={sc.id} value={sc.id}>{sc.text.slice(0, 22)}</option>
                            ))}
                          </select>
                          <select
                            className="select"
                            style={{ fontSize: 10.5, padding: '3px 4px' }}
                            value={b.linkedChapterId || ''}
                            onChange={(e) => updateBeat(b.id, { linkedChapterId: e.target.value || undefined })}
                          >
                            <option value="">{t(lang, 'plot_linkChapter')}</option>
                            {project.chapters.map((ch) => (
                              <option key={ch.id} value={ch.id}>{ch.title.slice(0, 22)}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card" style={{ padding: 0, overflow: 'auto' }}>
            <table className="matrix-table">
              <thead>
                <tr>
                  <th style={{ width: 170 }}>{t(lang, 'plot_plotlineName')}</th>
                  {ACTS.map((a) => (
                    <th key={a}>{t(lang, `plot_act${a}` as const)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {project.plotlines.map((pl) => (
                  <tr key={pl.id}>
                    <td style={{ fontWeight: 700, borderLeft: `4px solid ${pl.color}` }}>
                      {pl.name}
                    </td>
                    {ACTS.map((a) => {
                      const cellBeats = project.beats.filter((b) => b.plotlineId === pl.id && b.act === a);
                      const isCellOver = dropTarget?.kind === 'cell' && dropTarget.plotlineId === pl.id && dropTarget.act === a;
                      return (
                        <td
                          key={a}
                          className={isCellOver ? 'matrix-cell-over' : undefined}
                          onDragOver={(e) => {
                            if (!dragBeatId) return;
                            e.preventDefault();
                            e.dataTransfer.dropEffect = 'move';
                            if (dropTarget?.kind !== 'cell' || dropTarget.plotlineId !== pl.id || dropTarget.act !== a) {
                              setDropTarget({ kind: 'cell', plotlineId: pl.id, act: a });
                            }
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const id = dragBeatId || e.dataTransfer.getData('text/plain');
                            if (id) moveBeat(id, { act: a, plotlineId: pl.id });
                            clearDrag();
                          }}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minHeight: 42 }}>
                            {cellBeats.map((b) => (
                              <div
                                key={b.id}
                                draggable
                                onDragStart={(e) => handleCardDragStart(e, b.id)}
                                onDragEnd={clearDrag}
                                style={{
                                  background: 'var(--bg-elev)',
                                  border: `1px solid ${pl.color}55`,
                                  borderRadius: 6,
                                  padding: '6px 8px',
                                  cursor: 'grab',
                                  opacity: dragBeatId === b.id ? 0.45 : 1,
                                }}
                              >
                                <div style={{ fontWeight: 600, fontSize: 12 }}>{b.title}</div>
                                {b.summary && (
                                  <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{b.summary}</div>
                                )}
                              </div>
                            ))}
                            <button className="btn btn-sm btn-ghost" onClick={() => addBeat(a, pl.id)}>
                              <Plus size={11} />
                            </button>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {pendingTplId && (
        <div className="modal-backdrop" onClick={() => { setPendingTplId(null); setTplId(''); }}>
          <div className="modal-box" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'plot_loadTemplate')}</strong>
            </div>
            <div className="modal-body" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'plot_templateReplace')} / {t(lang, 'plot_templateAppend')}
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => { setPendingTplId(null); setTplId(''); }}>{t(lang, 'action_cancel')}</button>
              <button className="btn" onClick={() => commitTemplate(pendingTplId, false)}>{t(lang, 'plot_templateAppend')}</button>
              <button className="btn btn-primary" onClick={() => commitTemplate(pendingTplId, true)}>{t(lang, 'plot_templateReplace')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
