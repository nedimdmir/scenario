import { useRef, useState } from 'react';
import {
  Image as ImageIcon,
  MapPin,
  Palette,
  Plus,
  RotateCcw,
  StickyNote,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { Language, MapPin as MapPinType, MoodItem, Project, WorldMap } from '../types/project';
import { t } from '../i18n';
import { pickImageFile } from '../utils/storage';
import { EntityHoverCard, useEntityHover } from './EntityHoverCard';

interface Props {
  project: Project;
  lang: Language;
  onChangeMaps: (maps: WorldMap[]) => void;
  onChangeMoodboard: (items: MoodItem[]) => void;
  onOpenSheet: (sheetId: string) => void;
}

export function WorldMapBoardView({
  project,
  lang,
  onChangeMaps,
  onChangeMoodboard,
  onOpenSheet,
}: Props) {
  const [tab, setTab] = useState<'map' | 'mood'>('map');
  const [activeMapId, setActiveMapId] = useState(project.worldMaps[0]?.id ?? '');
  const [pinMode, setPinMode] = useState(false);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [mapZoom, setMapZoom] = useState(1);
  const [mapPan, setMapPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const panDragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const pinDragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);
  const { hovered, showHover, scheduleClose, cancelClose, clearHover } = useEntityHover();

  const activeMap = project.worldMaps.find((m) => m.id === activeMapId) ?? project.worldMaps[0];
  const selectedPin = activeMap?.pins.find((p) => p.id === selectedPinId) ?? null;

  const updateMap = (id: string, patch: Partial<WorldMap>) => {
    onChangeMaps(project.worldMaps.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const addMap = () => {
    const nm: WorldMap = {
      id: `map_${Date.now().toString(36)}`,
      name: `${t(lang, 'map_tabMap')} ${project.worldMaps.length + 1}`,
      pins: [],
    };
    onChangeMaps([...project.worldMaps, nm]);
    setActiveMapId(nm.id);
    setMapZoom(1);
    setMapPan({ x: 0, y: 0 });
  };

  const uploadMapImage = async () => {
    if (!activeMap) return;
    const url = await pickImageFile(1600);
    if (url) updateMap(activeMap.id, { image: url });
  };

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !activeMap || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const xPct = Math.max(0, Math.min(100, Math.round(((e.clientX - rect.left) / rect.width) * 1000) / 10));
    const yPct = Math.max(0, Math.min(100, Math.round(((e.clientY - rect.top) / rect.height) * 1000) / 10));
    const pin: MapPinType = {
      id: `pin_${Date.now().toString(36)}`,
      xPct,
      yPct,
      label: `Pin ${activeMap.pins.length + 1}`,
      description: '',
      color: '#f5b44b',
    };
    updateMap(activeMap.id, { pins: [...activeMap.pins, pin] });
    setSelectedPinId(pin.id);
    setPinMode(false);
  };

  const handleMapWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    const nextZoom = Math.max(0.5, Math.min(3.5, +(mapZoom * factor).toFixed(3)));
    const ratio = nextZoom / mapZoom;
    setMapPan({
      x: Math.round(mx - (mx - mapPan.x) * ratio),
      y: Math.round(my - (my - mapPan.y) * ratio),
    });
    setMapZoom(nextZoom);
  };

  const handleViewportPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinMode || e.button !== 0) return;
    clearHover();
    panDragRef.current = { startX: e.clientX, startY: e.clientY, origX: mapPan.x, origY: mapPan.y };
    setIsPanning(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleViewportPointerMove = (e: React.PointerEvent<HTMLElement>) => {
    if (pinDragRef.current && canvasRef.current) {
      const pd = pinDragRef.current;
      const dx = e.clientX - pd.startX;
      const dy = e.clientY - pd.startY;
      if (!pd.moved && Math.hypot(dx, dy) > 4) pd.moved = true;
      if (pd.moved) {
        clearHover();
        const rect = canvasRef.current.getBoundingClientRect();
        const nx = Math.max(0, Math.min(100, Math.round((pd.origX + (dx / rect.width) * 100) * 10) / 10));
        const ny = Math.max(0, Math.min(100, Math.round((pd.origY + (dy / rect.height) * 100) * 10) / 10));
        updatePin(pd.id, { xPct: nx, yPct: ny });
      }
      return;
    }
    if (panDragRef.current) {
      const p = panDragRef.current;
      setMapPan({ x: Math.round(p.origX + (e.clientX - p.startX)), y: Math.round(p.origY + (e.clientY - p.startY)) });
    }
  };

  const handleViewportPointerUp = () => {
    panDragRef.current = null;
    setIsPanning(false);
    if (pinDragRef.current) {
      const pd = pinDragRef.current;
      pinDragRef.current = null;
      if (!pd.moved) setSelectedPinId(pd.id);
    }
  };

  const updatePin = (pinId: string, patch: Partial<MapPinType>) => {
    if (!activeMap) return;
    updateMap(activeMap.id, {
      pins: activeMap.pins.map((p) => (p.id === pinId ? { ...p, ...patch } : p)),
    });
  };

  const addMoodImage = async () => {
    const url = await pickImageFile(1024);
    if (!url) return;
    onChangeMoodboard([
      ...project.moodboard,
      { id: `mb_${Date.now().toString(36)}`, type: 'image', title: '', content: url },
    ]);
  };

  const replaceMoodImage = async (id: string) => {
    const url = await pickImageFile(1024);
    if (url) updateMood(id, { content: url });
  };

  const addMoodNote = () => {
    onChangeMoodboard([
      ...project.moodboard,
      { id: `mb_${Date.now().toString(36)}`, type: 'note', title: t(lang, 'map_moodNoteTitle'), content: '', color: '#1e293b' },
    ]);
  };

  const addMoodSwatch = () => {
    onChangeMoodboard([
      ...project.moodboard,
      { id: `mb_${Date.now().toString(36)}`, type: 'swatch', title: t(lang, 'map_moodSwatchLabel'), content: '#f5b44b', color: '#f5b44b' },
    ]);
  };

  const updateMood = (id: string, patch: Partial<MoodItem>) => {
    onChangeMoodboard(project.moodboard.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <button className={`btn btn-sm ${tab === 'map' ? 'btn-primary' : ''}`} onClick={() => setTab('map')}>
            <MapPin size={13} /> {t(lang, 'map_tabMap')}
          </button>
          <button className={`btn btn-sm ${tab === 'mood' ? 'btn-primary' : ''}`} onClick={() => setTab('mood')}>
            <Palette size={13} /> {t(lang, 'map_tabMood')}
          </button>
        </div>

        {tab === 'map' ? (
          <div className="toolbar-group">
            <select
              className="select select-compact"
              value={activeMap?.id || ''}
              onChange={(e) => { setActiveMapId(e.target.value); setSelectedPinId(null); setMapZoom(1); setMapPan({ x: 0, y: 0 }); }}
            >
              {project.worldMaps.map((m) => (<option key={m.id} value={m.id}>{m.name}</option>))}
            </select>
            <button className="btn btn-sm" onClick={addMap}><Plus size={12} /> {t(lang, 'map_addMap')}</button>
            <button className="btn btn-sm" onClick={uploadMapImage}><Upload size={12} /> {t(lang, 'map_uploadMap')}</button>
            {activeMap?.image && (
              <button className="btn btn-sm btn-danger" onClick={() => updateMap(activeMap.id, { image: undefined })} title={t(lang, 'action_clearImage')}>
                <X size={12} /> {t(lang, 'action_clearImage')}
              </button>
            )}
            <div className="toolbar-sep" />
            <button className="btn btn-sm btn-icon" title={t(lang, 'map_zoomOut')} onClick={() => setMapZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}><ZoomOut size={13} /></button>
            <span style={{ fontSize: 11.5, minWidth: 42, textAlign: 'center', color: 'var(--text-muted)' }}>{Math.round(mapZoom * 100)}%</span>
            <button className="btn btn-sm btn-icon" title={t(lang, 'map_zoomReset')} onClick={() => { setMapZoom(1); setMapPan({ x: 0, y: 0 }); }}><RotateCcw size={13} /></button>
            <button className="btn btn-sm btn-icon" title={t(lang, 'map_zoomIn')} onClick={() => setMapZoom((z) => Math.min(3.5, +(z + 0.25).toFixed(2)))}><ZoomIn size={13} /></button>
            <button className={`btn btn-sm ${pinMode ? 'btn-primary' : ''}`} onClick={() => setPinMode((v) => !v)}>
              <MapPin size={12} /> {pinMode ? t(lang, 'map_pinClickHint') : t(lang, 'map_addPin')}
            </button>
          </div>
        ) : (
          <div className="toolbar-group">
            <button className="btn btn-sm btn-primary" onClick={addMoodImage}><ImageIcon size={12} /> {t(lang, 'map_moodAddImage')}</button>
            <button className="btn btn-sm" onClick={addMoodNote}><StickyNote size={12} /> {t(lang, 'map_moodAddNote')}</button>
            <button className="btn btn-sm" onClick={addMoodSwatch}><Palette size={12} /> {t(lang, 'map_moodAddSwatch')}</button>
          </div>
        )}
      </div>

      {tab === 'map' && activeMap ? (
        <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input className="input" style={{ maxWidth: 280, fontWeight: 600 }} value={activeMap.name} onChange={(e) => updateMap(activeMap.id, { name: e.target.value })} />
            <span style={{ fontSize: 11.5, color: 'var(--text-dim)' }}>{t(lang, 'map_dragHint')}</span>
            {!activeMap.image && <span style={{ fontSize: 12, color: 'var(--text-dim)' }}>· {t(lang, 'map_noMapImage')}</span>}
          </div>

          <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
            <div
              ref={viewportRef}
              className="map-viewport"
              style={{ flex: '1 1 560px', cursor: pinMode ? 'crosshair' : isPanning ? 'grabbing' : 'grab' }}
              onWheel={handleMapWheel}
              onPointerDown={handleViewportPointerDown}
              onPointerMove={handleViewportPointerMove}
              onPointerUp={handleViewportPointerUp}
              onPointerCancel={handleViewportPointerUp}
            >
              <div
                ref={canvasRef}
                className="map-canvas"
                onClick={handleMapClick}
                style={{
                  width: '100%',
                  transform: `translate(${mapPan.x}px, ${mapPan.y}px) scale(${mapZoom})`,
                  transformOrigin: '0 0',
                  cursor: pinMode ? 'crosshair' : isPanning ? 'grabbing' : 'grab',
                  aspectRatio: activeMap.image ? undefined : '16 / 9',
                }}
              >
                {activeMap.image && (
                  <img src={activeMap.image} alt={activeMap.name} draggable={false} style={{ width: '100%', display: 'block', pointerEvents: 'none', objectFit: 'contain' }} />
                )}
                {activeMap.pins.map((pin) => {
                  const linkedSheet = pin.sheetId ? project.sheets.find((s) => s.id === pin.sheetId) : undefined;
                  return (
                    <button
                      key={pin.id}
                      type="button"
                      className="map-pin-btn"
                      title={pin.description || pin.label}
                      style={{ left: `${pin.xPct}%`, top: `${pin.yPct}%`, cursor: 'grab' }}
                      onClick={(e) => e.stopPropagation()}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        pinDragRef.current = {
                          id: pin.id,
                          startX: e.clientX,
                          startY: e.clientY,
                          origX: pin.xPct,
                          origY: pin.yPct,
                          moved: false,
                        };
                        e.currentTarget.setPointerCapture(e.pointerId);
                      }}
                      onPointerMove={(e) => {
                        if (pinDragRef.current?.id === pin.id) {
                          e.stopPropagation();
                          handleViewportPointerMove(e);
                        }
                      }}
                      onPointerUp={(e) => {
                        if (pinDragRef.current?.id === pin.id) {
                          e.stopPropagation();
                          handleViewportPointerUp();
                        }
                      }}
                      onMouseEnter={(e) => {
                        if (linkedSheet && !pinDragRef.current) showHover(linkedSheet, e.currentTarget.getBoundingClientRect());
                      }}
                      onMouseLeave={scheduleClose}
                    >
                      <span className="map-pin-tag" style={{ borderColor: selectedPinId === pin.id ? '#fff' : pin.color }}>
                        {pin.label}
                      </span>
                      <MapPin size={24} fill={pin.color} color="#0f1117" />
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedPin && (
              <div className="card" style={{ width: 290, display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>{t(lang, 'map_pinLabel')}</strong>
                  <div style={{ display: 'flex', gap: 4 }}>
                    <button className="btn btn-sm btn-danger" onClick={() => { updateMap(activeMap.id, { pins: activeMap.pins.filter((x) => x.id !== selectedPin.id) }); setSelectedPinId(null); }}>
                      <Trash2 size={12} />
                    </button>
                    <button className="btn btn-sm btn-ghost" onClick={() => setSelectedPinId(null)}><X size={13} /></button>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className="input" value={selectedPin.label} onChange={(e) => updatePin(selectedPin.id, { label: e.target.value })} />
                  <input type="color" value={selectedPin.color} onChange={(e) => updatePin(selectedPin.id, { color: e.target.value })} style={{ width: 34, height: 32, padding: 0, border: 'none', background: 'transparent' }} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'map_pinDesc')}</label>
                  <textarea className="textarea" rows={3} value={selectedPin.description} onChange={(e) => updatePin(selectedPin.id, { description: e.target.value })} />
                </div>
                <div>
                  <label className="field-label">{t(lang, 'map_pinSheet')}</label>
                  <select className="select" value={selectedPin.sheetId || ''} onChange={(e) => updatePin(selectedPin.id, { sheetId: e.target.value || undefined })}>
                    <option value="">{t(lang, 'action_none')}</option>
                    {project.sheets.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                  </select>
                </div>
                {selectedPin.sheetId && (
                  <button className="btn btn-primary btn-sm" onClick={() => onOpenSheet(selectedPin.sheetId!)}>
                    {t(lang, 'action_jumpToSheet')}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="scroll-area">
          <div className="mood-grid">
            {project.moodboard.map((item) => (
              <div key={item.id} className="card" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input className="input" style={{ padding: '4px 7px', fontSize: 12.5, fontWeight: 600 }} placeholder={t(lang, 'map_moodNoteTitle')} value={item.title} onChange={(e) => updateMood(item.id, { title: e.target.value })} />
                  {item.type === 'image' && (
                    <button className="btn btn-ghost btn-icon" title={t(lang, 'action_replaceImage')} onClick={() => replaceMoodImage(item.id)}>
                      <Upload size={13} />
                    </button>
                  )}
                  <button className="btn btn-ghost btn-icon btn-danger" onClick={() => onChangeMoodboard(project.moodboard.filter((x) => x.id !== item.id))}>
                    <X size={13} />
                  </button>
                </div>
                {item.type === 'image' && (
                  <img src={item.content} alt={item.title} style={{ width: '100%', height: 190, objectFit: 'contain', background: 'rgba(0,0,0,0.16)', borderRadius: 6 }} />
                )}
                {item.type === 'swatch' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ height: 110, borderRadius: 6, background: item.content, border: '1px solid var(--border)' }} />
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                      <input type="color" value={item.content} onChange={(e) => updateMood(item.id, { content: e.target.value, color: e.target.value })} style={{ width: 32, height: 28, padding: 0, border: 'none', background: 'transparent' }} />
                      <input className="input" style={{ padding: '4px 7px', fontFamily: 'monospace', fontSize: 12 }} value={item.content} onChange={(e) => updateMood(item.id, { content: e.target.value, color: e.target.value })} />
                    </div>
                  </div>
                )}
                {item.type === 'note' && (
                  <textarea className="textarea" rows={5} placeholder={t(lang, 'map_moodNotePlaceholder')} value={item.content} onChange={(e) => updateMood(item.id, { content: e.target.value })} />
                )}
              </div>
            ))}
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
