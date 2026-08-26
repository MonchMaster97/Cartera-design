import Link from "next/link";

const NAV = [
  { href: "/", label: "Asesores" },
  { href: "/sectores", label: "Research sectorial" },
  { href: "/metodo", label: "Método" },
];

export function SiteHeader({
  providerLabel,
  isSimulated,
}: {
  providerLabel: string;
  isSimulated: boolean;
}) {
  return (
    <>
      {isSimulated && (
        <div className="bg-brass/15 border-b border-brass/40 text-brass">
          <div className="mx-auto max-w-[1180px] px-6 py-2 eyebrow flex flex-wrap gap-x-3 gap-y-1">
            <strong className="font-medium">Datos simulados</strong>
            <span className="text-muted normal-case tracking-normal font-[var(--font-body)] text-[12.5px]">
              Las empresas de esta pantalla son ficticias y sus cifras están generadas. Para
              usar datos reales, configura <code className="font-mono">CARTERA_PROVIDER=fmp</code>{" "}
              y tu <code className="font-mono">FMP_API_KEY</code>.
            </span>
          </div>
        </div>
      )}
      <header className="border-b-2 border-ink">
        <div className="mx-auto max-w-[1180px] px-6 py-5 flex flex-wrap items-baseline justify-between gap-4">
          <Link href="/" className="no-underline">
            <span className="font-display text-2xl tracking-tight text-ink">Cartera Design</span>
          </Link>
          <nav className="flex items-baseline gap-6">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="eyebrow text-muted hover:text-ink transition-colors no-underline"
              >
                {item.label}
              </Link>
            ))}
            <span
              className="eyebrow text-brass pl-6 border-l border-rule"
              title="Proveedor de datos activo"
            >
              {providerLabel}
            </span>
          </nav>
        </div>
      </header>
    </>
  );
}
