export default function Loading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <span className="sr-only">Carregando…</span>
      <div className="h-8 w-48 animate-pulse rounded-lg bg-surface-2" />
      <div className="h-40 animate-pulse rounded-2xl bg-surface-2" />
      <div className="grid grid-cols-3 gap-2">
        <div className="h-20 animate-pulse rounded-xl bg-surface-2" />
        <div className="h-20 animate-pulse rounded-xl bg-surface-2" />
        <div className="h-20 animate-pulse rounded-xl bg-surface-2" />
      </div>
      <div className="h-24 animate-pulse rounded-2xl bg-surface-2" />
    </div>
  );
}
