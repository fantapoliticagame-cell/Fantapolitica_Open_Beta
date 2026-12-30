import { cn } from "@/lib/utils";

/** Keyboard key cap used in shortcut hints. */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return <kbd className={cn("inline-flex min-w-[20px] items-center justify-center rounded-[5px] border border-ink/40 border-b-2 bg-white px-1.5 font-mono text-[10px] font-semibold text-ink", className)}>{children}</kbd>;
}
