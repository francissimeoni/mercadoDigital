import client from "./storefrontOwnerClient"
import axiosClient from "../../api/axiosClient"
import type { ConfigFinanciacion, InputFinanciacion, PreviewFinanciacion, FinanciacionPublica } from "../types/financiacion"

const base = (id: string) => `/revendedores/${id}/catalogo-config/financiacion`
export const getFinanciacion = async (id: string) => (await client.get<ConfigFinanciacion>(base(id))).data
export const previewFinanciacion = async (id: string, input: InputFinanciacion) =>
  (await client.post<PreviewFinanciacion>(`${base(id)}/vista-previa`, input)).data
export const saveFinanciacion = async (id: string, input: InputFinanciacion) =>
  (await client.put<ConfigFinanciacion>(base(id), input)).data
export const getFinanciacionPublica = async (host: string, productoId: string, signal?: AbortSignal) =>
  (await axiosClient.get<FinanciacionPublica>(`/public/catalogo/tienda/productos/${productoId}/financiacion`, { params: { host }, signal })).data
