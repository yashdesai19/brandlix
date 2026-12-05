import type { ReactNode } from "react";
import { Wordmark } from "./Wordmark";

/** Split layout for sign-in screens: ink brand panel on the left, the form on the right. */
export function AuthShell({ title, subtitle, children }: { title: ReactNode; subtitle?: string; children: ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(420px,560px)]">
      <aside className="hidden bg-ink p-12 text-ivory lg:flex lg:flex-col">
        <Wordmark />
        <div className="mt-auto">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-stone">Studio admin</p>
          <p className="mt-4 max-w-md font-display text-5xl font-light leading-[1.02] tracking-[-0.045em]">
            Every project, person and payment, <em className="font-serif font-normal">in one place</em><i aria-hidden className="ml-1 inline-block size-[0.2em] rounded-full bg-signal align-baseline" />
          </p>
        </div>
        <p className="mt-12 text-xs text-stone">Private workspace · authorised admins only</p>
      </aside>
      <main className="flex flex-col px-6 py-10 sm:px-12">
        <Wordmark className="lg:hidden" />
        <div className="m-auto w-full max-w-sm py-12">
          <h1 className="font-display text-[34px] font-light leading-tight tracking-[-0.035em]">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-muted">{subtitle}</p>}
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  );
}

/** Shown when the app has no Supabase settings yet. */
export function SetupNotice() {
  return (
    <AuthShell title="Admin not connected yet" subtitle="The portal needs a Supabase project before anyone can sign in.">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
        <li>Create a Supabase project (or run <code className="rounded bg-ivory px-1">npm run db:start</code> locally).</li>
        <li>Add <code className="rounded bg-ivory px-1">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="rounded bg-ivory px-1">NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> and <code className="rounded bg-ivory px-1">SUPABASE_SECRET_KEY</code> to the environment.</li>
        <li>Create the first admin with <code className="rounded bg-ivory px-1">npm run admin:create</code>.</li>
      </ol>
      <p className="mt-4 text-sm text-muted">Details: docs/SETUP.md</p>
    </AuthShell>
  );
}
