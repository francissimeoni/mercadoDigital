import client from "./storefrontOwnerClient"

export type EquipoSesion = { revendedorId: string; asesorId: string | null; nombre: string; storefrontHost: string }
export async function getEquipoSesion(host: string) {
  return (await client.get<EquipoSesion>("/equipo/storefront/sesion", { params: { storefrontHost: host } })).data
}
export async function compartirEquipo(host: string, productos: string[]) {
  return (await client.post<{ url: string }>("/equipo/storefront/compartir", { storefrontHost: host, productos })).data.url
}
