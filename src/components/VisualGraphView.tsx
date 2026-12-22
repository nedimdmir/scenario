import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  FileDown,
  LayoutGrid,
  Link2,
  MousePointer2,
  MoveUpRight,
  Pen,
  Plus,
  RotateCcw,
  Search,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  GraphDrawing,
  GraphEdge,
  GraphNode,
  Language,
  Project,
  RelationType,
  SheetCategory,
} from '../types/project';
import { t } from '../i18n';

interface Props {
  project: Project;
  lang: Language;
  onChangeGraph: (graph: Project['graph']) => void;
  onOpenSheet: (sheetId: string) => void;
  onExportSvg: () => void;
}

type ToolMode = 'select' | 'connect' | 'freehand' | 'arrow' | 'box' | 'text';

const CAT_COLORS: Record<SheetCategory, string> = {
  world: '#a855f7',
  character: '#f5b44b',
  item: '#38bdf8',
  location: '#10b981',
  lore: '#f97316',
};

const REL_COLORS: Record<RelationType, string> = {
  ally: '#38bdf8',
  enemy: '#ef4444',
  family: '#10b981',
  romance: '#ec4899',
  owns: '#f5b44b',
  locatedIn: '#22c55e',
  member: '#a855f7',
  custom: '#94a3b8',
};

const REL_TYPES: RelationType[] = ['ally', 'enemy', 'family', 'romance', 'owns', 'locatedIn', 'member', 'custom'];
const SNAP_RADIUS = 85;

function findNearestNode(nodes: GraphNode[], pt: { x: number; y: number }, excludeId?: string): GraphNode | null {
  let best: GraphNode | null = null;
  let bestDist = SNAP_RADIUS;
  for (const n of nodes) {
    if (excludeId && n.id === excludeId) continue;
    const d = Math.hypot(n.x - pt.x, n.y - pt.y);
    if (d <= bestDist) {
      bestDist = d;
      best = n;
    }
  }
  return best;
}

export function VisualGraphView({
  project,
  lang,
  onChangeGraph,
  onOpenSheet,
  onExportSvg,
}: Props) {
  const { nodes, edges } = project.graph;
  const drawings = project.graph.drawings ?? [];

  const graphRef = useRef({ nodes, edges, drawings });
  graphRef.current = { nodes, edges, drawings };

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [tool, setTool] = useState<ToolMode>('select');
  const [showDrawBar, setShowDrawBar] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [drawColor, setDrawColor] = useState('#f5b44b');
  const [drawWidth, setDrawWidth] = useState(3);
  const [search, setSearch] = useState('');
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedDrawingId, setSelectedDrawingId] = useState<string | null>(null);
  const [sheetPick, setSheetPick] = useState('');
  const [activeStroke, setActiveStroke] = useState<GraphDrawing | null>(null);
  const [pendingText, setPendingText] = useState<{ pt: { x: number; y: number }; value: string } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);
  const panRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Delete' && e.key !== 'Backspace') return;
      const tag = (document.activeElement as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const cur = graphRef.current;
      if (selectedDrawingId) {
        e.preventDefault();
        onChangeGraph({
          nodes: cur.nodes,
          edges: cur.edges,
          drawings: cur.drawings.filter((d) => d.id !== selectedDrawingId),
        });
        setSelectedDrawingId(null);
      } else if (selectedEdgeId) {
        e.preventDefault();
        onChangeGraph({
          nodes: cur.nodes,
          edges: cur.edges.filter((x) => x.id !== selectedEdgeId),
          drawings: cur.drawings,
        });
        setSelectedEdgeId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedDrawingId, selectedEdgeId, onChangeGraph]);

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.1 : 0.91;
    const nextZoom = Math.max(0.35, Math.min(2.5, +(zoom * factor).toFixed(3)));
    const ratio = nextZoom / zoom;
    setPan({
      x: Math.round(mx - (mx - pan.x) * ratio),
      y: Math.round(my - (my - pan.y) * ratio),
    });
    setZoom(nextZoom);
  };

  const toStageCoords = (clientX: number, clientY: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return { x: clientX, y: clientY };
    return {
      x: Math.round((clientX - rect.left - pan.x) / zoom),
      y: Math.round((clientY - rect.top - pan.y) / zoom),
    };
  };

  const syncDrawingEndpoints = (dr: GraphDrawing, nodeMap: Map<string, GraphNode>): GraphDrawing => {
    if (!dr.fromNodeId && !dr.toNodeId) return dr;
    const pts = [...dr.points];
    if (pts.length === 0) return dr;
    if (dr.fromNodeId) {
      const fn = nodeMap.get(dr.fromNodeId);
      if (fn) pts[0] = { x: fn.x, y: fn.y };
    }
    if (dr.toNodeId) {
      const tn = nodeMap.get(dr.toNodeId);
      if (tn) pts[pts.length - 1] = { x: tn.x, y: tn.y };
    }
    return { ...dr, points: pts };
  };

  const addSheetNode = (sheetId: string) => {
    const s = project.sheets.find((x) => x.id === sheetId);
    if (!s || nodes.some((n) => n.sheetId === sheetId)) return setSheetPick('');
    const angle = (nodes.length * 1.1) % (Math.PI * 2);
    const node: GraphNode = {
      id: `gn_${Date.now().toString(36)}`,
      sheetId: s.id,
      label: s.name,
      category: s.category,
      x: Math.round(420 + Math.cos(angle) * 180),
      y: Math.round(250 + Math.sin(angle) * 140),
      color: s.color || CAT_COLORS[s.category],
      image: s.image,
    };
    onChangeGraph({ nodes: [...nodes, node], edges, drawings });
    setSheetPick('');
  };

  const addAllSheets = () => {
    const existing = new Set(nodes.map((n) => n.sheetId).filter(Boolean));
    const missing = project.sheets.filter((s) => !existing.has(s.id));
    if (missing.length === 0) return;
    const total = nodes.length + missing.length;
    const nextNodes = [...nodes];
    missing.forEach((s, i) => {
      const a = ((nodes.length + i) / Math.max(1, total)) * Math.PI * 2;
      nextNodes.push({
        id: `gn_${s.id}`,
        sheetId: s.id,
        label: s.name,
        category: s.category,
        x: Math.round(460 + Math.cos(a) * 230),
        y: Math.round(260 + Math.sin(a) * 170),
        color: s.color || CAT_COLORS[s.category],
        image: s.image,
      });
    });
    onChangeGraph({ nodes: nextNodes, edges, drawings });
  };

  const autoLayout = () => {
    const cx = 460;
    const cy = 270;
    const rx = Math.max(190, nodes.length * 36);
    const ry = Math.max(150, nodes.length * 24);
    const nextNodes = nodes.map((n, i) => {
      const a = (i / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
      return { ...n, x: Math.round(cx + Math.cos(a) * rx), y: Math.round(cy + Math.sin(a) * ry) };
    });
    const byIdNew = new Map(nextNodes.map((n) => [n.id, n]));
    onChangeGraph({ nodes: nextNodes, edges, drawings: drawings.map((dr) => syncDrawingEndpoints(dr, byIdNew)) });
  };

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setToolsOpen(false);
    if (tool === 'select') {
      setSelectedEdgeId(null);
      setSelectedDrawingId(null);
      panRef.current = { startX: e.clientX, startY: e.clientY, origX: pan.x, origY: pan.y };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }
    if (tool === 'connect') {
      setConnectFrom(null);
      setSelectedEdgeId(null);
      setSelectedDrawingId(null);
      return;
    }
    const pt = toStageCoords(e.clientX, e.clientY);
    if (tool === 'text') {
      setPendingText({ pt, value: '' });
      return;
    }
    setActiveStroke({ id: `gd_${Date.now().toString(36)}`, kind: tool, color: drawColor, width: drawWidth, points: [pt] });
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: GraphNode) => {
    if (tool === 'freehand' || tool === 'arrow' || tool === 'box' || tool === 'text') return;
    e.stopPropagation();
    if (tool === 'connect') {
      if (!connectFrom) {
        setConnectFrom(node.id);
      } else if (connectFrom !== node.id) {
        const cur = graphRef.current;
        const edge: GraphEdge = {
          id: `ge_${Date.now().toString(36)}`,
          fromId: connectFrom,
          toId: node.id,
          label: t(lang, 'graph_rel_ally'),
          relationType: 'ally',
          color: REL_COLORS.ally,
        };
        onChangeGraph({ nodes: cur.nodes, edges: [...cur.edges, edge], drawings: cur.drawings });
        setConnectFrom(null);
        setSelectedEdgeId(edge.id);
      } else {
        setConnectFrom(null);
      }
      return;
    }
    dragRef.current = { id: node.id, startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (activeStroke) {
      const pt = toStageCoords(e.clientX, e.clientY);
      setActiveStroke((prev) => {
        if (!prev) return null;
        if (prev.kind === 'freehand') return { ...prev, points: [...prev.points, pt] };
        return { ...prev, points: [prev.points[0], pt] };
      });
      return;
    }
    if (panRef.current) {
      const p = panRef.current;
      setPan({ x: Math.round(p.origX + (e.clientX - p.startX)), y: Math.round(p.origY + (e.clientY - p.startY)) });
      return;
    }
    const d = dragRef.current;
    if (!d) return;
    const cur = graphRef.current;
    const nx = Math.round(d.origX + (e.clientX - d.startX) / zoom);
    const ny = Math.round(d.origY + (e.clientY - d.startY) / zoom);
    const nextNodes = cur.nodes.map((n) => (n.id === d.id ? { ...n, x: nx, y: ny } : n));
    const nodeMap = new Map(nextNodes.map((n) => [n.id, n]));
    const nextDrawings = cur.drawings.map((dr) =>
      dr.fromNodeId === d.id || dr.toNodeId === d.id ? syncDrawingEndpoints(dr, nodeMap) : dr
    );
    onChangeGraph({ nodes: nextNodes, edges: cur.edges, drawings: nextDrawings });
  };

  const handlePointerUp = () => {
    if (activeStroke) {
      if (activeStroke.points.length >= 2) {
        const cur = graphRef.current;
        let finalized: GraphDrawing = activeStroke;
        if (activeStroke.kind === 'arrow' || activeStroke.kind === 'freehand') {
          const pts = [...activeStroke.points];
          const fromNode = findNearestNode(cur.nodes, pts[0]);
          const toNode = findNearestNode(cur.nodes, pts[pts.length - 1], fromNode?.id);
          if (fromNode) pts[0] = { x: fromNode.x, y: fromNode.y };
          if (toNode) pts[pts.length - 1] = { x: toNode.x, y: toNode.y };
          finalized = { ...activeStroke, points: pts, fromNodeId: fromNode?.id, toNodeId: toNode?.id };
        }
        onChangeGraph({ nodes: cur.nodes, edges: cur.edges, drawings: [...cur.drawings, finalized] });
      }
      setActiveStroke(null);
    }
    dragRef.current = null;
    panRef.current = null;
  };

  const deleteNode = (id: string) => {
    onChangeGraph({
      nodes: nodes.filter((n) => n.id !== id),
      edges: edges.filter((e) => e.fromId !== id && e.toId !== id),
      drawings: drawings.map((dr) => ({
        ...dr,
        fromNodeId: dr.fromNodeId === id ? undefined : dr.fromNodeId,
        toNodeId: dr.toNodeId === id ? undefined : dr.toNodeId,
      })),
    });
  };

  const commitTextNote = () => {
    if (pendingText && pendingText.value.trim()) {
      const cur = graphRef.current;
      onChangeGraph({
        nodes: cur.nodes,
        edges: cur.edges,
        drawings: [...cur.drawings, { id: `gd_${Date.now().toString(36)}`, kind: 'text', color: drawColor, width: drawWidth, points: [pendingText.pt], text: pendingText.value.trim() }],
      });
    }
    setPendingText(null);
  };

  const byId = new Map(nodes.map((n) => [n.id, n]));

  const renderDrawing = (d: GraphDrawing, interactive = true) => {
    const resolved = syncDrawingEndpoints(d, byId);
    const isSel = interactive && selectedDrawingId === resolved.id;
    const canPick = interactive && tool === 'select';
    const gProps = {
      style: {
        pointerEvents: canPick ? ('auto' as const) : ('none' as const),
        cursor: canPick ? 'pointer' : 'default',
      },
      onPointerDown: (ev: React.PointerEvent) => {
        if (!canPick) return;
        ev.stopPropagation();
        setSelectedEdgeId(null);
        setSelectedDrawingId(resolved.id);
      },
    };
    if (resolved.kind === 'freehand' && resolved.points.length >= 2) {
      const pts = resolved.points.map((p) => `${p.x},${p.y}`).join(' ');
      return (
        <g key={resolved.id} {...gProps}>
          {canPick && <polyline points={pts} fill="none" stroke="transparent" strokeWidth={Math.max(18, resolved.width + 12)} strokeLinecap="round" strokeLinejoin="round" />}
          {isSel && <polyline points={pts} fill="none" stroke="#ffffff" strokeWidth={resolved.width + 5} strokeOpacity={0.55} strokeLinecap="round" strokeLinejoin="round" />}
          <polyline points={pts} fill="none" stroke={resolved.color} strokeWidth={resolved.width} strokeLinecap="round" strokeLinejoin="round" />
        </g>
      );
    }
    if (resolved.kind === 'arrow' && resolved.points.length >= 2) {
      const a = resolved.points[0];
      const b = resolved.points[resolved.points.length - 1];
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      const head = 12 + resolved.width * 2;
      const tipDist = resolved.toNodeId ? 44 : 0;
      const ex = b.x - Math.cos(ang) * tipDist;
      const ey = b.y - Math.sin(ang) * tipDist;
      const hx1 = ex - head * Math.cos(ang - Math.PI / 6);
      const hy1 = ey - head * Math.sin(ang - Math.PI / 6);
      const hx2 = ex - head * Math.cos(ang + Math.PI / 6);
      const hy2 = ey - head * Math.sin(ang + Math.PI / 6);
      return (
        <g key={resolved.id} {...gProps}>
          {canPick && <line x1={a.x} y1={a.y} x2={ex} y2={ey} stroke="transparent" strokeWidth={Math.max(18, resolved.width + 12)} strokeLinecap="round" />}
          {isSel && <line x1={a.x} y1={a.y} x2={ex} y2={ey} stroke="#ffffff" strokeWidth={resolved.width + 5} strokeOpacity={0.55} strokeLinecap="round" />}
          <line x1={a.x} y1={a.y} x2={ex} y2={ey} stroke={resolved.color} strokeWidth={resolved.width} strokeLinecap="round" />
          <polygon points={`${ex},${ey} ${hx1},${hy1} ${hx2},${hy2}`} fill={resolved.color} stroke={isSel ? '#ffffff' : 'none'} strokeWidth={isSel ? 1.5 : 0} />
        </g>
      );
    }
    if (resolved.kind === 'box' && resolved.points.length >= 2) {
      const a = resolved.points[0];
      const b = resolved.points[resolved.points.length - 1];
      const rx = Math.min(a.x, b.x);
      const ry = Math.min(a.y, b.y);
      const rw = Math.abs(b.x - a.x);
      const rh = Math.abs(b.y - a.y);
      return (
        <g key={resolved.id} {...gProps}>
          <rect x={rx} y={ry} width={rw} height={rh} rx={12} fill={`${resolved.color}18`} stroke={resolved.color} strokeWidth={resolved.width} strokeDasharray="7 5" />
          {isSel && <rect x={rx - 3} y={ry - 3} width={rw + 6} height={rh + 6} rx={14} fill="none" stroke="#ffffff" strokeWidth={2} strokeOpacity={0.75} />}
          {canPick && <rect x={rx} y={ry} width={rw} height={rh} rx={12} fill="transparent" stroke="transparent" strokeWidth={16} />}
        </g>
      );
    }
    if (resolved.kind === 'text' && resolved.points[0] && resolved.text) {
      const tx = resolved.points[0].x;
      const ty = resolved.points[0].y;
      const tw = Math.max(40, resolved.text.length * 9 + 14);
      return (
        <g key={resolved.id} {...gProps}>
          <rect x={tx - 6} y={ty - 17} width={tw} height={24} rx={6} fill={isSel ? 'rgba(255,255,255,0.12)' : 'transparent'} stroke={isSel ? '#ffffff' : 'none'} strokeWidth={isSel ? 1.5 : 0} />
          <text x={tx} y={ty} fill={resolved.color} fontSize={14} fontWeight={700}>{resolved.text}</text>
        </g>
      );
    }
    return null;
  };

  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);
  const selectedDrawing = drawings.find((d) => d.id === selectedDrawingId);
  const sq = search.trim().toLowerCase();

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* Clean Single Primary Toolbar */}
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'graph_title')}</h2>
          <div style={{ position: 'relative', width: 160 }}>
            <Search size={12} style={{ position: 'absolute', left: 9, top: 8, color: 'var(--text-dim)' }} />
            <input className="input" style={{ padding: '4px 8px 4px 26px', fontSize: 12 }} placeholder={t(lang, 'search_graph')} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <div className="toolbar-sep" />
          <button className={`btn btn-sm ${tool === 'select' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setTool('select'); setConnectFrom(null); }}>
            <MousePointer2 size={13} /> Select
          </button>
          <button className={`btn btn-sm ${tool === 'connect' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { setTool('connect'); setConnectFrom(null); }}>
            <Link2 size={13} /> {tool === 'connect' && connectFrom ? t(lang, 'graph_connecting') : t(lang, 'graph_connect')}
          </button>
          <button
            className={`btn btn-sm ${showDrawBar ? 'btn-primary' : 'btn-ghost'}`}
            onClick={() => {
              const next = !showDrawBar;
              setShowDrawBar(next);
              if (next && (tool === 'select' || tool === 'connect')) setTool('freehand');
              if (!next && tool !== 'select' && tool !== 'connect') setTool('select');
            }}
          >
            <Pen size={13} /> {t(lang, 'graph_drawMode')}
          </button>
        </div>

        <div className="toolbar-group">
          <select className="select select-compact" value={sheetPick} onChange={(e) => addSheetNode(e.target.value)}>
            <option value="">+ {t(lang, 'graph_addNode')}</option>
            {project.sheets.filter((s) => !nodes.some((n) => n.sheetId === s.id)).map((s) => (
              <option key={s.id} value={s.id}>[{t(lang, `cat_badge_${s.category}` as const)}] {s.name}</option>
            ))}
          </select>
          <div className="toolbar-group">
            <button className="btn btn-sm btn-icon btn-ghost" onClick={() => setZoom((z) => Math.max(0.4, +(z - 0.1).toFixed(2)))}><ZoomOut size={13} /></button>
            <span style={{ fontSize: 11.5, minWidth: 38, textAlign: 'center', color: 'var(--text-muted)' }}>{Math.round(zoom * 100)}%</span>
            <button className="btn btn-sm btn-icon btn-ghost" onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}><RotateCcw size={13} /></button>
            <button className="btn btn-sm btn-icon btn-ghost" onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.1).toFixed(2)))}><ZoomIn size={13} /></button>
          </div>
          <div className="dropdown">
            <button className="btn btn-sm" onClick={() => setToolsOpen((v) => !v)}>
              {t(lang, 'ui_tools')} <ChevronDown size={12} />
            </button>
            {toolsOpen && (
              <div className="dropdown-menu">
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); addAllSheets(); }}><Plus size={13} /> {t(lang, 'graph_addAll')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); autoLayout(); }}><LayoutGrid size={13} /> {t(lang, 'graph_autoLayout')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onChangeGraph({ nodes, edges, drawings: drawings.slice(0, -1) }); }}><Undo2 size={13} /> {t(lang, 'graph_undoDraw')}</button>
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onChangeGraph({ nodes, edges, drawings: [] }); }}><Trash2 size={13} /> {t(lang, 'graph_clearDrawings')}</button>
                <div className="dropdown-sep" />
                <button className="dropdown-item" onClick={() => { setToolsOpen(false); onExportSvg(); }}><FileDown size={13} /> SVG</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Collapsible Draw Sub-bar (shown only when Draw is active) */}
      {showDrawBar && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 16px', background: 'var(--bg-panel)', borderBottom: '1px solid var(--border)', flexWrap: 'wrap' }}>
          <button className={`btn btn-sm ${tool === 'freehand' ? 'btn-primary' : ''}`} onClick={() => setTool('freehand')}><Pen size={13} /> {t(lang, 'graph_drawPen')}</button>
          <button className={`btn btn-sm ${tool === 'arrow' ? 'btn-primary' : ''}`} onClick={() => setTool('arrow')}><MoveUpRight size={13} /> {t(lang, 'graph_drawArrow')}</button>
          <button className={`btn btn-sm ${tool === 'box' ? 'btn-primary' : ''}`} onClick={() => setTool('box')}><Square size={13} /> {t(lang, 'graph_drawBox')}</button>
          <button className={`btn btn-sm ${tool === 'text' ? 'btn-primary' : ''}`} onClick={() => setTool('text')}><Type size={13} /> {t(lang, 'graph_drawText')}</button>
          <input type="color" value={drawColor} onChange={(e) => setDrawColor(e.target.value)} style={{ width: 24, height: 24, border: 'none', background: 'transparent', padding: 0 }} />
          <input type="range" min={1} max={10} value={drawWidth} onChange={(e) => setDrawWidth(Number(e.target.value))} style={{ width: 64 }} />
          <button className="btn btn-sm btn-ghost" style={{ marginLeft: 'auto' }} disabled={drawings.length === 0} onClick={() => onChangeGraph({ nodes, edges, drawings: drawings.slice(0, -1) })}>
            <Undo2 size={13} /> {t(lang, 'graph_undoDraw')}
          </button>
        </div>
      )}

      {/* Wrapper keeps Edge Editor card OUTSIDE .graph-stage so clicks NEVER clear selection! */}
      <div style={{ position: 'relative', flex: 1, display: 'flex', minHeight: 0 }}>
        <div
          ref={stageRef}
          className="graph-stage"
          style={{ cursor: tool === 'select' ? 'grab' : 'crosshair' }}
          onPointerDown={handleStagePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onWheel={handleStageWheel}
        >
          <div style={{ position: 'absolute', inset: 0, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`, transformOrigin: '0 0' }}>
            <svg style={{ position: 'absolute', inset: 0, width: 2600, height: 1800, overflow: 'visible', pointerEvents: 'none' }}>
              {drawings.map((dr) => renderDrawing(dr, true))}
              {activeStroke && renderDrawing(activeStroke, false)}
            </svg>

            <svg style={{ position: 'absolute', inset: 0, width: 2600, height: 1800, overflow: 'visible', pointerEvents: 'none' }}>
              {edges.map((e) => {
                const a = byId.get(e.fromId);
                const b = byId.get(e.toId);
                if (!a || !b) return null;
                const mx = (a.x + b.x) / 2;
                const my = (a.y + b.y) / 2;
                const isSel = selectedEdgeId === e.id;
                return (
                  <g
                    key={e.id}
                    style={{ cursor: 'pointer', pointerEvents: 'auto' }}
                    onPointerDown={(ev) => {
                      ev.stopPropagation();
                      setSelectedDrawingId(null);
                      setSelectedEdgeId(e.id);
                    }}
                  >
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={18} />
                    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.color} strokeWidth={isSel ? 3.5 : 2.4} strokeDasharray={e.relationType === 'enemy' ? '6 4' : undefined} />
                    <rect x={mx - 62} y={my - 12} width={124} height={24} rx={12} fill="#151923" stroke={isSel ? '#f5b44b' : e.color} strokeWidth={isSel ? 2 : 1.3} />
                    <text x={mx} y={my + 4} fill="#e6eaf2" fontSize={10.5} fontWeight={600} textAnchor="middle">{e.label.slice(0, 18)}</text>
                  </g>
                );
              })}
            </svg>

            {nodes.map((n) => {
              const isFrom = connectFrom === n.id;
              const match = sq ? n.label.toLowerCase().includes(sq) : true;
              const border = isFrom ? '#ffffff' : n.color || CAT_COLORS[n.category];
              return (
                <div
                  key={n.id}
                  onPointerDown={(e) => handleNodePointerDown(e, n)}
                  onDoubleClick={() => n.sheetId && onOpenSheet(n.sheetId)}
                  style={{
                    position: 'absolute',
                    left: n.x,
                    top: n.y,
                    transform: 'translate(-50%, -50%)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '6px 12px 6px 6px',
                    borderRadius: 999,
                    background: 'var(--bg-panel)',
                    border: `2px solid ${border}`,
                    boxShadow: isFrom || (sq && match) ? '0 0 0 4px rgba(245,180,75,0.45)' : 'var(--shadow)',
                    opacity: sq && !match ? 0.3 : 1,
                    cursor: tool === 'select' ? 'grab' : 'crosshair',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <div style={{ width: 34, height: 34, borderRadius: '50%', overflow: 'hidden', background: 'var(--bg-elev)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: border, flexShrink: 0 }}>
                    {n.image ? <img src={n.image} alt={n.label} style={{ width: '100%', height: '100%', objectFit: 'contain', background: 'rgba(0,0,0,0.14)' }} /> : n.label.slice(0, 2).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{n.label}</div>
                    <div style={{ fontSize: 9.5, color: border, textTransform: 'uppercase', fontWeight: 700 }}>{t(lang, `cat_badge_${n.category}` as const)}</div>
                  </div>
                  <button className="btn btn-ghost btn-icon" style={{ padding: 2, marginLeft: 2, color: 'var(--text-dim)' }} onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); deleteNode(n.id); }}>
                    <X size={12} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Edge Editor Card (Sibling outside .graph-stage — clicks never close it!) */}
        {selectedEdge && (
          <div
            className="card"
            style={{
              position: 'absolute',
              bottom: 18,
              left: 18,
              width: 318,
              boxShadow: 'var(--shadow)',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              zIndex: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'graph_edgeLabel')}</strong>
              <div className="toolbar-group">
                <button className="btn btn-sm btn-danger" onClick={() => { onChangeGraph({ nodes, edges: edges.filter((x) => x.id !== selectedEdge.id), drawings }); setSelectedEdgeId(null); }}>
                  <Trash2 size={12} />
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setSelectedEdgeId(null)}>
                  <X size={14} />
                </button>
              </div>
            </div>
            <select
              className="select"
              value={selectedEdge.relationType}
              onChange={(e) => {
                const rt = e.target.value as RelationType;
                onChangeGraph({
                  nodes,
                  edges: edges.map((x) => x.id === selectedEdge.id ? { ...x, relationType: rt, color: REL_COLORS[rt], label: t(lang, `graph_rel_${rt}` as const) } : x),
                  drawings,
                });
              }}
            >
              {REL_TYPES.map((rt) => (<option key={rt} value={rt}>{t(lang, `graph_rel_${rt}` as const)}</option>))}
            </select>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                value={selectedEdge.label}
                onChange={(e) => onChangeGraph({ nodes, edges: edges.map((x) => (x.id === selectedEdge.id ? { ...x, label: e.target.value } : x)), drawings })}
              />
              <input
                type="color"
                value={selectedEdge.color}
                onChange={(e) => onChangeGraph({ nodes, edges: edges.map((x) => (x.id === selectedEdge.id ? { ...x, color: e.target.value } : x)), drawings })}
                style={{ width: 34, height: 32, padding: 0, border: 'none', background: 'transparent' }}
              />
            </div>
          </div>
        )}

        {/* Drawing Editor Card (Sibling outside .graph-stage — clicks never close it!) */}
        {selectedDrawing && (
          <div
            className="card"
            style={{
              position: 'absolute',
              bottom: 18,
              left: 18,
              width: 318,
              boxShadow: 'var(--shadow)',
              display: 'flex',
              flexDirection: 'column',
              gap: 9,
              zIndex: 20,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'graph_drawingProps')}</strong>
              <div className="toolbar-group">
                <button
                  className="btn btn-sm btn-danger"
                  onClick={() => {
                    onChangeGraph({
                      nodes,
                      edges,
                      drawings: drawings.filter((x) => x.id !== selectedDrawing.id),
                    });
                    setSelectedDrawingId(null);
                  }}
                >
                  <Trash2 size={12} /> {t(lang, 'graph_deleteDrawing')}
                </button>
                <button className="btn btn-sm btn-ghost" onClick={() => setSelectedDrawingId(null)}>
                  <X size={14} />
                </button>
              </div>
            </div>
            {selectedDrawing.kind === 'text' && (
              <input
                className="input"
                value={selectedDrawing.text || ''}
                onChange={(e) =>
                  onChangeGraph({
                    nodes,
                    edges,
                    drawings: drawings.map((x) =>
                      x.id === selectedDrawing.id ? { ...x, text: e.target.value } : x
                    ),
                  })
                }
              />
            )}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <input
                type="color"
                value={selectedDrawing.color}
                onChange={(e) =>
                  onChangeGraph({
                    nodes,
                    edges,
                    drawings: drawings.map((x) =>
                      x.id === selectedDrawing.id ? { ...x, color: e.target.value } : x
                    ),
                  })
                }
                style={{ width: 34, height: 32, padding: 0, border: 'none', background: 'transparent' }}
              />
              {selectedDrawing.kind !== 'text' && (
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={selectedDrawing.width}
                  onChange={(e) =>
                    onChangeGraph({
                      nodes,
                      edges,
                      drawings: drawings.map((x) =>
                        x.id === selectedDrawing.id ? { ...x, width: Number(e.target.value) } : x
                      ),
                    })
                  }
                  style={{ flex: 1 }}
                />
              )}
            </div>
          </div>
        )}
      </div>

      {/* In-app Text Note Modal (replaces window.prompt) */}
      {pendingText && (
        <div className="modal-backdrop" onClick={() => setPendingText(null)}>
          <div className="modal-box" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'graph_drawText')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setPendingText(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <input
                className="input"
                autoFocus
                placeholder={t(lang, 'sketch_textPrompt')}
                value={pendingText.value}
                onChange={(e) => setPendingText({ ...pendingText, value: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && commitTextNote()}
              />
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setPendingText(null)}>{t(lang, 'action_cancel')}</button>
              <button className="btn btn-primary" onClick={commitTextNote}>{t(lang, 'action_add')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
