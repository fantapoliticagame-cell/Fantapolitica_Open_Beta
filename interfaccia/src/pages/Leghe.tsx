import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Copy, Share2, ChevronRight, Globe2, Users, Scale } from "lucide-react";
import { apiGet, apiPost, errorMessage } from "@/lib/api";
import { useLeagues } from "@/lib/hooks";
import { Emblem } from "@/components/game/Avatar";
import { AuctionPanel } from "@/components/game/AuctionPanel";
import { RivalSheet } from "@/components/game/RivalSheet";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { fmtPts } from "@/lib/format";
import type { League, LeagueDetail, LeaguePreview } from "@/lib/types";
import { cn } from "@/lib/utils";

const DURATIONS: [string, string][] = [["MESE", "1 mese"], ["BILANCIO", "Sessione di Bilancio"], ["SEMESTRE", "6 mesi"], ["LEGISLATURA", "Intera Legislatura"]];

export function inviteUrl(code: string) {
  return `${window.location.origin}/invito/${code}`;
}
export function whatsappUrl(lg: { name: string; invite_code: string | null }) {
  const text = `Ti sfido su FantaPolitica! Entra nella lega "${lg.name}" e componi la tua Coalizione: ${inviteUrl(lg.invite_code ?? "")}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function CreateLeagueDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const nav = useNavigate();
  const [name, setName] = useState("");
  const [duration, setDuration] = useState("MESE");
  const [mode, setMode] = useState<"LISTONE" | "AUCTION">("LISTONE");
  const [hours, setHours] = useState(24);
  const create = useMutation({
    mutationFn: () => apiPost<League>("/leagues", { name, duration, market_mode: mode, auction_hours: hours }),
    onSuccess: (lg) => {
      qc.invalidateQueries({ queryKey: ["leagues"] });
      toast.success("Lega creata! Ora invita gli amici");
      onOpenChange(false);
      nav(`/app/leghe/${lg.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm rounded-[16px] border-[1.5px] border-ink bg-paper" data-testid="create-league-dialog">
        <DialogHeader>
          <DialogTitle className="font-serif text-2xl font-black">Nuova Lega Privata</DialogTitle>
          <DialogDescription>Amici, colleghi, community: tre tap e sei pronto.</DialogDescription>
        </DialogHeader>
        <label className="kicker" htmlFor="league-name">Nome</label>
        <input id="league-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} placeholder="es. Gruppo del Liceo"
          className="w-full rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2.5 font-serif text-lg font-bold outline-none focus:ring-2 focus:ring-gold" data-testid="create-league-name-input" />
        <p className="kicker mt-2">Durata</p>
        <div className="grid grid-cols-2 gap-2">
          {DURATIONS.map(([k, l]) => (
            <button key={k} onClick={() => setDuration(k)} data-testid={`create-league-duration-${k}`}
              className={cn("rounded-[10px] border-[1.5px] border-ink px-2 py-2 text-xs font-bold transition-colors duration-150", duration === k ? "bg-ink text-paper" : "bg-white")}>{l}</button>
          ))}
        </div>
        <p className="kicker mt-2">Formato Rimpasto</p>
        <div className="grid grid-cols-2 gap-2">
          {(["LISTONE", "AUCTION"] as const).map((m) => (
            <button key={m} onClick={() => setMode(m)} data-testid={`create-league-mode-${m}`}
              className={cn("rounded-[10px] border-[1.5px] border-ink px-2 py-2 text-xs font-bold transition-colors duration-150", mode === m ? "bg-ink text-paper" : "bg-white")}>
              {m === "LISTONE" ? "Listone condiviso" : "Asta a buste chiuse"}
            </button>
          ))}
        </div>
        {mode === "AUCTION" && (
          <div className="flex items-center gap-2 text-xs font-semibold">
            Scadenza di ogni turno:
            {[1, 6, 24, 48].map((h) => (
              <button key={h} onClick={() => setHours(h)} className={cn("pill px-2.5 py-1", hours === h ? "bg-gold text-white border-gold" : "bg-white")} data-testid={`create-league-hours-${h}`}>{h}h</button>
            ))}
          </div>
        )}
        <button className="btn-ink mt-3 w-full" disabled={name.trim().length < 3 || create.isPending} onClick={() => create.mutate()} data-testid="create-league-submit-button">Crea lega</button>
      </DialogContent>
    </Dialog>
  );
}

export default function Leghe() {
  const { data: leagues, isLoading } = useLeagues();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const nav = useNavigate();
  return (
    <div className="space-y-4">
      <div className="flex items-end justify-between">
        <div>
          <p className="kicker">Classifiche</p>
          <h1 className="font-serif text-[30px] font-black leading-none">Leghe</h1>
        </div>
        <button className="btn-ink" onClick={() => setOpen(true)} data-testid="leagues-create-button"><Plus className="h-4 w-4" /> Crea</button>
      </div>
      {isLoading && <p className="text-muted-ink">Caricamento…</p>}
      <ul className="grid grid-cols-1 gap-2.5 lg:grid-cols-2" data-testid="leagues-list">
        {leagues?.map((lg) => (
          <li key={lg.id}>
            <Link to={`/app/leghe/${lg.id}`} className="card-ink card-ink-hover flex items-center gap-3 p-4" data-testid={`league-card-${lg.id}`}>
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-ink", lg.league_type === "GLOBAL" ? "bg-gold text-white" : "bg-white")}>
                {lg.league_type === "GLOBAL" ? <Globe2 className="h-5 w-5" /> : <Users className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-serif text-lg font-bold leading-tight">{lg.name}</p>
                <p className="text-[11px] text-muted-ink">{lg.duration_label} · {lg.market_mode === "AUCTION" ? "Asta" : "Listone"} · {lg.members_count} coalizioni</p>
              </div>
              <div className="text-right">
                <p className="kicker !text-[9px]">Posizione</p>
                <p className="num text-xl">{lg.my_rank ? `${lg.my_rank}°` : "—"}</p>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-ink" />
            </Link>
          </li>
        ))}
      </ul>
      <div className="card-ink p-4 lg:max-w-[calc(50%-5px)]">
        <p className="kicker mb-2">Hai un codice invito?</p>
        <div className="flex gap-2">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="CODICE" maxLength={12}
            className="min-w-0 flex-1 rounded-[10px] border-[1.5px] border-ink bg-white px-3 py-2 font-mono text-sm uppercase tracking-widest outline-none focus:ring-2 focus:ring-gold" data-testid="join-code-input" />
          <button className="btn-paper" disabled={code.length < 4} onClick={() => nav(`/invito/${code}`)} data-testid="join-code-button">Entra</button>
        </div>
      </div>
      <CreateLeagueDialog open={open} onOpenChange={setOpen} />
    </div>
  );
}

export function LegaDettaglio() {
  const { id } = useParams();
  const { data: lg, isLoading, isError } = useQuery({ queryKey: ["league", id], queryFn: () => apiGet<LeagueDetail>(`/leagues/${id}`) });
  const [rival, setRival] = useState<number | null>(null);
  if (isLoading) return <p className="text-muted-ink">Caricamento classifica…</p>;
  if (isError || !lg) return <p className="text-muted-ink">Lega non trovata. <Link className="underline" to="/app/leghe">Torna alle leghe</Link></p>;
  const share = async () => {
    const url = inviteUrl(lg.invite_code ?? "");
    if (navigator.share) {
      try { await navigator.share({ title: `FantaPolitica · ${lg.name}`, text: "Entra nella mia lega su FantaPolitica", url }); } catch { /* user dismissed */ }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Link copiato");
    }
  };
  return (
    <div className="space-y-4">
      <Link to="/app/leghe" className="text-sm font-semibold text-muted-ink hover:text-ink" data-testid="league-back-link">← Leghe</Link>
      <div>
        <p className="kicker">{lg.league_type === "GLOBAL" ? "Competizione nazionale" : `Lega privata · ${lg.duration_label}`}</p>
        <h1 className="font-serif text-[30px] font-black leading-tight" data-testid="league-name">{lg.name}</h1>
      </div>
      {lg.invite_code && (
        <div className="card-ink bg-gold-bg p-4 lg:max-w-xl" data-testid="league-invite-panel">
          <p className="kicker">Codice invito</p>
          <p className="font-mono text-2xl font-bold tracking-[0.3em]" data-testid="league-invite-code">{lg.invite_code}</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <a href={whatsappUrl(lg)} target="_blank" rel="noreferrer" className="btn-ink !bg-[#128C7E] !border-ink" data-testid="league-whatsapp-button"><Share2 className="h-4 w-4" /> WhatsApp</a>
            <button className="btn-paper" onClick={share} data-testid="league-share-button"><Copy className="h-4 w-4" /> Condividi link</button>
          </div>
        </div>
      )}
      <div className={cn("space-y-4 lg:grid lg:items-start lg:gap-6 lg:space-y-0", lg.market_mode === "AUCTION" ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : "lg:max-w-3xl")}>
      {lg.market_mode === "AUCTION" && <div className="lg:order-2"><AuctionPanel leagueId={lg.id} /></div>}
      <div className="card-ink overflow-hidden" data-testid="league-standings">
        <div className="grid grid-cols-[36px_1fr_64px_64px_28px] border-b-[1.5px] border-ink bg-ink px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-paper">
          <span>#</span><span>Coalizione</span><span className="text-right">Sett.</span><span className="text-right">Totale</span><span />
        </div>
        {lg.standings.length === 0 && <p className="p-4 text-sm text-muted-ink">Nessuna coalizione ancora.</p>}
        {lg.standings.length > 0 && <p className="border-b border-rule bg-paper-toned px-3 py-1.5 text-[11px] text-muted-ink" data-testid="standings-hint">Tocca una Coalizione per vedere il suo Emiciclo di oggi</p>}
        {lg.standings.map((r, i) => (
          <div key={r.squad_id} className={cn("group grid grid-cols-[36px_1fr_64px_64px_28px] items-center border-b border-rule px-3 py-2.5 transition-colors last:border-0", r.is_me ? "bg-gold-bg" : "hover:bg-paper-toned")} data-testid={`standing-row-${r.rank}`}>
            <span className={cn("num", r.rank <= 3 && "text-gold")}>{r.rank}</span>
            <button type="button" onClick={() => setRival(i)} className="flex min-w-0 items-center gap-2 text-left" aria-label={`Apri l'Emiciclo di ${r.squad_name}`} data-testid={`standing-open-${r.rank}`}>
              <Emblem c1={r.color1} c2={r.color2} iconId={r.icon_id} size={20} />
              <span className="truncate font-serif font-bold underline-offset-4 decoration-gold decoration-2 group-hover:underline">{r.squad_name}</span>
              {r.is_me && <span className="pill bg-ink text-paper !text-[9px]">TU</span>}
            </button>
            <span className="num text-right text-sm text-muted-ink">{fmtPts(r.week_points)}</span>
            <span className="num text-right">{fmtPts(r.points, false)}</span>
            {r.is_me ? <span /> : (
              <Link to={`/app/leghe/${lg.id}/confronta/${r.squad_id}`} aria-label={`Confronta con ${r.squad_name}`} title="Confronta con la tua Coalizione"
                className="ml-auto rounded-full p-1 text-muted-ink transition-[color,transform] duration-150 hover:scale-110 hover:text-ink" data-testid={`standing-compare-${r.rank}`}>
                <Scale className="h-4 w-4" />
              </Link>
            )}
          </div>
        ))}
      </div>
      </div>
      <RivalSheet leagueId={lg.id} standings={lg.standings} index={rival} onIndex={setRival} />
    </div>
  );
}

export function Invito() {
  const { code = "" } = useParams();
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data, isError } = useQuery({ queryKey: ["invite", code], queryFn: () => apiGet<LeaguePreview>(`/invites/${code}`), retry: false });
  const join = useMutation({
    mutationFn: () => apiPost<League>(`/invites/${code}/join`),
    onSuccess: (lg) => {
      localStorage.removeItem("pendingInvite");
      qc.invalidateQueries({ queryKey: ["leagues"] });
      toast.success(`Sei entrato in "${lg.name}"`);
      nav(`/app/leghe/${lg.id}`);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="mx-auto max-w-md space-y-4 py-6">
      <p className="kicker">Invito</p>
      {isError && <p className="card-ink p-4" data-testid="invite-invalid">Invito non valido o scaduto.</p>}
      {data && (
        <div className="card-ink p-5" data-testid="invite-preview">
          <h1 className="font-serif text-[28px] font-black leading-tight">{data.name}</h1>
          <p className="text-sm text-muted-ink">{data.duration_label} · {data.members_count} coalizioni iscritte</p>
          {data.already_member ? (
            <button className="btn-paper mt-4 w-full" onClick={() => nav(`/app/leghe/${data.id}`)} data-testid="invite-open-button">Sei già dentro: apri la classifica</button>
          ) : (
            <button className="btn-ink mt-4 w-full" disabled={join.isPending} onClick={() => join.mutate()} data-testid="invite-join-button">Unisciti alla lega</button>
          )}
        </div>
      )}
    </div>
  );
}
