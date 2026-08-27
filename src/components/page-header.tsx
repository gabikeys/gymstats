import Link from "next/link";
import type { ReactNode } from "react";

import { ThemeToggle } from "@/components/theme-toggle";
import { getCurrentUser } from "@/server/auth";

export async function PageHeader({
  eyebrow,
  title,
  subtitle,
  backHref,
  action,
}: {
  eyebrow?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  backHref?: string;
  action?: ReactNode;
}) {
  return (
    <header className="mb-5 flex items-start justify-between gap-3">
      <div className="min-w-0">
        {backHref ? (
          <Link
            href={backHref}
            className="mb-1 inline-flex items-center gap-1 text-sm text-muted hover:text-text"
          >
            <span aria-hidden>←</span> Voltar
          </Link>
        ) : null}
        {eyebrow ? (
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-2xl font-semibold leading-tight tracking-tight">
          {title}
        </h1>
        {subtitle ? <p className="mt-1 text-sm text-muted">{subtitle}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        <ThemeToggle />
        <AccountButton />
      </div>
    </header>
  );
}

/** Atalho para a conta: a inicial do nome, discreta no canto. */
async function AccountButton() {
  const user = await getCurrentUser();
  if (!user) return null;

  const initial = (user.name ?? user.email).trim().charAt(0).toUpperCase();

  return (
    <Link
      href="/conta"
      aria-label="Sua conta"
      className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-sm font-semibold"
    >
      {initial}
    </Link>
  );
}
