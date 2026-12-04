import { startTransitionPreview } from './catalogo-transicion-preview.mjs'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import assert from 'node:assert/strict'

const out = path.resolve(import.meta.dirname, '../../artifacts/equipo')
const profile = path.join(out, 'chrome-equipo-' + Date.now())
await fs.mkdir(profile, { recursive: true })
const { server, url, requests } = await startTransitionPreview()
const previous = server.listeners('request')[0]
server.removeAllListeners('request')
const advisor = { token: 'advisor-token', email: 'ana@test.com', nombre: 'Ana', roles: ['ASESOR_VENTA', 'CLIENTE'], revendedorId: 'r1', asesorId: 'a1', clienteId: null }
const owner = { token: 'owner-token', email: 'owner@test.com', nombre: 'Responsable', roles: ['REVENDEDOR', 'CLIENTE'], revendedorId: 'r1', asesorId: null, clienteId: null }
const calls = []
let active = true
server.on('request', async (req, res) => {
  const u = new URL(req.url, url)
  calls.push(u.pathname)
  const json = (body, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)) }
  if (u.pathname === '/api/public/storefront/auth/login') {
    let body = ''; for await (const chunk of req) body += chunk
    const input = JSON.parse(body)
    return input.email === advisor.email ? json(advisor) : input.email === owner.email ? json(owner) : json({}, 401)
  }
  if (u.pathname.startsWith('/api/equipo/')) {
    if (!active) return json({}, 403)
    const isAdvisor = req.headers.authorization === 'Bearer advisor-token'
    if (u.pathname.endsWith('/sesion')) return json({ revendedorId: 'r1', asesorId: isAdvisor ? 'a1' : null, nombre: isAdvisor ? 'Ana' : 'Responsable', storefrontHost: 'tienda.test.invalid' })
    let body = ''; for await (const chunk of req) body += chunk
    const input = JSON.parse(body)
    assert.deepEqual(input.productos, ['p1'])
    assert.equal(input.asesorId, undefined)
    return json({ url: 'https://tienda.test.invalid/api/public/share/producto/p1?asesorId=a1' })
  }
  if (u.pathname.endsWith('/financiacion')) return json({ precioContadoArs: '128000.25', destacadoId: 'f1', planes: [{ id: 'f1', cuotas: 6, nombre: 'Zeta', valorCuotaArs: '25600.05' }] })
  if (u.pathname.endsWith('/contacto')) return json({ productoId: 'p1', nombre: 'Cafetera', precioPublicoArs: '128000.25', storefrontHost: 'tienda.test.invalid', contactos: [{ id: 'responsable', nombre: 'Tienda del Sur', responsable: true, whatsapp: '+5491112345678' }, { id: 'a1', nombre: 'Ana', responsable: false, whatsapp: '+5491112345679' }] })
  return previous(req, res)
})
const browser = spawn('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', ['--headless', '--disable-gpu', '--no-first-run', '--disable-background-networking', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' })
const sleep = ms => new Promise(r => setTimeout(r, ms))
let socket
const report = { casos: [], errores: [] }
try {
  let port
  for (let i = 0; i < 100; i++) { try { port = (await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break } catch { await sleep(100) } }
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()
  socket = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl)
  await new Promise(r => socket.addEventListener('open', r, { once: true }))
  let id = 0
  const pending = new Map()
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { pending.set(++id, { resolve, reject }); socket.send(JSON.stringify({ id, method, params })) })
  socket.addEventListener('message', event => {
    const m = JSON.parse(event.data)
    if (m.method === 'Runtime.exceptionThrown') report.errores.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text)
    const item = pending.get(m.id)
    if (item) { pending.delete(m.id); m.error ? item.reject(m.error) : item.resolve(m.result) }
  })
  const evaluate = async expression => { const value = await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (value.exceptionDetails) throw Error(value.exceptionDetails.exception?.description ?? value.exceptionDetails.text); return value.result.value }
  const until = async expression => { for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await sleep(80) } throw Error('No se cumplió: ' + expression) }
  const go = async route => { await cdp('Page.navigate', { url: url + route }); await until('document.readyState === "complete"'); await sleep(150) }
  const click = async text => { assert.equal(await evaluate(`(()=>{const b=[...document.querySelectorAll('button,a')].find(e=>e.textContent.trim()===${JSON.stringify(text)});if(!b)return false;b.click();return true})()`), true, text) }
  const shot = async name => { await sleep(100); assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'), true, 'Sin desborde'); await fs.writeFile(path.join(out, name + '.png'), Buffer.from((await cdp('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).data, 'base64')) }
  const setSession = async session => evaluate(`localStorage.setItem('md:storefront-session', ${JSON.stringify(JSON.stringify(session))})`)
  await cdp('Page.enable'); await cdp('Runtime.enable')
  await go('/catalogo'); await evaluate('localStorage.clear()')
  for (const width of [1366, 390, 320]) {
    await cdp('Emulation.setDeviceMetricsOverride', { width, height: 844, deviceScaleFactor: 1, mobile: width < 640 })
    await go('/catalogo'); await until('document.querySelector(".sf-footer") !== null')
    assert.equal(await evaluate('/Acceso|Mi cuenta|Mi tienda/.test(document.querySelector(".sf-header").textContent)'), false)
    assert.equal(await evaluate('document.querySelector(".sf-footer").textContent.includes("Acceso al equipo")'), true)
    await shot('catalogo-' + width)
    await go('/ingresar'); await until('document.querySelector("input[type=email]") !== null')
    assert.equal(await evaluate('/Registr|Google|cliente|tenant|modo catálogo/i.test(document.querySelector("main").textContent)'), false)
    await shot('ingreso-' + width)
    await setSession(advisor)
    await go('/mi-panel'); await until('document.querySelector("#advisor-main h1")?.textContent === "Productos"')
    await until('document.querySelector("article") !== null'); await shot('asesor-productos-' + width)
    await click('Compartir'); await until('document.querySelector(".diffusion-message")?.textContent.includes("asesorId=a1")')
    assert.equal(await evaluate('document.querySelector(".diffusion-message").textContent.includes("💳")'), true)
    assert.equal(await evaluate('document.querySelector(".diffusion-message").textContent.includes("\\n\\nhttps://")'), true)
    assert.equal(await evaluate(`document.querySelector('select[aria-label="Asesor del enlace"]') === null`), true)
    await shot('asesor-difusion-' + width)
    await evaluate('window.__shared=null;window.open=()=>({opener:null,location:{set href(v){window.__shared=v}},close(){}})')
    await click('Compartir por WhatsApp'); await until('window.__shared !== null')
    const shared = await evaluate('window.__shared')
    assert.ok(shared.startsWith('https://api.whatsapp.com/send?'))
    const message = new URL(shared).searchParams.get('text')
    assert.ok(message.includes('💳') && message.includes('asesorId=a1') && !message.includes('\uFFFD'))
    await evaluate('localStorage.clear()')
    report.casos.push('Visitante, ingreso, asesor y difusión a ' + width + 'px')
  }
  assert.equal([...calls, ...requests.map(r => r.path)].some(p => p.startsWith('/api/revendedores/')), false, 'Asesor no consulta endpoints privados del propietario')
  const customer = { ...advisor, roles: ['CLIENTE'], asesorId: null, clienteId: 'c1' }
  await setSession(customer)
  await go('/mi-cuenta?asesorId=a1'); await until('location.pathname === "/catalogo"')
  assert.equal(await evaluate('localStorage.getItem("md:storefront-session")'), null)
  assert.equal(await evaluate('new URLSearchParams(location.search).get("asesorId")'), 'a1')
  for (const route of ['/ingresar?modo=registro', '/ingresar/google?ticket=anterior']) { await go(route); await until('location.pathname === "/catalogo"') }
  report.casos.push('Rutas anteriores y limpieza de sesión de comprador')
  await go('/ingresar?redirect=https://example.invalid');
  await evaluate(`(()=>{const set=(el,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}))};set(document.querySelector('input[type=email]'),'ana@test.com');set(document.querySelector('input[type=password]'),'clave');})()`)
  await click('Ingresar'); await until('location.pathname === "/mi-panel"')
  report.casos.push('Ingreso real del formulario y redirección segura del asesor')
  await go('/producto/p1?asesorId=a1'); await until('document.body.textContent.includes("Comprar por WhatsApp")'); await click('Comprar por WhatsApp'); await until('document.querySelector("dialog button.ring-2") !== null')
  assert.equal(await evaluate('document.querySelector("dialog button.ring-2").textContent.includes("Ana")'), true)
  await go('/producto/p1?asesorId=inactivo'); await until('document.body.textContent.includes("Comprar por WhatsApp")'); await click('Comprar por WhatsApp'); await until('document.querySelector("dialog button.ring-2") !== null')
  assert.equal(await evaluate('document.querySelector("dialog button.ring-2").textContent.includes("Tienda del Sur")'), true)
  report.casos.push('Contacto sugerido activo y respaldo al negocio')
  await setSession(owner); await go('/ingresar'); await until('location.pathname === "/mi-tienda"'); await until('document.querySelector("#dashboard-main") !== null')
  report.casos.push('Revendedor conserva panel')
  await setSession(advisor); active = false; await go('/mi-panel'); await until('location.pathname === "/ingresar"')
  assert.equal(await evaluate('localStorage.getItem("md:storefront-session")'), null)
  report.casos.push('Asesor desactivado pierde acceso')
  assert.deepEqual(report.errores, [])
  console.log(JSON.stringify(report, null, 2))
} finally {
  await fs.writeFile(path.join(out, 'browser-resultados.json'), JSON.stringify(report, null, 2))
  socket?.close(); browser.kill(); await new Promise(r => server.close(r))
}
