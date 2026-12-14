import { Minus, Plus, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";

export type MindMapData = {
  center: string;
  branches: { title: string; children: string[] }[];
};

const BRANCH_COLORS = ["#A855F7", "#EC4899", "#F59E0B", "#10B981", "#3B82F6", "#F97316", "#14B8A6"];

/** Mapa mental interativo: arrastar para mover, botões/scroll para zoom. */
export function MindMap({ data }: { data: MindMapData }) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    startX: number;
    startY: number;
    x: number;
    y: number;
    ratio: number;
  } | null>(null);

  const width = 900;
  const height = 620;
  const cx = width / 2;
  const cy = height / 2;
  const branches = data.branches.slice(0, 7);

  const nodes = branches.map((branch, index) => {
    const angle = (index / Math.max(1, branches.length)) * Math.PI * 2 - Math.PI / 2;
    const bx = cx + Math.cos(angle) * 270;
    const by = cy + Math.sin(angle) * 200;
    const children = branch.children.slice(0, 5).map((child, childIndex, list) => {
      const spread = (childIndex - (list.length - 1) / 2) * 0.42;
      const childAngle = angle + spread;
      return {
        label: child,
        x: bx + Math.cos(childAngle) * 150,
        y: by + Math.sin(childAngle) * 105,
      };
    });
    return {
      ...branch,
      x: bx,
      y: by,
      color: BRANCH_COLORS[index % BRANCH_COLORS.length],
      children,
    };
  });

  return (
    <div className="relative max-w-full overflow-hidden rounded-3xl border border-[#E5E7EB] bg-[#F3F4F8]">
      <div className="absolute right-3 top-3 z-10 flex gap-1.5">
        <button
          type="button"
          aria-label="Diminuir zoom"
          onClick={() => setScale((value) => Math.max(0.4, value - 0.15))}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
        >
          <Minus size={17} />
        </button>
        <button
          type="button"
          aria-label="Aumentar zoom"
          onClick={() => setScale((value) => Math.min(2.5, value + 0.15))}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
        >
          <Plus size={17} />
        </button>
        <button
          type="button"
          aria-label="Centralizar mapa"
          onClick={() => {
            setScale(1);
            setOffset({ x: 0, y: 0 });
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white shadow-sm transition hover:bg-[#EDE9FE]"
        >
          <RotateCcw size={16} />
        </button>
      </div>
      <p className="absolute bottom-3 left-3 z-10 max-w-[calc(100%-1.5rem)] truncate rounded-full bg-white/90 px-3 py-1 text-xs text-[#6B7280]">
        Arraste para mover · {Math.round(scale * 100)}%
      </p>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        className="h-[56dvh] min-h-[320px] w-full cursor-grab touch-none active:cursor-grabbing sm:h-[62dvh]"
        role="img"
        aria-label={`Mapa mental de ${data.center}`}
        onPointerDown={(event) => {
          const rect = event.currentTarget.getBoundingClientRect();
          dragRef.current = {
            startX: event.clientX,
            startY: event.clientY,
            x: offset.x,
            y: offset.y,
            // Com slice, 1px da tela vale mais de 1 unidade do viewBox no mobile.
            ratio: Math.max(width / Math.max(1, rect.width), height / Math.max(1, rect.height)),
          };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag) return;
          setOffset({
            x: drag.x + (event.clientX - drag.startX) * drag.ratio,
            y: drag.y + (event.clientY - drag.startY) * drag.ratio,
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onWheel={(event) => {
          setScale((value) =>
            Math.min(2.5, Math.max(0.4, value + (event.deltaY < 0 ? 0.08 : -0.08))),
          );
        }}
      >
        <defs>
          <linearGradient id="pineapple-center" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#A855F7" />
            <stop offset="55%" stopColor="#7C3AED" />
            <stop offset="100%" stopColor="#4F46E5" />
          </linearGradient>
        </defs>
        <g transform={`translate(${offset.x} ${offset.y}) scale(${scale})`}>
          {nodes.map((node) => (
            <g key={node.title}>
              <line x1={cx} y1={cy} x2={node.x} y2={node.y} stroke={node.color} strokeWidth={3} />
              {node.children.map((child) => (
                <line
                  key={child.label}
                  x1={node.x}
                  y1={node.y}
                  x2={child.x}
                  y2={child.y}
                  stroke={node.color}
                  strokeWidth={1.6}
                  opacity={0.55}
                />
              ))}
            </g>
          ))}
          {nodes.map((node) => (
            <g key={`n-${node.title}`}>
              {node.children.map((child) => (
                <g key={child.label}>
                  <rect
                    x={child.x - 72}
                    y={child.y - 20}
                    width={144}
                    height={40}
                    rx={14}
                    fill="#FFFFFF"
                    stroke={node.color}
                    strokeWidth={1.4}
                  />
                  <text
                    x={child.x}
                    y={child.y + 4}
                    textAnchor="middle"
                    fontSize={11.5}
                    fill="#374151"
                  >
                    {child.label.length > 26 ? `${child.label.slice(0, 25)}…` : child.label}
                  </text>
                </g>
              ))}
              <rect
                x={node.x - 88}
                y={node.y - 27}
                width={176}
                height={54}
                rx={18}
                fill={node.color}
              />
              <text
                x={node.x}
                y={node.y + 5}
                textAnchor="middle"
                fontSize={14}
                fontWeight={700}
                fill="#FFFFFF"
              >
                {node.title.length > 24 ? `${node.title.slice(0, 23)}…` : node.title}
              </text>
            </g>
          ))}
          <rect
            x={cx - 115}
            y={cy - 40}
            width={230}
            height={80}
            rx={24}
            fill="url(#pineapple-center)"
          />
          <text x={cx} y={cy - 6} textAnchor="middle" fontSize={13} fill="#C4B5FD">
            🍍 Tema central
          </text>
          <text
            x={cx}
            y={cy + 20}
            textAnchor="middle"
            fontSize={16}
            fontWeight={800}
            fill="#FFFFFF"
          >
            {data.center.length > 30 ? `${data.center.slice(0, 29)}…` : data.center}
          </text>
        </g>
      </svg>
    </div>
  );
}
