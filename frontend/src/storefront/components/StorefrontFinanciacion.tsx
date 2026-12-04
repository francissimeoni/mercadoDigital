import { useId, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { getFinanciacionPublica } from "../api/financiacionApi"
import { nombreFinanciacion } from "../utils/financiacion"
import FinanciacionPlans, { CuotaFinanciacion } from "./FinanciacionPlans"

export default function StorefrontFinanciacion({ host, productoId, precioContadoArs }: {
  host: string; productoId: string; precioContadoArs: string
}) {
  const query = useQuery({ queryKey: ["storefront-financiacion", host, productoId, precioContadoArs],
    queryFn: ({ signal }) => getFinanciacionPublica(host, productoId, signal), enabled: Boolean(host),
    staleTime: 0, refetchInterval: 60_000, retry: false })
  const [open, setOpen] = useState(false)
  const optionsId = useId()
  const data = query.data
  // No mezclar cuotas calculadas con un precio distinto ni conservar opciones ante un error.
  if (query.isError || !data || data.precioContadoArs !== precioContadoArs || !data.planes?.length) return null
  const destacado = data.planes.find(p => p.id === data.destacadoId) ?? data.planes[0]
  const nombre = nombreFinanciacion(destacado)
  return <div className="sf-financing">
    <p className="sf-financing-summary"><CuotaFinanciacion plan={destacado} /></p>
    {nombre && <p className="sf-financing-name">{nombre}</p>}
    {data.planes.length > 1 && <>
      <button type="button" className="sf-financing-link" aria-expanded={open} aria-controls={optionsId} onClick={() => setOpen(value => !value)}>
        {open ? "Ver menos financiaciones" : "Ver más financiaciones"}<span aria-hidden="true" className="sf-financing-chevron">⌄</span>
      </button>
      <div id={optionsId} className="sf-financing-collapse" data-open={open} inert={!open} aria-hidden={!open}>
        <div><FinanciacionPlans data={data} /></div>
      </div>
    </>}
  </div>
}
