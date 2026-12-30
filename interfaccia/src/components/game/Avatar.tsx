import { CoalitionEmblem } from "@/components/CoalitionEmblem";
import { useState } from "react";
import { ROLE_RING, STATUS_META, initials, partyTint } from "@/lib/format";
import type { Politician, Portrait } from "@/lib/types";
import { cn } from "@/lib/utils";

interface Props {
  p: Pick<Politician, "first_name" | "last_name" | "role" | "party_group" | "status"> & { portrait?: Portrait | null };
  size?: number;
  captain?: boolean;
  showStatus?: boolean;
  className?: string;
}

/** Medallion with role ring (Governo amber, Camera red, Senato blue): stylised portrait when available, initials otherwise. */
export function Avatar({ p, size = 44, captain, showStatus = true, className }: Props) {
  const ring = ROLE_RING[p.role];
  const status = STATUS_META[p.status];
  const [broken, setBroken] = useState(false);
  const img = p.portrait && !broken ? p.portrait.url : null;
  return (
    <span className={cn("relative inline-flex shrink-0", className)} style={{ width: size, height: size }}>
      {img ? (
        <span className="block h-full w-full rounded-full" style={{ background: ring, padding: size * 0.0625 }}>
          <img src={img} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} draggable={false}
            className="block h-full w-full rounded-full border-[1.5px] border-ink bg-[#DCE6F5] object-cover" />
        </span>
      ) : (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true">
        <circle cx="24" cy="24" r="22.5" fill={ring} />
        <circle cx="24" cy="24" r="19" fill="#111827" />
        <circle cx="24" cy="24" r="17.5" fill={partyTint(p.party_group)} />
        <text x="24" y="29.5" textAnchor="middle" fontFamily="Fraunces Variable, serif" fontWeight="800" fontSize="15" fill="#111827">
          {initials(p.first_name, p.last_name)}
        </text>
      </svg>
      )}
      {showStatus && (
        <span
          className="absolute -bottom-0.5 -right-0.5 rounded-full border-[1.5px] border-ink"
          style={{ width: Math.max(10, size * 0.26), height: Math.max(10, size * 0.26), background: status.color }}
          title={status.label}
        />
      )}
      {captain && (
        <span className="absolute -top-1.5 -left-1.5 flex h-5 w-5 items-center justify-center rounded-full border-[1.5px] border-ink bg-gold text-[10px] font-black text-white animate-pulse-ring">
          C
        </span>
      )}
    </span>
  );
}

/** Coalition emblem (two-colour shield + icon): thin wrapper over the central CoalitionEmblem. */
export function Emblem({ c1, c2, size = 48, label, iconId }: { c1: string; c2: string; size?: number; label?: string; iconId?: string }) {
  return <CoalitionEmblem iconId={iconId} primaryColor={c1} secondaryColor={c2} size={size} label={label} />;
}
