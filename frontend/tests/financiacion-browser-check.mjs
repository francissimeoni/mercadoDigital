import { startTransitionPreview } from './catalogo-transicion-preview.mjs'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'

// Navegador instalado y componentes reales. Solo la API es sintética; sin servicios externos.
const out = path.resolve(import.meta.dirname, '../../artifacts/financiacion-compacta')
const profile = path.join(out, 'chrome-financiacion-profile')
const { server, url } = await startTransitionPreview()
const previous = server.listeners('request')[0]
server.removeAllListeners('request')
let config = { habilitada: true, condiciones: 'Visa y Mastercard. Cobertura local.', version: 0, planes: [
  { id: '00000000-0000-0000-0000-000000000001', nombre: 'Zeta', cuotas: 6, recargoPorcentaje: '20.00', activo: true, destacado: true },
  { id: '00000000-0000-0000-0000-000000000002', nombre: '6 Cuotas', cuotas: 6, recargoPorcentaje: '20.00', activo: true, destacado: false },
] }
let failPublic = false, lastSaved
const publicData = input => ({ precioContadoArs: '128000.25', condiciones: input.condiciones,
  destacadoId: input.planes.find(p => p.activo && p.destacado)?.id ?? input.planes.find(p => p.activo)?.id,
  planes: input.habilitada ? input.planes.filter(p => p.activo).map(p => ({ id: p.id, nombre: p.nombre, cuotas: p.cuotas, valorCuotaArs: '25600.05', totalFinanciadoArs: '153600.30', sinInteres: false, cuotaAproximada: false })) : [] })
server.on('request', async (req, res) => {
  const u = new URL(req.url, url)
  const json = (data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)) }
  if (u.pathname.endsWith('/financiacion') || u.pathname.endsWith('/financiacion/vista-previa')) {
    if (u.pathname.startsWith('/api/public/')) return failPublic ? json({}, 503) : json(publicData(config))
    if (req.method === 'GET') return json(config)
    let raw = ''; for await (const part of req) raw += part
    const input = JSON.parse(raw)
    assert.ok(!u.pathname.endsWith('/vista-previa'), 'No exige vista previa')
    assert.equal(input.previewToken, undefined)
    assert.equal(input.productoId, undefined)
    lastSaved = input; config = { habilitada: input.habilitada, condiciones: input.condiciones, version: config.version + 1, planes: input.planes }
    return json(config)
  }
  if (u.pathname.endsWith('/catalogo-config/productos')) return json([{ productoId: 'p1', nombre: 'Cafetera espresso compacta', activo: true, moneda: 'ARS', calculo: { estado: 'LISTO', precioPublicoArs: '128000.25' } }])
  if (u.pathname.endsWith('/productos-propios')) return json([{ id: 'p1', nombre: 'Cafetera espresso compacta', descripcion: 'Espresso con vapor.', media: [], sku: 'C01', imagenPrincipalUrl: null, activo: true }])
  if (u.pathname.endsWith('/productos/p1')) return json({ productoId: 'p1', productoCanonicoId: null, nombrePublico: 'Cafetera espresso compacta', descripcion: 'Espresso con vapor.', modoCatalogo: true, precioPublicoArs: '128000.25', mejorPrecioFinalEstimado: 128000.25, precioFinalIncluyeEnvio: true, imagenes: [], condicionesEntrega: 'Entrega en la zona de cobertura del negocio.' })
  return previous(req, res)
})
await fs.mkdir(profile, { recursive: true })
const browser = spawn(process.env.CATALOGO_CHROME ?? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', [
  ...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--headless', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank',
], { windowsHide: true, stdio: 'ignore' })
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
let socket
const result = { entorno: 'Chrome real con API y sesión sintéticas; sin Java/MySQL ni mensajes reales.', casos: [], errores: [] }
try {
  let port
  for (let i = 0; i < 100; i++) { try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await sleep(100) } }
  assert.ok(port, 'Chrome inició')
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  socket = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl)
  await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', reject, { once: true }) })
  let id = 0
  const pending = new Map()
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const next = ++id; pending.set(next, { resolve, reject }); socket.send(JSON.stringify({ id: next, method, params })) })
  socket.addEventListener('message', event => {
    const m = JSON.parse(event.data)
    if (m.method === 'Runtime.exceptionThrown') result.errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    if (m.method === 'Fetch.requestPaused') {
      const { requestId, request } = m.params
      void cdp(request.url.startsWith(url + '/') || request.url.startsWith('data:') ? 'Fetch.continueRequest' : 'Fetch.failRequest', { requestId, ...(request.url.startsWith(url + '/') || request.url.startsWith('data:') ? {} : { errorReason: 'BlockedByClient' }) })
    }
    if (pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.reject(Error(JSON.stringify(m.error))) : p.resolve(m.result) }
  })
  const evaluate = async expression => { const r = await cdp('Runtime.evaluate', { expression, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value }
  const until = async expression => { for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await sleep(75) } throw Error('Tiempo agotado: ' + expression) }
  const click = text => evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(text)})).click()`)
  const change = (selector, value) => evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(selector)});const p=e.tagName==='SELECT'?HTMLSelectElement.prototype:HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(p,'value').set.call(e,${JSON.stringify(value)});e.dispatchEvent(new Event('input',{bubbles:true}));e.dispatchEvent(new Event('change',{bubbles:true}))})()`)
  const navigate = route => cdp('Page.navigate', { url: url + route })
  const capture = async name => { await sleep(100); await fs.writeFile(path.join(out, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).data, 'base64')) }
  const noOverflow = async () => assert.equal(await evaluate('document.documentElement.scrollWidth<=innerWidth'), true, 'Sin desborde horizontal')
  await cdp('Page.enable'); await cdp('Runtime.enable'); await cdp('Page.bringToFront'); await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }); await cdp('Fetch.enable', { patterns: [{ urlPattern: '*' }] })
  for (const width of [1366, 390, 320]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 640 })
    await navigate('/producto/p1'); await until('Boolean(document.querySelector(".sf-financing-link"))')
    assert.equal(await evaluate('document.body.textContent.includes("¡Envío incluido!")'), true)
    assert.equal(await evaluate('/%|recargo/i.test(document.querySelector(".sf-detail-price").textContent)'), false)
    await noOverflow(); await capture('ficha-' + width)
    await evaluate('document.querySelector(".sf-financing-link").focus()')
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
    await until('document.querySelector(".sf-financing-link").getAttribute("aria-expanded")==="true"')
    assert.equal(await evaluate('document.activeElement.classList.contains("sf-financing-link")'), true)
    assert.equal(await evaluate('Boolean(document.querySelector("dialog"))'), false)
    assert.equal(await evaluate('/aprox|Total financiado|%|recargo/i.test(document.querySelector(".sf-financing").textContent)'), false)
    await noOverflow(); await capture('planes-' + width)
    await click('Ver menos'); await until('document.querySelector(".sf-financing-link").getAttribute("aria-expanded")==="false"')
    assert.equal(await evaluate('document.activeElement.classList.contains("sf-financing-link")'), true)
  }
  result.casos.push('Desplegable sin modal, chip, teclado, foco y ausencia de desborde a 1366, 390 y 320 px')
  await click('Comprar por WhatsApp'); await until('document.body.textContent.includes("Elegí con quién comprar")')
  await evaluate('[...document.querySelectorAll("button")].find(b=>b.getAttribute("aria-label")==="Cerrar selector de contactos").click()')
  result.casos.push('El selector de contactos de WhatsApp sigue disponible')
  failPublic = true; await navigate('/producto/p1'); await until('Boolean(document.querySelector(".sf-price"))'); await sleep(200)
  assert.equal(await evaluate('Boolean(document.querySelector(".sf-financing"))'), false)
  assert.equal(await evaluate('document.body.textContent.includes("Comprar por WhatsApp")'), true)
  failPublic = false; result.casos.push('Un error de financiación conserva el precio y el contacto')
  await evaluate(`localStorage.setItem('md:storefront-session',${JSON.stringify(JSON.stringify({ token: 'sesion-sintetica-local', nombre: 'Responsable', email: 'owner@test.invalid', roles: ['REVENDEDOR'], revendedorId: 'r1', clienteId: null, asesorId: null, issuedAt: '2026-12-04' }))})`)
  await navigate('/mi-tienda?tab=precios&apartado=financiacion&origen=prueba')
  await until('Boolean(document.querySelector(".financing-plan"))')
  await click('Agregar plan'); await change('.financing-plan:last-of-type input', 'Cuotas Mega 6')
  await change('.financing-plan:last-of-type input[type=number]', '6')
  await change('.financing-plan:last-of-type input[inputmode=decimal]', '20')
  await click('Cotización'); await until('Boolean(document.querySelector("input[aria-label]"))')
  await click('Financiación')
  assert.equal(await evaluate('document.querySelector(".financing-plan:last-of-type input").value'), 'Cuotas Mega 6')
  await click('Guardar cambios'); await until('document.body.textContent.includes("Cambios guardados")')
  assert.equal(lastSaved.planes.length, 3); assert.ok(lastSaved.planes.every(p => p.cuotas === 6))
  assert.equal(await evaluate('new URL(location.href).searchParams.get("origen")'), 'prueba')
  await noOverflow(); await capture('dashboard-320')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1366, height: 1000, deviceScaleFactor: 1, mobile: false }); await capture('dashboard-1366')
  await navigate('/mi-tienda?tab=difusion'); await until('Boolean(document.querySelector(".diffusion-row input"))')
  await evaluate('Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.__copied=text}}});document.querySelector(".diffusion-row input").click()')
  await until('Boolean(document.querySelector(".diffusion-message"))')
  const message = await evaluate('document.querySelector(".diffusion-message").textContent')
  assert.ok(message.includes('💳 Financiación disponible:\nZeta · 6 cuotas de $ 25.600,05'))
  assert.ok(message.endsWith('\n\nhttps://tienda.test.invalid/api/public/share/producto/p1'))
  assert.ok(!/aprox|Total|storefrontHost=|og2-|%/.test(message))
  await click('Copiar mensaje'); await until('Boolean(window.__copied)')
  assert.equal(await evaluate('window.__copied'), message)
  await noOverflow(); await capture('difusion-1366')
  await cdp('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true })
  await noOverflow(); await capture('difusion-390')
  result.casos.push('Difusión con descripción, financiación, envío y enlace limpio; copia idéntica sin mensajes reales')
  await navigate('/mi-tienda?tab=precios&apartado=financiacion'); await until('Boolean(document.querySelector(".financing-plan"))')
  await evaluate('document.querySelector("[role=switch]").click()')
  await until('!document.querySelector("[role=switch]").checked && document.querySelector(".financing-savebar").textContent.includes("Cambios sin guardar")')
  const version = config.version
  await click('Guardar cambios'); await until('document.querySelector(".financing-savebar").textContent.includes("Cambios guardados")')
  assert.equal(config.version, version + 1)
  assert.equal(config.planes.length, 3)
  await navigate('/producto/p1'); await until('Boolean(document.querySelector(".sf-price"))'); await sleep(150)
  assert.equal(await evaluate('Boolean(document.querySelector(".sf-financing"))'), false)
  result.casos.push('Crear planes de igual plazo, preservar borrador entre apartados, guardar y desactivar conservando planes')
  assert.deepEqual(result.errores, [])
  await fs.writeFile(path.join(out, 'verificacion.json'), JSON.stringify(result, null, 2))
  console.log(JSON.stringify(result, null, 2))
} finally {
  socket?.close(); browser.kill(); server.closeAllConnections(); server.close(); await sleep(500)
  const realProfile = await fs.realpath(profile), realOut = await fs.realpath(out)
  assert.ok(realProfile.startsWith(realOut + path.sep) && path.basename(realProfile) === 'chrome-financiacion-profile')
  await fs.rm(realProfile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 })
}
