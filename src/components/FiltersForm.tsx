import type { ScreenFilters } from "@/engine/filters";
import type { PortfolioConstraints } from "@/engine/portfolio";
import { WEIGHTING_LABEL } from "@/engine/portfolio";

const FIELD =
  "w-full bg-ground border border-rule px-2 py-1.5 font-mono text-[12.5px] text-ink tnum";
const LABEL = "eyebrow text-muted block mb-1";

/**
 * Formulario nativo con GET: los filtros acaban en la URL sin una línea de
 * JavaScript, la pantalla es compartible y funciona sin hidratar.
 */
export function FiltersForm({
  action,
  filters,
  constraints,
  strictness,
  sectors,
  countries,
}: {
  action: string;
  filters: ScreenFilters;
  constraints: PortfolioConstraints;
  strictness: number;
  sectors: string[];
  countries: string[];
}) {
  return (
    <form method="get" action={action} className="grid gap-5">
      {/* Testigo para distinguir una casilla desmarcada de un enlace que
          simplemente no traía ese parámetro. */}
      <input type="hidden" name="f" value="1" />
      <fieldset className="grid gap-3">
        <legend className="eyebrow text-brass mb-2">Universo</legend>

        <div>
          <label className={LABEL} htmlFor="sector">
            Sectores <span className="normal-case tracking-normal">(vacío = todos)</span>
          </label>
          <select
            id="sector"
            name="sector"
            multiple
            size={6}
            defaultValue={filters.sectors}
            className={`${FIELD} h-auto`}
          >
            {sectors.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL} htmlFor="pais">
            Países
          </label>
          <select
            id="pais"
            name="pais"
            multiple
            size={4}
            defaultValue={filters.countries}
            className={`${FIELD} h-auto`}
          >
            {countries.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL} htmlFor="capMin">
              Capitalización mín. (M€)
            </label>
            <input
              id="capMin"
              name="capMin"
              type="number"
              min={0}
              step={50}
              defaultValue={Math.round(filters.minMarketCap / 1e6)}
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="liquidez">
              Volumen mín. (M€/día)
            </label>
            <input
              id="liquidez"
              name="liquidez"
              type="number"
              min={0}
              step={0.5}
              defaultValue={filters.minAvgDailyValue / 1e6}
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="historico">
              Histórico mín. (años)
            </label>
            <input
              id="historico"
              name="historico"
              type="number"
              min={0}
              max={12}
              defaultValue={filters.minYearsOfHistory}
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="calidad">
              Calidad del dato mín.
            </label>
            <input
              id="calidad"
              name="calidad"
              type="number"
              min={0}
              max={1}
              step={0.05}
              defaultValue={filters.minDataQuality}
              className={FIELD}
            />
          </div>
        </div>

        <div>
          <label className={LABEL} htmlFor="consenso">
            Consenso: mínimo de asesores que lo seleccionan
          </label>
          <select
            id="consenso"
            name="consenso"
            defaultValue={String(filters.minAdvisorConsensus)}
            className={FIELD}
          >
            {[1, 2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n === 1 ? "Sin filtro de consenso" : `${n} asesores o más`}
              </option>
            ))}
          </select>
        </div>

        <div className="grid gap-1.5 pt-1">
          <Check name="sinFinancieras" label="Excluir financieras" checked={filters.excludeFinancials} />
          <Check name="sinReits" label="Excluir REITs" checked={filters.excludeReits} />
          <Check name="sinPerdidas" label="Excluir empresas en pérdidas" checked={filters.excludeLossMaking} />
        </div>

        <div>
          <label className={LABEL} htmlFor="excluir">
            Excluir tickers <span className="normal-case tracking-normal">(separados por comas)</span>
          </label>
          <input
            id="excluir"
            name="excluir"
            type="text"
            defaultValue={filters.excludeTickers.join(",")}
            placeholder="Ya en cartera, o vetados"
            className={FIELD}
          />
        </div>
      </fieldset>

      <fieldset className="grid gap-3 border-t border-hair pt-4">
        <legend className="eyebrow text-brass mb-2">Criterios y cartera</legend>

        <div>
          <label className={LABEL} htmlFor="rigor">
            Rigor de las puertas
          </label>
          <select id="rigor" name="rigor" defaultValue={String(strictness)} className={FIELD}>
            <option value="0">Duro — incumplir elimina</option>
            <option value="1">Blando — perdona el desvío declarado</option>
            <option value="2">Muy blando — el doble de holgura</option>
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL} htmlFor="posiciones">
              Nº de posiciones
            </label>
            <input
              id="posiciones"
              name="posiciones"
              type="number"
              min={1}
              max={40}
              defaultValue={constraints.positions}
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="pesos">
              Ponderación
            </label>
            <select id="pesos" name="pesos" defaultValue={constraints.method} className={FIELD}>
              {Object.entries(WEIGHTING_LABEL).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className={LABEL} htmlFor="topePos">
              Tope por posición
            </label>
            <input
              id="topePos"
              name="topePos"
              type="number"
              min={0.02}
              max={1}
              step={0.01}
              defaultValue={constraints.maxPositionWeight}
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL} htmlFor="topeSector">
              Tope por sector
            </label>
            <input
              id="topeSector"
              name="topeSector"
              type="number"
              min={0.05}
              max={1}
              step={0.05}
              defaultValue={constraints.maxSectorWeight}
              className={FIELD}
            />
          </div>
        </div>
      </fieldset>

      <div className="flex gap-3">
        <button
          type="submit"
          className="flex-1 bg-ink text-ground font-mono text-[12px] tracking-[0.1em] uppercase py-2.5 hover:opacity-85 transition-opacity cursor-pointer"
        >
          Aplicar
        </button>
        <a
          href={action}
          className="px-4 py-2.5 border border-rule font-mono text-[12px] tracking-[0.1em] uppercase text-muted hover:text-ink no-underline"
        >
          Reiniciar
        </a>
      </div>
    </form>
  );
}

function Check({ name, label, checked }: { name: string; label: string; checked: boolean }) {
  return (
    <label className="flex items-center gap-2 text-[13px] text-ink cursor-pointer">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="accent-cheap" />
      {label}
    </label>
  );
}
