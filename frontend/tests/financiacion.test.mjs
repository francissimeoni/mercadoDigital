import { test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://tienda.test.invalid/' })
for (const key of ['window', 'document', 'Element', 'HTMLElement', 'HTMLAnchorElement', 'HTMLInputElement', 'HTMLSelectElement', 'Event', 'MouseEvent', 'BeforeUnloadEvent']) {
  if (dom.window[key]) Object.defineProperty(globalThis, key, { value: dom.window[key], configurable: true })
}
Object.defineProperty(globalThis, 'navigator', { value: dom.window.navigator, configurable: true })
dom.window.HTMLDialogElement.prototype.showModal = function () { this.open = true }
globalThis.IS_REACT_ACT_ENVIRONMENT = true
const React = await import('react')
const { act } = React
const { createRoot } = await import('react-dom/client')
const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query')
let fixture, root, client, calls, handler, warnings = []
const originalError = console.error
const target = path.resolve('node_modules/.cache/financiacion-tests/fixture.mjs')
before(async () => {
  console.error = (...args) => warnings.push(args.map(String).join(' '))
  await fs.mkdir(path.dirname(target), { recursive: true })
  await build({
    stdin: { contents: `export {default as Public} from './src/storefront/components/StorefrontFinanciacion'; export {FinanciacionEditor as Editor} from './src/storefront/dashboard/OwnerFinanciacionSection'; export {ConfigEditor} from './src/storefront/components/CatalogoAdminSection';`, resolveDir: process.cwd(), loader: 'ts' },
    outfile: target, bundle: true, format: 'esm', platform: 'node', packages: 'external', jsx: 'automatic',
    plugins: [{ name: 'transport', setup(b) {
      b.onResolve({ filter: /(?:axiosClient|storefrontOwnerClient)$/ }, () => ({ path: 'transport', namespace: 'test' }))
      b.onLoad({ filter: /.*/, namespace: 'test' }, () => ({ contents: `const call=async(m,u,d,o)=>({data:await globalThis.__finTransport(m,u,d,o)}); export default {get:(u,o)=>call('get',u,undefined,o),post:(u,d,o)=>call('post',u,d,o),put:(u,d,o)=>call('put',u,d,o),delete:(u,o)=>call('delete',u,undefined,o)};` }))
    } }],
  })
  fixture = await import(pathToFileURL(target).href)
})
afterEach(async () => {
  if (root) await act(async () => root.unmount())
  client?.clear(); root = undefined
  document.getElementById('root').replaceChildren()
  assert.deepEqual(warnings, [])
  warnings = []
})
after(() => { console.error = originalError; dom.window.close() })
const tick = () => new Promise(resolve => setTimeout(resolve, 15))
async function until(check) { for (let i = 0; i < 100; i++) { await act(async () => { await tick() }); if (check()) return } assert.fail(document.body.textContent) }
async function render(Component, props) { await act(async () => root.render(React.createElement(QueryClientProvider, { client }, React.createElement(Component, props)))) }
async function mount(Component, props) {
  calls = []
  globalThis.__finTransport = async (...args) => { calls.push(args); return handler(...args) }
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false, gcTime: 0 } } })
  root = createRoot(document.getElementById('root'))
  await render(Component, props)
}
const button = text => [...document.querySelectorAll('button')].find(b => b.textContent.includes(text))
async function click(element) { assert.ok(element); await act(async () => element.click()) }
async function change(element, value) {
  assert.ok(element)
  const prototype = element instanceof dom.window.HTMLSelectElement ? dom.window.HTMLSelectElement.prototype : dom.window.HTMLInputElement.prototype
  await act(async () => { Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value); element.dispatchEvent(new dom.window.Event('input', { bubbles: true })); element.dispatchEvent(new dom.window.Event('change', { bubbles: true })) })
}
const publicData = () => ({ precioContadoArs: '100000.00', condiciones: 'Visa y Mastercard', destacadoId: 'a', planes: [
  { id: 'a', nombre: 'Zeta <img src=x>', cuotas: 3, valorCuotaArs: '38333.33', totalFinanciadoArs: '115000.00', cuotaAproximada: true, sinInteres: false },
  { id: 'b', nombre: 'Mega 3', cuotas: 3, valorCuotaArs: '40000.00', totalFinanciadoArs: '120000.00', cuotaAproximada: false, sinInteres: false },
] })
const publicProps = { host: 'tienda.test.invalid', productoId: 'p1', precioContadoArs: '100000.00' }
const products = () => [{ productoId: 'p1', nombre: 'Cafetera', activo: true, calculo: { estado: 'LISTO', precioPublicoArs: '100000.00' } }]
const editorProps = () => ({ id: 't1', initial: { habilitada: true, condiciones: '', version: -1, planes: [] }, products: products(), notify() {}, reload: async () => {} })

test('cuota destacada y diálogo muestran importes y nombres como texto, sin porcentajes; cierre restaura foco', async () => {
  handler = async () => publicData()
  await mount(fixture.Public, publicProps)
  await until(() => button('Ver opciones'))
  assert.match(document.body.textContent, /3 cuotas de \$ 38.333,33 aprox\./)
  assert.doesNotMatch(document.body.textContent, /%|recargo/i)
  assert.equal(document.querySelector('img'), null)
  await click(button('Ver opciones'))
  await until(() => document.querySelector('dialog')?.open)
  assert.equal(document.querySelectorAll('.sf-financing-option').length, 2)
  assert.match(document.querySelector('dialog').textContent, /Total financiado: \$ 115.000,00/)
  await act(async () => document.querySelector('dialog').dispatchEvent(new dom.window.Event('cancel', { cancelable: true })))
  assert.equal(document.querySelector('dialog'), null)
  assert.equal(document.activeElement, button('Ver opciones'))
  assert.equal(document.body.style.overflow, '')
})

test('sin planes, precio diferente o error no se muestran cuotas ficticias', async () => {
  for (const result of [{ ...publicData(), planes: [] }, { ...publicData(), precioContadoArs: '99999.00' }, new Error('Sin servicio')]) {
    handler = async () => { if (result instanceof Error) throw result; return result }
    await mount(fixture.Public, publicProps)
    await until(() => client.getQueryCache().getAll()[0]?.state.fetchStatus === 'idle')
    assert.equal(document.getElementById('root').textContent, '')
    await act(async () => root.unmount()); root = undefined; client.clear()
  }
})

test('editor permite mismos plazos, un destacado, revisión invalidada al editar y guardado con token', async () => {
  handler = async (method, url, data) => method === 'post' ? { precioContadoArs: '100000.00', nombreProducto: 'Cafetera', financiacion: publicData(), token: 'revisado' } : { ...data, version: 0 }
  await mount(fixture.Editor, editorProps())
  await click(button('Agregar plan')); await click(button('Agregar plan'))
  const rows = document.querySelectorAll('.financing-plan')
  await change(rows[0].querySelector('input'), 'Zeta')
  await change(rows[0].querySelector('input[inputmode="decimal"]'), '15,25')
  await click(rows[0].querySelectorAll('input[type=checkbox]')[1])
  await click(rows[1].querySelectorAll('input[type=checkbox]')[1])
  assert.equal(rows[0].querySelectorAll('input[type=checkbox]')[1].checked, false)
  await click(button('Revisar financiación'))
  await until(() => button('Confirmar y guardar'))
  const sent = calls.find(c => c[0] === 'post')[2]
  assert.equal(sent.planes[0].recargoPorcentaje, '15.25')
  assert.deepEqual(sent.planes.map(p => p.cuotas), [3, 3])
  await change(rows[0].querySelector('input'), 'Zeta nueva')
  assert.ok(button('Revisar financiación'))
  await click(button('Revisar financiación')); await until(() => button('Confirmar y guardar'))
  await click(button('Confirmar y guardar')); await until(() => calls.some(c => c[0] === 'put'))
  assert.equal(calls.find(c => c[0] === 'put')[2].previewToken, 'revisado')
  assert.equal(calls.find(c => c[0] === 'put')[2].planes[0].nombre, 'Zeta nueva')
})

test('desactivar conserva los planes y una respuesta atrasada no valida otro precio', async () => {
  let resolvePreview
  handler = async () => new Promise(resolve => { resolvePreview = resolve })
  const props = editorProps()
  props.initial.planes = [{ id: 'a', nombre: 'Zeta', cuotas: 3, recargoPorcentaje: '15.00', activo: true, destacado: true }]
  await mount(fixture.Editor, props)
  await click(document.querySelector('[role=switch]'))
  assert.equal(document.querySelectorAll('.financing-plan').length, 1)
  await click(button('Revisar financiación'))
  await until(() => resolvePreview)
  await render(fixture.Editor, { ...props, products: [{ ...products()[0], calculo: { estado: 'LISTO', precioPublicoArs: '110000.00' } }] })
  await act(async () => resolvePreview({ precioContadoArs: '100000.00', financiacion: { ...publicData(), planes: [] }, token: 'viejo' }))
  await until(() => !button('Revisar financiación').disabled)
  assert.equal(button('Confirmar y guardar'), undefined)
})

test('apartados de dólar y entrega guardan solo su ámbito usando la versión y campos actuales', async () => {
  const initial = { cotizacionUsd: '1200.123456', condicionesEntrega: 'Original', telefonoComercial: '+5491112345678', version: 0, pendientes: [] }
  handler = async () => ({ productos: [], token: 'config' })
  const props = { id: 't1', initial, view: 'delivery', refresh: async () => {}, notify() {} }
  await mount(fixture.ConfigEditor, props)
  const textarea = document.querySelector('textarea')
  await act(async () => { Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(textarea, 'Mi borrador'); textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true })) })
  await render(fixture.ConfigEditor, { ...props, initial: { ...initial, cotizacionUsd: '1500.123456', version: 1 } })
  assert.equal(textarea.value, 'Mi borrador')
  await click(button('Revisar cambios')); await until(() => calls.some(c => c[0] === 'post'))
  assert.equal(calls.find(c => c[0] === 'post')[2].cotizacionUsd, '1500.123456')
  assert.equal(calls.find(c => c[0] === 'post')[2].condicionesEntrega, 'Mi borrador')
  assert.equal(calls.find(c => c[0] === 'post')[2].version, 1)
})
