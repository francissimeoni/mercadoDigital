import type { FinanciacionPublica, PlanFinanciacionPublico } from "../types/financiacion"
import { formatPrecioArs } from "../utils/catalogoPublico"
import { nombreFinanciacion } from "../utils/financiacion"

export function CuotaFinanciacion({ plan }: { plan: Pick<PlanFinanciacionPublico, "cuotas" | "valorCuotaArs"> }) {
  return <span>{plan.cuotas} {plan.cuotas === 1 ? "cuota" : "cuotas"} de <strong>{formatPrecioArs(plan.valorCuotaArs)}</strong></span>
}

export default function FinanciacionPlans({ data }: { data: FinanciacionPublica }) {
  return <div className="sf-financing-options">
    {data.planes.map(plan => <article key={plan.id} className="sf-financing-option">
      {nombreFinanciacion(plan) && <p className="sf-financing-name">{nombreFinanciacion(plan)}</p>}
      <p className="sf-financing-amount"><CuotaFinanciacion plan={plan} /></p>
    </article>)}
  </div>
}
