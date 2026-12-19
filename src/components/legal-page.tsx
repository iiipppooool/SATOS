export function LegalPage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
      <p className="mt-4 rounded-[var(--radius-control)] border border-[var(--warning)]/40 bg-warning-soft px-3 py-2 text-xs text-warning">
        Draft. Have this reviewed by a lawyer before taking payments, and fill in the operator
        details.
      </p>
      <div className="mt-8 space-y-4 text-sm leading-relaxed text-text-muted [&_h2]:mt-8 [&_h2]:text-base [&_h2]:font-semibold [&_h2]:text-text-base">
        {children}
      </div>
    </div>
  );
}
