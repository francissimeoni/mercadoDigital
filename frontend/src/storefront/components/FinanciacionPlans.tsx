import type { FinanciacionPublica, PlanFinanciacionPublico } from "../types/financiacion"
import { formatPrecioArs } from "../utils/catalogoPublico"

export function CuotaFinanciacion({ plan }: { plan: PlanFinanciacionPublico }) {
  return <span>{plan.cuotas} {plan.cuotas === 1 ? "cuota" : "cuotas"}{plan.sinInteres ? " sin interés" : ""} de <strong>{formatPrecioArs(plan.valorCuotaArs)}</strong>{plan.cuotaAproximada ? " aprox." : ""}</span>
}

export default function FinanciacionPlans({ data }: { data: FinanciacionPublica }) {
  return <div className="sf-financing-options">
    {data.planes.map(plan => <article key={plan.id} className="sf-financing-option">
      {plan.nombre && <p className="sf-financing-name">{plan.nombre}</p>}
      <p className="sf-financing-amount"><CuotaFinanciacion plan={plan} /></p>
      <p className="sf-financing-total">Total financiado: {formatPrecioArs(plan.totalFinanciadoArs)}</p>
    </article>)}
    {data.condiciones && <p className="sf-financing-conditions">{data.condiciones}</p>}
    <p className="sf-financing-note">Importes orientativos. Coordiná el pago y las condiciones con el negocio.</p>
  </div>
}
