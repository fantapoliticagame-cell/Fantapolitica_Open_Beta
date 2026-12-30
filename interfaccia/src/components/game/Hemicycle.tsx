import { ArrowUp, Clock, Crown } from "lucide-react";
import { Avatar } from "./Avatar";
import type { CancelTarget, PendingIndex } from "./Pending";
import { LINEUP_TARGET, marketTarget } from "./Pending";
import { useIsDesktop } from "@/lib/hooks";
import { fmtPts, ptsColor } from "@/lib/format";
import type { Role, SquadMember } from "@/lib/types";
import { Plus } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  starters: SquadMember[];
  onSelect: (id: string) => void;
  pending?: PendingIndex; // changes scheduled for 00:00 on today's active starters
  onCancel?: (t: CancelTarget) => void;
  compact?: boolean; // narrower containers (rival sheet): smaller portraits so labels never overlap
  onVacant?: (role: Role) => void; // free seat (politician released): tap to choose who comes in
}

// Seats (percent of a 100x78 box). Governo: centre top · Deputati: left wing · Senatori: right wing.
const GOV = [[30, 14], [50, 8], [70, 14]];
const DEP = [[9, 44], [9, 64], [9, 84], [27, 54], [27, 76]];
const SEN = [[91, 44], [91, 64], [73, 54]];
const H = 92;

function place(starters: SquadMember[]) {
  const by = (r: string) => starters.filter((m) => m.role_slot === r);
  return [
    ...by("GOVERNMENT").map((m, i) => ({ m, pos: GOV[i] ?? GOV[1] })),
    ...by("DEPUTY").map((m, i) => ({ m, pos: DEP[i] ?? DEP[0] })),
    ...by("SENATOR").map((m, i) => ({ m, pos: SEN[i] ?? SEN[0] })),
  ];
}

const SEATS: [Role, number[][]][] = [["GOVERNMENT", GOV], ["DEPUTY", DEP], ["SENATOR", SEN]];

export function Hemicycle({ starters, onSelect, pending, onCancel, compact, onVacant }: Props) {
  const desktop = useIsDesktop();
  const size = compact ? 38 : desktop ? 54 : 44;
  const vacant = onVacant ? SEATS.flatMap(([r, seats]) => seats.slice(starters.filter((m) => m.role_slot === r).length).map((pos, i) => ({ r, pos, i }))) : [];
  return (
    <div className="relative w-full" style={{ aspectRatio: "1 / 0.92" }} data-testid="hemicycle">
      <svg viewBox="0 0 100 92" className="absolute inset-0 h-full w-full" aria-hidden="true">
        <path d="M2 90 A48 48 0 0 1 50 42" fill="none" stroke="#FEE2E2" strokeWidth="22" />
        <path d="M50 42 A48 48 0 0 1 98 90" fill="none" stroke="#DBEAFE" strokeWidth="22" />
        <path d="M2 90 A48 48 0 0 1 98 90" fill="none" stroke="#111827" strokeWidth="0.4" strokeDasharray="1 1.6" />
        <path d="M18 4 Q50 -4 82 4 L80 28 Q50 22 20 28 Z" fill="#FFFBEB" stroke="#D97706" strokeWidth="0.5" />
        <text x="50" y="32" textAnchor="middle" fontSize="2.6" fontWeight="700" fill="#B45309" letterSpacing="0.4">BANCHI DEL GOVERNO</text>
        <text x="12" y="30.5" textAnchor="middle" fontSize="2.6" fontWeight="700" fill="#B91C1C" letterSpacing="0.4">CAMERA</text>
        <text x="88" y="30.5" textAnchor="middle" fontSize="2.6" fontWeight="700" fill="#1D4ED8" letterSpacing="0.4">SENATO</text>
        <rect x="41" y="74" width="18" height="10" rx="2" fill="#EFECE6" stroke="#111827" strokeWidth="0.4" />
        <text x="50" y="80.2" textAnchor="middle" fontSize="2.3" fontWeight="700" fill="#57534E">PRESIDENZA</text>
      </svg>
      {vacant.map(({ r, pos, i }) => (
        <div key={`${r}-${i}`} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${pos[0]}%`, top: `${(pos[1] / H) * 100}%` }}>
          <button onClick={() => onVacant?.(r)} className="group flex flex-col items-center focus:outline-none" aria-label="Posto libero: scegli chi entra" data-testid={`hemicycle-vacant-${r.toLowerCase()}-${i}`}>
            <span className="grid place-items-center rounded-full border-2 border-dashed border-gold bg-gold-bg/80 text-gold transition-transform duration-200 group-hover:scale-110 group-active:scale-95 motion-safe:animate-pulse" style={{ width: size, height: size }}>
              <Plus className="h-5 w-5" />
            </span>
            <span className="mt-1 rounded-[6px] border border-dashed border-gold bg-white px-1 text-[10px] font-bold leading-4 text-gold">Scegli</span>
          </button>
        </div>
      ))}
      {place(starters).map(({ m, pos }, i) => {
        const id = m.politician.id;
        const inc = pending?.incoming.has(id); // just put in: in the coalition now, scores from 00:00
        const replaced = pending?.incoming.get(id) ?? null;
        const toCaptain = pending?.captainTo === id;
        const toStarter = pending?.moves.get(id) === "TO_STARTER";
        const badge = inc || toCaptain || toStarter;
        return (
          <div key={id} className="absolute -translate-x-1/2 -translate-y-1/2 animate-rise" style={{ left: `${pos[0]}%`, top: `${(pos[1] / H) * 100}%`, animationDelay: `${i * 40}ms` }}>
            <button onClick={() => onSelect(id)} className="group flex flex-col items-center focus:outline-none" data-testid={`hemicycle-node-${id}`}>
              <span className={cn("rounded-full transition-transform duration-200 group-hover:scale-110 group-active:animate-snap", m.is_captain && "ring-2 ring-gold ring-offset-2 ring-offset-paper", inc && !m.is_captain && "outline-dashed outline-2 outline-offset-2 outline-gold")}>
                <Avatar p={m.politician} size={size} captain={m.is_captain} />
              </span>
              <span className={cn("mt-1 max-w-[64px] truncate rounded-[6px] border px-1 text-[10px] font-bold leading-4", inc ? "border-dashed border-gold bg-gold-bg" : "border-ink bg-white")}
                data-testid={inc ? `hemicycle-incoming-${id}` : undefined} title={inc ? "Nella tua Coalizione: fa punti dalle 00:00" : undefined}>
                {m.politician.last_name}
              </span>
              <span className="h-1 w-10 overflow-hidden rounded-full border border-ink/40 bg-paper-toned" title="Presenza settimanale">
                <span className="block h-full" style={{ width: `${Math.min(100, m.politician.attendance_pct ?? 0)}%`, background: (m.politician.attendance_pct ?? 0) >= 90 ? "#059669" : (m.politician.attendance_pct ?? 0) >= 70 ? "#D97706" : "#E11D48" }} />
              </span>
              {inc ? (
                <span className="text-[9px] font-black uppercase leading-4 text-gold" data-testid={`hemicycle-from-midnight-${id}`}>punti dalle 00:00</span>
              ) : (
                <span className={`num text-[10px] leading-4 ${ptsColor(m.live_points)}`}>
                  {fmtPts(m.live_points)}
                  {m.politician.daily_delta !== 0 && <span className="ml-0.5 rounded bg-ink px-0.5 text-[9px] text-paper">{fmtPts(m.politician.daily_delta)}</span>}
                </span>
              )}
            </button>
            {badge && (
              <button type="button" onClick={() => onCancel?.(inc ? marketTarget(replaced, m.politician) : LINEUP_TARGET)}
                className="absolute -right-3 -top-2 flex flex-col items-center transition-transform duration-150 hover:scale-110 active:scale-95"
                aria-label={inc ? `Punti dalle 00:00${replaced ? `, al posto di ${replaced.last_name}` : ""}` : toCaptain ? "Capitano dalle 00:00" : "Titolare dalle 00:00"}
                data-testid={`hemicycle-pending-badge-${id}`}>
                <span className="flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] border-dashed border-gold bg-gold-bg shadow-[0_2px_0_#111827]">
                  {inc ? <Clock className="h-3.5 w-3.5 text-gold" /> : toCaptain ? <Crown className="h-3.5 w-3.5 text-gold" /> : <ArrowUp className="h-3.5 w-3.5" />}
                </span>
                <span className="mt-0.5 rounded bg-gold px-1 text-[8px] font-black leading-[11px] text-white">00:00</span>
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
