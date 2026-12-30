import { emblemSvg } from "@/components/CoalitionEmblem";
import { useEffect, useState } from "react";
import { Share2, Download, MessageCircle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useGameState } from "@/lib/hooks";
import { fmtPts } from "@/lib/format";
import type { GameState, Squad } from "@/lib/types";

const W = 1080;
const H = 1350;
const INK = "#111827";
const PAPER = "#F7F5F0";
const SERIF = "'Fraunces Variable', Georgia, serif";
const SANS = "'Plus Jakarta Sans Variable', system-ui, sans-serif";
const MONO = "'JetBrains Mono Variable', ui-monospace, monospace";

interface Week { label: string; points: number; live: boolean }

/** Week shown on the card: the live one once it has points, otherwise the last certified one. */
export function cardWeek(squad: Squad, st?: GameState): Week | null {
  const last = squad.history.at(-1);
  // Early in the week the live total is still 0: the last certified week makes a better card.
  if (squad.activated && (squad.week_points !== 0 || !last)) return { label: st?.gw_label ?? "Settimana in corso", points: squad.week_points, live: true };
  return last ? { label: last.label, points: last.points, live: false } : null;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = t;
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxW && last.length > 1) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function spaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number) {
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

async function drawCard(squad: Squad, week: Week | null, host: string): Promise<HTMLCanvasElement> {
  await Promise.all([`900 64px ${SERIF}`, `700 30px ${SANS}`, `600 24px ${MONO}`].map((f) => document.fonts.load(f).catch(() => null)));
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, W, H);

  // Coalition stripe
  const g = ctx.createLinearGradient(0, 0, W, 0);
  g.addColorStop(0, squad.color1);
  g.addColorStop(1, squad.color2);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, 28);

  // Masthead
  ctx.fillStyle = "#57534E";
  ctx.font = `600 24px ${MONO}`;
  ctx.fillStyle = "#1565C0";
  ctx.font = `700 24px ${MONO}`;
  spaced(ctx, "FANTA", 72, 104, 3);
  ctx.fillStyle = "#DC2626";
  spaced(ctx, "POLITICA", 72 + ctx.measureText("FANTA").width + 5 * 3, 104, 3);
  ctx.fillStyle = "#57534E";
  ctx.font = `600 24px ${MONO}`;
  spaced(ctx, "· IL FANTAGIOCO DELLA POLITICA ITALIANA", 72 + ctx.measureText("FANTAPOLITICA").width + 14 * 3 + 14, 104, 3);
  ctx.fillStyle = INK;
  ctx.fillRect(72, 128, W - 144, 4);

  // Emblem + name
  const ex = 72 + 62, ey = 246;
  const img = new Image(); // same SVG as the in-app CoalitionEmblem
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(emblemSvg(squad.icon_id, squad.color1, squad.color2, 124));
  await img.decode();
  ctx.drawImage(img, ex - 62, ey - 71, 124, 143);

  ctx.fillStyle = "#57534E";
  ctx.font = `700 26px ${SANS}`;
  ctx.fillText("La mia Coalizione", 230, 206);
  ctx.fillStyle = INK;
  ctx.font = `900 64px ${SERIF}`;
  const nameLines = wrap(ctx, squad.name, W - 230 - 72, 2);
  nameLines.forEach((l, i) => ctx.fillText(l, 230, 270 + i * 70));

  // Big points block
  const top = 410;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(72, top, W - 144, 400);
  ctx.lineWidth = 5;
  ctx.strokeStyle = INK;
  ctx.strokeRect(72, top, W - 144, 400);
  ctx.fillStyle = INK;
  ctx.fillRect(84, top + 400, W - 144, 12); // offset shadow, editorial pop
  ctx.fillRect(W - 72, top + 12, 12, 400);

  ctx.fillStyle = "#1565C0";
  const kicker = week ? `${week.live ? "SETTIMANA IN CORSO" : "PUNTI DELLA SETTIMANA"} · ${week.label.toUpperCase()}` : "PUNTI IN STAGIONE";
  let kfs = 26;
  ctx.font = `600 ${kfs}px ${MONO}`;
  while (ctx.measureText(kicker).width + kicker.length * 2 > W - 224 && kfs > 16) ctx.font = `600 ${--kfs}px ${MONO}`;
  spaced(ctx, kicker, 112, top + 70, 2);
  const pts = week ? week.points : squad.total_points;
  ctx.fillStyle = pts > 0 ? "#059669" : pts < 0 ? "#E11D48" : INK;
  ctx.font = `900 230px ${SERIF}`;
  const big = week ? fmtPts(pts) : fmtPts(pts, false);
  ctx.fillText(big, 104, top + 300);
  const bw = ctx.measureText(big).width;
  ctx.fillStyle = INK;
  ctx.font = `700 40px ${SANS}`;
  ctx.fillText("pt", Math.min(104 + bw + 18, W - 160), top + 300);
  ctx.fillStyle = "#57534E";
  ctx.font = `600 26px ${SANS}`;
  ctx.fillText(week?.live ? "Provvisori: si certificano domenica alle 20:00" : "Certificati dai dati ufficiali di Camera, Senato e Governo", 112, top + 360);

  // Stats row
  const captain = squad.members.find((m) => m.is_captain && m.slot_type === "STARTER");
  const stats: [string, string][] = [
    ["TOTALE STAGIONE", `${fmtPts(squad.total_points, false)} pt`],
    ["LEGA NAZIONALE", squad.national_rank ? `${squad.national_rank}°` : "—"],
    ["CAPO (x2)", captain ? captain.politician.last_name : "—"],
  ];
  const sy = 870, sw = (W - 144 - 40) / 3;
  stats.forEach(([k, v], i) => {
    const x = 72 + i * (sw + 20);
    ctx.lineWidth = 4;
    ctx.strokeStyle = INK;
    ctx.strokeRect(x, sy, sw, 150);
    ctx.fillStyle = "#57534E";
    ctx.font = `600 20px ${MONO}`;
    spaced(ctx, k, x + 24, sy + 46, 2);
    ctx.fillStyle = INK;
    ctx.font = `900 46px ${SERIF}`;
    ctx.fillText(wrap(ctx, v, sw - 48, 1)[0], x + 24, sy + 116);
  });

  // Starters by chamber
  const groups: [string, string, string][] = [["GOVERNMENT", "GOVERNO", INK], ["DEPUTY", "CAMERA", "#B91C1C"], ["SENATOR", "SENATO", "#1D4ED8"]];
  const ly = 1062;
  groups.forEach(([role, label, color], i) => {
    const x = 72 + i * (sw + 20);
    ctx.fillStyle = color;
    ctx.font = `600 20px ${MONO}`;
    spaced(ctx, label, x, ly, 3);
    ctx.fillStyle = INK;
    ctx.font = `700 24px ${SANS}`;
    squad.members.filter((m) => m.slot_type === "STARTER" && m.role_slot === role).slice(0, 5)
      .forEach((m, j) => ctx.fillText(wrap(ctx, m.politician.last_name, sw - 10, 1)[0], x, ly + 36 + j * 28));
  });

  // Footer: tagline + host (shrunk to fit long preview hosts)
  ctx.fillStyle = INK;
  ctx.fillRect(0, H - 116, W, 116);
  ctx.fillStyle = "#6EA8F5";
  ctx.font = `600 18px ${MONO}`;
  spaced(ctx, "GIOCO CIVICO GRATUITO · NESSUNA SCOMMESSA · DATI UFFICIALI", 72, H - 76, 2);
  ctx.fillStyle = PAPER;
  let fs = 34;
  ctx.font = `800 ${fs}px ${SANS}`;
  const cta = `Sfidami su ${host}`;
  while (ctx.measureText(cta).width > W - 144 && fs > 18) ctx.font = `800 ${--fs}px ${SANS}`;
  ctx.fillText(cta, 72, H - 32);
  return c;
}

export function ShareCardDialog({ squad, open, onOpenChange }: { squad: Squad; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { data: st } = useGameState();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const week = cardWeek(squad, st);
  const host = window.location.host;
  const text = `La mia Coalizione «${squad.name}» ${week ? `ha fatto ${fmtPts(week.points)} pt (${week.label})` : `ha ${fmtPts(squad.total_points, false)} pt`} su FantaPolitica, il fantagioco della politica italiana. Sfidami: ${window.location.origin}`;

  useEffect(() => {
    if (!open) return;
    let url: string | null = null;
    let alive = true;
    drawCard(squad, week, host).then((c) => c.toBlob((b) => {
      if (!b || !alive) return;
      url = URL.createObjectURL(b);
      setPreview(url);
      setFile(new File([b], "fantapolitica-coalizione.png", { type: "image/png" }));
    }, "image/png"));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
      setPreview(null);
      setFile(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, squad, st?.gw_label]);

  const canShareFile = !!file && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

  const download = () => {
    if (!preview) return;
    const a = document.createElement("a");
    a.href = preview;
    a.download = "fantapolitica-coalizione.png";
    a.click();
  };
  const share = async () => {
    if (!file) return;
    try {
      await navigator.share({ files: [file], text, title: "FantaPolitica" });
    } catch (e) {
      if ((e as DOMException)?.name !== "AbortError") toast.error("Condivisione non riuscita: scarica l'immagine");
    }
  };
  const whatsapp = () => {
    if (canShareFile) return void share(); // the native sheet lists WhatsApp and attaches the image
    download();
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
    toast.success("Immagine scaricata: allegala al messaggio WhatsApp");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm border-[1.5px] border-ink bg-paper p-4" data-testid="share-card-dialog">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl font-black">Condividi la Coalizione</DialogTitle>
          <DialogDescription className="text-[13px] text-muted-ink">Solo il nome della Coalizione e i punti: nessun dato personale.</DialogDescription>
        </DialogHeader>
        <div className="aspect-[4/5] w-full overflow-hidden rounded-[12px] border-[1.5px] border-ink bg-white">
          {preview ? <img src={preview} alt={`Card della Coalizione ${squad.name}`} className="h-full w-full object-cover animate-rise" data-testid="share-card-image" />
            : <div className="flex h-full items-center justify-center text-muted-ink"><Loader2 className="h-6 w-6 animate-spin" /></div>}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button onClick={whatsapp} disabled={!file} className="btn-ink col-span-2 justify-center !bg-[#128C4A]" data-testid="share-card-whatsapp-button"><MessageCircle className="h-4 w-4" /> WhatsApp</button>
          {canShareFile && <button onClick={share} className="btn-paper justify-center" data-testid="share-card-native-button"><Share2 className="h-4 w-4" /> Altre app</button>}
          <button onClick={download} disabled={!preview} className={`btn-paper justify-center ${canShareFile ? "" : "col-span-2"}`} data-testid="share-card-download-button"><Download className="h-4 w-4" /> Scarica PNG</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
