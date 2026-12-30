import type { Role, RoleSlot, Status } from "./types";

export const ROLE_LABEL: Record<Role, string> = { GOVERNMENT: "Governo", DEPUTY: "Deputato", SENATOR: "Senatore" };
export const ROLE_CAPACITY: Record<RoleSlot, number> = { GOVERNMENT: 4, DEPUTY: 7, SENATOR: 4 }; // starters + bench per role (backend/lib/rules.py)
export const ROLE_PLURAL: Record<RoleSlot, string> = { GOVERNMENT: "Governo", DEPUTY: "Deputati", SENATOR: "Senatori" };
export const ROLE_RING: Record<Role, string> = { GOVERNMENT: "#D97706", DEPUTY: "#B91C1C", SENATOR: "#1D4ED8" };

export const STATUS_META: Record<Status, { label: string; color: string }> = {
  GREEN: { label: "Presente in Aula", color: "#059669" },
  BLUE: { label: "In missione istituzionale", color: "#2563EB" },
  RED: { label: "Assenza registrata", color: "#E11D48" },
  GOLD: { label: "Citato in Consiglio dei Ministri", color: "#D97706" },
  GREY: { label: "Nessuna seduta", color: "#A8A29E" },
};

export function fmtPts(n: number, sign = true): string {
  const v = Math.round(n * 100) / 100;
  const s = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return sign && v > 0 ? `+${s}` : s;
}

export function ptsColor(n: number): string {
  return n > 0 ? "text-emerald" : n < 0 ? "text-coral" : "text-muted-ink";
}

const MONTHS = ["gen", "feb", "mar", "apr", "mag", "giu", "lug", "ago", "set", "ott", "nov", "dic"];
const DAYS = ["dom", "lun", "mar", "mer", "gio", "ven", "sab"];

export function fmtDay(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(`${iso}T12:00:00`);
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

export function initials(first: string, last: string): string {
  return `${first.trim()[0] ?? ""}${last.trim()[0] ?? ""}`.toUpperCase();
}

// Deterministic, neutral party tint for the initials badge (no political colour coding).
const TINTS = ["#FDE68A", "#BFDBFE", "#FECACA", "#BBF7D0", "#DDD6FE", "#FED7AA", "#A5F3FC", "#E9D5FF", "#FBCFE8", "#D9F99D"];
export function partyTint(party: string): string {
  let h = 0;
  for (const c of party) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TINTS[h % TINTS.length];
}

export const EMBLEM_COLORS = ["#111827", "#B91C1C", "#1D4ED8", "#059669", "#D97706", "#7C3AED", "#DB2777", "#0891B2", "#F7F5F0", "#65A30D"];
