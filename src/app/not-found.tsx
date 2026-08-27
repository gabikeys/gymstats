import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function NotFound() {
  return (
    <main className="pt-10">
      <Card className="space-y-3 text-center">
        <h1 className="text-lg font-semibold">Página não encontrada</h1>
        <p className="text-sm text-muted">
          O treino, exercício ou sessão que você procurou não existe mais.
        </p>
        <ButtonLink href="/" className="w-full">
          Voltar ao início
        </ButtonLink>
      </Card>
    </main>
  );
}
