export type FinanciacionPublica = {
  precioContadoArs: string | null
  condiciones: string | null
  destacadoId: string | null
  planes: PlanFinanciacionPublico[]
}
export type PlanFinanciacionPublico = {
  id: string; nombre: string | null; cuotas: number; valorCuotaArs: string
  totalFinanciadoArs: string; cuotaAproximada: boolean; sinInteres: boolean
}
export type PlanFinanciacion = {
  id: string; nombre: string | null; cuotas: number; recargoPorcentaje: string; activo: boolean; destacado: boolean
}
export type ConfigFinanciacion = {
  habilitada: boolean; condiciones: string | null; version: number; planes: PlanFinanciacion[]
}
export type InputFinanciacion = ConfigFinanciacion & { productoId?: string | null; previewToken?: string }
export type PreviewFinanciacion = {
  productoId: string | null; nombreProducto: string | null; precioContadoArs: string | null
  financiacion: FinanciacionPublica; token: string
}
