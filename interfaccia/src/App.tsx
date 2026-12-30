import { useEffect } from "react";
import { Logo } from "@/components/layout/Logo";
import { Navigate, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { Show, SignIn, SignUp } from "@clerk/react";
import { Toaster } from "@/components/ui/sonner";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import { AppShell } from "@/components/layout/AppShell";
import { useMe } from "@/lib/hooks";
import Landing from "@/pages/Landing";
import Onboarding from "@/pages/Onboarding";
import Emiciclo from "@/pages/Emiciclo";
import Mercato from "@/pages/Mercato";
import Leghe, { Invito, LegaDettaglio } from "@/pages/Leghe";
import Profilo from "@/pages/Profilo";
import Regolamento from "@/pages/Regolamento";
import Privacy from "@/pages/Privacy";
import Disiscrizione from "@/pages/Disiscrizione";
import Rettifica from "@/pages/Rettifica";
import Admin from "@/pages/Admin";
import Confronta from "@/pages/Confronta";
import Osservati from "@/pages/Osservati";
import Bollettino from "@/pages/Bollettino";
import Guida from "@/pages/Guida";
import CoalizioniConfronto from "@/pages/CoalizioniConfronto";

function SignedInOnly({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Show when="signed-in">{children}</Show>
      <Show when="signed-out"><Navigate to="/sign-in" replace /></Show>
    </>
  );
}

/** Game area: requires a coalition; honours a pending invite saved before sign-in. */
function GameGate({ children }: { children: React.ReactNode }) {
  const { data: me, isLoading } = useMe();
  const nav = useNavigate();
  useEffect(() => {
    const pending = localStorage.getItem("pendingInvite");
    if (me?.has_squad && pending) nav(`/invito/${pending}`, { replace: true });
  }, [me?.has_squad, nav]);
  if (isLoading || !me) return <div className="py-24 text-center text-muted-ink">Caricamento…</div>;
  if (!me.has_squad) return <Navigate to="/onboarding" replace />;
  return <>{children}</>;
}

function AdminGate({ children }: { children: React.ReactNode }) {
  const { data: me } = useMe();
  if (!me) return null;
  if (me.role !== "admin") return <Navigate to="/app" replace />;
  return <>{children}</>;
}

function InviteEntry() {
  const { code = "" } = useParams();
  useEffect(() => {
    localStorage.setItem("pendingInvite", code);
  }, [code]);
  return (
    <>
      <Show when="signed-in"><AppShell><Invito /></AppShell></Show>
      <Show when="signed-out"><Navigate to="/sign-up" replace /></Show>
    </>
  );
}

function AuthPage({ mode }: { mode: "in" | "up" }) {
  return (
    <div className="flex min-h-dvh bg-paper paper-grain">
      <div className="hidden flex-1 flex-col justify-between border-r-[1.5px] border-ink bg-ink p-10 text-paper lg:flex on-dark">
        <p className="font-serif text-3xl font-black"><Logo onDark /></p>
        <p className="max-w-md font-serif text-4xl font-black leading-tight">Ogni presenza in Aula diventa un punto. Ogni assenza, un malus.</p>
        <p className="text-sm text-paper/60">Dati ufficiali Camera · Senato · Governo</p>
      </div>
      <div className="flex flex-1 items-center justify-center p-4">
        {mode === "in" ? (
          <SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp />
        ) : (
          <SignUp routing="path" path="/sign-up" signInUrl="/sign-in" />
        )}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ClerkAuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/regolamento" element={<Regolamento />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/disiscrizione" element={<Disiscrizione />} />
        <Route path="/rettifica" element={<Rettifica />} />
        <Route path="/sign-in/*" element={<AuthPage mode="in" />} />
        <Route path="/sign-up/*" element={<AuthPage mode="up" />} />
        <Route path="/invito/:code" element={<InviteEntry />} />
        <Route path="/onboarding" element={<SignedInOnly><Onboarding /></SignedInOnly>} />
        <Route path="/app" element={<SignedInOnly><GameGate><AppShell><Emiciclo /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/mercato" element={<SignedInOnly><GameGate><AppShell><Mercato /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/leghe" element={<SignedInOnly><GameGate><AppShell><Leghe /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/leghe/:id" element={<SignedInOnly><GameGate><AppShell><LegaDettaglio /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/guida" element={<SignedInOnly><GameGate><AppShell><Guida /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/rimpasto" element={<Navigate to="/app/mercato" replace />} />
        <Route path="/app/bollettino" element={<SignedInOnly><GameGate><AppShell><Bollettino /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/osservati" element={<SignedInOnly><GameGate><AppShell><Osservati /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/leghe/:id/confronta/:squadId" element={<SignedInOnly><GameGate><AppShell><CoalizioniConfronto /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/confronta" element={<SignedInOnly><GameGate><AppShell><Confronta /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/app/profilo" element={<SignedInOnly><GameGate><AppShell><Profilo /></AppShell></GameGate></SignedInOnly>} />
        <Route path="/admin" element={<SignedInOnly><AdminGate><Admin /></AdminGate></SignedInOnly>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster richColors />
    </ClerkAuthProvider>
  );
}
