import { useState, type FormEvent } from "react"
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom"
import { useTenant } from "../../tenant/useTenant"
import { useStorefrontAuth } from "../auth/useStorefrontAuth"
import { teamDestination, teamHome } from "../auth/teamAccess"
import { field, button } from "../dashboard/ui"
import { catalogLink } from "../utils/catalogNavigation"

export default function StorefrontTeamLoginPage() {
  const tenant = useTenant(), auth = useStorefrontAuth(), navigate = useNavigate()
  const [params] = useSearchParams()
  const [email, setEmail] = useState(""), [password, setPassword] = useState("")
  const [busy, setBusy] = useState(false), [error, setError] = useState("")
  if (auth.session?.revendedorId === tenant.revendedorId && teamHome(auth.session)) {
    return <Navigate replace to={teamDestination(auth.session!, params.get("redirect"))} />
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy || !tenant.host) return
    setBusy(true); setError("")
    try {
      const session = await auth.login({ storefrontHost: tenant.host, email: email.trim(), password })
      if (!teamHome(session)) { auth.logout(); setError("No se pudo iniciar sesión."); return }
      navigate(teamDestination(session, params.get("redirect")), { replace: true })
    } catch { setError("No se pudo ingresar. Revisá tus datos e intentá nuevamente.") }
    finally { setBusy(false) }
  }
  return <section className="mx-auto max-w-md py-6 sm:py-12">
    <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
      <h1 className="text-2xl font-semibold">Ingresar</h1>
      <form onSubmit={submit} className="mt-6 grid gap-4">
        <label className="grid gap-1 text-sm">Email<input required type="email" autoComplete="username" className={field} value={email} onChange={e => setEmail(e.target.value)} /></label>
        <label className="grid gap-1 text-sm">Contraseña<input required type="password" autoComplete="current-password" className={field} value={password} onChange={e => setPassword(e.target.value)} /></label>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <button type="submit" className={button} disabled={busy}>{busy ? "Ingresando…" : "Ingresar"}</button>
      </form>
      <Link className="mt-5 inline-block text-sm underline underline-offset-4" to={catalogLink(params.toString())}>Volver al catálogo</Link>
    </div>
  </section>
}
