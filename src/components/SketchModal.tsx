import { useEffect, useRef, useState } from 'react';
import {
  Circle,
  Eraser,
  Grid3x3,
  Highlighter,
  Image as ImageIcon,
  Minus,
  MoveUpRight,
  Pen,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
  X,
} from 'lucide-react';
import type { Language } from '../types/project';
import { t } from '../i18n';
import { pickImageFile } from '../utils/storage';

type Tool = 'pen' | 'marker' | 'line' | 'rect' | 'circle' | 'arrow' | 'text' | 'eraser';

interface Props {
  lang: Language;
  initialImage?: string;
  aspectRatio: '16:9' | '2.39:1' | '4:3' | '9:16';
  title: string;
  onSave: (dataUrl: string) => void;
  onClose: () => void;
}

const SWATCHES = ['#111827', '#e5e7eb', '#ef4444', '#f5b44b', '#10b981', '#38bdf8', '#a855f7', '#64748b'];

function getDims(aspect: Props['aspectRatio']): [number, number] {
  if (aspect === '2.39:1') return [960, 402];
  if (aspect === '4:3') return [800, 600];
  if (aspect === '9:16') return [450, 800];
  return [960, 540];
}

export function SketchModal({ lang, initialImage, aspectRatio, title, onSave, onClose }: Props) {
  const [cw, ch] = getDims(aspectRatio);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<Tool>('pen');
  const [color, setColor] = useState('#111827');
  const [size, setSize] = useState(4);
  const [showThirds, setShowThirds] = useState(true);
  const [history, setHistory] = useState<ImageData[]>([]);
  const [historyIdx, setHistoryIdx] = useState(-1);

  const drawing = useRef(false);
  const startPt = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const snapshotRef = useRef<ImageData | null>(null);

  const pushHistory = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setHistory((prev) => {
      const base = prev.slice(0, historyIdx + 1);
      const next = [...base, snap].slice(-30);
      setHistoryIdx(next.length - 1);
      return next;
    });
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (initialImage) {
      const img = new Image();
      img.onload = () => {
        const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
        pushHistory();
      };
      img.onerror = () => pushHistory();
      img.src = initialImage;
    } else {
      pushHistory();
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
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = size * 3;
      ctx.globalAlpha = 1;
    } else if (tool === 'marker') {
      ctx.strokeStyle = color;
      ctx.lineWidth = size * 4;
      ctx.globalAlpha = 0.28;
    } else {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = size;
      ctx.globalAlpha = 1;
    }
  };

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const pt = getCoords(e);

    if (tool === 'text') {
      const label = window.prompt(t(lang, 'sketch_textPrompt'));
      if (label) {
        ctx.save();
        ctx.fillStyle = color;
        ctx.font = `bold ${Math.max(16, size * 4)}px sans-serif`;
        ctx.fillText(label, pt.x, pt.y);
        ctx.restore();
        pushHistory();
      }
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
    const canvas = canvasRef.current;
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
        const head = Math.max(14, size * 3);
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
    pushHistory();
  };

  const undo = () => {
    if (historyIdx <= 0) return;
    const nextIdx = historyIdx - 1;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && history[nextIdx]) {
      ctx.putImageData(history[nextIdx], 0, 0);
      setHistoryIdx(nextIdx);
    }
  };

  const redo = () => {
    if (historyIdx >= history.length - 1) return;
    const nextIdx = historyIdx + 1;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx && history[nextIdx]) {
      ctx.putImageData(history[nextIdx], 0, 0);
      setHistoryIdx(nextIdx);
    }
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    pushHistory();
  };

  const loadBg = async () => {
    const dataUrl = await pickImageFile(1280);
    if (!dataUrl) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(canvas.width / img.width, canvas.height / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      pushHistory();
    };
    img.src = dataUrl;
  };

  const save = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onSave(canvas.toDataURL('image/png'));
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
      <div className="modal-box" style={{ maxWidth: 1060 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <strong>{t(lang, 'sketch_title')} — {title} ({aspectRatio})</strong>
          <button className="btn btn-ghost btn-icon" onClick={onClose}>
            <X size={16} />
          </button>
        </div>
        <div
          style={{
            padding: '8px 14px',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-panel)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            alignItems: 'center',
          }}
        >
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
                  width: 20,
                  height: 20,
                  borderRadius: '50%',
                  background: sw,
                  border: color === sw ? '2px solid var(--accent)' : '1px solid var(--border)',
                  padding: 0,
                }}
              />
            ))}
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              style={{ width: 24, height: 22, padding: 0, border: 'none', background: 'transparent' }}
            />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}>
            {t(lang, 'sketch_size')}
            <input
              type="range"
              min={1}
              max={18}
              value={size}
              onChange={(e) => setSize(Number(e.target.value))}
              style={{ width: 78 }}
            />
          </label>
          <div className="toolbar-group" style={{ marginLeft: 'auto' }}>
            <button
              className={`btn btn-sm ${showThirds ? 'btn-primary' : ''}`}
              onClick={() => setShowThirds((v) => !v)}
              title={t(lang, 'sketch_thirds')}
            >
              <Grid3x3 size={13} />
            </button>
            <button className="btn btn-sm" onClick={undo} disabled={historyIdx <= 0} title={t(lang, 'sketch_undo')}>
              <Undo2 size={13} />
            </button>
            <button className="btn btn-sm" onClick={redo} disabled={historyIdx >= history.length - 1} title={t(lang, 'sketch_redo')}>
              <Redo2 size={13} />
            </button>
            <button className="btn btn-sm" onClick={loadBg} title={t(lang, 'sketch_bgImage')}>
              <ImageIcon size={13} />
            </button>
            <button className="btn btn-sm btn-danger" onClick={clearCanvas} title={t(lang, 'action_clear')}>
              <Trash2 size={13} />
            </button>
          </div>
        </div>
        <div
          className="modal-body"
          style={{
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            background: '#0b0d12',
          }}
        >
          <div style={{ position: 'relative', maxWidth: '100%', maxHeight: '64vh' }}>
            <canvas
              ref={canvasRef}
              width={cw}
              height={ch}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              style={{
                display: 'block',
                maxWidth: '100%',
                maxHeight: '62vh',
                width: 'auto',
                height: 'auto',
                borderRadius: 6,
                border: '1px solid #334155',
                touchAction: 'none',
                cursor: tool === 'text' ? 'text' : 'crosshair',
                background: '#f8fafc',
              }}
            />
            {showThirds && (
              <svg
                viewBox="0 0 3 3"
                preserveAspectRatio="none"
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: '100%',
                  height: '100%',
                  pointerEvents: 'none',
                }}
              >
                <line x1="1" y1="0" x2="1" y2="3" stroke="rgba(245,180,75,0.45)" strokeWidth="0.015" strokeDasharray="0.08,0.06" />
                <line x1="2" y1="0" x2="2" y2="3" stroke="rgba(245,180,75,0.45)" strokeWidth="0.015" strokeDasharray="0.08,0.06" />
                <line x1="0" y1="1" x2="3" y2="1" stroke="rgba(245,180,75,0.45)" strokeWidth="0.015" strokeDasharray="0.08,0.06" />
                <line x1="0" y1="2" x2="3" y2="2" stroke="rgba(245,180,75,0.45)" strokeWidth="0.015" strokeDasharray="0.08,0.06" />
              </svg>
            )}
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn" onClick={onClose}>{t(lang, 'action_cancel')}</button>
          <button className="btn btn-primary" onClick={save}>{t(lang, 'sketch_savePanel')}</button>
        </div>
      </div>
    </div>
  );
}
