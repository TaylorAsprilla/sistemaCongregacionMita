/**
 * Lee el identificador de sesión (`sessionId`) que el servidor incluye en el JWT.
 *
 * Solo decodifica el contenido, no valida la firma: sirve para decisiones de presentación (por ejemplo,
 * no ofrecer «cerrar sesión» sobre la sesión propia). La validación real la hace siempre el servidor.
 * Devuelve null si el token falta o no tiene el formato esperado.
 */
export function leerSessionIdDelToken(token: string | null | undefined): string | null {
  const contenido = token?.split('.')[1];
  if (!contenido) return null;

  try {
    const base64 = contenido.replace(/-/g, '+').replace(/_/g, '/');
    const datos = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    return typeof datos?.sessionId === 'string' && datos.sessionId ? datos.sessionId : null;
  } catch {
    return null;
  }
}
