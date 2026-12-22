import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Copy,
  FileDown,
  LayoutGrid,
  List,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { AspectRatio, Language, Project, StoryboardPanel } from '../types/project';
import { t } from '../i18n';
import { pickImageFile } from '../utils/storage';
import { SketchModal } from './SketchModal';

interface Props {
  project: Project;
  lang: Language;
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
  onChangeStoryboard,
  onChangeAspect,
  onSyncFromScript,
  onExportPdf,
  onExportCsv,
}: Props) {
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [sketchPanelId, setSketchPanelId] = useState<string | null>(null);
  const [animaticOpen, setAnimaticOpen] = useState(false);
  const [animaticIdx, setAnimaticIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  const scenes = useMemo(
    () => project.script.filter((b) => b.type === 'scene').map((b) => b.text.trim()).filter(Boolean),
    [project.script]
  );

  const totalSec = project.storyboard.reduce((sum, p) => sum + (Number(p.durationSec) || 0), 0);

  const addPanel = () => {
    const nextNum = `${project.storyboard.length + 1}A`;
    const p: StoryboardPanel = {
      id: `pan_${Date.now().toString(36)}`,
      shotNumber: nextNum,
      sceneRef: scenes[0] || '',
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

  const movePanel = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= project.storyboard.length) return;
    const next = [...project.storyboard];
    [next[idx], next[target]] = [next[target], next[idx]];
    onChangeStoryboard(next);
  };

  const duplicatePanel = (p: StoryboardPanel, idx: number) => {
    const copy: StoryboardPanel = {
      ...p,
      id: `pan_${Date.now().toString(36)}`,
      shotNumber: `${p.shotNumber}-B`,
    };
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

  // Animatic timer loop
  useEffect(() => {
    if (!animaticOpen || !playing || project.storyboard.length === 0) return;
    const current = project.storyboard[animaticIdx];
    const ms = Math.max(800, (Number(current?.durationSec) || 3) * 1000);
    const timer = window.setTimeout(() => {
      setAnimaticIdx((prev) => {
        if (prev + 1 >= project.storyboard.length) {
          setPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearTimeout(timer);
  }, [animaticOpen, playing, animaticIdx, project.storyboard]);

  const sketchPanel = project.storyboard.find((p) => p.id === sketchPanelId);
  const animaticPanel = project.storyboard[animaticIdx];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'board_title')}</h2>
          <span className="badge">
            {project.storyboard.length} shots · {totalSec} {t(lang, 'dash_sec')}
          </span>
        </div>
        <div className="toolbar-group">
          <select
            className="select select-compact"
            value={project.storyboardAspect}
            onChange={(e) => onChangeAspect(e.target.value as AspectRatio)}
            title={t(lang, 'board_aspect')}
          >
            <option value="16:9">16:9</option>
            <option value="2.39:1">2.39:1</option>
            <option value="4:3">4:3</option>
            <option value="9:16">9:16</option>
          </select>
          <button
            className={`btn btn-sm ${viewMode === 'cards' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('cards')}
          >
            <LayoutGrid size={13} /> {t(lang, 'board_viewCards')}
          </button>
          <button
            className={`btn btn-sm ${viewMode === 'table' ? 'btn-primary' : ''}`}
            onClick={() => setViewMode('table')}
          >
            <List size={13} /> {t(lang, 'board_viewTable')}
          </button>
          <button className="btn btn-sm" onClick={onSyncFromScript}>
            <RefreshCw size={13} /> {t(lang, 'script_syncBoard')}
          </button>
          <button
            className="btn btn-sm"
            disabled={project.storyboard.length === 0}
            onClick={() => {
              setAnimaticIdx(0);
              setPlaying(true);
              setAnimaticOpen(true);
            }}
          >
            <Play size={13} /> {t(lang, 'board_playAnimatic')}
          </button>
          <button className="btn btn-sm" onClick={onExportCsv}>
            <FileDown size={13} /> CSV
          </button>
          <button className="btn btn-sm" onClick={onExportPdf}>
            <FileDown size={13} /> PDF
          </button>
          <button className="btn btn-sm btn-primary" onClick={addPanel}>
            <Plus size={13} /> {t(lang, 'board_addShot')}
          </button>
        </div>
      </div>

      <div className="scroll-area">
        {project.storyboard.length === 0 ? (
          <div className="card" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
            {t(lang, 'board_empty')}
          </div>
        ) : viewMode === 'cards' ? (
          <div className="board-grid">
            {project.storyboard.map((p, idx) => (
              <div key={p.id} className="board-card">
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input
                    className="input"
                    style={{ width: 62, fontWeight: 700, color: 'var(--accent)', padding: '4px 6px' }}
                    value={p.shotNumber}
                    onChange={(e) => updatePanel(p.id, { shotNumber: e.target.value })}
                  />
                  <input
                    className="input"
                    style={{ padding: '4px 8px' }}
                    value={p.title}
                    placeholder={t(lang, 'board_panelTitle')}
                    onChange={(e) => updatePanel(p.id, { title: e.target.value })}
                  />
                </div>

                <div
                  className="board-frame"
                  style={{ aspectRatio: cssAspect(project.storyboardAspect), cursor: 'pointer' }}
                  onClick={() => setSketchPanelId(p.id)}
                >
                  {p.image ? (
                    <img src={p.image} alt={p.title} />
                  ) : (
                    <div className="board-frame-empty">
                      <Pencil size={20} />
                      <span>{t(lang, 'board_noImage')}</span>
                    </div>
                  )}
                </div>

                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <button className="btn btn-sm" onClick={() => setSketchPanelId(p.id)}>
                    <Pencil size={12} /> {t(lang, 'board_draw')}
                  </button>
                  <button className="btn btn-sm" onClick={() => uploadImage(p.id)}>
                    <Upload size={12} />
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => movePanel(idx, -1)} disabled={idx === 0}>
                    <ArrowLeft size={12} />
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => movePanel(idx, 1)} disabled={idx === project.storyboard.length - 1}>
                    <ArrowRight size={12} />
                  </button>
                  <button className="btn btn-sm btn-ghost" onClick={() => duplicatePanel(p, idx)}>
                    <Copy size={12} />
                  </button>
                  <button className="btn btn-sm btn-ghost btn-danger" style={{ marginLeft: 'auto' }} onClick={() => deletePanel(p.id)}>
                    <Trash2 size={12} />
                  </button>
                </div>

                <div>
                  <select
                    className="select"
                    style={{ fontSize: 11.5, padding: '4px 6px' }}
                    value={p.sceneRef}
                    onChange={(e) => updatePanel(p.id, { sceneRef: e.target.value })}
                  >
                    <option value="">{t(lang, 'board_sceneRef')}: —</option>
                    {scenes.map((sc) => (
                      <option key={sc} value={sc}>{sc}</option>
                    ))}
                  </select>
                </div>

                <div className="board-meta-grid">
                  <select
                    className="select"
                    style={{ fontSize: 11.5, padding: '4px 6px' }}
                    value={p.framing}
                    onChange={(e) => updatePanel(p.id, { framing: e.target.value })}
                  >
                    {FRAMINGS.map((f) => (
                      <option key={f} value={f}>{t(lang, `shot_framing_${f}` as const)}</option>
                    ))}
                  </select>
                  <select
                    className="select"
                    style={{ fontSize: 11.5, padding: '4px 6px' }}
                    value={p.angle}
                    onChange={(e) => updatePanel(p.id, { angle: e.target.value })}
                  >
                    {ANGLES.map((a) => (
                      <option key={a} value={a}>{t(lang, `shot_angle_${a}` as const)}</option>
                    ))}
                  </select>
                  <select
                    className="select"
                    style={{ fontSize: 11.5, padding: '4px 6px' }}
                    value={p.movement}
                    onChange={(e) => updatePanel(p.id, { movement: e.target.value })}
                  >
                    {MOVES.map((m) => (
                      <option key={m} value={m}>{t(lang, `shot_move_${m}` as const)}</option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <select
                      className="select"
                      style={{ fontSize: 11.5, padding: '4px 4px', flex: 1 }}
                      value={p.lens}
                      onChange={(e) => updatePanel(p.id, { lens: e.target.value })}
                    >
                      {LENSES.map((l) => (
                        <option key={l} value={l}>{l}</option>
                      ))}
                    </select>
                    <input
                      className="input"
                      type="number"
                      min={0.5}
                      step={0.5}
                      style={{ width: 52, fontSize: 11.5, padding: '4px 5px' }}
                      value={p.durationSec}
                      title={t(lang, 'board_duration')}
                      onChange={(e) => updatePanel(p.id, { durationSec: Math.max(0.5, Number(e.target.value) || 1) })}
                    />
                  </div>
                </div>

                <textarea
                  className="textarea"
                  rows={2}
                  style={{ fontSize: 12, padding: '5px 8px' }}
                  placeholder={t(lang, 'board_action')}
                  value={p.action}
                  onChange={(e) => updatePanel(p.id, { action: e.target.value })}
                />
                <input
                  className="input"
                  style={{ fontSize: 11.5, padding: '4px 8px' }}
                  placeholder={t(lang, 'board_audio')}
                  value={p.audio}
                  onChange={(e) => updatePanel(p.id, { audio: e.target.value })}
                />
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
                  <th>{t(lang, 'board_sceneRef')}</th>
                  <th>{t(lang, 'board_framing')}</th>
                  <th>{t(lang, 'board_angle')}</th>
                  <th>{t(lang, 'board_movement')}</th>
                  <th>{t(lang, 'board_lens')}</th>
                  <th>{t(lang, 'board_duration')}</th>
                  <th>{t(lang, 'board_action')}</th>
                  <th>{t(lang, 'board_audio')}</th>
                </tr>
              </thead>
              <tbody>
                {project.storyboard.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <button
                        onClick={() => setSketchPanelId(p.id)}
                        style={{ padding: 0, border: 'none', background: 'transparent' }}
                      >
                        {p.image ? (
                          <img src={p.image} alt={p.title} className="shot-thumb" />
                        ) : (
                          <div className="shot-thumb" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-dim)', fontSize: 10 }}>
                            <Pencil size={13} />
                          </div>
                        )}
                      </button>
                    </td>
                    <td><strong>{p.shotNumber}</strong><div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{p.title}</div></td>
                    <td style={{ fontSize: 11.5 }}>{p.sceneRef || '—'}</td>
                    <td>{p.framing}</td>
                    <td>{p.angle}</td>
                    <td>{p.movement}</td>
                    <td>{p.lens}</td>
                    <td>{p.durationSec}s</td>
                    <td style={{ maxWidth: 240, fontSize: 12 }}>{p.action}</td>
                    <td style={{ maxWidth: 180, fontSize: 12, color: 'var(--text-muted)' }}>{p.audio}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {sketchPanel && (
        <SketchModal
          lang={lang}
          title={`#${sketchPanel.shotNumber} ${sketchPanel.title}`}
          aspectRatio={project.storyboardAspect}
          initialImage={sketchPanel.image}
          prevImage={project.storyboard[Math.max(0, project.storyboard.findIndex((x) => x.id === sketchPanel.id) - 1)]?.id !== sketchPanel.id
            ? project.storyboard[project.storyboard.findIndex((x) => x.id === sketchPanel.id) - 1]?.image
            : undefined}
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
              <strong>
                {t(lang, 'animatic_title')} — {t(lang, 'animatic_shotOf')} {animaticIdx + 1} / {project.storyboard.length}
              </strong>
              <button className="btn btn-ghost btn-icon" onClick={() => { setPlaying(false); setAnimaticOpen(false); }}>
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ background: '#07090d', display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
              <div
                style={{
                  width: '100%',
                  maxHeight: '58vh',
                  aspectRatio: cssAspect(project.storyboardAspect),
                  background: '#111520',
                  borderRadius: 8,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #283044',
                }}
              >
                {animaticPanel.image ? (
                  <img src={animaticPanel.image} alt={animaticPanel.title} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                ) : (
                  <span style={{ color: '#64748b' }}>{animaticPanel.title}</span>
                )}
              </div>
              <div style={{ textAlign: 'center', maxWidth: 720 }}>
                <div style={{ color: 'var(--accent)', fontWeight: 700 }}>
                  #{animaticPanel.shotNumber} — {animaticPanel.title} ({animaticPanel.framing} / {animaticPanel.movement} / {animaticPanel.durationSec}s)
                </div>
                <div style={{ color: '#e2e8f0', marginTop: 4 }}>{animaticPanel.action}</div>
                {animaticPanel.audio && (
                  <div style={{ color: '#94a3b8', fontStyle: 'italic', marginTop: 4 }}>{animaticPanel.audio}</div>
                )}
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(0, project.storyboard.length - 1)}
                value={animaticIdx}
                onChange={(e) => setAnimaticIdx(Number(e.target.value))}
                style={{ width: '100%' }}
              />
            </div>
            <div className="modal-footer" style={{ justifyContent: 'center' }}>
              <button className="btn" onClick={() => setAnimaticIdx((i) => Math.max(0, i - 1))}>
                <SkipBack size={15} /> {t(lang, 'animatic_prev')}
              </button>
              <button className="btn btn-primary" onClick={() => setPlaying((v) => !v)}>
                {playing ? <Pause size={15} /> : <Play size={15} />}
                {playing ? t(lang, 'animatic_pause') : t(lang, 'animatic_play')}
              </button>
              <button className="btn" onClick={() => setAnimaticIdx((i) => Math.min(project.storyboard.length - 1, i + 1))}>
                {t(lang, 'animatic_next')} <SkipForward size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
