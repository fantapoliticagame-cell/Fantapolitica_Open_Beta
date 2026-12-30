import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { StrategyTips } from "@/components/game/StrategyGuide";

export default function Guida() {
  return (
    <div className="space-y-5 lg:max-w-3xl" data-testid="guida-page">
      <div>
        <p className="kicker">Guida Strategica · Beta di dicembre</p>
        <h1 className="font-serif text-[30px] font-black leading-none" data-testid="guida-title">Vademecum Strategico</h1>
        <p className="mt-1 text-sm text-muted-ink">Quattro consigli per impostare la tua Coalizione. Le regole complete sono nel Regolamento.</p>
      </div>
      <StrategyTips />
      <div className="flex flex-wrap gap-2">
        <Link to="/app/mercato" className="btn-ink" data-testid="guida-rimpasto-link">Vai al Rimpasto</Link>
        <Link to="/regolamento" className="btn-paper" data-testid="guida-regolamento-link">Leggi il Regolamento</Link>
        <Link to="/app/profilo" className="btn-paper" data-testid="guida-back-link"><ArrowLeft className="h-4 w-4" /> Profilo</Link>
      </div>
    </div>
  );
}
