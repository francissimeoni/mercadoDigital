import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { pathToFileURL } from 'node:url'
import path from 'node:path'
const outfile = path.resolve('node_modules/.cache/equipo-access.mjs')
await build({ entryPoints: ['src/storefront/auth/teamAccess.ts'], outfile, bundle: true, platform: 'node', format: 'esm' })
const { teamHome, teamDestination } = await import(pathToFileURL(outfile).href)
test('perfiles operativos con rol cliente conservan su destino', () => {
  assert.equal(teamHome({ roles: ['REVENDEDOR', 'CLIENTE'] }), '/mi-tienda')
  assert.equal(teamHome({ roles: ['ASESOR_VENTA', 'CLIENTE'], asesorId: 'a1' }), '/mi-panel')
  assert.equal(teamHome({ roles: ['ADMIN_MD'] }), '/mi-tienda')
  assert.equal(teamHome({ roles: ['CLIENTE'] }), null)
  assert.equal(teamHome({ roles: ['ASESOR_VENTA'], asesorId: null }), null)
})
test('el destino requiere ruta interna del perfil autenticado', () => {
  const advisor = { roles: ['ASESOR_VENTA'], asesorId: 'a1' }
  assert.equal(teamDestination(advisor, '/mi-panel?tab=difusion'), '/mi-panel?tab=difusion')
  for (const destination of ['/mi-tienda', '/admin', '/mi-cuenta', '//example.com', 'https://example.com', '/\\example.com', '/mi-panel\n', '/mi-panel/../admin']) {
    assert.equal(teamDestination(advisor, destination), '/mi-panel', destination)
  }
  assert.equal(teamDestination({ roles: ['CLIENTE'] }, '/mi-tienda'), '/catalogo')
})
