import { test, before, after, afterEach } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { build } from 'esbuild'
import { JSDOM } from 'jsdom'

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://tienda.test.invalid/' })
for (const key of ['window', 'document', 'DOMParser', 'Element', 'HTMLElement', 'HTMLAnchorElement', 'HTMLInputElement', 'HTMLSelectElement', 'Event', 'MouseEvent', 'BeforeUnloadEvent']) {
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
    stdin: { contents: `export {default as Public} from './src/storefront/components/StorefrontFinanciacion'; export {FinanciacionEditor as Editor} from './src/storefront/dashboard/OwnerFinanciacionSection'; export {ConfigEditor} from './src/storefront/components/CatalogoAdminSection'; export {default as Diffusion} from './src/storefront/dashboard/OwnerDiffusionSection'; export {default as Share} from './src/storefront/components/ProductShareButton'; export {default as Location} from './src/storefront/components/StorefrontLocation'; export {default as CardFinancing} from './src/storefront/components/FinanciacionCard'; export * from './src/storefront/utils/difusion'; export * from './src/storefront/utils/whatsappShare'; export * from './src/storefront/utils/storefrontLocation'; export * from './src/storefront/utils/plazoEntrega';`, resolveDir: process.cwd(), loader: 'ts' },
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
const editorProps = () => ({ id: 't1', initial: { habilitada: true, condiciones: '', version: -1, planes: [] }, notify() {}, reload: async () => {} })

test('desplegable conserva foco y muestra cuotas y nombres como texto, sin totales ni aproximaciones', async () => {
  handler = async () => publicData()
  await mount(fixture.Public, publicProps)
  await until(() => button('Ver más'))
  assert.match(document.body.textContent, /3 cuotas de \$ 38.333,33/)
  assert.doesNotMatch(document.body.textContent, /%|recargo/i)
  assert.equal(document.querySelector('img'), null)
  button('Ver más').focus()
  await click(button('Ver más'))
  assert.equal(button('Ver menos').getAttribute('aria-expanded'), 'true')
  assert.equal(document.querySelectorAll('.sf-financing-option').length, 2)
  assert.doesNotMatch(document.body.textContent, /Total financiado|aprox\.|115.000,00|120.000,00/)
  await click(button('Ver menos'))
  assert.equal(document.querySelector('dialog'), null)
  assert.equal(document.activeElement, button('Ver más'))
  assert.equal(button('Ver más').getAttribute('aria-expanded'), 'false')
  assert.equal(document.querySelector('.sf-financing-collapse').getAttribute('aria-hidden'), 'true')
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

test('un único plan no despliega alternativas y su nombre genérico no se repite', async () => {
  handler = async () => ({ ...publicData(), planes: [{ ...publicData().planes[0], nombre: '3 Cuotas' }] })
  await mount(fixture.Public, publicProps)
  await until(() => document.querySelector('.sf-financing-summary'))
  assert.equal(button('Ver más'), undefined)
  assert.equal(document.querySelector('.sf-financing-name'), null)
  assert.match(document.body.textContent, /3 cuotas de \$ 38.333,33/)
})

test('errores junto al campo y conflictos conservan el borrador', async () => {
  handler = async () => { throw new Error('La financiación cambió en otra sesión. Recargá la configuración.') }
  await mount(fixture.Editor, editorProps())
  await click(button('Agregar plan')); await click(button('Guardar cambios'))
  assert.equal(calls.length, 0)
  assert.equal(document.querySelectorAll('[aria-invalid=true]').length, 2)
  await change(document.querySelector('.financing-plan input'), 'Zeta')
  await change(document.querySelector('input[type=number]'), '6')
  await change(document.querySelector('input[inputmode=decimal]'), '20')
  await click(button('Guardar cambios'))
  await until(() => document.body.textContent.includes('otra sesión'))
  assert.equal(document.querySelector('.financing-plan input').value, 'Zeta')
  assert.equal(document.querySelector('input[type=number]').value, '6')
})

test('mensaje limpia HTML y emojis, separa bloques y reutiliza cuotas exactas; URL limpia y aislada', () => {
  const product = { nombre: '🔥 *Cafetera* ⚡', descripcion: '<p>Espresso &amp; vapor.</p><script>malicioso()</script>', precioPublicoArs: '100000.00', precioFinalIncluyeEnvio: true,
    financiacion: { ...publicData(), planes: [{ ...publicData().planes[0], nombre: 'Zeta' }, { ...publicData().planes[1], nombre: '3 Cuotas' }] } }
  const url = fixture.enlaceDifusion('tienda.test.invalid', ['p1'])
  assert.equal(url, 'https://tienda.test.invalid/api/public/share/producto/p1')
  const text = fixture.mensajeDifusion([product], url)
  assert.equal(text, '*Cafetera*\n\nEspresso & vapor.\n\nContado o transferencia: *$ 100.000,00*\n\n💳 Financiación disponible:\nZeta · 3 cuotas de $ 38.333,33\n3 cuotas de $ 40.000,00\n\n🚚 ¡Envío incluido!\n\nEscribinos y coordinamos tu compra.\n\n' + url)
  assert.doesNotMatch(text, /aprox|Total|%|recargo|<|malicioso/)
  assert.equal(new URL(fixture.enlaceDifusion('otra.test.invalid', ['p1'], 'a1')).searchParams.get('asesorId'), 'a1')
})

test('mensaje omite bloques vacíos y financiación calculada sobre otro precio; descripción limitada', () => {
  const url = fixture.enlaceDifusion('tienda.test.invalid', ['p1', 'p2'])
  const text = fixture.mensajeDifusion([{ nombre: 'Producto', descripcion: null, precioPublicoArs: '50.00', financiacion: publicData() }], url)
  assert.equal(text, '*Producto*\n\nContado o transferencia: *$ 50,00*\n\nEscribinos y coordinamos tu compra.\n\n' + url)
  assert.ok(fixture.descripcionDifusion('Palabra '.repeat(100)).length <= 160)
  assert.equal(new URL(url).searchParams.get('lista'), 'p1,p2')
})

test('difusión muestra y copia el mismo mensaje; nuevas cuotas se actualizan y un error impide copiar datos viejos', async () => {
  let financing = publicData(), copied = '', fail = false
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async value => { copied = value } } })
  handler = async (method, url) => {
    if (url.endsWith('/productos-propios')) return [{ id: 'p1', nombre: 'Cafetera', descripcion: 'Anterior', media: [], precioPublicoArs: '100000.00', sku: 'C01' }]
    if (url.endsWith('/asesores') || url.endsWith('/categorias-producto')) return []
    if (url.endsWith('/financiacion')) { if (fail) throw new Error('Error temporal'); return financing }
    if (url.endsWith('/productos/p1')) return { nombrePublico: 'Cafetera', descripcion: 'Espresso con vapor.', precioPublicoArs: '100000.00', precioFinalIncluyeEnvio: true }
    if (url === '/public/catalogo/tienda') return [{ productoId: 'p1', precioPublicoArs: '100000.00' }]
    throw new Error('Ruta inesperada: ' + url)
  }
  await mount(fixture.Diffusion, { id: 't1', host: 'tienda.test.invalid', storeName: 'Tienda', slogan: 'En cualquier lugar', notify() {} })
  await until(() => document.querySelector('.diffusion-row input'))
  await click(document.querySelector('.diffusion-row input'))
  await until(() => document.querySelector('.diffusion-message'))
  const preview = document.querySelector('.diffusion-message').textContent
  assert.match(preview, /Espresso con vapor\./)
  assert.match(preview, /38.333,33/)
  assert.match(preview, /\n\nhttps:\/\/tienda\.test\.invalid\/api\/public\/share\/producto\/p1$/)
  assert.doesNotMatch(preview, /En cualquier lugar|Total|aprox/)
  await click(button('Copiar mensaje')); await until(() => copied)
  assert.equal(copied, preview)
  financing = { ...financing, planes: [] }
  await act(async () => { await client.invalidateQueries({ queryKey: ['diffusion-details'] }) })
  await until(() => !document.querySelector('.diffusion-message').textContent.includes('cuotas'))
  assert.doesNotMatch(document.querySelector('.diffusion-message').textContent, /cuotas|Financiación disponible/)
  fail = true
  await act(async () => { await client.invalidateQueries({ queryKey: ['diffusion-details'] }) })
  await until(() => document.querySelector('.diffusion-message') === null)
  assert.equal(document.querySelector('.diffusion-message'), null)
  assert.equal(button('Copiar mensaje').disabled, true)
})

test('editor permite mismos plazos y un destacado; un clic guarda sin producto, preview ni token', async () => {
  handler = async (method, url, data) => ({ ...data, version: 0 })
  await mount(fixture.Editor, editorProps())
  await click(button('Agregar plan')); await click(button('Agregar plan'))
  const rows = document.querySelectorAll('.financing-plan')
  await change(rows[0].querySelector('input'), 'Zeta')
  for (const row of rows) {
    await change(row.querySelector('input[type=number]'), '3')
    await change(row.querySelector('input[inputmode="decimal"]'), '0')
  }
  await change(rows[0].querySelector('input[inputmode="decimal"]'), '15,25')
  await click(rows[0].querySelector('input[type=radio]'))
  await click(rows[1].querySelector('input[type=radio]'))
  assert.equal(rows[0].querySelector('input[type=radio]').checked, false)
  await click(button('Guardar cambios'))
  await until(() => document.body.textContent.includes('Cambios guardados'))
  const sent = calls.find(c => c[0] === 'put')[2]
  assert.equal(sent.planes[0].recargoPorcentaje, '15.25')
  assert.deepEqual(sent.planes.map(p => p.cuotas), [3, 3])
  assert.equal(sent.previewToken, undefined)
  assert.equal(sent.productoId, undefined)
  assert.equal(calls.filter(c => c[0] === 'put').length, 1)
  assert.equal(calls.filter(c => c[0] === 'post').length, 0)
})

test('desactivar conserva los planes y bloquea envíos duplicados durante el guardado', async () => {
  let resolveSave
  handler = async () => new Promise(resolve => { resolveSave = resolve })
  const props = editorProps()
  props.initial.planes = [{ id: 'a', nombre: 'Zeta', cuotas: 3, recargoPorcentaje: '15.00', activo: true, destacado: true }]
  await mount(fixture.Editor, props)
  await click(document.querySelector('[role=switch]'))
  assert.equal(document.querySelectorAll('.financing-plan').length, 1)
  await click(button('Guardar cambios'))
  await until(() => resolveSave)
  assert.ok(button('Guardando').disabled)
  await act(async () => document.querySelector('form').dispatchEvent(new dom.window.Event('submit', { bubbles: true, cancelable: true })))
  assert.equal(calls.filter(c => c[0] === 'put').length, 1)
  const sent = calls[0][2]
  assert.equal(sent.habilitada, false); assert.equal(sent.planes.length, 1)
  await act(async () => resolveSave({ ...sent, version: 0 }))
  await until(() => document.body.textContent.includes('Cambios guardados'))
})

test('entrega conserva borrador entre cambios de cotización y guarda con un clic solo su ámbito', async () => {
  const initial = { cotizacionUsd: '1200.123456', condicionesEntrega: 'Original', telefonoComercial: '+5491112345678', version: 0, pendientes: [] }
  handler = async (method, url, data) => ({ ...initial, ...data, version: 2 })
  const props = { id: 't1', initial, view: 'delivery', refresh: async () => {}, notify() {} }
  await mount(fixture.ConfigEditor, props)
  const textarea = document.querySelector('textarea')
  await act(async () => { Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set.call(textarea, 'Mi borrador'); textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true })) })
  await render(fixture.ConfigEditor, { ...props, initial: { ...initial, cotizacionUsd: '1500.123456', version: 1 } })
  assert.equal(textarea.value, 'Mi borrador')
  await click(button('Guardar cambios')); await until(() => calls.some(c => c[0] === 'put'))
  assert.equal(calls.filter(c => c[0] === 'post').length, 0)
  assert.equal(calls[0][1], '/revendedores/t1/catalogo-config/entrega')
  assert.equal(calls[0][2].cotizacionUsd, undefined)
  assert.equal(calls[0][2].telefonoComercial, undefined)
  assert.equal(calls[0][2].condicionesEntrega, 'Mi borrador')
  assert.equal(calls[0][2].version, 1)
})

test('transporte directo conserva emojis astrales, tildes, signos y saltos sin doble codificación', () => {
  const message = '*Artículo café*\n\n💳 Financiación disponible:\n6 cuotas de $ 10.000,00\n\n🚚 ¡Envío incluido!\n\nhttps://tienda.test.invalid/producto/p1?a=1&b=2'
  const link = new URL(fixture.enlaceWhatsAppCompartir(message))
  assert.equal(link.origin + link.pathname, 'https://api.whatsapp.com/send')
  assert.equal(link.searchParams.get('text'), message)
  assert.equal(link.searchParams.get('phone'), null)
  assert.throws(() => fixture.enlaceWhatsAppCompartir('Texto \uFFFD'))
  assert.throws(() => fixture.enlaceWhatsAppCompartir('Texto \uD83D'))
})

test('plazo admite días fijos y rangos con guion o a; respeta singular y rechaza rangos invertidos', () => {
  for (const text of ['3 a 5', '3-5', ' 3 – 5 ']) assert.deepEqual(fixture.parsePlazoEntrega(text), { plazoEntregaDias: 3, plazoEntregaHastaDias: 5 })
  assert.deepEqual(fixture.parsePlazoEntrega('5'), { plazoEntregaDias: 5, plazoEntregaHastaDias: null })
  assert.deepEqual(fixture.parsePlazoEntrega('5 a 5'), { plazoEntregaDias: 5, plazoEntregaHastaDias: null })
  for (const text of ['5 a 3', '0', '3 a 366', '3.5', '3 a', 'abc']) assert.equal(fixture.parsePlazoEntrega(text), null)
  assert.equal(fixture.formatPlazoEntrega(3, 5), '3 a 5 días hábiles')
  assert.equal(fixture.formatPlazoEntrega(5), '5 días hábiles')
  assert.equal(fixture.formatPlazoEntrega(1), '1 día hábil')
  assert.equal(fixture.formatPlazoEntrega(null, null), '')
})

test('plazo carga un rango existente y guarda sus extremos en un clic; permite volver a fijo', async () => {
  const initial = { condicionesEntrega: 'Cobertura local', plazoEntregaDias: 3, plazoEntregaHastaDias: 5, mostrarPlazoEntrega: true, version: 7, pendientes: [] }
  handler = async (method, url, data) => ({ ...initial, ...data, version: 8 })
  await mount(fixture.ConfigEditor, { id: 't1', initial, view: 'delivery', refresh: async () => {}, notify() {} })
  const input = document.querySelector('input[placeholder="Ej.: 5 o 3 a 5"]')
  assert.equal(input.value, '3 a 5')
  await change(input, '3-5'); await click(button('Guardar cambios'))
  await until(() => calls.length === 1 && !button('Guardando'))
  assert.equal(calls[0][0], 'put'); assert.equal(calls[0][2].plazoEntregaDias, 3); assert.equal(calls[0][2].plazoEntregaHastaDias, 5)
  await change(input, '5 a 3'); await click(button('Guardar cambios'))
  assert.equal(calls.length, 1); assert.equal(input.getAttribute('aria-invalid'), 'true')
  await change(input, '5'); await click(button('Guardar cambios'))
  await until(() => calls.length === 2 && !button('Guardando'))
  assert.equal(calls[1][2].plazoEntregaDias, 5); assert.equal(calls[1][2].plazoEntregaHastaDias, null)
})

test('mapa seguro acepta iframe oficial sin insertar HTML y se monta únicamente al abrir', async () => {
  const src = 'https://www.google.com/maps/embed?pb=!1m18!2m3'
  assert.equal(fixture.mapaInsertable(`<iframe src="${src}" onload="alert(1)"></iframe><script>alert(1)</script>`), src)
  for (const value of ['https://www.google.com.evil.invalid/maps/embed?pb=x', 'https://maps.app.goo.gl/x', 'javascript:alert(1)', 'https://google.com/maps/search?q=x']) assert.equal(fixture.mapaInsertable(value), null)
  handler = async () => { throw Error('El mapa no debe consultar nuestra API') }
  await mount(fixture.Location, { address: 'Reconquista, Santa Fe', mapUrl: src })
  assert.equal(document.querySelector('iframe'), null)
  const details = document.querySelector('details')
  await act(async () => { details.open = true; details.dispatchEvent(new dom.window.Event('toggle')) })
  assert.equal(document.querySelector('iframe').src, src)
  assert.match(document.body.textContent, /Reconquista, Santa Fe.*Cómo llegar/s)
  await act(async () => { details.open = false; details.dispatchEvent(new dom.window.Event('toggle')) })
  assert.equal(document.querySelector('iframe'), null)
  await render(fixture.Location, { address: undefined, mapUrl: src })
  assert.equal(document.querySelector('details'), null)
  assert.equal(calls.length, 0)
})

test('tarjeta reutiliza importe y nombre sin consultas, totales, porcentajes ni aproximaciones', async () => {
  handler = async () => { throw Error('No debe consultar por tarjeta') }
  await mount(fixture.CardFinancing, { plan: { id: 'a', nombre: '6 Cuotas', cuotas: 6, valorCuotaArs: '228295.20' } })
  assert.equal(document.body.textContent, '6 cuotas de $ 228.295,20')
  await render(fixture.CardFinancing, { plan: { id: 'a', nombre: 'Zeta', cuotas: 6, valorCuotaArs: '228295.20' } })
  assert.match(document.body.textContent, /Zeta/)
  assert.equal(calls.length, 0)
  await render(fixture.CardFinancing, {})
  assert.equal(document.getElementById('root').textContent, '')
})

test('visitante comparte datos públicos actuales con emojis, URL separada y sin sesión', async () => {
  const popup = { opener: {}, location: { href: '' }, close() {} }
  window.open = () => popup
  handler = async (method, url) => {
    assert.ok(url.startsWith('/public/'))
    if (url.endsWith('/financiacion')) return publicData()
    return { nombrePublico: 'Cafetera', descripcion: 'Espresso y café.', precioPublicoArs: '100000.00', precioFinalIncluyeEnvio: true }
  }
  await mount(fixture.Share, { host: 'tienda.test.invalid', productoId: 'p1', revendedorId: 't1' })
  await click(button('Compartir')); await until(() => popup.location.href)
  const link = new URL(popup.location.href), message = link.searchParams.get('text')
  assert.equal(link.origin, 'https://api.whatsapp.com')
  assert.ok(message.includes('💳') && message.includes('🚚'))
  assert.match(message, /38\.333,33/)
  assert.ok(message.endsWith('\n\nhttps://tienda.test.invalid/api/public/share/producto/p1'))
  assert.match(message, /Consultá disponibilidad/)
  assert.doesNotMatch(message, /Total|aprox|%/)
  assert.equal(popup.opener, null)
  assert.equal(calls.length, 2)
})

test('compartir rechaza cuotas de otro precio y ofrece copia ante bloqueo de ventanas', async () => {
  window.open = () => null
  let price = '999.00'
  handler = async (method, url) => url.endsWith('/financiacion') ? publicData() : { nombrePublico: 'Cafetera', descripcion: null, precioPublicoArs: price }
  await mount(fixture.Share, { host: 'tienda.test.invalid', productoId: 'p1', revendedorId: 't1' })
  await click(button('Compartir')); await until(() => document.body.textContent.includes('precio cambió'))
  assert.equal(button('Copiar mensaje'), undefined)
  price = '100000.00'
  await click(button('Compartir')); await until(() => button('Copiar mensaje'))
  assert.ok(document.querySelector('textarea').value.includes('100.000,00'))
})
