import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

const DEMO_EMAIL = "mariannaolivierodesigner+demo@gmail.com";
const DEMO_PASSWORD = "DemoAccesso2026";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Accesso staff — Atelier Lumen" },
      {
        name: "description",
        content: "Area riservata al personale del centro: agenda, prenotazioni e clienti.",
      },
      { property: "og:title", content: "Accesso staff — Atelier Lumen" },
      {
        property: "og:description",
        content: "Area riservata al personale del centro: agenda, prenotazioni e clienti.",
      },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState(DEMO_EMAIL);
  const [password, setPassword] = useState(DEMO_PASSWORD);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/gestionale", replace: true });
    });
  }, [navigate]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    await signIn(email, password);
  }

  async function signIn(email: string, password: string) {
    setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      navigate({ to: "/gestionale", replace: true });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Accesso non riuscito");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-secondary/40 px-6 py-16">
      <div className="w-full max-w-md rounded-lg border border-border bg-background p-8 shadow-sm">
        <Link to="/" className="font-display text-2xl">
          Atelier Lumen
        </Link>
        <p className="eyebrow mt-6">Area riservata</p>
        <h1 className="mt-3 text-3xl">Accesso demo al gestionale</h1>
        <div className="mt-6 rounded-xl border border-dashed border-current/30 p-4 text-sm">
          <p className="font-semibold">Accesso demo, non serve registrarsi</p>
            <button
              type="button"
              onClick={() => signIn(DEMO_EMAIL, DEMO_PASSWORD)}
              disabled={busy}
              className="mt-3 min-h-12 w-full cursor-pointer rounded-xl bg-foreground px-4 py-3 text-base font-semibold text-background disabled:opacity-60"
            >
              {busy ? "Accesso in corso…" : "Entra nella demo"}
            </button>
            <p className="mt-3 opacity-70">Un tocco e sei dentro. Dati di accesso:</p>
          <p className="mt-2 break-all">
            Email: <span className="select-all font-mono">{DEMO_EMAIL}</span>
          </p>
          <p className="mt-1">
            Password: <span className="select-all font-mono">{DEMO_PASSWORD}</span>
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <div>
            <label htmlFor="email" className="text-sm text-muted-foreground">
              Email di lavoro
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-2 w-full rounded-md border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div>
            <label htmlFor="password" className="text-sm text-muted-foreground">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-2 w-full rounded-md border border-input bg-background px-4 py-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-primary px-5 py-3 text-sm text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {busy ? "Attendi…" : "Entra"}
          </button>
        </form>
      </div>
    </div>
  );
}
