// 2D Canvas 直接描き込み式「フェイスペイント」エディタ
import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Pen, Trash2, Undo2 } from 'lucide-react';
import { PAINT_PALETTE } from '../../data/styleOptions';

interface FacePaintCanvasProps {
  dataUrl: string | null;
  skinColor: string;
  onChange: (nextDataUrl: string | null) => void;
}

const SIZE = 512;

export const FacePaintCanvas: React.FC<FacePaintCanvasProps> = ({
  dataUrl,
  skinColor,
  onChange,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [tool, setTool] = useState<'pen' | 'eraser'>('pen');
  const [color, setColor] = useState<string>(PAINT_PALETTE[0]);
  const [brushSize, setBrushSize] = useState<number>(14);
  const [history, setHistory] = useState<Array<string | null>>([]);
  const drawingRef = useRef(false);
  const lastPosRef = useRef<{ x: number; y: number } | null>(null);

  // 住人切替や外部データ読み込み時にキャンバスを同期
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!dataUrl) return;

    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.drawImage(img, 0, 0, SIZE, SIZE);
    };
    img.src = dataUrl;
  }, [dataUrl]);

  const getCanvasPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * SIZE,
      y: ((e.clientY - rect.top) / rect.height) * SIZE,
    };
  };

  const commitCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onChange(canvas.toDataURL('image/png'));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture(e.pointerId);

    // Undo用に現在状態を退避
    setHistory((prev) => [...prev.slice(-14), dataUrl]);

    drawingRef.current = true;
    const pos = getCanvasPos(e);
    lastPosRef.current = pos;

    const ctx = canvas.getContext('2d')!;
    ctx.save();
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, brushSize / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    const pos = getCanvasPos(e);
    const prev = lastPosRef.current ?? pos;

    ctx.save();
    ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = brushSize;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(prev.x, prev.y);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    ctx.restore();

    lastPosRef.current = pos;
  };

  const handlePointerUp = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    lastPosRef.current = null;
    commitCanvas();
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    onChange(previous);
  };

  const handleClear = () => {
    setHistory((prev) => [...prev.slice(-14), dataUrl]);
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext('2d');
      ctx?.clearRect(0, 0, SIZE, SIZE);
    }
    onChange(null);
  };

  return (
    <div className="paint-editor">
      <p className="paint-desc">
        ほっぺに星やハート、ひげやキズなど、顔に直接ペイントできます（3Dモデルに即座に合成されます）。
      </p>

      <div className="paint-toolbar">
        <button
          type="button"
          className={`mini-btn ${tool === 'pen' ? 'active' : ''}`}
          onClick={() => setTool('pen')}
        >
          <Pen size={14} /> ペン
        </button>
        <button
          type="button"
          className={`mini-btn ${tool === 'eraser' ? 'active' : ''}`}
          onClick={() => setTool('eraser')}
        >
          <Eraser size={14} /> 消しゴム
        </button>
        <button
          type="button"
          className="mini-btn"
          onClick={handleUndo}
          disabled={history.length === 0}
        >
          <Undo2 size={14} /> もどす
        </button>
        <button type="button" className="mini-btn danger" onClick={handleClear}>
          <Trash2 size={14} /> 全クリア
        </button>
      </div>

      <div className="paint-controls-row">
        <div className="swatch-row">
          {PAINT_PALETTE.map((c) => (
            <button
              key={c}
              type="button"
              className={`color-swatch ${color === c && tool === 'pen' ? 'selected' : ''}`}
              style={{ backgroundColor: c }}
              onClick={() => {
                setColor(c);
                setTool('pen');
              }}
              aria-label={`ペイント色 ${c}`}
            />
          ))}
          <input
            type="color"
            value={color}
            onChange={(e) => {
              setColor(e.target.value);
              setTool('pen');
            }}
            className="color-picker-inline"
            title="カスタムカラー"
          />
        </div>

        <label className="slider-inline">
          <span>太さ {brushSize}px</span>
          <input
            type="range"
            min={4}
            max={48}
            value={brushSize}
            onChange={(e) => setBrushSize(Number(e.target.value))}
          />
        </label>
      </div>

      <div className="paint-canvas-frame" style={{ backgroundColor: skinColor }}>
        {/* 位置合わせ用の薄いガイド */}
        <svg className="paint-guide" viewBox="0 0 512 512" aria-hidden="true">
          <ellipse cx="256" cy="256" rx="220" ry="230" fill="none" stroke="rgba(0,0,0,0.12)" strokeDasharray="8 8" strokeWidth="3" />
          <circle cx="182" cy="220" r="26" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="2" />
          <circle cx="330" cy="220" r="26" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="2" />
          <path d="M 216 355 Q 256 385 296 355" fill="none" stroke="rgba(0,0,0,0.12)" strokeWidth="2" />
        </svg>

        <canvas
          ref={canvasRef}
          width={SIZE}
          height={SIZE}
          className="paint-canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
        />
      </div>
    </div>
  );
};
