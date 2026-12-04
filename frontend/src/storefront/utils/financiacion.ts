import type { PlanFinanciacionPublico } from "../types/financiacion"

/** Los nombres que repiten el plazo no agregan información al cliente. */
export function nombreFinanciacion(plan: Pick<PlanFinanciacionPublico, "nombre" | "cuotas">) {
  const nombre = plan.nombre?.trim() ?? ""
  const normalizado = nombre.toLocaleLowerCase("es").replace(/\s+/g, " ")
  return [String(plan.cuotas), `${plan.cuotas} cuota`, `${plan.cuotas} cuotas`, `cuota ${plan.cuotas}`, `cuotas ${plan.cuotas}`].includes(normalizado) ? "" : nombre
}
