import { ROLES } from 'src/app/routes/menu-items';

const normalizar = (permiso: string): string => (permiso ?? '').toUpperCase().trim();

/**
 * Regla única para decidir si un usuario cumple con alguno de los roles requeridos.
 * La usan `RolesGuard` (rutas) y `PermisosDirective` (plantillas) para que no existan dos criterios.
 * Compara sin distinguir mayúsculas ni espacios sobrantes en ambos lados.
 */
export function tienePermiso(permisosUsuario: string[], rolesRequeridos: string[]): boolean {
  if (!permisosUsuario?.length || !rolesRequeridos?.length) {
    return false;
  }

  const permisosNormalizados = new Set(permisosUsuario.map(normalizar));

  return rolesRequeridos.some((rol) => permisosNormalizados.has(normalizar(rol)));
}

/**
 * Permisos efectivos de la sesión actual.
 * - Usuario con permisos: los nombres de sus permisos.
 * - Sesión sin permisos de usuario (congregación o acceso por QR): solo MULTIMEDIA.
 * - Sin sesión en memoria: ninguno.
 */
export function permisosDeSesion(
  usuario: { usuarioPermiso?: { permiso: string }[] } | null | undefined,
  multimediaCongregacion: unknown,
): string[] {
  if (!usuario && !multimediaCongregacion) {
    return [];
  }

  if (!usuario?.usuarioPermiso) {
    //TODO Solo tienen permiso Multimedia los que solicitaron acceso a CMAR.live
    return [ROLES.MULTIMEDIA];
  }

  return usuario.usuarioPermiso.map((permiso) => permiso.permiso);
}
