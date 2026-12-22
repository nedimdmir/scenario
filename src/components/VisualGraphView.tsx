import { useRef, useState } from 'react';
import {
  FileDown,
  LayoutGrid,
  Link2,
  Plus,
  RotateCcw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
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

export function VisualGraphView({
  project,
  lang,
  onChangeGraph,
  onOpenSheet,
  onExportSvg,
}: Props) {
  const { nodes, edges } = project.graph;
  const [zoom, setZoom] = useState(1);
  const [connectMode, setConnectMode] = useState(false);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [sheetPick, setSheetPick] = useState('');
  const dragRef = useRef<{ id: string; startX: number; startY: number; origX: number; origY: number } | null>(null);

  const addSheetNode = (sheetId: string) => {
    const s = project.sheets.find((x) => x.id === sheetId);
    if (!s) return;
    if (nodes.some((n) => n.sheetId === sheetId)) {
      setSheetPick('');
      return;
    }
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
    onChangeGraph({ nodes: [...nodes, node], edges });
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
    onChangeGraph({ nodes: nextNodes, edges });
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
    onChangeGraph({ nodes: nextNodes, edges });
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: GraphNode) => {
    e.stopPropagation();
    if (connectMode) {
      if (!connectFrom) {
        setConnectFrom(node.id);
      } else if (connectFrom !== node.id) {
        const edge: GraphEdge = {
          id: `ge_${Date.now().toString(36)}`,
          fromId: connectFrom,
          toId: node.id,
          label: t(lang, 'graph_rel_ally'),
          relationType: 'ally',
          color: REL_COLORS.ally,
        };
        onChangeGraph({ nodes, edges: [...edges, edge] });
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
    const d = dragRef.current;
    if (!d) return;
    const dx = (e.clientX - d.startX) / zoom;
    const dy = (e.clientY - d.startY) / zoom;
    onChangeGraph({
      nodes: nodes.map((n) => (n.id === d.id ? { ...n, x: Math.round(d.origX + dx), y: Math.round(d.origY + dy) } : n)),
      edges,
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const deleteNode = (id: string) => {
    onChangeGraph({
      nodes: nodes.filter((n) => n.id !== id),
      edges: edges.filter((e) => e.fromId !== id && e.toId !== id),
    });
  };

  const selectedEdge = edges.find((e) => e.id === selectedEdgeId);
  const byId = new Map(nodes.map((n) => [n.id, n]));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className="view-toolbar">
        <div className="toolbar-group">
          <h2 className="view-title">{t(lang, 'graph_title')}</h2>
          <span style={{ fontSize: 11.5, color: 'var(--text-dim)', marginLeft: 4 }}>
            {t(lang, 'graph_hint')}
          </span>
        </div>
        <div className="toolbar-group">
          <select
            className="select select-compact"
            value={sheetPick}
            onChange={(e) => addSheetNode(e.target.value)}
          >
            <option value="">+ {t(lang, 'graph_addNode')}</option>
            {project.sheets
              .filter((s) => !nodes.some((n) => n.sheetId === s.id))
              .map((s) => (
                <option key={s.id} value={s.id}>
                  [{t(lang, `cat_badge_${s.category}` as const)}] {s.name}
                </option>
              ))}
          </select>
          <button className="btn btn-sm" onClick={addAllSheets}>
            <Plus size={13} /> {t(lang, 'graph_addAll')}
          </button>
          <button
            className={`btn btn-sm ${connectMode ? 'btn-primary' : ''}`}
            onClick={() => {
              setConnectMode((v) => !v);
              setConnectFrom(null);
            }}
          >
            <Link2 size={13} /> {connectMode && connectFrom ? t(lang, 'graph_connecting') : t(lang, 'graph_connect')}
          </button>
          <button className="btn btn-sm" onClick={autoLayout}>
            <LayoutGrid size={13} /> {t(lang, 'graph_autoLayout')}
          </button>
          <button className="btn btn-sm btn-icon" onClick={() => setZoom((z) => Math.max(0.5, z - 0.1))}>
            <ZoomOut size={13} />
          </button>
          <button className="btn btn-sm btn-icon" onClick={() => setZoom(1)}>
            <RotateCcw size={13} />
          </button>
          <button className="btn btn-sm btn-icon" onClick={() => setZoom((z) => Math.min(2, z + 0.1))}>
            <ZoomIn size={13} />
          </button>
          <button className="btn btn-sm" onClick={onExportSvg}>
            <FileDown size={13} /> SVG
          </button>
        </div>
      </div>

      <div
        className="graph-stage"
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onClick={() => setSelectedEdgeId(null)}
      >
        <div
          style={{
            position: 'absolute',
            inset: 0,
            transform: `scale(${zoom})`,
            transformOrigin: '0 0',
          }}
        >
          <svg
            style={{ position: 'absolute', inset: 0, width: 2200, height: 1400, overflow: 'visible' }}
          >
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
                  style={{ cursor: 'pointer' }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    setSelectedEdgeId(e.id);
                  }}
                >
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke="transparent"
                    strokeWidth={14}
                  />
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={b.x}
                    y2={b.y}
                    stroke={e.color}
                    strokeWidth={isSel ? 3.5 : 2.2}
                    strokeDasharray={e.relationType === 'enemy' ? '6 4' : undefined}
                  />
                  <rect
                    x={mx - 58}
                    y={my - 11}
                    width={116}
                    height={22}
                    rx={11}
                    fill="#151923"
                    stroke={isSel ? '#f5b44b' : e.color}
                    strokeWidth={1.2}
                  />
                  <text
                    x={mx}
                    y={my + 4}
                    fill="#e6eaf2"
                    fontSize={10.5}
                    fontWeight={600}
                    textAnchor="middle"
                  >
                    {e.label.slice(0, 18)}
                  </text>
                </g>
              );
            })}
          </svg>

          {nodes.map((n) => {
            const isFrom = connectFrom === n.id;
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
                  boxShadow: isFrom ? '0 0 0 4px rgba(245,180,75,0.4)' : 'var(--shadow)',
                  cursor: connectMode ? 'crosshair' : 'grab',
                  userSelect: 'none',
                  whiteSpace: 'nowrap',
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    overflow: 'hidden',
                    background: 'var(--bg-elev)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 12,
                    fontWeight: 700,
                    color: border,
                    flexShrink: 0,
                  }}
                >
                  {n.image ? (
                    <img src={n.image} alt={n.label} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    n.label.slice(0, 2).toUpperCase()
                  )}
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 12.5 }}>{n.label}</div>
                  <div style={{ fontSize: 9.5, color: border, textTransform: 'uppercase', fontWeight: 700 }}>
                    {t(lang, `cat_badge_${n.category}` as const)}
                  </div>
                </div>
                <button
                  className="btn btn-ghost btn-icon"
                  style={{ padding: 2, marginLeft: 2, color: 'var(--text-dim)' }}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    deleteNode(n.id);
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Edge Editor Floating Panel */}
        {selectedEdge && (
          <div
            className="card"
            onClick={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: 16,
              left: 16,
              width: 310,
              boxShadow: 'var(--shadow)',
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 13 }}>{t(lang, 'graph_edgeLabel')}</strong>
              <button className="btn btn-sm btn-danger" onClick={() => {
                onChangeGraph({ nodes, edges: edges.filter((x) => x.id !== selectedEdge.id) });
                setSelectedEdgeId(null);
              }}>
                <Trash2 size={12} />
              </button>
            </div>
            <select
              className="select"
              value={selectedEdge.relationType}
              onChange={(e) => {
                const rt = e.target.value as RelationType;
                onChangeGraph({
                  nodes,
                  edges: edges.map((x) =>
                    x.id === selectedEdge.id
                      ? { ...x, relationType: rt, color: REL_COLORS[rt], label: t(lang, `graph_rel_${rt}` as const) }
                      : x
                  ),
                });
              }}
            >
              {REL_TYPES.map((rt) => (
                <option key={rt} value={rt}>{t(lang, `graph_rel_${rt}` as const)}</option>
              ))}
            </select>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                className="input"
                value={selectedEdge.label}
                onChange={(e) =>
                  onChangeGraph({
                    nodes,
                    edges: edges.map((x) => (x.id === selectedEdge.id ? { ...x, label: e.target.value } : x)),
                  })
                }
              />
              <input
                type="color"
                value={selectedEdge.color}
                onChange={(e) =>
                  onChangeGraph({
                    nodes,
                    edges: edges.map((x) => (x.id === selectedEdge.id ? { ...x, color: e.target.value } : x)),
                  })
                }
                style={{ width: 34, height: 32, padding: 0, border: 'none', background: 'transparent' }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
