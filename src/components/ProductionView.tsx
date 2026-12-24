import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Download,
  FileDown,
  GripVertical,
  Lightbulb,
  Map as MapIcon,
  Minus,
  Package,
  Plus,
  RefreshCw,
  RotateCw,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type {
  BreakdownDept,
  FloorItemKind,
  FloorPlan,
  FloorPlanItem,
  Language,
  Project,
  SceneBreakdown,
  ShootStrip,
} from '../types/project';
import { t } from '../i18n';
import { findEntitiesInText, stripHtml } from '../utils/entityTracker';

interface Props {
  project: Project;
  lang: Language;
  onChangeSchedule: (strips: ShootStrip[]) => void;
  onChangeFloorPlans: (plans: FloorPlan[]) => void;
  onChangeBreakdowns: (breakdowns: SceneBreakdown[]) => void;
  onExportSchedulePdf: () => void;
  onExportScheduleCsv: () => void;
  onExportFloorPlanSvg: (plan: FloorPlan) => void;
}

const DEPTS: BreakdownDept[] = [
  'cast', 'props', 'wardrobe', 'makeup', 'location', 'sound', 'vfx', 'equipment',
];

const DEPT_COLORS: Record<BreakdownDept, string> = {
  cast: '#dfa03f',
  props: '#38bdf8',
  wardrobe: '#a855f7',
  makeup: '#ec4899',
  location: '#10b981',
  sound: '#f97316',
  vfx: '#6366f1',
  equipment: '#94a3b8',
};

function stripColor(intExt: ShootStrip['intExt'], tod: ShootStrip['timeOfDay']): string {
  if (intExt === 'EXT' && tod === 'NIGHT') return 'rgba(16, 185, 129, 0.14)';
  if (intExt === 'EXT') return 'rgba(223, 160, 63, 0.14)';
  if (tod === 'NIGHT') return 'rgba(56, 189, 248, 0.14)';
  return 'var(--bg-panel)';
}

function stripBorder(intExt: ShootStrip['intExt'], tod: ShootStrip['timeOfDay']): string {
  if (intExt === 'EXT' && tod === 'NIGHT') return '#10b981';
  if (intExt === 'EXT') return '#dfa03f';
  if (tod === 'NIGHT') return '#38bdf8';
  return '#94a3b8';
}

function parseIntExt(heading: string): ShootStrip['intExt'] {
  const u = heading.toLocaleUpperCase('tr-TR');
  if (/^(INT\/EXT|İÇ\/DIŞ|I\/E)/.test(u)) return 'INT/EXT';
  if (/^(EXT\.|DIŞ\.|AUSSEN)/.test(u)) return 'EXT';
  return 'INT';
}

function parseTimeOfDay(heading: string): ShootStrip['timeOfDay'] {
  const u = heading.toLocaleUpperCase('tr-TR');
  if (/(NIGHT|GECE|NACHT|NOCHE|NUIT)/.test(u)) return 'NIGHT';
  if (/(DAWN|ŞAFAK|MORGENGRAUEN|AMANECER|AUBE)/.test(u)) return 'DAWN';
  if (/(DUSK|AKŞAM|GÜN BATIM|ABEND|ATARDECER|CRÉPUSCULE)/.test(u)) return 'DUSK';
  return 'DAY';
}

function emptyDepartments(): Record<BreakdownDept, string[]> {
  return { cast: [], props: [], wardrobe: [], makeup: [], location: [], sound: [], vfx: [], equipment: [] };
}

export function ProductionView({
  project,
  lang,
  onChangeSchedule,
  onChangeFloorPlans,
  onChangeBreakdowns,
  onExportSchedulePdf,
  onExportScheduleCsv,
  onExportFloorPlanSvg,
}: Props) {
  const [tab, setTab] = useState<'stripboard' | 'floorplan' | 'breakdown'>('stripboard');

  const schedule = project.shootingSchedule ?? [];
  const floorPlans = project.floorPlans ?? [];
  const breakdowns = project.sceneBreakdowns ?? [];

  // Stripboard state
  const [dragStripId, setDragStripId] = useState<string | null>(null);
  const [dropDay, setDropDay] = useState<number | null>(null);
  const [extraDays, setExtraDays] = useState<number[]>([]);

  // Floor plan state
  const [activePlanId, setActivePlanId] = useState<string>(floorPlans[0]?.id ?? '');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const itemDragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  // Breakdown state
  const [activeBdId, setActiveBdId] = useState<string>(breakdowns[0]?.id ?? '');
  const [tagDrafts, setTagDrafts] = useState<Record<string, string>>({});

  const activePlan = floorPlans.find((p) => p.id === activePlanId) ?? floorPlans[0] ?? null;
  const selectedItem = activePlan?.items.find((i) => i.id === selectedItemId) ?? null;
  const activeBd = breakdowns.find((b) => b.id === activeBdId) ?? breakdowns[0] ?? null;

  useEffect(() => {
    if (tab !== 'floorplan' || !selectedItemId || !activePlan) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      e.preventDefault();
      updatePlan(activePlan.id, { items: activePlan.items.filter((i) => i.id !== selectedItemId) });
      setSelectedItemId(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // ---- Stripboard helpers ----
  const allDays = useMemo(() => {
    const s = new Set<number>([1, ...extraDays]);
    for (const st of schedule) s.add(st.shootDay || 1);
    return Array.from(s).sort((a, b) => a - b);
  }, [schedule, extraDays]);

  const syncStripsFromScript = () => {
    const existing = new Set(schedule.map((s) => s.sceneHeading.trim().toUpperCase()));
    const added: ShootStrip[] = [];
    let sceneNum = 0;
    let curHeading = '';
    let curText = '';
    const flush = () => {
      if (!curHeading || existing.has(curHeading.trim().toUpperCase())) return;
      const entities = findEntitiesInText(project.sheets, `${curHeading} ${curText}`);
      const cast = entities.filter((e) => e.category === 'character').map((e) => e.name);
      const loc = entities.find((e) => e.category === 'location')?.name || curHeading;
      const words = curText.trim() ? curText.trim().split(/\s+/).length : 20;
      added.push({
        id: `str_${Date.now().toString(36)}_${sceneNum}`,
        shootDay: Math.max(1, Math.ceil(sceneNum / 4)),
        order: sceneNum,
        sceneNumber: String(sceneNum),
        sceneHeading: curHeading,
        intExt: parseIntExt(curHeading),
        timeOfDay: parseTimeOfDay(curHeading),
        location: loc,
        cast,
        estMinutes: Math.max(20, Math.min(180, Math.round(words * 0.45) + 25)),
        status: 'planned',
        equipment: '',
        notes: '',
      });
    };
    for (const b of project.script) {
      if (b.type === 'scene') {
        flush();
        sceneNum += 1;
        curHeading = b.text.trim() || `SCENE ${sceneNum}`;
        curText = '';
      } else {
        curText += ` ${b.text}`;
      }
    }
    flush();
    if (added.length > 0) onChangeSchedule([...schedule, ...added]);
  };

  const syncStripsFromChapters = () => {
    const existing = new Set(schedule.map((s) => s.sceneHeading.trim().toUpperCase()));
    const added: ShootStrip[] = [];
    project.chapters.forEach((ch, idx) => {
      const heading = (ch.title || `Bölüm ${idx + 1}`).trim();
      if (existing.has(heading.toUpperCase())) return;
      const plain = stripHtml(ch.content || '');
      const entities = findEntitiesInText(project.sheets, `${heading} ${plain}`);
      const cast = entities.filter((e) => e.category === 'character').map((e) => e.name);
      const loc = ch.locationId ? project.sheets.find((s) => s.id === ch.locationId)?.name || heading : heading;
      added.push({
        id: `str_ch_${Date.now().toString(36)}_${idx}`,
        shootDay: Math.max(1, Math.ceil((idx + 1) / 3)),
        order: schedule.length + added.length + 1,
        sceneNumber: `${idx + 1}`,
        sceneHeading: heading,
        intExt: parseIntExt(heading),
        timeOfDay: parseTimeOfDay(`${heading} ${plain.slice(0, 120)}`),
        location: loc,
        cast,
        estMinutes: 60,
        status: 'planned',
        equipment: '',
        notes: ch.synopsis || '',
      });
    });
    if (added.length > 0) onChangeSchedule([...schedule, ...added]);
  };

  const addStrip = (day: number) => {
    const st: ShootStrip = {
      id: `str_${Date.now().toString(36)}`,
      shootDay: day,
      order: schedule.filter((x) => x.shootDay === day).length + 1,
      sceneNumber: String(schedule.length + 1),
      sceneHeading: `${lang === 'tr' ? 'SAHNE' : 'SCENE'} ${schedule.length + 1}`,
      intExt: 'INT',
      timeOfDay: 'DAY',
      location: '',
      cast: [],
      estMinutes: 45,
      status: 'planned',
      equipment: '',
      notes: '',
    };
    onChangeSchedule([...schedule, st]);
  };

  const updateStrip = (id: string, patch: Partial<ShootStrip>) => {
    onChangeSchedule(schedule.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const moveStripToDay = (stripId: string, day: number) => {
    const maxOrder = Math.max(0, ...schedule.filter((s) => s.shootDay === day).map((s) => s.order));
    updateStrip(stripId, { shootDay: day, order: maxOrder + 1 });
  };

  // ---- Floor plan helpers ----
  const updatePlan = (id: string, patch: Partial<FloorPlan>) => {
    onChangeFloorPlans(floorPlans.map((p) => (p.id === id ? { ...p, ...patch } : p)));
  };

  const addFloorPlan = () => {
    const firstScene = project.script.find((b) => b.type === 'scene')?.text.trim() || '';
    const np: FloorPlan = {
      id: `fp_${Date.now().toString(36)}`,
      name: `${lang === 'tr' ? 'Plan' : 'Plan'} ${floorPlans.length + 1}`,
      sceneRef: firstScene,
      items: [],
    };
    onChangeFloorPlans([...floorPlans, np]);
    setActivePlanId(np.id);
    setSelectedItemId(null);
  };

  const addFloorItem = (kind: FloorItemKind) => {
    if (!activePlan) return;
    const defaults: Record<FloorItemKind, Partial<FloorPlanItem>> = {
      camera: { label: 'CAM A', color: '#dfa03f', lens: '35mm', x: 450, y: 420, rotation: -90 },
      actor: { label: lang === 'tr' ? 'Oyuncu' : 'Actor', color: '#38bdf8', x: 450, y: 240, rotation: 90 },
      light: { label: 'KEY', color: '#fde047', x: 260, y: 220, rotation: 15 },
      prop: { label: lang === 'tr' ? 'Masa' : 'Table', color: '#10b981', width: 96, height: 52, x: 450, y: 290, rotation: 0 },
      wall: { label: 'Wall', color: '#64748b', width: 220, height: 14, x: 450, y: 120, rotation: 0 },
      arrow: { label: '180°', color: '#f87171', width: 130, x: 450, y: 340, rotation: 0 },
    };
    const item: FloorPlanItem = {
      id: `fi_${Date.now().toString(36)}`,
      kind,
      label: defaults[kind].label || kind,
      x: defaults[kind].x ?? 450,
      y: defaults[kind].y ?? 280,
      rotation: defaults[kind].rotation ?? 0,
      color: defaults[kind].color || '#dfa03f',
      lens: defaults[kind].lens,
      width: defaults[kind].width,
      height: defaults[kind].height,
    };
    updatePlan(activePlan.id, { items: [...activePlan.items, item] });
    setSelectedItemId(item.id);
  };

  const updateFloorItem = (itemId: string, patch: Partial<FloorPlanItem>) => {
    if (!activePlan) return;
    updatePlan(activePlan.id, {
      items: activePlan.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
    });
  };

  const toSvgCoords = (clientX: number, clientY: number) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return { x: 450, y: 280 };
    return {
      x: Math.round(((clientX - rect.left) / rect.width) * 900),
      y: Math.round(((clientY - rect.top) / rect.height) * 560),
    };
  };

  // ---- Breakdown helpers ----
  const syncBreakdownsFromScript = () => {
    const existing = new Set(breakdowns.map((b) => b.sceneHeading.trim().toUpperCase()));
    const added: SceneBreakdown[] = [];
    let curHeading = '';
    let curText = '';
    const flush = () => {
      if (!curHeading || existing.has(curHeading.trim().toUpperCase())) return;
      const entities = findEntitiesInText(project.sheets, `${curHeading} ${curText}`);
      const deps = emptyDepartments();
      deps.cast = entities.filter((e) => e.category === 'character').map((e) => e.name);
      deps.props = entities.filter((e) => e.category === 'item').map((e) => e.name);
      deps.location = entities.filter((e) => e.category === 'location').map((e) => e.name);
      added.push({
        id: `bd_${Date.now().toString(36)}_${added.length}`,
        sceneHeading: curHeading,
        departments: deps,
        notes: '',
      });
    };
    for (const b of project.script) {
      if (b.type === 'scene') {
        flush();
        curHeading = b.text.trim();
        curText = '';
      } else {
        curText += ` ${b.text}`;
      }
    }
    flush();
    if (added.length > 0) {
      onChangeBreakdowns([...breakdowns, ...added]);
      if (!activeBdId) setActiveBdId(added[0].id);
    }
  };

  const addBreakdown = () => {
    const nb: SceneBreakdown = {
      id: `bd_${Date.now().toString(36)}`,
      sceneHeading: `${lang === 'tr' ? 'SAHNE' : 'SCENE'} ${breakdowns.length + 1}`,
      departments: emptyDepartments(),
      notes: '',
    };
    onChangeBreakdowns([...breakdowns, nb]);
    setActiveBdId(nb.id);
  };

  const updateBreakdown = (id: string, patch: Partial<SceneBreakdown>) => {
    onChangeBreakdowns(breakdowns.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const autoTagBreakdown = (bd: SceneBreakdown) => {
    let text = bd.sceneHeading;
    let inside = false;
    for (const b of project.script) {
      if (b.type === 'scene') {
        inside = b.text.trim().toUpperCase() === bd.sceneHeading.trim().toUpperCase();
      } else if (inside) {
        text += ` ${b.text}`;
      }
    }
    const entities = findEntitiesInText(project.sheets, text);
    const deps = { ...bd.departments };
    const merge = (arr: string[], names: string[]) => Array.from(new Set([...arr, ...names]));
    deps.cast = merge(deps.cast, entities.filter((e) => e.category === 'character').map((e) => e.name));
    deps.props = merge(deps.props, entities.filter((e) => e.category === 'item').map((e) => e.name));
    deps.location = merge(deps.location, entities.filter((e) => e.category === 'location').map((e) => e.name));
    updateBreakdown(bd.id, { departments: deps });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'nav_production')}</h2>
          <button className={`btn btn-sm ${tab === 'stripboard' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('stripboard')}>
            <CalendarDays size={13} /> {t(lang, 'prod_stripboard')}
          </button>
          <button className={`btn btn-sm ${tab === 'floorplan' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('floorplan')}>
            <MapIcon size={13} /> {t(lang, 'prod_floorplan')}
          </button>
          <button className={`btn btn-sm ${tab === 'breakdown' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setTab('breakdown')}>
            <ClipboardList size={13} /> {t(lang, 'prod_breakdown')}
          </button>
        </div>
        {tab === 'stripboard' && (
          <div className="toolbar-group">
            <button className="btn btn-sm" onClick={syncStripsFromScript}><RefreshCw size={12} /> {t(lang, 'prod_syncScript')}</button>
            <button className="btn btn-sm" onClick={syncStripsFromChapters}>{t(lang, 'prod_syncChapters')}</button>
            <button className="btn btn-sm" onClick={() => setExtraDays((d) => [...d, Math.max(0, ...allDays) + 1])}>{t(lang, 'prod_addDay')}</button>
            <button className="btn btn-sm" onClick={onExportScheduleCsv}><FileDown size={12} /> CSV</button>
            <button className="btn btn-sm btn-primary" onClick={onExportSchedulePdf}><Download size={12} /> {t(lang, 'prod_exportCallSheet')}</button>
          </div>
        )}
        {tab === 'floorplan' && (
          <div className="toolbar-group">
            {activePlan && (
              <button className="btn btn-sm" onClick={() => onExportFloorPlanSvg(activePlan)}>
                <FileDown size={12} /> SVG
              </button>
            )}
            <button className="btn btn-sm btn-primary" onClick={addFloorPlan}><Plus size={12} /> {t(lang, 'prod_floorplan')}</button>
          </div>
        )}
        {tab === 'breakdown' && (
          <div className="toolbar-group">
            <button className="btn btn-sm" onClick={syncBreakdownsFromScript}><RefreshCw size={12} /> {t(lang, 'prod_syncScript')}</button>
            <button className="btn btn-sm btn-primary" onClick={addBreakdown}><Plus size={12} /> {t(lang, 'action_add')}</button>
          </div>
        )}
      </div>

      {/* STRIPBOARD TAB */}
      {tab === 'stripboard' && (
        <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {allDays.map((day) => {
            const items = schedule.filter((s) => s.shootDay === day).sort((a, b) => a.order - b.order);
            const totalMin = items.reduce((sum, x) => sum + (Number(x.estMinutes) || 0), 0);
            const doneCount = items.filter((x) => x.status === 'shot').length;
            return (
              <div
                key={day}
                className={`card ${dropDay === day ? 'drop-over' : ''}`}
                style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 8, borderColor: dropDay === day ? 'var(--accent)' : undefined }}
                onDragOver={(e) => { if (dragStripId) { e.preventDefault(); setDropDay(day); } }}
                onDragLeave={(e) => { if (e.currentTarget === e.target) setDropDay(null); }}
                onDrop={(e) => { e.preventDefault(); if (dragStripId) moveStripToDay(dragStripId, day); setDragStripId(null); setDropDay(null); }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <strong style={{ fontSize: 14 }}>{t(lang, 'prod_day')} {day}</strong>
                    <span className="badge">{items.length} scenes</span>
                    <span className="badge">{(totalMin / 60).toFixed(1)}h ({totalMin}m)</span>
                    <span className="badge" style={{ color: doneCount === items.length && items.length > 0 ? 'var(--success)' : undefined }}>
                      <CheckCircle2 size={11} /> {doneCount}/{items.length}
                    </span>
                  </div>
                  <button className="btn btn-sm" onClick={() => addStrip(day)}>{t(lang, 'prod_addStrip')}</button>
                </div>

                {items.length === 0 ? (
                  <div style={{ padding: 16, textAlign: 'center', color: 'var(--text-dim)', fontSize: 12.5, border: '1px dashed var(--border-strong)', borderRadius: 6 }}>
                    —
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {items.map((st) => (
                      <div
                        key={st.id}
                        draggable
                        onDragStart={(e) => {
                          const tag = (e.target as HTMLElement | null)?.tagName;
                          if (tag === 'INPUT' || tag === 'SELECT' || tag === 'BUTTON') { e.preventDefault(); return; }
                          setDragStripId(st.id);
                        }}
                        onDragEnd={() => { setDragStripId(null); setDropDay(null); }}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '20px 52px 84px 86px 1.4fr 1fr 78px 110px auto',
                          gap: 8,
                          alignItems: 'center',
                          padding: '8px 10px',
                          borderRadius: 6,
                          border: '1px solid var(--border)',
                          borderLeft: `4px solid ${stripBorder(st.intExt, st.timeOfDay)}`,
                          background: stripColor(st.intExt, st.timeOfDay),
                          opacity: st.status === 'omitted' ? 0.5 : 1,
                          cursor: 'grab',
                        }}
                      >
                        <GripVertical size={13} color="var(--text-dim)" />
                        <input className="input" style={{ padding: '4px 6px', fontWeight: 700, fontSize: 12 }} value={st.sceneNumber} onChange={(e) => updateStrip(st.id, { sceneNumber: e.target.value })} />
                        <select className="select" style={{ padding: '4px 5px', fontSize: 11.5 }} value={st.intExt} onChange={(e) => updateStrip(st.id, { intExt: e.target.value as ShootStrip['intExt'] })}>
                          <option value="INT">INT</option>
                          <option value="EXT">EXT</option>
                          <option value="INT/EXT">INT/EXT</option>
                        </select>
                        <select className="select" style={{ padding: '4px 5px', fontSize: 11.5 }} value={st.timeOfDay} onChange={(e) => updateStrip(st.id, { timeOfDay: e.target.value as ShootStrip['timeOfDay'] })}>
                          <option value="DAY">DAY</option>
                          <option value="NIGHT">NIGHT</option>
                          <option value="DAWN">DAWN</option>
                          <option value="DUSK">DUSK</option>
                        </select>
                        <input className="input" style={{ padding: '4px 7px', fontWeight: 600, fontSize: 12 }} value={st.sceneHeading} onChange={(e) => updateStrip(st.id, { sceneHeading: e.target.value })} />
                        <input className="input" style={{ padding: '4px 7px', fontSize: 12 }} placeholder={t(lang, 'dept_location')} value={st.location} onChange={(e) => updateStrip(st.id, { location: e.target.value })} />
                        <input className="input" type="number" min={5} step={5} title={t(lang, 'prod_estMin')} style={{ padding: '4px 6px', fontSize: 12 }} value={st.estMinutes} onChange={(e) => updateStrip(st.id, { estMinutes: Math.max(5, Number(e.target.value) || 0) })} />
                        <select className="select" style={{ padding: '4px 5px', fontSize: 11.5 }} value={st.status} onChange={(e) => updateStrip(st.id, { status: e.target.value as ShootStrip['status'] })}>
                          <option value="planned">{t(lang, 'prod_statusPlanned')}</option>
                          <option value="shot">{t(lang, 'prod_statusShot')}</option>
                          <option value="omitted">{t(lang, 'prod_statusOmitted')}</option>
                        </select>
                        <button className="btn btn-sm btn-ghost btn-danger" style={{ padding: 4 }} onClick={() => onChangeSchedule(schedule.filter((x) => x.id !== st.id))}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CAMERA BLOCKING / FLOOR PLAN TAB */}
      {tab === 'floorplan' && (
        <div className="split-pane">
          <aside className="pane-left" style={{ width: 220 }}>
            <div className="pane-left-header">
              <strong style={{ fontSize: 12 }}>{t(lang, 'prod_floorplan')}</strong>
              <button className="btn btn-sm btn-primary" onClick={addFloorPlan}><Plus size={12} /></button>
            </div>
            <div className="pane-list">
              {floorPlans.map((p) => (
                <div key={p.id} className={`list-row ${activePlan?.id === p.id ? 'active' : ''}`} onClick={() => { setActivePlanId(p.id); setSelectedItemId(null); }}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>{p.name}</span>
                  <button className="btn btn-ghost btn-icon btn-danger" style={{ padding: 2 }} onClick={(e) => { e.stopPropagation(); onChangeFloorPlans(floorPlans.filter((x) => x.id !== p.id)); if (activePlanId === p.id) setActivePlanId(''); }}>
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </aside>

          {!activePlan ? (
            <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text-muted)' }}>
              <MapIcon size={36} opacity={0.5} />
              <button className="btn btn-primary" onClick={addFloorPlan}><Plus size={14} /> {t(lang, 'prod_floorplan')}</button>
            </div>
          ) : (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, minHeight: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: 'var(--bg-panel)', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
                <input className="input" style={{ width: 170, fontWeight: 600, padding: '4px 8px' }} value={activePlan.name} onChange={(e) => updatePlan(activePlan.id, { name: e.target.value })} />
                <div className="toolbar-sep" />
                <button className="btn btn-sm" onClick={() => addFloorItem('camera')}><Camera size={12} /> {t(lang, 'prod_addCamera')}</button>
                <button className="btn btn-sm" onClick={() => addFloorItem('actor')}><User size={12} /> {t(lang, 'prod_addActor')}</button>
                <button className="btn btn-sm" onClick={() => addFloorItem('light')}><Lightbulb size={12} /> {t(lang, 'prod_addLight')}</button>
                <button className="btn btn-sm" onClick={() => addFloorItem('prop')}><Package size={12} /> {t(lang, 'prod_addProp')}</button>
                <button className="btn btn-sm" onClick={() => addFloorItem('wall')}><Minus size={12} /> {t(lang, 'prod_addWall')}</button>
                <button className="btn btn-sm" onClick={() => addFloorItem('arrow')}><ArrowRight size={12} /> {t(lang, 'prod_addArrow')}</button>
              </div>

              <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center' }}>
                <svg
                  ref={svgRef}
                  viewBox="0 0 900 560"
                  style={{
                    width: '100%',
                    maxWidth: 960,
                    background: '#0e121b',
                    borderRadius: 8,
                    border: '1px solid var(--border-strong)',
                    userSelect: 'none',
                  }}
                  onPointerDown={() => setSelectedItemId(null)}
                  onPointerMove={(e) => {
                    const d = itemDragRef.current;
                    if (!d) return;
                    const pt = toSvgCoords(e.clientX, e.clientY);
                    updateFloorItem(d.id, {
                      x: Math.max(20, Math.min(880, Math.round(d.origX + (pt.x - d.startX)))),
                      y: Math.max(20, Math.min(540, Math.round(d.origY + (pt.y - d.startY)))),
                    });
                  }}
                  onPointerUp={() => { itemDragRef.current = null; }}
                >
                  <defs>
                    <pattern id="fpGrid" width="40" height="40" patternUnits="userSpaceOnUse">
                      <path d="M 40 0 L 0 0 0 40" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1" />
                    </pattern>
                  </defs>
                  <rect width="900" height="560" fill="url(#fpGrid)" />
                  {activePlan.items.map((it) => {
                    const isSel = selectedItemId === it.id;
                    const spread = it.lens === '24mm' ? 76 : it.lens === '35mm' ? 58 : it.lens === '85mm' ? 28 : 42;
                    return (
                      <g
                        key={it.id}
                        transform={`translate(${it.x},${it.y}) rotate(${it.rotation})`}
                        style={{ cursor: 'grab' }}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          setSelectedItemId(it.id);
                          const pt = toSvgCoords(e.clientX, e.clientY);
                          itemDragRef.current = { id: it.id, startX: pt.x, startY: pt.y, origX: it.x, origY: it.y };
                          (e.currentTarget as Element).setPointerCapture(e.pointerId);
                        }}
                      >
                        {it.kind === 'camera' && (
                          <>
                            <polygon points={`0,0 140,-${spread} 140,${spread}`} fill={it.color} fillOpacity={0.16} stroke={it.color} strokeOpacity={0.45} />
                            <rect x={-14} y={-10} width={28} height={20} rx={3} fill={it.color} stroke={isSel ? '#fff' : 'none'} strokeWidth={2} />
                            <text x={0} y={26} fill="#e2e8f0" fontSize={11} fontWeight={600} textAnchor="middle">{it.label} ({it.lens || '35mm'})</text>
                          </>
                        )}
                        {it.kind === 'actor' && (
                          <>
                            <circle r={16} fill="#1e293b" stroke={isSel ? '#fff' : it.color} strokeWidth={2.5} />
                            <polygon points="16,-6 25,0 16,6" fill={it.color} />
                            <text x={0} y={30} fill="#e2e8f0" fontSize={11} fontWeight={600} textAnchor="middle">{it.label}</text>
                          </>
                        )}
                        {it.kind === 'light' && (
                          <>
                            <polygon points="0,0 90,-42 90,42" fill="#fde047" fillOpacity={0.14} />
                            <circle r={12} fill="#fde047" stroke={isSel ? '#fff' : '#0c0e13'} strokeWidth={2} />
                            <text x={0} y={26} fill="#fde68a" fontSize={11} textAnchor="middle">{it.label}</text>
                          </>
                        )}
                        {it.kind === 'wall' && (
                          <rect x={-(it.width || 180) / 2} y={-(it.height || 14) / 2} width={it.width || 180} height={it.height || 14} fill="#475569" stroke={isSel ? '#fff' : '#94a3b8'} strokeWidth={isSel ? 2 : 1} />
                        )}
                        {it.kind === 'arrow' && (
                          <>
                            <line x1={-(it.width || 130) / 2} y1={0} x2={(it.width || 130) / 2} y2={0} stroke={it.color} strokeWidth={3} strokeDasharray="6 4" />
                            <polygon points={`${(it.width || 130) / 2 + 8},0 ${(it.width || 130) / 2 - 4},-7 ${(it.width || 130) / 2 - 4},7`} fill={it.color} />
                          </>
                        )}
                        {it.kind === 'prop' && (
                          <>
                            <rect x={-(it.width || 80) / 2} y={-(it.height || 44) / 2} width={it.width || 80} height={it.height || 44} rx={4} fill="#1e293b" stroke={isSel ? '#fff' : it.color} strokeWidth={2} />
                            <text x={0} y={4} fill="#e2e8f0" fontSize={10.5} textAnchor="middle">{it.label}</text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>

                {selectedItem && (
                  <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', padding: '10px 14px', width: '100%', maxWidth: 960 }}>
                    <input className="input" style={{ width: 150, padding: '4px 8px' }} value={selectedItem.label} onChange={(e) => updateFloorItem(selectedItem.id, { label: e.target.value })} />
                    <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
                      <RotateCw size={12} /> {t(lang, 'prod_rotation')}:
                      <input type="range" min={-180} max={180} value={selectedItem.rotation} onChange={(e) => updateFloorItem(selectedItem.id, { rotation: Number(e.target.value) })} style={{ width: 90 }} />
                      <span style={{ minWidth: 32 }}>{selectedItem.rotation}°</span>
                    </label>
                    {selectedItem.kind === 'camera' && (
                      <select className="select select-compact" value={selectedItem.lens || '35mm'} onChange={(e) => updateFloorItem(selectedItem.id, { lens: e.target.value })}>
                        <option value="24mm">24mm</option>
                        <option value="35mm">35mm</option>
                        <option value="50mm">50mm</option>
                        <option value="85mm">85mm</option>
                      </select>
                    )}
                    <input type="color" value={selectedItem.color} onChange={(e) => updateFloorItem(selectedItem.id, { color: e.target.value })} style={{ width: 28, height: 28, padding: 0, border: 'none', background: 'transparent' }} />
                    <button className="btn btn-sm btn-danger" style={{ marginLeft: 'auto' }} onClick={() => { updatePlan(activePlan.id, { items: activePlan.items.filter((i) => i.id !== selectedItem.id) }); setSelectedItemId(null); }}>
                      <Trash2 size={12} /> {t(lang, 'action_delete')}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* BREAKDOWN SHEETS TAB */}
      {tab === 'breakdown' && (
        <div className="split-pane">
          <aside className="pane-left" style={{ width: 240 }}>
            <div className="pane-left-header">
              <strong style={{ fontSize: 12 }}>{t(lang, 'prod_breakdown')}</strong>
              <button className="btn btn-sm btn-primary" onClick={addBreakdown}><Plus size={12} /></button>
            </div>
            <div className="pane-list">
              {breakdowns.map((bd) => (
                <div key={bd.id} className={`list-row ${activeBd?.id === bd.id ? 'active' : ''}`} onClick={() => setActiveBdId(bd.id)}>
                  <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12.5 }}>{bd.sceneHeading}</span>
                  <button className="btn btn-ghost btn-icon btn-danger" style={{ padding: 2 }} onClick={(e) => { e.stopPropagation(); onChangeBreakdowns(breakdowns.filter((x) => x.id !== bd.id)); if (activeBdId === bd.id) setActiveBdId(''); }}>
                    <X size={12} />
                  </button>
                </div>
              ))}
            </div>
          </aside>

          {!activeBd ? (
            <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, color: 'var(--text-muted)' }}>
              <ClipboardList size={36} opacity={0.5} />
              <div className="toolbar-group">
                <button className="btn btn-primary" onClick={syncBreakdownsFromScript}><RefreshCw size={14} /> {t(lang, 'prod_syncScript')}</button>
                <button className="btn" onClick={addBreakdown}><Plus size={14} /> {t(lang, 'action_add')}</button>
              </div>
            </div>
          ) : (
            <div className="scroll-area" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                <input className="input" style={{ maxWidth: 420, fontWeight: 700, fontSize: 15 }} value={activeBd.sceneHeading} onChange={(e) => updateBreakdown(activeBd.id, { sceneHeading: e.target.value })} />
                <button className="btn btn-sm btn-primary" onClick={() => autoTagBreakdown(activeBd)}>
                  <Sparkles size={13} /> {t(lang, 'prod_autoTag')}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
                {DEPTS.map((dept) => {
                  const key = `${activeBd.id}_${dept}`;
                  const list = activeBd.departments[dept] || [];
                  return (
                    <div key={dept} className="card" style={{ padding: 12, borderTop: `3px solid ${DEPT_COLORS[dept]}`, display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <strong style={{ fontSize: 12.5 }}>{t(lang, `dept_${dept}` as const)} ({list.length})</strong>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                        {list.map((tag, i) => (
                          <span key={`${tag}_${i}`} className="badge" style={{ gap: 4 }}>
                            {tag}
                            <button type="button" style={{ border: 'none', background: 'transparent', padding: 0, color: 'var(--text-dim)' }} onClick={() => updateBreakdown(activeBd.id, { departments: { ...activeBd.departments, [dept]: list.filter((_, idx) => idx !== i) } })}>×</button>
                          </span>
                        ))}
                      </div>
                      <form
                        style={{ display: 'flex', gap: 4, marginTop: 'auto' }}
                        onSubmit={(e) => {
                          e.preventDefault();
                          const val = (tagDrafts[key] || '').trim();
                          if (!val) return;
                          updateBreakdown(activeBd.id, { departments: { ...activeBd.departments, [dept]: [...list, val] } });
                          setTagDrafts((p) => ({ ...p, [key]: '' }));
                        }}
                      >
                        <input className="input" style={{ padding: '4px 7px', fontSize: 12 }} placeholder="+" value={tagDrafts[key] || ''} onChange={(e) => setTagDrafts((p) => ({ ...p, [key]: e.target.value }))} />
                        <button type="submit" className="btn btn-sm">+</button>
                      </form>
                    </div>
                  );
                })}
              </div>
              <div>
                <label className="field-label">{t(lang, 'board_notes')}</label>
                <textarea className="textarea" rows={3} value={activeBd.notes} onChange={(e) => updateBreakdown(activeBd.id, { notes: e.target.value })} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
