import { useEffect, useRef } from "react";
import { IcPen, IcX } from "./ui";

interface Props {
  onCapture: (dataUrl: string) => void;
  onInkChange?: (hasInk: boolean) => void;
}

const W = 720;
const H = 240;

export default function SignaturePad({ onCapture, onInkChange }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const hasInk = useRef(false);

  useEffect(() => {
    const c = canvasRef.current;
    if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = W * dpr;
    c.height = H * dpr;
    const ctx = c.getContext("2d");
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineWidth = 2.8;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#123757";
  }, []);

  const pos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = pos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 0.01, y + 0.01);
    ctx.stroke();
  };

  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    hasInk.current = true;
    onInkChange?.(true);
    onCapture(canvasRef.current?.toDataURL("image/png") ?? "");
  };

  const clear = () => {
    const c = canvasRef.current;
    const ctx = c?.getContext("2d");
    if (!c || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.restore();
    void dpr;
    hasInk.current = false;
    onInkChange?.(false);
    onCapture("");
  };

  return (
    <div className="border border-line bg-white">
      <div className="relative">
        <canvas
          ref={canvasRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          className="pad-surface w-full block"
          style={{ height: "11.5rem" }}
        />
        {/* repères visuels */}
        <div className="pointer-events-none absolute inset-x-6 bottom-9 border-b border-dashed border-line" />
        <span className="pointer-events-none absolute left-6 bottom-10 text-royal font-display font-bold text-lg leading-none select-none">
          ×
        </span>
        <span className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] font-mono uppercase tracking-[0.14em] text-ink/45 select-none">
          Signature de la personne contrôlée
        </span>
      </div>
      <div className="flex items-center justify-between border-t border-line bg-paper/70 px-3 py-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wide text-ink/60">
          <IcPen className="w-3.5 h-3.5 text-royal" /> Tracer à la souris ou au doigt
        </span>
        <button
          type="button"
          onClick={clear}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wide text-crimson border border-crimson/40 hover:bg-crimson hover:text-white transition-colors cursor-pointer"
        >
          <IcX className="w-3.5 h-3.5" /> Effacer
        </button>
      </div>
    </div>
  );
}
