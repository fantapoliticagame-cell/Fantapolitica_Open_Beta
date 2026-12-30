import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeftRight, CornerDownLeft, Search } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Avatar } from "@/components/game/Avatar";
import { PoliticianSheet } from "@/components/game/PoliticianSheet";
import { Kbd } from "@/components/game/Kbd";
import { usePoliticians } from "@/lib/hooks";
import { ROLE_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(t.tagName));

/** Press "/" anywhere (outside a text field) to open, Esc to close. Enter opens the sheet, Shift+Enter starts a comparison. */
export function useSlashShortcut(open: () => void) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return;
      if (document.querySelector("[role='dialog']")) return; // a sheet or dialog is already open
      e.preventDefault();
      open();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
}

export function QuickSearch({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const nav = useNavigate();
  const listRef = useRef<HTMLUListElement>(null);
  const { data, isFetching } = usePoliticians({ q, limit: 8, sort: "price_desc" });
  const items = data?.items ?? [];

  useEffect(() => {
    if (open) {
      setQ("");
      setIdx(0);
    }
  }, [open]);
  useEffect(() => setIdx(0), [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${idx}"]`)?.scrollIntoView({ block: "nearest" });
  }, [idx]);

  const choose = (id: string, compare: boolean) => {
    onOpenChange(false);
    if (compare) nav(`/app/confronta?a=${id}`);
    else setSel(id);
  };
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIdx((i) => Math.min(i + 1, items.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && items[idx]) {
      e.preventDefault();
      choose(items[idx].id, e.shiftKey);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent showCloseButton={false} className="top-[14%] translate-y-0 sm:max-w-xl gap-0 overflow-hidden rounded-[16px] border-[1.5px] border-ink bg-paper p-0 shadow-[6px_6px_0_0_var(--color-ink)]" data-testid="quick-search-dialog">
          <DialogTitle className="sr-only">Cerca un politico</DialogTitle>
          <DialogDescription className="sr-only">Digita un nome, usa le frecce e premi Invio per aprire la scheda.</DialogDescription>
          <label className="flex items-center gap-3 border-b-[1.5px] border-ink px-4 py-3.5">
            <Search className="h-5 w-5 shrink-0 text-muted-ink" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Cerca un politico per nome o cognome…"
              className="min-w-0 flex-1 bg-transparent font-serif text-lg font-bold outline-none placeholder:font-sans placeholder:text-base placeholder:font-normal placeholder:text-muted-ink"
              data-testid="quick-search-input" />
            <Kbd>Esc</Kbd>
          </label>
          <ul ref={listRef} className="max-h-[52vh] overflow-y-auto p-2" data-testid="quick-search-results">
            {items.length === 0 && <li className="px-3 py-6 text-center text-sm text-muted-ink">{isFetching ? "Ricerca…" : "Nessun politico trovato"}</li>}
            {items.map((p, i) => (
              <li key={p.id} data-idx={i}>
                <div onMouseEnter={() => setIdx(i)}
                  className={cn("flex items-center gap-3 rounded-[10px] px-3 py-2 transition-colors duration-100", i === idx ? "bg-ink text-paper" : "text-ink")}
                  data-testid={`quick-search-item-${p.id}`}>
                  <button onClick={() => choose(p.id, false)} className="flex min-w-0 flex-1 items-center gap-3 text-left" data-testid={`quick-search-open-${p.id}`}>
                    <Avatar p={p} size={34} showStatus={false} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-serif text-[15px] font-bold">{p.full_name}</span>
                      <span className={cn("block truncate text-[11px]", i === idx ? "text-paper/70" : "text-muted-ink")}>{p.gov_title ?? ROLE_LABEL[p.role]} · {p.party_group}</span>
                    </span>
                    <span className="num text-sm">{p.price}</span>
                  </button>
                  <button onClick={() => choose(p.id, true)} aria-label={`Confronta ${p.full_name}`} title="Confronta (Maiusc+Invio)"
                    className={cn("rounded-[8px] border p-1.5 transition-colors", i === idx ? "border-paper/40 hover:bg-paper/15" : "border-transparent hover:border-ink")}
                    data-testid={`quick-search-compare-${p.id}`}>
                    <ArrowLeftRight className="h-4 w-4" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule bg-paper-toned px-4 py-2 text-[11px] text-muted-ink">
            <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> scegli</span>
            <span><Kbd><CornerDownLeft className="h-3 w-3" /></Kbd> apri scheda</span>
            <span><Kbd>Maiusc</Kbd>+<Kbd><CornerDownLeft className="h-3 w-3" /></Kbd> confronta</span>
            <span><Kbd>Esc</Kbd> chiudi</span>
          </div>
        </DialogContent>
      </Dialog>
      <PoliticianSheet id={sel} onClose={() => setSel(null)} />
    </>
  );
}
