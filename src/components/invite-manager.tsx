"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, EmptyState } from "@/components/ui/card";
import { Field, Input } from "@/components/ui/input";
import { formatDate } from "@/lib/format";
import { createInvite, revokeInvite } from "@/server/actions/auth";

export interface InviteView {
  id: string;
  token: string;
  label: string | null;
  createdAt: Date;
  usedAt: Date | null;
  usedByName: string | null;
  usedByEmail: string | null;
  revokedAt: Date | null;
  expiresAt: Date | null;
}

type Status = "pendente" | "usado" | "cancelado" | "expirado";

function statusOf(invite: InviteView): Status {
  if (invite.usedAt) return "usado";
  if (invite.revokedAt) return "cancelado";
  if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
    return "expirado";
  }
  return "pendente";
}

const STATUS_STYLE: Record<Status, string> = {
  pendente: "bg-emerald-500/12 text-emerald-700 ring-emerald-600/25 dark:text-emerald-300",
  usado: "bg-surface-2 text-muted ring-border",
  cancelado: "bg-rose-500/12 text-rose-700 ring-rose-600/25 dark:text-rose-300",
  expirado: "bg-amber-500/12 text-amber-700 ring-amber-600/25 dark:text-amber-300",
};

export function InviteManager({
  invites,
  baseUrl,
}: {
  invites: InviteView[];
  baseUrl: string;
}) {
  const router = useRouter();
  const [label, setLabel] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function linkFor(token: string) {
    return `${baseUrl}/cadastrar?convite=${token}`;
  }

  async function copy(token: string) {
    const link = linkFor(token);
    try {
      await navigator.clipboard.writeText(link);
      setCopied(token);
      window.setTimeout(() => setCopied(null), 2000);
    } catch {
      // Navegador sem permissão de área de transferência: o link fica visível
      // na tela para copiar na mão.
      setError("Não consegui copiar. Selecione o link e copie manualmente.");
    }
  }

  function create() {
    setError(null);
    startTransition(async () => {
      const result = await createInvite({ label: label.trim() || undefined });
      if (result.ok) {
        setLabel("");
        await copy(result.data.token);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  }

  return (
    <div className="space-y-4">
      <Card className="space-y-3">
        <Field
          label="Novo convite"
          hint="O apelido é só para você lembrar de quem é."
          htmlFor="label"
        >
          <Input
            id="label"
            value={label}
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Ex.: João da academia"
          />
        </Field>

        {error ? (
          <p role="alert" className="text-sm text-rose-500">
            {error}
          </p>
        ) : null}

        <Button className="w-full" onClick={create} disabled={pending}>
          {pending ? "Gerando…" : "Gerar convite e copiar link"}
        </Button>
      </Card>

      {invites.length === 0 ? (
        <EmptyState
          title="Nenhum convite ainda"
          description="Gere um link acima e envie para quem você quiser que use o app."
        />
      ) : (
        <ul className="space-y-2">
          {invites.map((invite) => {
            const status = statusOf(invite);
            const open = status === "pendente";
            return (
              <li
                key={invite.id}
                className="space-y-2 rounded-2xl border border-border bg-surface p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">
                      {invite.label ?? "Convite sem apelido"}
                    </p>
                    <p className="text-xs text-muted">
                      criado em {formatDate(invite.createdAt)}
                      {invite.usedByEmail
                        ? ` · usado por ${invite.usedByName ?? invite.usedByEmail}`
                        : ""}
                      {invite.expiresAt && open
                        ? ` · vence em ${formatDate(invite.expiresAt)}`
                        : ""}
                    </p>
                  </div>
                  <Badge className={STATUS_STYLE[status]}>{status}</Badge>
                </div>

                {open ? (
                  <>
                    <p className="tnum break-all rounded-lg bg-surface-2 p-2 text-xs text-muted">
                      {linkFor(invite.token)}
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="secondary"
                        className="flex-1"
                        onClick={() => copy(invite.token)}
                      >
                        {copied === invite.token ? "Copiado!" : "Copiar link"}
                      </Button>
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={pending}
                        onClick={() => {
                          if (!window.confirm("Cancelar este convite?")) return;
                          startTransition(async () => {
                            const result = await revokeInvite(invite.id);
                            if (result.ok) router.refresh();
                            else setError(result.error);
                          });
                        }}
                      >
                        Cancelar
                      </Button>
                    </div>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
