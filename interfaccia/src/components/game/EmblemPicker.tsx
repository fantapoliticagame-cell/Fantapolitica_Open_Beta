import { useState } from "react";
import { CoalitionEmblem, EMBLEM_CATEGORIES, EMBLEM_ICONS, emblemFrame } from "@/components/CoalitionEmblem";
import { EMBLEM_COLORS } from "@/lib/format";
import { cn } from "@/lib/utils";

export interface EmblemValue {
  iconId: string;
  c1: string;
  c2: string;
}

/** Emblem editor: live preview → category filters → 20-icon grid → the two colours. `prefix` keeps test ids unique per page. */
export function EmblemPicker({ value, onChange, prefix, previewSize = 88 }: { value: EmblemValue; onChange: (v: EmblemValue) => void; prefix: string; previewSize?: number }) {
  const [cat, setCat] = useState<string>("tutti");
  const icons = cat === "tutti" ? EMBLEM_ICONS : EMBLEM_ICONS.filter((i) => i.cat === cat);
  const current = EMBLEM_ICONS.find((i) => i.id === value.iconId) ?? EMBLEM_ICONS[0];
  return (
    <div className="space-y-4" data-testid={`${prefix}-emblem-picker`}>
      <div className="flex items-center gap-4">
        <span key={`${value.iconId}${value.c1}${value.c2}`} className="animate-snap shrink-0">
          <CoalitionEmblem iconId={value.iconId} primaryColor={value.c1} secondaryColor={value.c2} size={previewSize} testId={`${prefix}-emblem-preview`} />
        </span>
        <div className="min-w-0">
          <p className="kicker">Stemma</p>
          <p className="font-serif text-xl font-bold leading-tight" data-testid={`${prefix}-emblem-name`}>{current.label}</p>
          <p className="text-[12px] text-muted-ink" data-testid={`${prefix}-emblem-meta`}>{EMBLEM_CATEGORIES.find((c) => c.id === current.cat)?.label} · Sagoma {emblemFrame(current.id).label.toLowerCase()}</p>
        </div>
      </div>

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist" data-testid={`${prefix}-emblem-categories`}>
        {EMBLEM_CATEGORIES.map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)} data-testid={`${prefix}-emblem-cat-${c.id}`}
            className={cn("shrink-0 rounded-full border-[1.5px] border-ink px-3 py-1 text-[12px] font-bold transition-colors duration-150", cat === c.id ? "bg-ink text-paper" : "bg-white hover:bg-paper-toned")}>
            {c.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-2 sm:grid-cols-5" data-testid={`${prefix}-emblem-grid`}>
        {icons.map((i) => (
          <button key={i.id} onClick={() => onChange({ ...value, iconId: i.id })} aria-label={i.label} aria-pressed={value.iconId === i.id} data-testid={`${prefix}-emblem-icon-${i.id}`}
            className={cn("flex flex-col items-center gap-1 rounded-[12px] border-[1.5px] bg-white p-1.5 transition-transform duration-150 hover:-translate-y-0.5",
              value.iconId === i.id ? "border-ink ring-2 ring-gold ring-offset-1" : "border-rule")}>
            <CoalitionEmblem iconId={i.id} primaryColor={value.c1} secondaryColor={value.c2} size={46} />
            <span className="line-clamp-2 min-h-[2.4em] w-full text-center text-[10px] font-semibold leading-tight">{i.label}</span>
          </button>
        ))}
      </div>

      {([["Colore primario", "c1"], ["Colore secondario", "c2"]] as const).map(([label, key]) => (
        <div key={key}>
          <p className="kicker mb-2">{label}</p>
          <div className="flex flex-wrap gap-2">
            {EMBLEM_COLORS.map((c) => (
              <button key={c} onClick={() => onChange({ ...value, [key]: c })} aria-label={`${label} ${c}`} data-testid={`${prefix}-${key}-${c.slice(1)}`}
                className={cn("h-9 w-9 rounded-full border-[1.5px] border-ink transition-transform duration-150 hover:scale-110", value[key] === c && "ring-2 ring-gold ring-offset-2 ring-offset-white scale-110")}
                style={{ background: c }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
