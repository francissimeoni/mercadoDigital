import { useEffect, useId, useRef, useState, type RefObject } from "react"
import { useQuery } from "@tanstack/react-query"
import { getFinanciacionPublica } from "../api/financiacionApi"
import type { FinanciacionPublica } from "../types/financiacion"
import FinanciacionPlans, { CuotaFinanciacion } from "./FinanciacionPlans"

export default function StorefrontFinanciacion({ host, productoId, precioContadoArs }: {
  host: string; productoId: string; precioContadoArs: string
}) {
  const query = useQuery({ queryKey: ["storefront-financiacion", host, productoId, precioContadoArs],
    queryFn: ({ signal }) => getFinanciacionPublica(host, productoId, signal), enabled: Boolean(host),
    staleTime: 0, refetchInterval: 60_000, retry: false })
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const data = query.data
  // No mezclar cuotas calculadas con un precio distinto ni conservar opciones ante un error.
  if (query.isError || !data || data.precioContadoArs !== precioContadoArs || !data.planes?.length) return null
  const destacado = data.planes.find(p => p.id === data.destacadoId)
  if (!destacado) return null
  return <div className="sf-financing">
    <p className="sf-financing-summary"><CuotaFinanciacion plan={destacado} /></p>
    {destacado.nombre && <p className="sf-financing-name">{destacado.nombre}</p>}
    <button ref={trigger} type="button" className="sf-financing-link" aria-haspopup="dialog" onClick={() => setOpen(true)}>Ver opciones de financiación</button>
    {open && <FinanciacionDialog data={data} returnFocus={trigger} close={() => setOpen(false)} />}
  </div>
}

function FinanciacionDialog({ data, close, returnFocus }: { data: FinanciacionPublica; close: () => void; returnFocus: RefObject<HTMLButtonElement | null> }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useEffect(() => {
    const focusTarget = returnFocus.current
    dialog.current?.showModal()
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    // Esperar al desmontaje: mientras el diálogo es modal, el disparador sigue inerte.
    return () => { document.body.style.overflow = previousOverflow; queueMicrotask(() => { if (focusTarget?.isConnected) focusTarget.focus() }) }
  }, [returnFocus])
  return <dialog ref={dialog} className="sf-financing-dialog" aria-labelledby={title}
    onCancel={event => { event.preventDefault(); close() }}
    onKeyDown={event => {
      if (event.key !== "Tab") return
      const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')]
        .filter(element => !element.hidden && element.tabIndex >= 0)
      const first = controls[0], last = controls[controls.length - 1]
      if (!first) { event.preventDefault(); return }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }}
    onClick={event => { if (event.target === event.currentTarget) { const box = event.currentTarget.getBoundingClientRect(); if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) close() } }}>
    <header><h2 id={title}>Opciones de financiación</h2><button autoFocus type="button" aria-label="Cerrar opciones de financiación" onClick={close}>×</button></header>
    <FinanciacionPlans data={data} />
  </dialog>
}
