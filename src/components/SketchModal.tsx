import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Eraser,
  Eye,
  EyeOff,
  Grid3x3,
  Highlighter,
  Image as ImageIcon,
  Layers,
  Minus,
  MoveUpRight,
  Pen,
  Redo2,
  Scan,
  Square,
  Trash2,
  Type,
  Undo2,
  UserRound,
  X,
} from 'lucide-react';
import type { Language } from '../types/project';
import { t } from '../i18n';
import { pickImageFile } from '../utils/storage';

type Tool = 'pen' | 'marker' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'eraser';
type PaperTone = 'light' | 'warm' | 'dark';

interface Props {
  lang: Language;
  initialImage?: string;
  prevImage?: string;
  aspectRatio: '16:9' | '2.39:1' | '4:3' | '4:5' | '9:16';
  title: string;
  showAnatomyOption?: boolean;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

const SWATCHES = ['#111827', '#f8fafc', '#ef4444', '#f5b44b', '#10b981', '#38bdf8', '#a855f7', '#64748b'];
const PAPER_COLORS: Record<PaperTone, string> = {
  light: '#f8fafc',
  warm: '#f5efe2',
  dark: '#161b26',
};

function getDims(aspect: Props['aspectRatio']): [number, number] {
  if (aspect === '2.39:1') return [960, 402];
  if (aspect === '4:3') return [800, 600];
  if (aspect === '4:5') return [640, 800];
  if (aspect === '9:16') return [450, 800];
  return [960, 540];
}

export function SketchModal({
  lang,
  initialImage,
  prevImage,
  aspectRatio,
  title,
  showAnatomyOption = false,
  onSave,
  onClose,
}: Props) {
  const [cw, ch] = getDims(aspectRatio);
  const bgCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const inkCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#111827');
  const [size, setSize] = useState(4);
  const [paper, setPaper] = useState<PaperTone>('light');
  const [activeLayer, setActiveLayer] = useState<'bg' | 'ink'>('ink');
  const [showBgLayer, setShowBgLayer] = useState(true);
  const [showInkLayer, setShowInkLayer] = useState(true);
  const [showThirds, setShowThirds] = useState(true);
  const [showOnion, setShowOnion] = useState(false);
  const [showAnatomy, setShowAnatomy] = useState(showAnatomyOption);
  const [pendingText, setPendingText] = useState<{ x: number; y: number; value: string } | null>(null);

  const [history, setHistory] = useState<{ layer: 'bg' | 'ink'; data: ImageData }[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const drawing = useRef(false);
  const startPt = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);

  const activeCanvas = () => (activeLayer === 'bg' ? bgCanvasRef.current : inkCanvasRef.current);

  const pushHistory = (layer: 'bg' | 'ink') => {
    const canvas = layer === 'bg' ? bgCanvasRef.current : inkCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory((prev) => {
      const base = prev.slice(0, historyIdx + 1);
      const next = [...base, { layer, data: snap }].slice(-28);
      setHistoryIdx(next.length - 1);
      return next;
    });
  };

  useEffect(() => {
    const bg = bgCanvasRef.current;
    const bgCtx = bg?.getContext('2d');
    const ink = inkCanvasRef.current;
    const inkCtx = ink?.getContext('2d');
    if (!bg || !bgCtx || !ink || !inkCtx) return;
    bgCtx.clearRect(0, 0, cw, ch);
    inkCtx.clearRect(0, 0, cw, ch);

    if (initialImage) {
      const img = new Image();
      img.onload = () => {
        const scale = Math.max(cw / img.width, ch / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        bgCtx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
        pushHistory('bg');
      };
      img.onerror = () => pushHistory('ink');
      img.src = initialImage;
    } else {
      pushHistory('ink');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * cw,
      y: ((e.clientY - rect.top) / rect.height) * ch,
    };
  };

  const applyStrokeStyle = (ctx: CanvasRenderingContext2D) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (tool === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.lineWidth = size * 3.5;
      ctx.globalAlpha = 1;
    } else if (tool === 'marker') {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.lineWidth = size * 4;
      ctx.globalAlpha = 0.28;
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = size;
      ctx.globalAlpha = 1;
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = activeCanvas();
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCoords(e);

    if (tool === 'text') {
      setPendingText({ x: pt.x, y: pt.y, value: '' });
      return;
    }

    drawing.current = true;
    startPt.current = pt;
    snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    e.currentTarget.setPointerCapture(e.pointerId);

    if (tool === 'pen' || tool === 'marker' || tool === 'eraser') {
      ctx.save();
      applyStrokeStyle(ctx);
      ctx.beginPath();
      ctx.moveTo(pt.x, pt.y);
      ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
      ctx.stroke();
      ctx.restore();
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const canvas = activeCanvas();
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCoords(e);
    const st = startPt.current;

    if (tool === 'pen' || tool === 'marker' || tool === 'eraser') {
      ctx.save();
      applyStrokeStyle(ctx);
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
      startPt.current = pt;
    } else if (snapshotRef.current) {
      ctx.putImageData(snapshotRef.current, 0, 0);
      ctx.save();
      applyStrokeStyle(ctx);
      ctx.beginPath();
      if (tool === 'line') {
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
      } else if (tool === 'rect') {
        ctx.strokeRect(st.x, st.y, pt.x - st.x, pt.y - st.y);
      } else if (tool === 'circle') {
        const r = Math.hypot(pt.x - st.x, pt.y - st.y);
        ctx.arc(st.x, st.y, r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (tool === 'arrow') {
        const angle = Math.atan2(pt.y - st.y, pt.x - st.x);
        const head = Math.max(15, size * 3.2);
        ctx.moveTo(st.x, st.y);
        ctx.lineTo(pt.x, pt.y);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y);
        ctx.lineTo(pt.x - head * Math.cos(angle - Math.PI / 6), pt.y - head * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(pt.x - head * Math.cos(angle + Math.PI / 6), pt.y - head * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  };

  const onPointerUp = () => {
    if (!drawing.current) return;
    drawing.current = false;
    snapshotRef.current = null;
    pushHistory(activeLayer);
  };

  const undo = () => {
    if (historyIdx <= 0) return;
    const prev = history[historyIdx - 1];
    const canvas = prev.layer === 'bg' ? bgCanvasRef.current : inkCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.putImageData(prev.data, 0, 0);
      setHistoryIdx(historyIdx - 1);
    }
  };

  const redo = () => {
    if (historyIdx >= history.length - 1) return;
    const next = history[historyIdx + 1];
    const canvas = next.layer === 'bg' ? bgCanvasRef.current : inkCanvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.putImageData(next.data, 0, 0);
      setHistoryIdx(historyIdx + 1);
    }
  };

  const clearActive = () => {
    const canvas = activeCanvas();
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, cw, ch);
    pushHistory(activeLayer);
  };

  const loadBg = async () => {
    const dataUrl = await pickImageFile(1280);
    if (!dataUrl) return;
    const ctx = bgCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(cw / img.width, ch / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (cw - w) / 2, (ch - h) / 2, w, h);
      pushHistory('bg');
    };
    img.src = dataUrl;
  };

  const stampPerson = () => {
    const ctx = activeCanvas()?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.fillStyle = color;
    ctx.globalAlpha = 0.72;
    const cx = cw / 2;
    const cy = ch * 0.45;
    ctx.beginPath();
    ctx.arc(cx, cy - 58, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 72, ch);
    ctx.quadraticCurveTo(cx - 72, cy - 12, cx, cy - 12);
    ctx.quadraticCurveTo(cx + 72, cy - 12, cx + 72, ch);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    pushHistory(activeLayer);
  };

  const stampZoomFrame = () => {
    const ctx = inkCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    ctx.save();
    ctx.strokeStyle = '#f5b44b';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(cw * 0.2, ch * 0.18, cw * 0.6, ch * 0.64);
    ctx.restore();
    pushHistory('ink');
  };

  const saveMerged = () => {
    const out = document.createElement('canvas');
    out.width = cw;
    out.height = ch;
    const ctx = out.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = PAPER_COLORS[paper];
    ctx.fillRect(0, 0, cw, ch);
    if (showBgLayer && bgCanvasRef.current) ctx.drawImage(bgCanvasRef.current, 0, 0);
    if (showInkLayer && inkCanvasRef.current) ctx.drawImage(inkCanvasRef.current, 0, 0);
    onSave(out.toDataURL('image/png'));
  };

  const tools: { id: Tool; icon: React.ReactNode; label: string }[] = [
    { id: 'pen', icon: <Pen size={14} />, label: t(lang, 'sketch_pen') },
    { id: 'marker', icon: <Highlighter size={14} />, label: t(lang, 'sketch_marker') },
    { id: 'line', icon: <Minus size={14} />, label: t(lang, 'sketch_line') },
    { id: 'rect', icon: <Square size={14} />, label: t(lang, 'sketch_rect') },
    { id: 'circle', icon: <Circle size={14} />, label: t(lang, 'sketch_circle') },
    { id: 'arrow', icon: <MoveUpRight size={14} />, label: t(lang, 'sketch_arrow') },
    { id: 'text', icon: <Type size={14} />, label: t(lang, 'sketch_text') },
    { id: 'eraser', icon: <Eraser size={14} />, label: t(lang, 'sketch_eraser') },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 1120 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <strong>{t(lang, 'sketch_title')} — {title} ({aspectRatio})</strong>
          <button className="btn btn-ghost btn-icon" onClick={onClose}><X size={16} /></button>
        </div>

        {/* Drawing Tools Bar */}
        <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border)', background: 'var(--bg-panel)', display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
          <div className="toolbar-group">
            {tools.map((tl) => (
              <button
                key={tl.id}
                className={`btn btn-sm ${tool === tl.id ? 'btn-primary' : ''}`}
                onClick={() => setTool(tl.id)}
                title={tl.label}
              >
                {tl.icon}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
            {SWATCHES.map((sw) => (
              <button
                key={sw}
                onClick={() => setColor(sw)}
                style={{
                  width: 19,
                  height: 19,
                  borderRadius: '50%',
                  background: sw,
                  border: color === sw ? '2px solid var(--accent)' : '1px solid var(--border)',
                  padding: 0,
                }}
              />
            ))}
            <input type="color" value={color} onChange={(e) => setColor(e.target.value)} style={{ width: 22, height: 22, padding: 0, border: 'none', background: 'transparent' }} />
          </div>

          <label style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12 }}>
            {t(lang, 'sketch_size')}
            <input type="range" min={1} max={18} value={size} onChange={(e) => setSize(Number(e.target.value))} style={{ width: 70 }} />
          </label>

          <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
            <button className="btn btn-sm" onClick={stampPerson} title={t(lang, 'sketch_stampPerson')}><UserRound size={13} /></button>
            <button className="btn btn-sm" onClick={stampZoomFrame} title={t(lang, 'sketch_stampZoom')}><Scan size={13} /></button>
            <button className={`btn btn-sm ${showThirds ? 'btn-primary' : ''}`} onClick={() => setShowThirds((v) => !v)} title={t(lang, 'sketch_thirds')}><Grid3x3 size={13} /></button>
            {prevImage && (
              <button className={`btn btn-sm ${showOnion ? 'btn-primary' : ''}`} onClick={() => setShowOnion((v) => !v)}>
                {t(lang, 'sketch_onionSkin')}
              </button>
            )}
            {showAnatomyOption && (
              <button className={`btn btn-sm ${showAnatomy ? 'btn-primary' : ''}`} onClick={() => setShowAnatomy((v) => !v)}>
                {t(lang, 'sketch_anatomyGuide')}
              </button>
            )}
            <button className="btn btn-sm" onClick={undo} disabled={historyIdx <= 0}><Undo2 size={13} /></button>
            <button className="btn btn-sm" onClick={redo} disabled={historyIdx >= history.length - 1}><Redo2 size={13} /></button>
            <button className="btn btn-sm" onClick={loadBg}><ImageIcon size={13} /></button>
            <button className="btn btn-sm btn-danger" onClick={clearActive}><Trash2 size={13} /></button>
          </div>
        </div>

        {/* Layers & Paper Tone Sub-bar */}
        <div style={{ padding: '6px 14px', borderBottom: '1px solid var(--border)', background: 'var(--bg-elev)', display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', fontSize: 12 }}>
          <Layers size={13} color="var(--text-muted)" />
          <div className="toolbar-group">
            <button className={`btn btn-sm ${activeLayer === 'bg' ? 'btn-primary' : ''}`} onClick={() => setActiveLayer('bg')}>
              {t(lang, 'sketch_layerBg')}
            </button>
            <button className="btn btn-sm btn-icon btn-ghost" onClick={() => setShowBgLayer((v) => !v)}>
              {showBgLayer ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          </div>
          <div className="toolbar-group">
            <button className={`btn btn-sm ${activeLayer === 'ink' ? 'btn-primary' : ''}`} onClick={() => setActiveLayer('ink')}>
              {t(lang, 'sketch_layerInk')}
            </button>
            <button className="btn btn-sm btn-icon btn-ghost" onClick={() => setShowInkLayer((v) => !v)}>
              {showInkLayer ? <Eye size={13} /> : <EyeOff size={13} />}
            </button>
          </div>
          <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
            {(['light', 'warm', 'dark'] as PaperTone[]).map((pt) => (
              <button
                key={pt}
                className={`btn btn-sm ${paper === pt ? 'btn-primary' : ''}`}
                onClick={() => {
                  setPaper(pt);
                  if (pt === 'dark' && color === '#111827') setColor('#f8fafc');
                  if (pt !== 'dark' && color === '#f8fafc') setColor('#111827');
                }}
              >
                {pt === 'light' ? t(lang, 'sketch_paperLight') : pt === 'warm' ? t(lang, 'sketch_paperWarm') : t(lang, 'sketch_paperDark')}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', background: '#090b10' }}>
          <div style={{ position: 'relative', maxWidth: '100%', maxHeight: '60vh', background: PAPER_COLORS[paper], borderRadius: 6, overflow: 'hidden', border: '1px solid #334155' }}>
            {showOnion && prevImage && (
              <img
                src={prevImage}
                alt="onion"
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain', opacity: 0.22, pointerEvents: 'none' }}
              />
            )}
            <canvas
              ref={bgCanvasRef}
              width={cw}
              height={ch}
              style={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: '58vh',
                width: 'auto',
                height: 'auto',
                opacity: showBgLayer ? 1 : 0,
              }}
            />
            <canvas
              ref={inkCanvasRef}
              width={cw}
              height={ch}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                opacity: showInkLayer ? 1 : 0,
                touchAction: 'none',
                cursor: tool === 'text' ? 'text' : 'crosshair',
              }}
            />
            {showThirds && (
              <svg viewBox="0 0 3 3" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}>
                <line x1="1" y1="0" x2="1" y2="3" stroke="rgba(245,180,75,0.4)" strokeWidth="0.014" strokeDasharray="0.08,0.06" />
                <line x1="2" y1="0" x2="2" y2="3" stroke="rgba(245,180,75,0.4)" strokeWidth="0.014" strokeDasharray="0.08,0.06" />
                <line x1="0" y1="1" x2="3" y2="1" stroke="rgba(245,180,75,0.4)" strokeWidth="0.014" strokeDasharray="0.08,0.06" />
                <line x1="0" y1="2" x2="3" y2="2" stroke="rgba(245,180,75,0.4)" strokeWidth="0.014" strokeDasharray="0.08,0.06" />
              </svg>
            )}
            {showAnatomy && (
              <svg viewBox="0 0 400 300" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', opacity: 0.35 }}>
                <ellipse cx="200" cy="105" rx="46" ry="60" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5,4" />
                <line x1="200" y1="40" x2="200" y2="260" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4,4" />
                <line x1="145" y1="102" x2="255" y2="102" stroke="#38bdf8" strokeWidth="1" strokeDasharray="4,4" />
                <path d="M110 295 Q115 190 200 186 Q285 190 290 295" fill="none" stroke="#38bdf8" strokeWidth="1.5" strokeDasharray="5,4" />
              </svg>
            )}
          </div>
        </div>

        <div className="modal-footer">
          <button className="btn" onClick={onClose}>{t(lang, 'action_cancel')}</button>
          <button className="btn btn-primary" onClick={saveMerged}>{t(lang, 'sketch_savePanel')}</button>
        </div>
      </div>

      {pendingText && (
        <div className="modal-backdrop" style={{ zIndex: 250 }} onClick={() => setPendingText(null)}>
          <div className="modal-box" style={{ maxWidth: 380 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <strong>{t(lang, 'sketch_text')}</strong>
              <button className="btn btn-ghost btn-icon" onClick={() => setPendingText(null)}><X size={15} /></button>
            </div>
            <div className="modal-body">
              <input
                className="input"
                autoFocus
                placeholder={t(lang, 'sketch_textPrompt')}
                value={pendingText.value}
                onChange={(e) => setPendingText({ ...pendingText, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && pendingText.value.trim()) {
                    const ctx = activeCanvas()?.getContext('2d');
                    if (ctx) {
                      ctx.save();
                      ctx.fillStyle = color;
                      ctx.font = `bold ${Math.max(18, size * 4)}px sans-serif`;
                      ctx.fillText(pendingText.value.trim(), pendingText.x, pendingText.y);
                      ctx.restore();
                      pushHistory(activeLayer);
                    }
                    setPendingText(null);
                  }
                }}
              />
            </div>
            <div className="modal-footer">
              <button className="btn" onClick={() => setPendingText(null)}>{t(lang, 'action_cancel')}</button>
              <button
                className="btn btn-primary"
                onClick={() => {
                  if (pendingText.value.trim()) {
                    const ctx = activeCanvas()?.getContext('2d');
                    if (ctx) {
                      ctx.save();
                      ctx.fillStyle = color;
                      ctx.font = `bold ${Math.max(18, size * 4)}px sans-serif`;
                      ctx.fillText(pendingText.value.trim(), pendingText.x, pendingText.y);
                      ctx.restore();
                      pushHistory(activeLayer);
                    }
                  }
                  setPendingText(null);
                }}
              >
                {t(lang, 'action_add')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
