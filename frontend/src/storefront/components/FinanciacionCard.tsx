import type { FinanciacionDestacada } from "../types/storefrontCatalogo"
import { nombreFinanciacion } from "../utils/financiacion"
import { CuotaFinanciacion } from "./FinanciacionPlans"

export default function FinanciacionCard({ plan }: { plan?: FinanciacionDestacada | null }) {
  if (!plan) return null
  const nombre = nombreFinanciacion(plan)
  return <div className="sf-card-financing"><CuotaFinanciacion plan={plan} />{nombre && <span className="sf-card-financing-name">{nombre}</span>}</div>
}
