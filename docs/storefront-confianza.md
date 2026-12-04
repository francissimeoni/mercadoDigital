# Ubicación, entrega y publicaciones compartidas

La ficha incorpora Compartir por WhatsApp, ubicación opcional y plazo de entrega.
El catálogo, Novedades y relacionados muestran una sola cuota destacada calculada
en el backend con las mismas reglas que la ficha. No se muestran recargos,
totales financiados ni aproximaciones.

## Configuración del revendedor

- **Mi página → Ubicación del negocio:** reutiliza la dirección comercial.
  En Google Maps: Compartir → Insertar un mapa → Copiar HTML. El panel extrae
  únicamente una URL HTTPS admitida, permite verificarla y requiere marcar
  “Mostrar públicamente la dirección y ubicación de mi negocio”. Guardar y publicar
  aplica el cambio con un clic.
- **Precios y condiciones → Envíos:** plazo entero de 1 a 365 días hábiles desde
  la confirmación de la compra y control “Mostrar plazo en las publicaciones”.
  Guardar cambios aplica exclusivamente entrega: preserva dólar y teléfono.

Ambos permisos empiezan desactivados, incluso para tiendas existentes.
Ocultarlos conserva sus valores privados. El backend omite los datos de ubicación
del revendedor y el plazo efectivo cuando no están autorizados para publicación.
La ubicación se controla también en la portada y pie de página mediante la misma
respuesta pública. El mapa de la ficha se monta únicamente al abrir el desplegable.

La migración V60 agrega estos campos y amplía la dirección a 500 caracteres,
alineándola con el contrato privado existente. No activa permisos ni cambia
precios o condiciones guardadas. Los contratos anteriores siguen funcionando;
las actualizaciones de contenido que no envían los campos nuevos conservan el
consentimiento vigente.

## WhatsApp

Se reprodujo el problema fuera de la aplicación: la redirección de `wa.me/?text=`
reemplazó los caracteres U+1F4B3 y U+1F69A por U+FFFD. La URL directa
`https://api.whatsapp.com/send?text=` conservó el texto de la misma prueba.
Difusión y Compartir usan una utilidad común que codifica una vez y rechaza texto
Unicode previamente dañado. El mensaje público utiliza los datos actuales de la
publicación y verifica que financiación y contado correspondan al mismo importe.

El botón público permite elegir destinatario y ofrece copia si el navegador
bloquea la ventana. Reutiliza el generador de Difusión y su ruta pública Open Graph.
La foto es la vista previa del enlace; su presentación final depende de WhatsApp
y de las preferencias del destinatario. No se adjuntan archivos ni se envían
mensajes automáticamente.

## Verificación

- Backend: 476 pruebas en 92 suites, sin errores ni fallos. Se ejecutó la suite
  completa y luego únicamente las suites afectadas por ajustes posteriores.
- Frontend: 15 pruebas de financiación, mensajes, ubicación y compartir;
  33 pruebas del catálogo, todas aprobadas.
- Chrome: componentes reales con API y sesión sintéticas a 1366, 390 y 320 px;
  sin desbordes ni excepciones. Se verificaron teclado, foco, mapa diferido,
  cuota en tarjetas y Novedades, mensajes, permisos y un guardado por formulario.
  No se enviaron mensajes ni se cambió configuración comercial real para probar.
- Builds de frontend y backend aprobados.
- ESLint de los archivos TypeScript modificados detectó únicamente dos errores
  ya existentes en `TenantContext.tsx`; se confirmó ejecutando ESLint sobre su
  contenido de HEAD. Los demás archivos modificados no presentaron errores.

Las capturas, resultados y paquetes se conservan localmente en
`artifacts/storefront-confianza/`, excluido de Git.

## Despliegue y reversión

Publicación mediante el servicio `mercado-digital` y un nuevo release del frontend.
Antes del cambio se verifican checksums de paquetes, estado del VPS e historial
de Flyway, y se respalda el JAR, el entorno, la referencia del frontend y la base
completa de MySQL. Solo se incorpora V60; las migraciones ya aplicadas se verifican.

Después se comprueban salud, catálogo, cuota contra ficha, permisos iniciales,
metadatos, imagen Open Graph y compatibilidad de enlaces anteriores. Se verifica
que los datos comerciales y el servicio Vidra permanezcan iguales.

La reversión restaura el JAR y el enlace del frontend anteriores. V60 es aditiva
y compatible con el binario anterior; no se eliminan columnas ni se restaura
automáticamente la base, para conservar cualquier dato ingresado después.
