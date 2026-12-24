import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileDown,
  LayoutGrid,
  List,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AspectRatio, Language, Project, StoryboardPanel } from '../types/project';
import { t } from '../i18n';
import { generateStoryboardFromChapters, generateStoryboardFromScript } from '../utils/exporters';
import type { StoryboardDensity } from '../utils/exporters';
import { pickImageFile } from '../utils/storage';
import { SketchModal } from './SketchModal';

interface Props {
  project: Project;
  lang: Language;
  jumpShotId?: string | null;
  onClearJump?: () => void;
  onChangeStoryboard: (panels: StoryboardPanel[]) => void;
  onChangeAspect: (aspect: AspectRatio) => void;
  onSyncFromScript: () => void;
  onExportPdf: () => void;
  onExportCsv: () => void;
}

const FRAMINGS = ['ECU', 'CU', 'MCU', 'MS', 'MLS', 'LS', 'WS', 'EWS', 'OTS', 'POV', 'INS'] as const;
const ANGLES = ['EYE', 'LOW', 'HIGH', 'DUTCH', 'BIRD', 'WORM'] as const;
const MOVES = ['STATIC', 'PAN', 'TILT', 'DOLLY', 'TRACK', 'CRANE', 'HANDHELD', 'ZOOM', 'DRONE', 'STEADICAM'] as const;
const LENSES = ['16mm', '24mm', '35mm', '50mm', '85mm', '135mm', '200mm'];

function cssAspect(ratio: AspectRatio): string {
  if (ratio === '2.39:1') return '2.39 / 1';
  if (ratio === '4:3') return '4 / 3';
  if (ratio === '9:16') return '9 / 16';
  return '16 / 9';
}

export function StoryboardView({
  project,
  lang,
  jumpShotId,
  onClearJump,
  onChangeStoryboard,
  onChangeAspect,
  onSyncFromScript,
  onExportPdf,
  onExportCsv,
}: Props) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [activeSection, setActiveSection] = useState<string>('__ALL__');
  const [extraSections, setExtraSections] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [sketchPanelId, setSketchPanelId] = useState<string | null>(null);
  const [animaticOpen, setAnimaticOpen] = useState(false);
  const [animaticIdx, setAnimaticIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [highlightShotId, setHighlightShotId] = useState<string | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [newSectionName, setNewSectionName] = useState('');
  const [autoOpen, setAutoOpen] = useState(false);
  const [autoSource, setAutoSource] = useState<'chapters' | 'script'>(
    project.type === 'screenplay' ? 'script' : 'chapters'
  );
  const [autoDensity, setAutoDensity] = useState<StoryboardDensity>('standard');
  const [autoScope, setAutoScope] = useState<string>('__ALL__');

  const previewAutoPanels = useMemo(() => {
    if (!autoOpen) return [];
    return autoSource === 'chapters'
      ? generateStoryboardFromChapters(project, {
          density: autoDensity,
          targetChapterId: autoScope === '__ALL__' ? undefined : autoScope,
        })
      : generateStoryboardFromScript(project, {
          density: autoDensity,
          targetSceneHeading: autoScope === '__ALL__' ? undefined : autoScope,
        });
  }, [autoOpen, autoSource, autoDensity, autoScope, project]);

  const runAutoStoryboard = (replace: boolean) => {
    const generated = previewAutoPanels;
    if (generated.length > 0) {
      onChangeStoryboard(replace ? generated : [...project.storyboard, ...generated]);
      setActiveSection(autoScope === '__ALL__' ? '__ALL__' : (generated[0]?.section || '__ALL__'));
    }
    setAutoOpen(false);
  };

  useEffect(() => {
    if (jumpShotId) {
      const target = project.storyboard.find((p) => p.id === jumpShotId);
      if (target) {
        setActiveSection('__ALL__');
        setHighlightShotId(jumpShotId);
        setTimeout(() => {
          document.getElementById(`shot_card_${jumpShotId}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }, 80);
        setTimeout(() => setHighlightShotId(null), 2600);
      }
      onClearJump?.();
    }
  }, [jumpShotId, project.storyboard, onClearJump]);

  const scenes = useMemo(
    () => project.script.filter((b) => b.type === 'scene').map((b) => b.text.trim()).filter(Boolean),
    [project.script]
  );

  const sectionLabel = (p: StoryboardPanel) => p.section?.trim() || p.sceneRef?.trim() || (lang === 'tr' ? 'Bölüm 1' : 'Section 1');

  const sections = useMemo(() => {
    const map = new Map<string, { count: number; sec: number }>();
    for (const s of extraSections) {
      if (!map.has(s)) map.set(s, { count: 0, sec: 0 });
    }
    for (const p of project.storyboard) {
      const key = sectionLabel(p);
      const cur = map.get(key) || { count: 0, sec: 0 };
      cur.count += 1;
      cur.sec += Number(p.durationSec) || 0;
      map.set(key, cur);
    }
    return Array.from(map.entries());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.storyboard, extraSections, lang]);

  const visiblePanels = useMemo(() => {
    const q = search.trim().toLowerCase();
    return project.storyboard.filter((p) => {
      if (activeSection !== '__ALL__' && sectionLabel(p) !== activeSection) return false;
      if (!q) return true;
      return (
        p.shotNumber.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.action.toLowerCase().includes(q) ||
        p.audio.toLowerCase().includes(q) ||
        p.sceneRef.toLowerCase().includes(q)
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.storyboard, activeSection, search, lang]);

  const totalSec = visiblePanels.reduce((sum, p) => sum + (Number(p.durationSec) || 0), 0);

  const addSection = () => {
    setNewSectionName(`${lang === 'tr' ? 'Bölüm' : 'Section'} ${sections.length + 1}`);
    setAddSectionOpen(true);
  };

  const commitAddSection = () => {
    const clean = newSectionName.trim();
    if (clean) {
      if (!extraSections.includes(clean)) setExtraSections((prev) => [...prev, clean]);
      setActiveSection(clean);
    }
    setAddSectionOpen(false);
  };

  const syncSectionsFromChapters = () => {
    const existing = new Set(project.storyboard.map((p) => sectionLabel(p).toUpperCase()));
    const added: StoryboardPanel[] = [];
    project.chapters.forEach((ch, idx) => {
      const chName = (ch.title || `Chapter ${idx + 1}`).trim();
      if (!existing.has(chName.toUpperCase())) {
        added.push({
          id: `pan_ch_${Date.now().toString(36)}_${idx}`,
          shotNumber: `${project.storyboard.length + added.length + 1}A`,
          sceneRef: scenes[idx] || '',
          section: chName,
          title: chName,
          aspectRatio: project.storyboardAspect,
          framing: 'WS',
          angle: 'EYE',
          movement: 'STATIC',
          lens: '35mm',
          durationSec: 4,
          action: ch.synopsis || '',
          audio: '',
          notes: '',
        });
      }
    });
    if (added.length > 0) onChangeStoryboard([...project.storyboard, ...added]);
  };

  const addPanel = () => {
    const secName = activeSection !== '__ALL__' ? activeSection : sections[0]?.[0] || (lang === 'tr' ? 'Bölüm 1' : 'Section 1');
    const nextNum = `${project.storyboard.length + 1}A`;
    const p: StoryboardPanel = {
      id: `pan_${Date.now().toString(36)}`,
      shotNumber: nextNum,
      sceneRef: scenes[0] || '',
      section: secName,
      title: `${t(lang, 'animatic_shotOf')} ${nextNum}`,
      aspectRatio: project.storyboardAspect,
      framing: 'MS',
      angle: 'EYE',
      movement: 'STATIC',
      lens: '35mm',
      durationSec: 4,
      action: '',
      audio: '',
      notes: '',
    };
    onChangeStoryboard([...project.storyboard, p]);
  };

  const updatePanel = (id: string, patch: Partial<StoryboardPanel>) => {
    onChangeStoryboard(project.storyboard.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const movePanelById = (id: string, dir: -1 | 1) => {
    const idx = project.storyboard.findIndex((p) => p.id === id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= project.storyboard.length) return;
    const next = [...project.storyboard];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeStoryboard(next);
  };

  const duplicatePanel = (p: StoryboardPanel) => {
    const idx = project.storyboard.findIndex((x) => x.id === p.id);
    const copy: StoryboardPanel = { ...p, id: `pan_${Date.now().toString(36)}`, shotNumber: `${p.shotNumber}-B` };
    const next = [...project.storyboard];
    next.splice(idx + 1, 0, copy);
    onChangeStoryboard(next);
  };

  const deletePanel = (id: string) => {
    onChangeStoryboard(project.storyboard.filter((p) => p.id !== id));
  };

  const uploadImage = async (id: string) => {
    const dataUrl = await pickImageFile(1280);
    if (dataUrl) updatePanel(id, { image: dataUrl });
  };

  useEffect(() => {
    if (!animaticOpen || !playing || visiblePanels.length === 0) return;
    const current = visiblePanels[animaticIdx];
    const ms = Math.max(800, (Number(current?.durationSec) || 3) * 1000);
    const timer = window.setTimeout(() => {
      setAnimaticIdx((prev) => {
        if (prev + 1 >= visiblePanels.length) {
          setPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearTimeout(timer);
  }, [animaticOpen, playing, animaticIdx, visiblePanels]);

  const sketchPanel = project.storyboard.find((p) => p.id === sketchPanelId);
  const sketchGlobalIdx = sketchPanel ? project.storyboard.findIndex((p) => p.id === sketchPanel.id) : -1;
  const animaticPanel = visiblePanels[animaticIdx];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'board_title')}</h2>
          <span className="badge">{visiblePanels.length} shots · {totalSec} {t(lang, 'dash_sec')}</span>
          <div style={{ position: 'relative', width: 170 }}>
            <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
            <input
              className="input"
              style={{ padding: '4px 8px 4px 26px', fontSize: 12 }}
              placeholder={t(lang, 'search_shots')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
        <div className="toolbar-group">
          <button className={`btn btn-sm ${viewMode === 'cards' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setViewMode('cards')}>
            <LayoutGrid size={13} />
          </button>
          <button className={`btn btn-sm ${viewMode === 'table' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setViewMode('table')}>
            <List size={13} />
          </button>
          <button className="btn btn-sm" onClick={() => setAutoOpen(true)}>
            <Sparkles size={13} color="var(--accent)" /> {t(lang, 'board_autoGen')}
          </button>
          <button
            className="btn btn-sm"
            disabled={visiblePanels.length === 0}
            onClick={() => { setAnimaticIdx(0); setPlaying(true); setAnimaticOpen(true); }}
          >
            <Play size={13} /> {activeSection === '__ALL__' ? t(lang, 'board_playAnimatic') : t(lang, 'board_playSection')}
          </button>
          <div className="dropdown">
            <button className="btn btn-sm" onClick={() => setToolsOpen((v) => !v)}>
              {t(lang, 'ui_tools')} <ChevronDown size={12} />
            </button>
            {toolsOpen && (
              <div className="dropdown-menu">
                <div style={{ padding: '4px 10px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{t(lang, 'board_aspect')}</span>
                  <select className="select select-compact" value={project.storyboardAspect} onChange={(e) => onChangeAspect(e.target.value as AspectRatio)}>
                    <option value="16:9">16:9</option>
                    <option value="2.39:1">2.39:1</option>
                    <option value="4:3">4:3</option>
                    <option value="9:16">9:16</option>
                  </select>
                </div>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onSyncFromScript(); }}><RefreshCw size={13} /> {t(lang, 'script_syncBoard')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); syncSectionsFromChapters(); }}><BookOpen size={13} /> {t(lang, 'board_fromChapters')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportCsv(); }}><FileDown size={13} /> CSV</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportPdf(); }}><FileDown size={13} /> PDF</button>
              </div>
            )}
          </div>
          <button className="btn btn-sm btn-primary" onClick={addPanel}><Plus size={13} /> {t(lang, 'board_addShot')}</button>
        </div>
      </div>

      <div className="split-pane">
        <aside className="pane-left" style={{ width: 230 }}>
          <div className="pane-left-header">
            <strong style={{ fontSize: 12 }}>{t(lang, 'board_sections')}</strong>
            <button className="btn btn-sm btn-primary" onClick={addSection}>{t(lang, 'board_addSection')}</button>
          </div>
          <div className="pane-list">
            <button className={`list-row ${activeSection === '__ALL__' ? 'active' : ''}`} onClick={() => setActiveSection('__ALL__')}>
              <span style={{ flex: 1, fontWeight: 600, fontSize: 12.5 }}>{t(lang, 'board_allSections')}</span>
              <span className="nav-count">{project.storyboard.length}</span>
            </button>
            {sections.map(([name, meta]) => (
              <button
                key={name}
                className={`list-row ${activeSection === name ? 'active' : ''}`}
                onClick={() => setActiveSection(name)}
                style={{ flexDirection: 'column', alignItems: 'stretch', gap: 2 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>{name}</span>
                  <span className="nav-count">{meta.count}</span>
                </div>
                <span style={{ fontSize: 10.5, color: 'var(--text-dim)' }}>{meta.sec}s</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="scroll-area">
          {visiblePanels.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>{t(lang, 'board_empty')}</div>
          ) : viewMode === 'cards' ? (
            <div className="board-grid">
              {visiblePanels.map((p) => (
                <div
                  key={p.id}
                  id={`shot_card_${p.id}`}
                  className="board-card"
                  style={highlightShotId === p.id ? { borderColor: 'var(--accent)', boxShadow: '0 0 0 3px var(--accent-soft)' } : undefined}
                >
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <input className="input" style={{ width: 62, fontWeight: 700, color: 'var(--accent)', padding: '4px 6px' }} value={p.shotNumber} onChange={(e) => updatePanel(p.id, { shotNumber: e.target.value })} />
                    <input className="input" style={{ padding: '4px 8px' }} value={p.title} placeholder={t(lang, 'board_panelTitle')} onChange={(e) => updatePanel(p.id, { title: e.target.value })} />
                    <button
                      type="button"
                      className={`btn btn-sm btn-icon ${p.completed ? 'btn-primary' : 'btn-ghost'}`}
                      title={t(lang, 'board_shotDone')}
                      onClick={() => updatePanel(p.id, { completed: !p.completed })}
                    >
                      <CheckCircle2 size={14} />
                    </button>
                  </div>
                  <input className="input" style={{ fontSize: 11, padding: '3px 7px', color: 'var(--text-muted)' }} placeholder={t(lang, 'board_sectionName')} value={p.section || ''} onChange={(e) => updatePanel(p.id, { section: e.target.value })} />
                  <div className="board-frame" style={{ aspectRatio: cssAspect(project.storyboardAspect), cursor: 'pointer' }} onClick={() => setSketchPanelId(p.id)}>
                    {p.image ? <img src={p.image} alt={p.title} /> : (
                      <div className="board-frame-empty"><Pencil size={20} /><span>{t(lang, 'board_noImage')}</span></div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    <button className="btn btn-sm" onClick={() => setSketchPanelId(p.id)}><Pencil size={12} /> {t(lang, 'board_draw')}</button>
                    <button className="btn btn-sm" title={t(lang, 'action_upload')} onClick={() => uploadImage(p.id)}><Upload size={12} /></button>
                    {p.image && (
                      <button className="btn btn-sm btn-ghost btn-danger" title={t(lang, 'action_clearImage')} onClick={() => updatePanel(p.id, { image: undefined })}>
                        <X size={12} />
                      </button>
                    )}
                    <button className="btn btn-sm btn-ghost" onClick={() => movePanelById(p.id, -1)}><ArrowLeft size={12} /></button>
                    <button className="btn btn-sm btn-ghost" onClick={() => movePanelById(p.id, 1)}><ArrowRight size={12} /></button>
                    <button className="btn btn-sm btn-ghost" onClick={() => duplicatePanel(p)}><Copy size={12} /></button>
                    <button className="btn btn-sm btn-ghost btn-danger" style={{ marginLeft: 'auto' }} onClick={() => deletePanel(p.id)}><Trash2 size={12} /></button>
                  </div>
                  <select className="select" style={{ fontSize: 11.5, padding: '4px 6px' }} value={p.sceneRef} onChange={(e) => updatePanel(p.id, { sceneRef: e.target.value })}>
                    <option value="">{t(lang, 'board_sceneRef')}: —</option>
                    {scenes.map((sc) => (<option key={sc} value={sc}>{sc}</option>))}
                  </select>
                  <div className="board-meta-grid">
                    <select className="select" style={{ fontSize: 11.5, padding: '4px 6px' }} value={p.framing} onChange={(e) => updatePanel(p.id, { framing: e.target.value })}>
                      {FRAMINGS.map((f) => (<option key={f} value={f}>{t(lang, `shot_framing_${f}` as const)}</option>))}
                    </select>
                    <select className="select" style={{ fontSize: 11.5, padding: '4px 6px' }} value={p.angle} onChange={(e) => updatePanel(p.id, { angle: e.target.value })}>
                      {ANGLES.map((a) => (<option key={a} value={a}>{t(lang, `shot_angle_${a}` as const)}</option>))}
                    </select>
                    <select className="select" style={{ fontSize: 11.5, padding: '4px 6px' }} value={p.movement} onChange={(e) => updatePanel(p.id, { movement: e.target.value })}>
                      {MOVES.map((m) => (<option key={m} value={m}>{t(lang, `shot_move_${m}` as const)}</option>))}
                    </select>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <select className="select" style={{ fontSize: 11.5, padding: '4px 4px', flex: 1 }} value={p.lens} onChange={(e) => updatePanel(p.id, { lens: e.target.value })}>
                        {LENSES.map((l) => (<option key={l} value={l}>{l}</option>))}
                      </select>
                      <input className="input" type="number" min={0.5} step={0.5} style={{ width: 52, fontSize: 11.5, padding: '4px 5px' }} value={p.durationSec} onChange={(e) => updatePanel(p.id, { durationSec: Math.max(0.5, Number(e.target.value) || 1) })} />
                    </div>
                  </div>
                  <textarea className="textarea" rows={2} style={{ fontSize: 12, padding: '5px 8px' }} placeholder={t(lang, 'board_action')} value={p.action} onChange={(e) => updatePanel(p.id, { action: e.target.value })} />
                  <input className="input" style={{ fontSize: 11.5, padding: '4px 8px' }} placeholder={t(lang, 'board_audio')} value={p.audio} onChange={(e) => updatePanel(p.id, { audio: e.target.value })} />
                  <input className="input" style={{ fontSize: 11, padding: '3px 8px', color: 'var(--text-muted)' }} placeholder={t(lang, 'board_equipment')} value={p.equipment || ''} onChange={(e) => updatePanel(p.id, { equipment: e.target.value })} />
                </div>
              ))}
            </div>
          ) : (
            <div className="card" style={{ padding: 0, overflow: 'auto' }}>
              <table className="shot-table">
                <thead>
                  <tr>
                    <th>Frame</th>
                    <th>{t(lang, 'board_shotNum')}</th>
                    <th>{t(lang, 'board_sectionName')}</th>
                    <th>{t(lang, 'board_framing')}</th>
                    <th>{t(lang, 'board_angle')}</th>
                    <th>{t(lang, 'board_movement')}</th>
                    <th>{t(lang, 'board_lens')}</th>
                    <th>{t(lang, 'board_duration')}</th>
                    <th>{t(lang, 'board_action')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visiblePanels.map((p) => (
                    <tr key={p.id}>
                      <td>
                        <button onClick={() => setSketchPanelId(p.id)} style={{ padding: 0, border: 'none', background: 'transparent' }}>
                          {p.image ? <img src={p.image} alt={p.title} className="shot-thumb" /> : (
                            <div className="shot-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)' }}><Pencil size={13} /></div>
                          )}
                        </button>
                      </td>
                      <td><strong>{p.shotNumber}</strong><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.title}</div></td>
                      <td style={{ fontSize: 11.5 }}>{sectionLabel(p)}</td>
                      <td>{p.framing}</td>
                      <td>{p.angle}</td>
                      <td>{p.movement}</td>
                      <td>{p.lens}</td>
                      <td>{p.durationSec}s</td>
                      <td style={{ maxWidth: 260, fontSize: 12 }}>{p.action}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {sketchPanel && (
        <SketchModal
          lang={lang}
          title={`#${sketchPanel.shotNumber} ${sketchPanel.title}`}
          aspectRatio={project.storyboardAspect}
          initialImage={sketchPanel.image}
          prevImage={sketchGlobalIdx > 0 ? project.storyboard[sketchGlobalIdx - 1]?.image : undefined}
          onClose={() => setSketchPanelId(null)}
          onSave={(dataUrl) => {
            updatePanel(sketchPanel.id, { image: dataUrl });
            setSketchPanelId(null);
          }}
        />
      )}

      {animaticOpen && animaticPanel && (
        <div className="modal-backdrop" onClick={() => { setPlaying(false); setAnimaticOpen(false); }}>
          <div className="modal-box" style={{ maxWidth: 960 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'animatic_title')} — {t(lang, 'animatic_shotOf')} {animaticIdx + 1} / {visiblePanels.length}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => { setPlaying(false); setAnimaticOpen(false); }}><X size={16} /></button>
            </div>
            <div className="modal-body" style={{ background: '#07090d', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
              <div style={{ width: '100%', maxHeight: '58vh', aspectRatio: cssAspect(project.storyboardAspect), background: '#111520', borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #283044' }}>
                {animaticPanel.image ? <img src={animaticPanel.image} alt={animaticPanel.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <span style={{ color: '#64748b' }}>{animaticPanel.title}</span>}
              </div>
              <div style={{ textAlign: 'center', maxWidth: 720 }}>
                <div style={{ color: 'var(--accent)', fontWeight: 700 }}>#{animaticPanel.shotNumber} — {animaticPanel.title} ({animaticPanel.durationSec}s)</div>
                <div style={{ color: '#e2e8f0', marginTop: 4 }}>{animaticPanel.action}</div>
                {animaticPanel.audio && <div style={{ color: '#94a3b8', fontStyle: 'italic', marginTop: 4 }}>{animaticPanel.audio}</div>}
              </div>
              <input type="range" min={0} max={Math.max(0, visiblePanels.length - 1)} value={animaticIdx} onChange={(e) => setAnimaticIdx(Number(e.target.value))} style={{ width: '100%' }} />
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button className="btn" onClick={() => setAnimaticIdx((i) => Math.max(0, i - 1))}><SkipBack size={15} /> {t(lang, 'animatic_prev')}</button>
              <button className="btn btn-primary" onClick={() => setPlaying((v) => !v)}>{playing ? <Pause size={15} /> : <Play size={15} />} {playing ? t(lang, 'animatic_pause') : t(lang, 'animatic_play')}</button>
              <button className="btn" onClick={() => setAnimaticIdx((i) => Math.min(visiblePanels.length - 1, i + 1))}>{t(lang, 'animatic_next')} <SkipForward size={15} /></button>
            </div>
          </div>
        </div>
      )}

      {addSectionOpen && (
        <div className="modal-backdrop" onClick={() => setAddSectionOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'board_addSection')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setAddSectionOpen(false)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <input
                className="input"
                autoFocus
                placeholder={t(lang, 'board_sectionName')}
                value={newSectionName}
                onChange={(e) => setNewSectionName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && commitAddSection()}
              />
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setAddSectionOpen(false)}>{t(lang, 'action_cancel')}</button>
              <button className="btn btn-primary" onClick={commitAddSection}>{t(lang, 'action_add')}</button>
            </div>
          </div>
        </div>
      )}

      {autoOpen && (
        <div className="modal-backdrop" onClick={() => setAutoOpen(false)}>
          <div className="modal-box" style={{ maxWidth: 500 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={15} color="var(--accent)" /> {t(lang, 'board_autoGenTitle')}
              </strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setAutoOpen(false)}><X size={15} /></button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                {t(lang, 'board_autoGenDesc')}
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <button
                  type="button"
                  className={`btn ${autoSource === 'chapters' ? 'btn-primary' : ''}`}
                  style={{ justifyContent: 'center', padding: '10px 12px' }}
                  onClick={() => { setAutoSource('chapters'); setAutoScope('__ALL__'); }}
                >
                  {t(lang, 'board_autoFromChapters')}
                </button>
                <button
                  type="button"
                  className={`btn ${autoSource === 'script' ? 'btn-primary' : ''}`}
                  style={{ justifyContent: 'center', padding: '10px 12px' }}
                  onClick={() => { setAutoSource('script'); setAutoScope('__ALL__'); }}
                >
                  {t(lang, 'board_autoFromScript')}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <div>
                  <label className="field-label">{t(lang, 'board_targetScope')}</label>
                  <select className="select" value={autoScope} onChange={(e) => setAutoScope(e.target.value)}>
                    <option value="__ALL__">{t(lang, 'board_allSections')}</option>
                    {autoSource === 'chapters'
                      ? project.chapters.map((ch) => <option key={ch.id} value={ch.id}>{ch.title}</option>)
                      : scenes.map((sc) => <option key={sc} value={sc}>{sc}</option>)}
                  </select>
                </div>
                <div>
                  <label className="field-label">{t(lang, 'board_density')}</label>
                  <select className="select" value={autoDensity} onChange={(e) => setAutoDensity(e.target.value as StoryboardDensity)}>
                    <option value="compact">{t(lang, 'board_densityCompact')}</option>
                    <option value="standard">{t(lang, 'board_densityStandard')}</option>
                    <option value="detailed">{t(lang, 'board_densityDetailed')}</option>
                  </select>
                </div>
              </div>
              <div className="card" style={{ padding: '10px 12px', display: 'flex', gap: 12, alignItems: 'center' }}>
                {previewAutoPanels[0]?.image && (
                  <img
                    src={previewAutoPanels[0].image}
                    alt="preview"
                    style={{ width: 128, height: 72, objectFit: 'contain', borderRadius: 5, border: '1px solid var(--border)', background: '#0b0f18', flexShrink: 0 }}
                  />
                )}
                <div style={{ fontSize: 12.5, color: 'var(--text-muted)', lineHeight: 1.5 }}>
                  <div><strong>{new Set(previewAutoPanels.map((p) => p.section)).size}</strong> {t(lang, 'board_sections')} · <strong>{previewAutoPanels.length}</strong> shots</div>
                  {previewAutoPanels[0] && (
                    <div style={{ fontSize: 11.5, color: 'var(--text-dim)', marginTop: 2 }}>
                      #{previewAutoPanels[0].shotNumber} {previewAutoPanels[0].framing} · {previewAutoPanels[0].lens} · {previewAutoPanels[0].movement}
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setAutoOpen(false)}>{t(lang, 'action_cancel')}</button>
              <button className="btn" disabled={previewAutoPanels.length === 0} onClick={() => runAutoStoryboard(false)}>
                {t(lang, 'plot_templateAppend')}
              </button>
              <button className="btn btn-primary" disabled={previewAutoPanels.length === 0} onClick={() => runAutoStoryboard(true)}>
                {t(lang, 'plot_templateReplace')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
