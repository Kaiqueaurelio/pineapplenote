import { useEffect, useMemo, useRef, useState } from "react";
import type { StudyPair } from "@/components/extra-games";

/**
 * Palácio da memória 3D de verdade, sem dependência nova: renderizador em
 * canvas com projeção em perspectiva (salas, paredes, pedestais e objetos),
 * câmera em primeira pessoa com WASD/setas e mouse (arrastar ou pointer
 * lock). Cada conceito da nota mora num cômodo; chegue perto do objeto e
 * revele com Espaço/clique. Depois, teste de recordação por cômodo.
 */

const ROOMS = [
  { name: "Entrada", emoji: "🚪", color: "#FDE68A", floor: "#FEF3C7" },
  { name: "Sala", emoji: "🛋️", color: "#BFDBFE", floor: "#DBEAFE" },
  { name: "Cozinha", emoji: "🍳", color: "#FECACA", floor: "#FEE2E2" },
  { name: "Quarto", emoji: "🛏️", color: "#DDD6FE", floor: "#EDE9FE" },
  { name: "Banheiro", emoji: "🛁", color: "#A5F3FC", floor: "#CFFAFE" },
  { name: "Quintal", emoji: "🌳", color: "#BBF7D0", floor: "#DCFCE7" },
  { name: "Garagem", emoji: "🚗", color: "#E5E7EB", floor: "#F3F4F6" },
  { name: "Escritório", emoji: "💻", color: "#FBCFE8", floor: "#FCE7F3" },
] as const;

const ROOM_W = 8; // largura (x) de cada cômodo
const ROOM_D = 8; // profundidade (z)
const WALL_H = 3.2;

type Vec = { x: number; y: number; z: number };
type Face = { points: Vec[]; fill: string; depth: number };
type Label = { x: number; y: number; scale: number; text: string; sub?: string };

function shade(hex: string, factor: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * factor));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * factor));
  const b = Math.min(255, Math.round((n & 255) * factor));
  return `rgb(${r},${g},${b})`;
}

export function MemoryPalace3D({ pairs }: { pairs: StudyPair[] }) {
  const items = useMemo(() => pairs.slice(0, ROOMS.length), [pairs]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const keysRef = useRef<Set<string>>(new Set());
  const camRef = useRef({ x: 0, z: 3.4, yaw: 0, pitch: 0 });
  const [phase, setPhase] = useState<"tour" | "recall">("tour");
  const [revealed, setRevealed] = useState<Set<number>>(new Set());
  const [nearRoom, setNearRoom] = useState(0);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [checked, setChecked] = useState(false);
  const [locked, setLocked] = useState(false);
  const stateRef = useRef({ phase, revealed, items });
  stateRef.current = { phase, revealed, items };

  const roomCenterX = (index: number) => index * ROOM_W;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !items.length) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(320, Math.round(rect.width * dpr));
      canvas.height = Math.max(240, Math.round(rect.height * dpr));
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const cam = camRef.current;
      const keys = keysRef.current;
      const speed = 4.2;
      const sin = Math.sin(cam.yaw);
      const cos = Math.cos(cam.yaw);
      let mx = 0;
      let mz = 0;
      if (keys.has("w") || keys.has("arrowup")) mz -= 1;
      if (keys.has("s") || keys.has("arrowdown")) mz += 1;
      if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
      if (keys.has("d") || keys.has("arrowright")) mx += 1;
      if (keys.has("q")) cam.yaw -= 1.8 * dt;
      if (keys.has("e")) cam.yaw += 1.8 * dt;
      const len = Math.hypot(mx, mz) || 1;
      cam.x += ((mx * cos - mz * sin) / len) * speed * dt * (mx || mz ? 1 : 0);
      cam.z += ((mz * cos + mx * sin) / len) * speed * dt * (mx || mz ? 1 : 0);
      const maxX = (items.length - 1) * ROOM_W + ROOM_W / 2 - 0.6;
      cam.x = Math.max(-ROOM_W / 2 + 0.6, Math.min(maxX, cam.x));
      cam.z = Math.max(-ROOM_D / 2 + 0.7, Math.min(ROOM_D / 2 - 0.7, cam.z));

      const nearest = Math.max(0, Math.min(items.length - 1, Math.round(cam.x / ROOM_W)));
      setNearRoom((value) => (value === nearest ? value : nearest));

      draw(ctx, canvas, cam, stateRef.current);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [items.length]);

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      const key = event.key.toLowerCase();
      if (
        ["w", "a", "s", "d", "q", "e", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(
          key,
        )
      ) {
        keysRef.current.add(key);
        if (key.startsWith("arrow")) event.preventDefault();
      }
      if (event.key === " " && stateRef.current.phase === "tour") {
        event.preventDefault();
        revealNear();
      }
    };
    const up = (event: KeyboardEvent) => keysRef.current.delete(event.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onLock = () => setLocked(document.pointerLockElement === canvasRef.current);
    document.addEventListener("pointerlockchange", onLock);
    return () => document.removeEventListener("pointerlockchange", onLock);
  }, []);

  function revealNear() {
    const cam = camRef.current;
    const nearest = Math.max(0, Math.min(items.length - 1, Math.round(cam.x / ROOM_W)));
    if (Math.abs(cam.x - roomCenterX(nearest)) < 3.4) {
      setRevealed((current) => new Set(current).add(nearest));
    }
  }

  function goToRoom(index: number) {
    camRef.current.x = roomCenterX(index);
    camRef.current.z = 3.2;
    camRef.current.yaw = 0;
    setNearRoom(index);
  }

  if (!items.length) return null;
  const current = items[nearRoom];
  const correctCount = items.filter(
    (item, index) => (answers[index] ?? "").trim().toLowerCase() === item.term.trim().toLowerCase(),
  ).length;

  return (
    <section className="rounded-3xl border border-[#E5E7EB] bg-white p-4 sm:p-6">
      <h3 className="text-lg font-bold">🏰 Palácio da memória 3D</h3>
      <p className="mt-1 text-sm leading-6 text-[#6B7280]">
        Ande pelo palácio em primeira pessoa com <strong>WASD</strong> ou setas, olhe ao redor
        arrastando o mouse (ou clique em “Travar mouse”), chegue perto do objeto de cada cômodo e
        revele o conceito com <strong>Espaço</strong>. Depois teste sua recordação.
      </p>

      <div
        ref={wrapRef}
        className="relative mt-4 overflow-hidden rounded-3xl border border-[#E5E7EB]"
      >
        <canvas
          ref={canvasRef}
          aria-label="Palácio da memória em 3D. Use WASD para andar e o mouse para olhar."
          className="block h-[340px] w-full touch-none bg-[#EEF0F6] sm:h-[420px]"
          onPointerDown={(event) => {
            const canvas = canvasRef.current;
            if (!canvas) return;
            canvas.setPointerCapture(event.pointerId);
            let lastX = event.clientX;
            let lastY = event.clientY;
            const move = (ev: PointerEvent) => {
              camRef.current.yaw -= (ev.clientX - lastX) * 0.005;
              camRef.current.pitch = Math.max(
                -0.55,
                Math.min(0.55, camRef.current.pitch - (ev.clientY - lastY) * 0.004),
              );
              lastX = ev.clientX;
              lastY = ev.clientY;
            };
            const up = () => {
              canvas.removeEventListener("pointermove", move);
              canvas.removeEventListener("pointerup", up);
            };
            canvas.addEventListener("pointermove", move);
            canvas.addEventListener("pointerup", up);
          }}
          onMouseMove={(event) => {
            if (!locked) return;
            camRef.current.yaw -= event.movementX * 0.0028;
            camRef.current.pitch = Math.max(
              -0.55,
              Math.min(0.55, camRef.current.pitch - event.movementY * 0.0025),
            );
          }}
          onClick={() => {
            if (phase === "tour") revealNear();
          }}
        />
        <div className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/55 px-3 py-1 text-xs font-bold text-white">
          {ROOMS[nearRoom].emoji} {ROOMS[nearRoom].name} · cômodo {nearRoom + 1} de {items.length}
        </div>
        <div className="absolute bottom-3 right-3 flex gap-2">
          <button
            type="button"
            className="inline-flex min-h-10 items-center rounded-full bg-white/90 px-3 text-xs font-bold shadow"
            onClick={() => {
              if (locked) document.exitPointerLock();
              else canvasRef.current?.requestPointerLock();
            }}
          >
            {locked ? "Soltar mouse (Esc)" : "🖱️ Travar mouse"}
          </button>
        </div>
        {/* Controles de toque */}
        <div className="absolute bottom-3 left-3 grid grid-cols-3 gap-1 sm:hidden">
          {["", "w", "", "a", "s", "d"].map((key, index) =>
            key ? (
              <button
                key={index}
                type="button"
                aria-label={`Andar ${key.toUpperCase()}`}
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/85 text-sm font-black shadow"
                onPointerDown={() => keysRef.current.add(key)}
                onPointerUp={() => keysRef.current.delete(key)}
                onPointerLeave={() => keysRef.current.delete(key)}
              >
                {key.toUpperCase()}
              </button>
            ) : (
              <span key={index} />
            ),
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Ir para um cômodo">
        {items.map((item, index) => (
          <button
            key={index}
            type="button"
            onClick={() => goToRoom(index)}
            aria-current={index === nearRoom}
            className={`inline-flex min-h-10 items-center gap-1 rounded-full border px-3 text-xs font-bold transition ${
              index === nearRoom
                ? "border-[#A855F7] bg-[#F5F3FF] text-[#7C3AED]"
                : "border-[#E5E7EB] bg-white hover:border-[#DDD6FE]"
            }`}
          >
            {ROOMS[index].emoji} {ROOMS[index].name}
            {revealed.has(index) ? " ✓" : ""}
          </button>
        ))}
      </div>

      {phase === "tour" ? (
        <div className="mt-4 rounded-2xl bg-[#F5F3FF] p-4 text-center">
          {revealed.has(nearRoom) ? (
            <>
              <p className="break-words text-xl font-black [overflow-wrap:anywhere]">
                {current.term}
              </p>
              <p className="mx-auto mt-1 max-w-md break-words text-sm leading-6 text-[#374151]">
                {current.definition}
              </p>
              <p className="mt-2 text-xs text-[#9CA3AF]">
                Imagine este conceito de um jeito exagerado neste cômodo — é isso que fixa.
              </p>
            </>
          ) : (
            <button
              type="button"
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-bold text-white"
              onClick={revealNear}
            >
              Revelar conceito deste cômodo (Espaço)
            </button>
          )}
          <div className="mt-4">
            <button
              type="button"
              disabled={revealed.size < items.length}
              className="inline-flex min-h-11 items-center justify-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-bold text-white disabled:opacity-50"
              onClick={() => {
                setPhase("recall");
                setChecked(false);
              }}
            >
              {revealed.size < items.length
                ? `Revele todos (${revealed.size}/${items.length})`
                : "Testar minha memória"}
            </button>
          </div>
        </div>
      ) : (
        <div className="mt-4 space-y-3">
          <p className="text-sm font-semibold">
            Sem olhar: qual conceito mora em cada cômodo? Escreva o nome exato.
          </p>
          {items.map((item, index) => {
            const ok =
              (answers[index] ?? "").trim().toLowerCase() === item.term.trim().toLowerCase();
            return (
              <label key={index} className="block">
                <span className="text-sm font-bold">
                  {ROOMS[index].emoji} {ROOMS[index].name}
                  {checked && (ok ? " ✓" : ` ✗ — era: ${item.term}`)}
                </span>
                <input
                  value={answers[index] ?? ""}
                  disabled={checked}
                  onChange={(event) =>
                    setAnswers((value) => ({ ...value, [index]: event.target.value }))
                  }
                  className={`mt-1 min-h-11 w-full rounded-xl border bg-white px-3 text-base outline-none focus:border-[#A855F7] sm:text-sm ${
                    checked ? (ok ? "border-[#6EE7B7]" : "border-[#FCA5A5]") : "border-[#E5E7EB]"
                  }`}
                  placeholder="Conceito deste cômodo…"
                />
              </label>
            );
          })}
          <div className="flex flex-wrap gap-2">
            {!checked ? (
              <button
                type="button"
                className="inline-flex min-h-11 items-center rounded-full bg-[linear-gradient(90deg,#A855F7,#7C3AED,#4F46E5)] px-5 text-sm font-bold text-white"
                onClick={() => setChecked(true)}
              >
                Conferir
              </button>
            ) : (
              <>
                <span className="inline-flex min-h-11 items-center rounded-full bg-[#EDE9FE] px-4 text-sm font-bold text-[#7C3AED]">
                  Você lembrou {correctCount} de {items.length}
                </span>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center rounded-full border border-[#E5E7EB] bg-white px-4 text-sm font-bold"
                  onClick={() => {
                    setPhase("tour");
                    setRevealed(new Set());
                    setAnswers({});
                    goToRoom(0);
                  }}
                >
                  Passear de novo
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function draw(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  cam: { x: number; z: number; yaw: number; pitch: number },
  state: { phase: string; revealed: Set<number>; items: StudyPair[] },
) {
  const W = canvas.width;
  const H = canvas.height;
  const eyeY = 1.65;
  const focal = H * 0.95;
  const sinY = Math.sin(cam.yaw);
  const cosY = Math.cos(cam.yaw);
  const sinP = Math.sin(cam.pitch);
  const cosP = Math.cos(cam.pitch);

  const project = (p: Vec): { x: number; y: number; depth: number } | null => {
    const dx = p.x - cam.x;
    const dy = p.y - eyeY;
    const dz = p.z - cam.z;
    // yaw: frente é -z quando yaw=0
    const rx = dx * cosY - dz * sinY;
    const rz = dx * sinY + dz * cosY;
    const depth = -rz;
    if (depth < 0.25) return null;
    const py = dy * cosP - depth * sinP;
    return {
      x: W / 2 + (rx / depth) * focal,
      y: H / 2 - (py / depth) * focal,
      depth,
    };
  };

  // céu/teto e chão base
  ctx.fillStyle = "#E0E7FF";
  ctx.fillRect(0, 0, W, H / 2);
  ctx.fillStyle = "#EDE9FE";
  ctx.fillRect(0, H / 2, W, H / 2);

  const faces: Face[] = [];
  const labels: Label[] = [];
  const addBox = (
    cx: number,
    cz: number,
    w: number,
    d: number,
    h: number,
    color: string,
    y0 = 0,
  ) => {
    const x1 = cx - w / 2;
    const x2 = cx + w / 2;
    const z1 = cz - d / 2;
    const z2 = cz + d / 2;
    const quads: { points: Vec[]; factor: number }[] = [
      // frente (-z), trás, esquerda, direita, topo
      {
        points: [
          { x: x1, y: y0, z: z1 },
          { x: x2, y: y0, z: z1 },
          { x: x2, y: y0 + h, z: z1 },
          { x: x1, y: y0 + h, z: z1 },
        ],
        factor: 0.82,
      },
      {
        points: [
          { x: x2, y: y0, z: z2 },
          { x: x1, y: y0, z: z2 },
          { x: x1, y: y0 + h, z: z2 },
          { x: x2, y: y0 + h, z: z2 },
        ],
        factor: 0.95,
      },
      {
        points: [
          { x: x1, y: y0, z: z2 },
          { x: x1, y: y0, z: z1 },
          { x: x1, y: y0 + h, z: z1 },
          { x: x1, y: y0 + h, z: z2 },
        ],
        factor: 0.72,
      },
      {
        points: [
          { x: x2, y: y0, z: z1 },
          { x: x2, y: y0, z: z2 },
          { x: x2, y: y0 + h, z: z2 },
          { x: x2, y: y0 + h, z: z1 },
        ],
        factor: 0.88,
      },
      {
        points: [
          { x: x1, y: y0 + h, z: z1 },
          { x: x2, y: y0 + h, z: z1 },
          { x: x2, y: y0 + h, z: z2 },
          { x: x1, y: y0 + h, z: z2 },
        ],
        factor: 1.08,
      },
    ];
    for (const quad of quads) {
      const depths = quad.points.map((p) => {
        const dx = p.x - cam.x;
        const dz = p.z - cam.z;
        return -(dx * sinY + dz * cosY);
      });
      faces.push({
        points: quad.points,
        fill: shade(color, quad.factor),
        depth: depths.reduce((a, b) => a + b, 0) / depths.length,
      });
    }
  };

  state.items.forEach((item, index) => {
    const room = ROOMS[index];
    const cx = index * ROOM_W;
    const x1 = cx - ROOM_W / 2;
    const x2 = cx + ROOM_W / 2;
    const z1 = -ROOM_D / 2;
    const z2 = ROOM_D / 2;
    // piso do cômodo
    faces.push({
      points: [
        { x: x1, y: 0, z: z1 },
        { x: x2, y: 0, z: z1 },
        { x: x2, y: 0, z: z2 },
        { x: x1, y: 0, z: z2 },
      ],
      fill: room.floor,
      depth: 0,
    });
    // parede do fundo e laterais (com abertura visual entre cômodos)
    faces.push({
      points: [
        { x: x1, y: 0, z: z1 },
        { x: x2, y: 0, z: z1 },
        { x: x2, y: WALL_H, z: z1 },
        { x: x1, y: WALL_H, z: z1 },
      ],
      fill: shade(room.color, 0.92),
      depth: 0,
    });
    faces.push({
      points: [
        { x: x1, y: 0, z: z2 },
        { x: x2, y: 0, z: z2 },
        { x: x2, y: WALL_H, z: z2 },
        { x: x1, y: WALL_H, z: z2 },
      ],
      fill: shade(room.color, 0.78),
      depth: 0,
    });
    if (index === 0) {
      faces.push({
        points: [
          { x: x1, y: 0, z: z2 },
          { x: x1, y: 0, z: z1 },
          { x: x1, y: WALL_H, z: z1 },
          { x: x1, y: WALL_H, z: z2 },
        ],
        fill: shade(room.color, 0.7),
        depth: 0,
      });
    }
    if (index === state.items.length - 1) {
      faces.push({
        points: [
          { x: x2, y: 0, z: z1 },
          { x: x2, y: 0, z: z2 },
          { x: x2, y: WALL_H, z: z2 },
          { x: x2, y: WALL_H, z: z1 },
        ],
        fill: shade(room.color, 0.84),
        depth: 0,
      });
    }
    // divisória parcial entre cômodos (porta no meio)
    if (index > 0) {
      for (const [za, zb] of [
        [z1, -1.1],
        [1.1, z2],
      ] as const) {
        faces.push({
          points: [
            { x: x1, y: 0, z: zb },
            { x: x1, y: 0, z: za },
            { x: x1, y: WALL_H, z: za },
            { x: x1, y: WALL_H, z: zb },
          ],
          fill: shade(room.color, 0.66),
          depth: 0,
        });
      }
    }
    // pedestal + objeto do conceito
    addBox(cx, -1.6, 1.5, 1.0, 0.95, "#FFFFFF");
    addBox(cx, -1.6, 0.85, 0.65, 0.85, "#7C3AED", 0.95);
    // móvel decorativo do cômodo
    addBox(cx - 2.6, -3.1, 1.6, 0.8, 1.15, room.color);
    addBox(cx + 2.7, 2.9, 1.1, 1.1, 0.75, room.color);

    const labelPoint = project({ x: cx, y: 2.35, z: -1.6 });
    if (labelPoint) {
      const shown = state.phase === "tour" && state.revealed.has(index);
      labels.push({
        x: labelPoint.x,
        y: labelPoint.y,
        scale: Math.max(0.45, Math.min(1.6, 3.2 / labelPoint.depth)),
        text: shown ? item.term : "?",
        sub: `${room.emoji} ${room.name}`,
      });
    }
  });

  // profundidade média para ordenar (pintor)
  for (const face of faces) {
    if (!face.depth) {
      face.depth =
        face.points.reduce((sum, p) => {
          const dx = p.x - cam.x;
          const dz = p.z - cam.z;
          return sum - (dx * sinY + dz * cosY);
        }, 0) / face.points.length;
    }
  }
  faces.sort((a, b) => b.depth - a.depth);

  for (const face of faces) {
    const projected = face.points.map(project);
    if (projected.some((p) => !p)) continue;
    ctx.beginPath();
    projected.forEach((p, i) => {
      if (!p) return;
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = face.fill;
    ctx.fill();
    ctx.strokeStyle = "rgba(17,24,39,0.10)";
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  for (const label of labels.sort((a, b) => a.scale - b.scale)) {
    const font = Math.round(30 * label.scale);
    ctx.font = `800 ${font}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    const width = Math.max(ctx.measureText(label.text).width, 70 * label.scale) + 22;
    const height = font + 30 * label.scale;
    ctx.fillStyle = "rgba(255,255,255,0.94)";
    ctx.beginPath();
    ctx.roundRect(label.x - width / 2, label.y - height, width, height, 14);
    ctx.fill();
    ctx.strokeStyle = "rgba(124,58,237,0.35)";
    ctx.stroke();
    ctx.fillStyle = "#111827";
    ctx.fillText(label.text, label.x, label.y - 24 * label.scale, width - 14);
    ctx.font = `600 ${Math.round(15 * label.scale)}px system-ui, sans-serif`;
    ctx.fillStyle = "#6B7280";
    ctx.fillText(label.sub ?? "", label.x, label.y - 6 * label.scale);
  }

  // mira central
  ctx.strokeStyle = "rgba(17,24,39,0.45)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W / 2 - 9, H / 2);
  ctx.lineTo(W / 2 + 9, H / 2);
  ctx.moveTo(W / 2, H / 2 - 9);
  ctx.lineTo(W / 2, H / 2 + 9);
  ctx.stroke();
}
