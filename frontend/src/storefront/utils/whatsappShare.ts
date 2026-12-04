/** wa.me reemplaza emojis astrales por U+FFFD en su redirección. La URL directa
 * conserva el parámetro UTF-8 y permite elegir WhatsApp Web o la aplicación. */
export function enlaceWhatsAppCompartir(message: string) {
  if (/\uFFFD|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u.test(message)) {
    throw new Error("El mensaje contiene caracteres dañados. Copiá nuevamente el texto original.");
  }
  return `https://api.whatsapp.com/send?text=${encodeURIComponent(message)}`;
}
