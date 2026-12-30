/**
 * Coalition emblem: two-colour frame (scudo, coccarda, tessera or sticker) + one of 20 editorial-pop icons.
 *
 * One declarative description (`shapes`) feeds both the React component and `emblemSvg()` (a plain SVG string used by
 * the canvas share card). Only basic primitives (path/circle/ellipse/rect, fill/stroke, transform): no filters,
 * masks, clipPath, gradients or fonts — so the same markup also renders identically in @vercel/og / Satori (resvg).
 */

type Role = "ink" | "paper" | "a" | "b" | "none";
type Shape =
  | { t: "path"; d: string; f?: Role; s?: Role; w?: number; tr?: string }
  | { t: "circle"; cx: number; cy: number; r: number; f?: Role; s?: Role; w?: number }
  | { t: "ellipse"; cx: number; cy: number; rx: number; ry: number; f?: Role; s?: Role; w?: number }
  | { t: "rect"; x: number; y: number; w: number; h: number; rx?: number; f?: Role; s?: Role; sw?: number };

export type EmblemCategory = "istituzionali" | "sociale" | "diritti" | "identita" | "ecologia";
export const EMBLEM_CATEGORIES: { id: EmblemCategory | "tutti"; label: string }[] = [
  { id: "tutti", label: "Tutti" },
  { id: "istituzionali", label: "Istituzionali" },
  { id: "sociale", label: "Labour & Sociale" },
  { id: "diritti", label: "Diritti Civili" },
  { id: "identita", label: "Identità" },
  { id: "ecologia", label: "Ecologia" },
];

const INK = "#111827";
const PAPER = "#F7F5F0";
const st = (d: string, w = 1.6, s: Role = "ink"): Shape => ({ t: "path", d, f: "none", s, w });

function starPath(cx: number, cy: number, R: number, r: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rad = i % 2 === 0 ? R : r;
    return `${(cx + rad * Math.cos(a)).toFixed(2)} ${(cy + rad * Math.sin(a)).toFixed(2)}`;
  });
  return `M${pts.join(" L")} Z`;
}

const leaf = "M0 0 C1.6 -1.7 4.2 -1.7 5.4 0 C4.2 1.7 1.6 1.7 0 0 Z";
const grain = (x: number, y: number, dir: 1 | -1): Shape => ({ t: "path", d: `M${x} ${y} C${x + 2.4 * dir} ${y - 0.6} ${x + 2.8 * dir} ${y - 2.4} ${x + 2.2 * dir} ${y - 3.4} C${x + 0.6 * dir} ${y - 2.8} ${x} ${y - 1.4} ${x} ${y} Z`, f: "a", s: "ink", w: 0.8 });

export const EMBLEM_ICONS: { id: string; label: string; cat: EmblemCategory; shapes: Shape[] }[] = [
  // ---------- Istituzionali
  { id: "emiciclo", label: "Emiciclo", cat: "istituzionali", shapes: [
    st("M3 16.5 A9 9 0 0 1 21 16.5", 1.8), st("M6 16.5 A6 6 0 0 1 18 16.5", 1.8, "a"), st("M9 16.5 A3 3 0 0 1 15 16.5", 1.8),
    { t: "rect", x: 2.5, y: 17.4, w: 19, h: 1.8, rx: 0.4, f: "ink" }] },
  { id: "bilancia", label: "Bilancia", cat: "istituzionali", shapes: [
    st("M12 4.5 V19", 1.8), st("M4.5 7.5 H19.5", 1.6), st("M5 7.5 L2.6 13 M5 7.5 L7.4 13 M19 7.5 L16.6 13 M19 7.5 L21.4 13", 1),
    { t: "path", d: "M2.2 13 Q5 16.2 7.8 13 Z", f: "a", s: "ink", w: 1 }, { t: "path", d: "M16.2 13 Q19 16.2 21.8 13 Z", f: "a", s: "ink", w: 1 },
    { t: "circle", cx: 12, cy: 4, r: 1.4, f: "ink" }, st("M8 19.8 H16", 2.2)] },
  { id: "colonna", label: "Colonna", cat: "istituzionali", shapes: [
    { t: "rect", x: 5.5, y: 4, w: 13, h: 2.6, rx: 0.5, f: "ink" }, { t: "circle", cx: 6.3, cy: 7.2, r: 1.3, f: "paper", s: "ink", w: 1.1 },
    { t: "circle", cx: 17.7, cy: 7.2, r: 1.3, f: "paper", s: "ink", w: 1.1 }, { t: "rect", x: 8, y: 7.4, w: 8, h: 10.6, f: "a", s: "ink", sw: 1.1 },
    st("M10.6 8.6 V16.8 M13.4 8.6 V16.8", 0.9), { t: "rect", x: 6.5, y: 18, w: 11, h: 1.6, f: "ink" }, { t: "rect", x: 5, y: 19.6, w: 14, h: 1.6, f: "ink" }] },
  { id: "campana", label: "Campana civica", cat: "istituzionali", shapes: [
    st("M12 2.6 V4.6", 1.6), { t: "path", d: "M12 4.4 C8.4 4.4 7.6 8 7.2 11.6 L5.4 16.6 H18.6 L16.8 11.6 C16.4 8 15.6 4.4 12 4.4 Z", f: "a", s: "ink", w: 1.3 },
    st("M8 12.2 H16", 0.9), { t: "rect", x: 4.6, y: 16.4, w: 14.8, h: 1.6, rx: 0.5, f: "ink" }, { t: "circle", cx: 12, cy: 19.6, r: 1.6, f: "ink" }] },
  // ---------- Labour & Sociale
  { id: "ingranaggio_spiga", label: "Ingranaggio e spiga", cat: "sociale", shapes: [
    st("M9 6 V8.2 M9 17.8 V20 M2 13 H4.2 M4 8 L5.6 9.6 M4 18 L5.6 16.4", 2.4),
    { t: "path", d: "M9 8.2 A4.8 4.8 0 0 0 9 17.8 Z", f: "a", s: "ink", w: 1.2 }, { t: "circle", cx: 8.4, cy: 13, r: 1.3, f: "paper", s: "ink", w: 1 },
    st("M15.5 21 V6", 1.3), grain(15.5, 9, 1), grain(15.5, 9, -1), grain(15.5, 13, 1), grain(15.5, 13, -1), grain(15.5, 17, 1), grain(15.5, 17, -1),
    { t: "path", d: "M15.5 5.6 C16.4 4.6 16.2 3.4 15.5 2.6 C14.8 3.4 14.6 4.6 15.5 5.6 Z", f: "a", s: "ink", w: 0.8 }] },
  { id: "stretta_mani", label: "Stretta di mano", cat: "sociale", shapes: [
    { t: "rect", x: 1.8, y: 9.4, w: 4.6, h: 6.4, rx: 0.6, f: "a", s: "ink", sw: 1.1 }, { t: "rect", x: 17.6, y: 9.4, w: 4.6, h: 6.4, rx: 0.6, f: "b", s: "ink", sw: 1.1 },
    { t: "path", d: "M6.4 10.4 L10.6 8.6 L17.6 10.4 V14.8 L13.4 17.2 L6.4 15 Z", f: "paper", s: "ink", w: 1.2 },
    st("M9.6 11.6 L14.2 12.8 M9.6 13.6 L13.6 14.8 M10.6 8.6 L12.6 11.2", 1)] },
  { id: "lavoro_strumenti", label: "Chiave e martello", cat: "sociale", shapes: [
    st("M5.5 19 L15 9.5", 2.4), { t: "path", d: "M12.6 5 L19.4 11.8 L17.4 13.8 L10.6 7 Z", f: "a", s: "ink", w: 1.1 },
    st("M18.6 19 L9.6 10", 2.4), st("M5 4.6 A3.4 3.4 0 1 0 9.8 9.4", 2.2), { t: "circle", cx: 18.8, cy: 19.2, r: 1.1, f: "a", s: "ink", w: 0.9 }] },
  { id: "cuore_sociale", label: "Cuore sociale", cat: "sociale", shapes: [
    { t: "path", d: "M12 20.2 L4.4 12.6 C1.9 10.1 3 5.4 7 5.4 C9 5.4 10.5 6.9 12 8.4 C13.5 6.9 15 5.4 17 5.4 C21 5.4 22.1 10.1 19.6 12.6 Z", f: "a", s: "ink", w: 1.3 },
    { t: "path", d: "M2.6 12.4 H8 L9.8 9.2 L12.2 15.4 L14.2 11 H21.4", f: "none", s: "paper", w: 2.6 },
    { t: "path", d: "M2.6 12.4 H8 L9.8 9.2 L12.2 15.4 L14.2 11 H21.4", f: "none", s: "ink", w: 1.3 }] },
  // ---------- Diritti Civili & Libertà
  { id: "torcia", label: "Fiaccola", cat: "diritti", shapes: [
    { t: "path", d: "M12 2.4 C13.8 4.6 15.4 6.4 14.6 8.8 C15.8 8 16.4 6.6 16.4 5.4 C18.2 8 17.2 11.2 14.2 11.6 H9.8 C7.4 11.2 6.4 8.6 7.8 6 C8.4 7.4 9.4 8 10 8 C9.4 6 10.4 4 12 2.4 Z", f: "a", s: "ink", w: 1.1 },
    { t: "path", d: "M8.4 12 H15.6 L13.6 15.2 H10.4 Z", f: "ink" }, { t: "rect", x: 11, y: 15.2, w: 2, h: 6.4, rx: 0.5, f: "ink" }] },
  { id: "colomba", label: "Colomba", cat: "diritti", shapes: [
    { t: "path", d: "M2.6 13 C6 12.2 8 10 10 7 C11 10 12.6 11.6 15 12 L20 9.2 L18.6 13.2 C17 16 13 17.6 9 16.6 L5 18.2 L6.4 15.2 C5 14.6 3.8 14 2.6 13 Z", f: "paper", s: "ink", w: 1.3 },
    { t: "path", d: "M10 7 C12 4 15 3.4 17.2 4 C15.2 6 13.6 9 12.6 11.2", f: "a", s: "ink", w: 1.1 }, { t: "circle", cx: 17.4, cy: 10.6, r: 0.7, f: "ink" },
    st("M19.6 11.8 L22.6 13", 1.2), { t: "path", d: leaf, f: "b", s: "ink", w: 0.6, tr: "translate(20.4 12.2) rotate(-60) scale(0.55)" },
    { t: "path", d: leaf, f: "b", s: "ink", w: 0.6, tr: "translate(21.2 12.6) rotate(40) scale(0.55)" }] },
  { id: "megafono", label: "Megafono", cat: "diritti", shapes: [
    { t: "path", d: "M5.4 9.6 L15 5.2 V18.8 L5.4 14.4 Z", f: "a", s: "ink", w: 1.3 }, { t: "rect", x: 2.6, y: 9.2, w: 2.8, h: 5.6, rx: 0.6, f: "ink" },
    st("M7.4 15.2 L8.6 19.4", 2), st("M17.4 9 Q18.9 12 17.4 15 M19.8 6.8 Q22.4 12 19.8 17.2", 1.5)] },
  { id: "arco_diritti", label: "Arco dei diritti", cat: "diritti", shapes: [
    st("M3 17.6 A9 9 0 0 1 21 17.6", 2.6, "a"), st("M5.9 17.6 A6.1 6.1 0 0 1 18.1 17.6", 2.6, "b"), st("M8.8 17.6 A3.2 3.2 0 0 1 15.2 17.6", 2.6),
    st("M1.8 19.4 H22.2", 1.3)] },
  // ---------- Identità & Territorio
  { id: "corona_turrita", label: "Corona turrita", cat: "identita", shapes: [
    { t: "rect", x: 3.6, y: 14.4, w: 16.8, h: 4.4, rx: 0.4, f: "a", s: "ink", sw: 1.2 },
    ...[4.4, 10, 15.6].flatMap((x, i): Shape[] => [
      { t: "rect", x, y: i === 1 ? 6.6 : 8.4, w: 4, h: i === 1 ? 7.8 : 6, f: "a", s: "ink", sw: 1.2 },
      { t: "rect", x: x - 0.2, y: (i === 1 ? 6.6 : 8.4) - 1.6, w: 1.3, h: 1.6, f: "ink" }, { t: "rect", x: x + 1.35, y: (i === 1 ? 6.6 : 8.4) - 1.6, w: 1.3, h: 1.6, f: "ink" },
      { t: "rect", x: x + 2.9, y: (i === 1 ? 6.6 : 8.4) - 1.6, w: 1.3, h: 1.6, f: "ink" }, { t: "rect", x: x + 1.4, y: (i === 1 ? 9 : 10.4), w: 1.2, h: 2.4, rx: 0.6, f: "ink" }]),
    st("M3.6 16.6 H20.4", 0.9)] },
  { id: "aquila_araldica", label: "Aquila araldica", cat: "identita", shapes: [
    { t: "path", d: "M10.6 9.4 L2.6 6 L3.8 9 L2.2 10.2 L4.8 12 L3.8 13.8 L10.6 13.2 Z", f: "a", s: "ink", w: 1 },
    { t: "path", d: "M13.4 9.4 L21.4 6 L20.2 9 L21.8 10.2 L19.2 12 L20.2 13.8 L13.4 13.2 Z", f: "a", s: "ink", w: 1 },
    { t: "path", d: "M12 6.4 L14.2 10.4 L12 18.6 L9.8 10.4 Z", f: "ink" }, { t: "circle", cx: 12, cy: 5.2, r: 1.9, f: "ink" },
    { t: "path", d: "M13.6 4.8 L15.8 5.5 L13.7 6.2 Z", f: "a", s: "ink", w: 0.6 }, { t: "path", d: "M10.4 18 L12 21.6 L13.6 18 Z", f: "a", s: "ink", w: 0.9 }] },
  { id: "scudo_banda", label: "Scudo a banda", cat: "identita", shapes: [
    { t: "path", d: "M12 3 L19 5.6 V11.6 C19 16 16 19 12 21 C8 19 5 16 5 11.6 V5.6 Z", f: "paper", s: "none" },
    { t: "path", d: "M5.6 6.6 L8.2 5.2 L18.8 16.4 C18.3 17.3 17.7 18 17 18.7 Z", f: "a", s: "ink", w: 0.9 },
    { t: "path", d: "M12 3 L19 5.6 V11.6 C19 16 16 19 12 21 C8 19 5 16 5 11.6 V5.6 Z", f: "none", s: "ink", w: 1.5 }] },
  { id: "vetta_sole", label: "Vetta e sole", cat: "identita", shapes: [
    { t: "circle", cx: 15.6, cy: 8.6, r: 3.4, f: "a", s: "ink", w: 1.1 }, st("M15.6 3 V3.9 M20.4 5 L19.7 5.7 M21.9 9.6 H21", 1.1),
    { t: "path", d: "M1.8 19.4 L8.8 8 L12.4 13.4 L15 10 L22.2 19.4 Z", f: "ink" }, { t: "path", d: "M8.8 8 L7 10.9 L8.8 10.1 L10.3 10.8 Z", f: "paper" },
    { t: "path", d: "M15 10 L13.9 11.5 L15 11.1 L16.1 11.6 Z", f: "paper" }] },
  // ---------- Ecologia & Futuro
  { id: "ulivo", label: "Ulivo", cat: "ecologia", shapes: [
    st("M4.6 19.6 C8.6 15.6 13 11 19.4 4.6", 1.4),
    ...([[7.6, 16.6, -70], [9.4, 14.6, 40], [11.8, 12.4, -75], [13.6, 10.4, 35], [16, 8.2, -80], [17.6, 6.2, 30]] as const).map(
      ([x, y, r], i): Shape => ({ t: "path", d: leaf, f: i % 2 ? "a" : "ink", s: "ink", w: 0.6, tr: `translate(${x} ${y}) rotate(${r})` })),
    { t: "circle", cx: 10.2, cy: 17.8, r: 1.2, f: "b", s: "ink", w: 0.7 }, { t: "circle", cx: 15.2, cy: 12.8, r: 1.2, f: "b", s: "ink", w: 0.7 }] },
  { id: "globo", label: "Globo", cat: "ecologia", shapes: [
    { t: "circle", cx: 12, cy: 12, r: 8.4, f: "a", s: "ink", w: 1.3 }, { t: "ellipse", cx: 12, cy: 12, rx: 3.6, ry: 8.4, f: "none", s: "ink", w: 1 },
    st("M12 3.6 V20.4 M3.6 12 H20.4", 1), st("M4.8 8 H19.2 M4.8 16 H19.2", 0.9)] },
  { id: "scintilla", label: "Scintilla", cat: "ecologia", shapes: [
    { t: "path", d: "M13.6 2.4 L5.4 13.6 H11 L9.4 21.6 L18.6 9.6 H13 Z", f: "a", s: "ink", w: 1.3 }, st("M19 4.4 L20.6 2.8 M20.4 7 H22.6 M3.8 17.8 L2.2 19.4 M3.4 14.6 H1.4", 1.2)] },
  { id: "stella_repubblica", label: "Stella d'Italia", cat: "ecologia", shapes: [
    { t: "path", d: starPath(12, 12.6, 9.6, 4), f: "a", s: "ink", w: 1.3 }, { t: "path", d: starPath(12, 12.6, 6.2, 2.6), f: "none", s: "paper", w: 1.1 }] },
];

const BY_ID = new Map(EMBLEM_ICONS.map((i) => [i.id, i]));

/**
 * Frame ("sagoma") per icon — varies the silhouette without adding options. All frames share the 40×46 viewBox so
 * every caller keeps the same footprint. `under` is drawn before the icon, `over` after; `halo` draws a paper outline
 * behind the icon (sticker effect) so an icon that breaks out of the border stays legible on any background.
 */
export type EmblemFrame = "scudo" | "coccarda" | "tessera" | "sticker";
type Frame = { label: string; under: Shape[]; over: Shape[]; iconTr: string; halo?: boolean };
const SHIELD = "M20 2 L37 8 V22 C37 33 29 40 20 44 C11 40 3 33 3 22 V8 Z";
const FRAMES: Record<EmblemFrame, Frame> = {
  scudo: { label: "Scudo", iconTr: "translate(10.4 12.4) scale(0.8)",
    under: [{ t: "path", d: "M20 2 L3 8 V22 C3 33 11 40 20 44 Z", f: "a" }, { t: "path", d: "M20 2 L37 8 V22 C37 33 29 40 20 44 Z", f: "b" },
      { t: "circle", cx: 20, cy: 22, r: 11.6, f: "paper", s: "ink", w: 1.5 }],
    over: [{ t: "path", d: SHIELD, f: "none", s: "ink", w: 1.5 }] },
  coccarda: { label: "Coccarda", iconTr: "translate(11 14) scale(0.75)",
    under: [{ t: "circle", cx: 20, cy: 23, r: 18.5, f: "a", s: "ink", w: 1.5 }, { t: "circle", cx: 20, cy: 23, r: 14.6, f: "b", s: "ink", w: 1 },
      { t: "circle", cx: 20, cy: 23, r: 10.8, f: "paper", s: "ink", w: 1.5 }],
    over: [] },
  tessera: { label: "Tessera", iconTr: "translate(10.4 13.4) scale(0.8)",
    under: [{ t: "rect", x: 2.5, y: 5.5, w: 35, h: 35, rx: 8, f: "b" },
      { t: "path", d: "M4.84 38.16 A8 8 0 0 1 2.5 32.5 V13.5 A8 8 0 0 1 10.5 5.5 H29.5 A8 8 0 0 1 35.16 7.84 Z", f: "a" },
      { t: "rect", x: 10, y: 13, w: 20, h: 20, rx: 5, f: "paper", s: "ink", sw: 1.5 }],
    over: [{ t: "rect", x: 2.5, y: 5.5, w: 35, h: 35, rx: 8, f: "none", s: "ink", sw: 1.5 }] },
  sticker: { label: "Sticker", iconTr: "translate(8.5 5.5) scale(1.05)", halo: true,
    under: [{ t: "circle", cx: 16, cy: 28, r: 14.5, f: "b", s: "ink", w: 1.5 }, { t: "circle", cx: 16, cy: 28, r: 11, f: "none", s: "a", w: 2.2 }],
    over: [] },
};
const FRAME_OF: Record<string, EmblemFrame> = {
  emiciclo: "coccarda", bilancia: "scudo", colonna: "tessera", campana: "sticker",
  ingranaggio_spiga: "coccarda", stretta_mani: "tessera", lavoro_strumenti: "scudo", cuore_sociale: "sticker",
  torcia: "sticker", colomba: "coccarda", megafono: "tessera", arco_diritti: "scudo",
  corona_turrita: "scudo", aquila_araldica: "sticker", scudo_banda: "coccarda", vetta_sole: "tessera",
  ulivo: "scudo", globo: "tessera", scintilla: "sticker", stella_repubblica: "sticker",
};
export function emblemFrame(iconId?: string): { id: EmblemFrame; label: string } {
  const id = FRAME_OF[iconId ?? ""] ?? "scudo";
  return { id, label: FRAMES[id].label };
}

function colour(r: Role | undefined, a: string, b: string): string {
  return r === "ink" ? INK : r === "paper" ? PAPER : r === "a" ? a : r === "b" ? b : "none";
}

/** Resolved, renderer-agnostic list of layers: [shape, fill, stroke, strokeWidth, transform?]. */
type Layer = { s: Shape; fill: string; stroke: string; sw: number; tr?: string };
function layers(iconId: string | undefined, a: string, b: string): { under: Layer[]; icon: Layer[]; over: Layer[]; iconTr: string } {
  const c = (r?: Role) => colour(r, a, b);
  const fr = FRAMES[emblemFrame(iconId).id];
  const plain = (s: Shape): Layer => ({ s, fill: c(s.f ?? "ink"), stroke: c(s.s ?? "none"), sw: (s.t === "rect" ? s.sw : s.w) ?? 0, tr: s.t === "path" ? s.tr : undefined });
  const shapes = (BY_ID.get(iconId ?? "") ?? EMBLEM_ICONS[0]).shapes;
  const halo = fr.halo ? shapes.map((s): Layer => {
    const l = plain(s);
    return { ...l, fill: l.fill === "none" ? "none" : PAPER, stroke: PAPER, sw: l.sw + 2.6 };
  }) : [];
  return { under: fr.under.map(plain), icon: [...halo, ...shapes.map(plain)], over: fr.over.map(plain), iconTr: fr.iconTr };
}

function layerSvg({ s, fill, stroke, sw, tr }: Layer): string {
  const paint = `fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"`;
  if (s.t === "path") return `<path d="${s.d}" ${paint}${tr ? ` transform="${tr}"` : ""}/>`;
  if (s.t === "circle") return `<circle cx="${s.cx}" cy="${s.cy}" r="${s.r}" ${paint}/>`;
  if (s.t === "ellipse") return `<ellipse cx="${s.cx}" cy="${s.cy}" rx="${s.rx}" ry="${s.ry}" ${paint}/>`;
  return `<rect x="${s.x}" y="${s.y}" width="${s.w}" height="${s.h}" rx="${s.rx ?? 0}" ${paint}/>`;
}

function LayerEl({ l: { s, fill, stroke, sw, tr } }: { l: Layer }) {
  const paint = { fill, stroke, strokeWidth: sw, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (s.t === "path") return <path d={s.d} {...paint} transform={tr} />;
  if (s.t === "circle") return <circle cx={s.cx} cy={s.cy} r={s.r} {...paint} />;
  if (s.t === "ellipse") return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...paint} />;
  return <rect x={s.x} y={s.y} width={s.w} height={s.h} rx={s.rx ?? 0} {...paint} />;
}

/** Plain SVG markup (share card on canvas, Satori/@vercel/og compatible). */
export function emblemSvg(iconId: string, primaryColor: string, secondaryColor: string, size = 96): string {
  const L = layers(iconId, primaryColor, secondaryColor);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 46" width="${size}" height="${Math.round(size * 1.15)}">`
    + L.under.map(layerSvg).join("") + `<g transform="${L.iconTr}">${L.icon.map(layerSvg).join("")}</g>` + L.over.map(layerSvg).join("") + `</svg>`;
}

export function CoalitionEmblem({ iconId, primaryColor, secondaryColor, size = 48, label, testId }: {
  iconId?: string; primaryColor: string; secondaryColor: string; size?: number; label?: string; testId?: string;
}) {
  const L = layers(iconId, primaryColor, secondaryColor);
  return (
    <svg viewBox="0 0 40 46" width={size} height={size * 1.15} role="img" aria-label={label ?? `Stemma: ${(BY_ID.get(iconId ?? "") ?? EMBLEM_ICONS[0]).label}`} data-testid={testId}>
      {L.under.map((l, i) => <LayerEl key={`u${i}`} l={l} />)}
      <g transform={L.iconTr}>{L.icon.map((l, i) => <LayerEl key={`i${i}`} l={l} />)}</g>
      {L.over.map((l, i) => <LayerEl key={`o${i}`} l={l} />)}
    </svg>
  );
}
