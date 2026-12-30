import { cn } from "@/lib/utils";

/** FantaPolitica wordmark: "Fanta" light blue, "Politica" red. */
export function Logo({ className, onDark }: { className?: string; onDark?: boolean }) {
  return (
    <span className={cn("font-serif font-black tracking-tight", className)} aria-label="FantaPolitica">
      <span className={onDark ? "text-[#6EA8F5]" : "text-fanta"}>Fanta</span><span className="text-politica">Politica</span>
    </span>
  );
}
