const ENTIDADES_HTML: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

/**
 * Escapa un valor dinámico (datos del usuario o del servidor) antes de interpolarlo en HTML
 * (`html:` de SweetAlert o `innerHTML`). No debe aplicarse al HTML estático propio de la plantilla.
 * Los valores nulos o indefinidos se convierten en cadena vacía.
 */
export function escaparHtml(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '';
  }

  return String(valor).replace(/[&<>"']/g, (caracter) => ENTIDADES_HTML[caracter]);
}

/**
 * Convierte en texto plano un mensaje que puede traer etiquetas HTML (algunos mensajes del servidor las
 * incluyen). El resultado es para mostrarse como texto (`text:` de SweetAlert), nunca como HTML.
 */
export function quitarEtiquetasHtml(valor: unknown): string {
  if (valor === null || valor === undefined) {
    return '';
  }

  return String(valor)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
