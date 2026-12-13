import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Building2, CheckCircle2, Layers, ShieldCheck, TrendingUp } from "lucide-react";
import { createClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export default async function HomePage() {
  if (isSupabaseServerConfigured()) {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#0F172A] text-white font-semibold text-sm">
              SD
            </div>
            <span className="text-base font-semibold tracking-tight text-slate-900">
              SponsorDesk
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-md px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
            >
              Get started
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-3xl">
          <p className="inline-flex items-center rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
            Built for university festivals, societies, and conference teams
          </p>
          <h1 className="mt-5 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
            The operating system for event sponsorship management.
          </h1>
          <p className="mt-5 text-lg leading-relaxed text-slate-600">
            Replace scattered spreadsheets, WhatsApp threads, and lost handovers with one
            workspace covering prospect discovery, pipeline tracking, follow-ups, sponsorship
            packages, payments, deliverables, and multi-year institutional memory.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-md bg-[#0F172A] px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
            >
              Create event workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
            >
              Sign in to existing workspace
            </Link>
          </div>
        </div>

        <div className="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            {
              icon: TrendingUp,
              title: "Sponsorship Pipeline",
              body: "Track deals from Prospect to Won across Kanban and tabular views with automated stage logs.",
            },
            {
              icon: Building2,
              title: "Institutional Memory",
              body: "Reuse company and contact records across annual editions without losing past sponsorship history.",
            },
            {
              icon: Layers,
              title: "Packages & Deliverables",
              body: "Snapshot promised deliverables per sponsor and track fulfilment proofs separately from sales.",
            },
            {
              icon: ShieldCheck,
              title: "Role-Based Access",
              body: "Enforce Owner, Lead, Member, and read-only Faculty Viewer permissions at the database layer.",
            },
          ].map((item) => (
            <div
              key={item.title}
              className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
            >
              <item.icon className="h-5 w-5 text-blue-600" />
              <h2 className="mt-3 text-sm font-semibold text-slate-900">{item.title}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>

        {!isSupabaseServerConfigured() && (
          <div className="mt-12 rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-semibold">Supabase environment configuration needed</p>
                <p className="mt-1 text-amber-800">
                  Copy <code className="rounded bg-amber-100 px-1.5 py-0.5">.env.example</code> to{" "}
                  <code className="rounded bg-amber-100 px-1.5 py-0.5">.env.local</code> and add
                  your <code className="rounded bg-amber-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
                  and <code className="rounded bg-amber-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>{" "}
                  to enable authentication and persistence.
                </p>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
