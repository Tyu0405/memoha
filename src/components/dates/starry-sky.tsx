"use client";

import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Maximize2, Minus, Plus, RotateCcw, Sparkles } from "lucide-react";
import { JourneySummary, formatDate, statusLabel, themeColors, timeSlotLabel } from "./date-types.ts";

interface Props {
  journeys: JourneySummary[];
  onOpen: (journeyId: string) => void;
}

type Point = { x: number; y: number };
type PlottedJourney = { journey: JourneySummary; center: Point; stops: Point[] };
type Tip = { journeyId: string; x: number; y: number; stop?: number };

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function hash(value: string) {
  let result = 0;
  for (let index = 0; index < value.length; index++) result = (result * 31 + value.charCodeAt(index)) | 0;
  return Math.abs(result);
}

export function StarrySky({ journeys, onOpen }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState<Point>({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [drag, setDrag] = useState<{ id: number; x: number; y: number; startX: number; startY: number } | null>(null);
  const [tip, setTip] = useState<Tip | null>(null);
  const reduceMotion = useReducedMotion();
  const stars = useMemo(() => Array.from({ length: 74 }, (_, index) => ({
    x: (index * 137.507 + 39) % 1000,
    y: (index * 83.317 + 17) % 600,
    r: index % 9 === 0 ? 1.8 : index % 3 === 0 ? 1.15 : .7,
    opacity: .16 + ((index * 17) % 60) / 100,
  })), []);

  const plotted = useMemo<PlottedJourney[]>(() => journeys.map((journey, index) => {
    const fallback = hash(journey.journeyId);
    const rawX = journey.canvasPosition.x ?? 220 + (fallback % 560);
    const rawY = journey.canvasPosition.y ?? 120 + ((fallback >> 7) % 360);
    const center = {
      x: clamp(500 + (rawX - 320) * 1.65, 135, 865),
      y: clamp(300 + (rawY - 220) * 1.35 + (index % 2 ? 18 : -18), 105, 445),
    };
    const count = Math.max(1, journey.stops.length);
    const spacing = Math.min(74, 620 / Math.max(1, count - 1));
    const stopY = center.y + 88;
    const points = journey.stops.map((_, stopIndex) => ({
      x: clamp(center.x + (stopIndex - (count - 1) / 2) * spacing, 40, 960),
      y: clamp(stopY + Math.sin((stopIndex / Math.max(1, count - 1)) * Math.PI * 2) * 35, 42, 558),
    }));
    return { journey, center, stops: points };
  }), [journeys]);

  function beginPan(event: React.PointerEvent<HTMLDivElement>) {
    const target = event.target as Element;
    if (target.closest("[data-star-node]") || target.closest("[data-sky-control]")) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({ id: event.pointerId, x: event.clientX, y: event.clientY, startX: offset.x, startY: offset.y });
    setTip(null);
  }

  function movePan(event: React.PointerEvent<HTMLDivElement>) {
    if (!drag || drag.id !== event.pointerId) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const ratioX = 1000 / rect.width;
    const ratioY = 600 / rect.height;
    setOffset({ x: drag.startX + (event.clientX - drag.x) * ratioX, y: drag.startY + (event.clientY - drag.y) * ratioY });
  }

  function endPan(event: React.PointerEvent<HTMLDivElement>) {
    if (drag?.id === event.pointerId) setDrag(null);
  }

  function zoomBy(delta: number) {
    setZoom(current => clamp(current + delta, .65, 1.8));
  }

  function openTip(event: React.PointerEvent<SVGGElement> | React.FocusEvent<SVGGElement>, journeyId: string, stop?: number) {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    setTip({ journeyId, stop, x: bounds.left + bounds.width / 2 - rect.left, y: bounds.top - rect.top });
  }

  if (journeys.length === 0) {
    return (
      <section className="relative grid min-h-[420px] place-items-center overflow-hidden rounded-[28px] border border-stone-800 bg-[#090d16] px-6 py-16 text-center text-stone-50 md:min-h-[540px]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_48%,rgba(59,44,118,.35),transparent_55%)]" aria-hidden="true" />
        <div className="relative max-w-md">
          <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-full border border-amber-200/30 bg-amber-100/10 text-amber-200 shadow-[0_0_42px_rgba(253,224,71,.15)]">
            <Sparkles className="h-7 w-7" />
          </div>
          <p className="text-xs font-semibold uppercase tracking-[.22em] text-stone-400">Bầu trời ký ức</p>
          <h2 className="mt-3 font-serif text-3xl font-medium">Mỗi cuộc hẹn là một vì sao</h2>
          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-stone-400">Ghi lại những chặng đường mình đã đi cùng nhau. Chòm sao đầu tiên đang chờ được gọi tên.</p>
          <Link href="/dates/new" className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-amber-200 px-5 py-2.5 text-sm font-semibold text-stone-950 transition hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200">Tạo cuộc hẹn đầu tiên</Link>
        </div>
        {stars.slice(0, 24).map((star, index) => <span key={index} className="pointer-events-none absolute h-1 w-1 rounded-full bg-white/60" style={{ left: `${star.x / 10}%`, top: `${star.y / 6}%`, opacity: star.opacity }} />)}
      </section>
    );
  }

  return (
    <div className="relative">
      <div
        ref={stageRef}
        className={`relative min-h-[430px] select-none overflow-hidden rounded-[28px] border border-stone-800 bg-[#090d16] shadow-[inset_0_1px_0_rgba(255,255,255,.06)] md:min-h-[570px] ${drag ? "cursor-grabbing" : "cursor-grab"}`}
        style={{ touchAction: "none", backgroundImage: "radial-gradient(ellipse at 48% 48%, rgba(39,37,92,.52), transparent 49%), radial-gradient(ellipse at 80% 12%, rgba(8,145,178,.08), transparent 30%), linear-gradient(145deg,#090d16,#0a0e19 65%,#0d1020)" }}
        onPointerDown={beginPan}
        onPointerMove={movePan}
        onPointerUp={endPan}
        onPointerCancel={endPan}
        onWheel={event => { event.preventDefault(); zoomBy(event.deltaY < 0 ? .08 : -.08); }}
        role="region"
        aria-label="Bầu trời sao các cuộc hẹn. Kéo để di chuyển, cuộn để phóng to hoặc thu nhỏ."
      >
        <div className="pointer-events-none absolute inset-0 opacity-50" style={{ backgroundImage: "radial-gradient(1px 1px at 18% 32%,rgba(255,255,255,.8),transparent),radial-gradient(1px 1px at 76% 24%,rgba(255,255,255,.8),transparent),radial-gradient(1px 1px at 60% 79%,rgba(255,255,255,.6),transparent),radial-gradient(1px 1px at 38% 68%,rgba(255,255,255,.5),transparent)", backgroundSize: "210px 170px" }} />
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1000 600" preserveAspectRatio="xMidYMid meet" role="group" aria-label="Chòm sao và các điểm dừng">
          <defs>
            <filter id="sky-glow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            <linearGradient id="sky-path" x1="0" x2="1"><stop offset="0" stopColor="#ef9771" stopOpacity=".22" /><stop offset=".5" stopColor="#fde047" stopOpacity=".68" /><stop offset="1" stopColor="#fda4af" stopOpacity=".34" /></linearGradient>
          </defs>
          {stars.map((star, index) => <circle key={index} cx={star.x} cy={star.y} r={star.r} fill="#e2e8f0" opacity={star.opacity} />)}
          <g transform={`translate(${offset.x} ${offset.y}) translate(500 300) scale(${zoom}) translate(-500 -300)`}>
            {plotted.map(({ journey, center, stops }) => {
              const color = themeColors[journey.theme].node;
              const path = stops.length ? stops.map((point, index) => {
                if (index === 0) return `M ${center.x} ${center.y} Q ${(center.x + point.x) / 2 - 28} ${(center.y + point.y) / 2} ${point.x} ${point.y}`;
                const previous = stops[index - 1];
                const controlX = (previous.x + point.x) / 2;
                const controlY = (previous.y + point.y) / 2 + (index % 2 ? 22 : -22);
                return `T ${previous.x} ${previous.y} Q ${controlX} ${controlY} ${point.x} ${point.y}`;
              }).join(" ") : "";
              return <g key={journey.journeyId}>
                {path && <path d={path} fill="none" stroke="url(#sky-path)" strokeWidth="1.6" strokeDasharray="3 5" opacity=".82" filter="url(#sky-glow)" />}
                <g data-star-node="true" role="button" tabIndex={0} aria-label={`Mở chòm sao ${journey.title}`} className="cursor-pointer outline-none" onClick={() => onOpen(journey.journeyId)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(journey.journeyId); } }} onPointerEnter={event => openTip(event, journey.journeyId)} onPointerLeave={() => setTip(null)} onFocus={event => openTip(event, journey.journeyId)} onBlur={() => setTip(null)}>
                  <circle cx={center.x} cy={center.y} r="17" fill={color} opacity=".09" />
                  <circle cx={center.x} cy={center.y} r="8" fill={color} opacity=".3" filter="url(#sky-glow)" />
                  <circle cx={center.x} cy={center.y} r="4.2" fill={color} stroke="#fff7d6" strokeOpacity=".82" strokeWidth="1" />
                  <text x={center.x} y={center.y - 25} textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="600" className="pointer-events-none">{journey.title.length > 22 ? `${journey.title.slice(0, 21)}…` : journey.title}</text>
                </g>
                {journey.stops.map((stop, index) => {
                  const point = stops[index];
                  return <g key={stop.stopId} data-star-node="true" role="button" tabIndex={0} aria-label={`Điểm dừng ${index + 1}: ${stop.locationName}, ${journey.title}`} className="cursor-pointer outline-none" onClick={() => onOpen(journey.journeyId)} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(journey.journeyId); } }} onPointerEnter={event => openTip(event, journey.journeyId, index)} onPointerLeave={() => setTip(null)} onFocus={event => openTip(event, journey.journeyId, index)} onBlur={() => setTip(null)}>
                    <circle cx={point.x} cy={point.y} r="14" fill={color} opacity=".08" />
                    {!reduceMotion && <motion.circle cx={point.x} cy={point.y} r="7" fill={color} opacity=".16" animate={{ r: [6, 10, 6], opacity: [.12, .25, .12] }} transition={{ duration: 3.8 + (index % 3) * .5, repeat: Infinity, ease: "easeInOut", delay: index * .18 }} />}
                    <circle cx={point.x} cy={point.y} r="3.5" fill={color} stroke="#fff" strokeOpacity=".65" strokeWidth=".8" filter="url(#sky-glow)" />
                    <text x={point.x} y={point.y + 24} textAnchor="middle" fill="#cbd5e1" fontSize="10" className="pointer-events-none">{stop.locationName.length > 18 ? `${stop.locationName.slice(0, 17)}…` : stop.locationName}</text>
                  </g>;
                })}
              </g>;
            })}
          </g>
        </svg>

        {tip && (() => {
          const target = plotted.find(item => item.journey.journeyId === tip.journeyId);
          if (!target) return null;
          const stop = tip.stop === undefined ? null : target.journey.stops[tip.stop];
          return <div className="glass-panel-dark pointer-events-none absolute z-10 w-[min(270px,calc(100%-24px))] -translate-x-1/2 -translate-y-full rounded-2xl border border-white/15 bg-stone-950/70 p-3.5 text-stone-50 shadow-xl backdrop-blur-xl" style={{ left: clamp(tip.x, 140, (stageRef.current?.clientWidth ?? 900) - 140), top: Math.max(tip.y - 8, 95) }} role="status">
            <p className="truncate text-sm font-semibold">{stop?.locationName ?? target.journey.title}</p>
            <p className="mt-1 text-xs text-stone-300">{formatDate(target.journey.journeyDate)} · {statusLabel[target.journey.status]}</p>
            {stop && <p className="mt-1 text-xs text-stone-400">{timeSlotLabel[stop.timeSlot]}{stop.specificTime ? ` · ${stop.specificTime}` : ""} · {stop.participantNames.join(", ") || "Chưa thêm người tham gia"}</p>}
          </div>;
        })()}

        <div className="absolute left-4 top-4 max-w-[60%] rounded-full border border-white/10 bg-stone-950/40 px-3 py-1.5 text-[11px] text-stone-300 backdrop-blur-md md:left-6 md:top-5 md:text-xs">{journeys.length} chòm sao · kéo để khám phá</div>
        <div data-sky-control="true" className="absolute bottom-4 right-4 flex items-center gap-1 rounded-full border border-white/10 bg-stone-950/55 p-1.5 text-stone-100 backdrop-blur-md md:bottom-6 md:right-6">
          <button type="button" aria-label="Thu nhỏ bầu trời" title="Thu nhỏ" onClick={() => zoomBy(-.12)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"><Minus className="h-4 w-4" /></button>
          <span aria-live="polite" className="min-w-12 text-center text-xs tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Phóng to bầu trời" title="Phóng to" onClick={() => zoomBy(.12)} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"><Plus className="h-4 w-4" /></button>
          <button type="button" aria-label="Đặt lại vị trí và độ phóng" title="Đặt lại" onClick={() => { setOffset({ x: 0, y: 0 }); setZoom(1); }} className="grid h-9 w-9 place-items-center rounded-full hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-200"><RotateCcw className="h-4 w-4" /></button>
          <span className="mx-1 h-5 w-px bg-white/10" aria-hidden="true" />
          <Link href="/dates/new" aria-label="Tạo cuộc hẹn mới" title="Tạo cuộc hẹn" className="grid h-9 w-9 place-items-center rounded-full bg-amber-200 text-stone-950 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"><Maximize2 className="h-4 w-4" /></Link>
        </div>
        <div className="pointer-events-none absolute bottom-5 left-5 hidden text-[11px] text-stone-500 md:block">Cuộn để thu phóng · Tab để chọn một ngôi sao</div>
      </div>
    </div>
  );
}
