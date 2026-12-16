import {
  EstadoCenso,
  ListaCenso,
  ResumenCenso,
  UsuariosPorCongregacionRespuesta,
} from 'src/app/core/interfaces/usuario.interface';

export const ESTADO_CENSO = {
  ACTIVO: 'ACTIVO',
  TRANSCENDIO: 'TRANSCENDIO',
  ELIMINADO: 'ELIMINADO',
} as const satisfies Record<string, EstadoCenso>;

/** Texto que se muestra cuando un feligrés transcendido no tiene fecha registrada. */
export const SIN_REGISTRO_FECHA = 'Sin registro';

const esConteo = (valor: unknown): valor is number => typeof valor === 'number' && Number.isFinite(valor) && valor >= 0;

/** Devuelve el resumen del censo solo si llega completo; un backend anterior no lo envía. */
export function leerResumenCenso(resumen: unknown): ResumenCenso | null {
  const dato = resumen as Partial<ResumenCenso> | null | undefined;
  if (!dato || !esConteo(dato.activos) || !esConteo(dato.transcendieron)) {
    return null;
  }
  return {
    activos: dato.activos,
    transcendieron: dato.transcendieron,
    ...(esConteo(dato.eliminados) ? { eliminados: dato.eliminados } : {}),
  };
}

/**
 * Parámetro `estado` de los listados del censo. Sin parámetro el servidor devuelve los activos, así que
 * solo se añade para la sección de transcendidos; `siempre` lo envía también para los activos (censo del
 * ayudante, que sin parámetro devuelve cualquier estado).
 */
export function parametroEstadoCenso(estado?: EstadoCenso, siempre: boolean = false): string {
  if (estado === ESTADO_CENSO.TRANSCENDIO || estado === ESTADO_CENSO.ELIMINADO) {
    return `&estado=${estado}`;
  }
  return siempre && estado === ESTADO_CENSO.ACTIVO ? `&estado=${ESTADO_CENSO.ACTIVO}` : '';
}

/**
 * Normaliza la respuesta de un listado del censo. Tolera respuestas sin `estado` ni `resumen`.
 * Si se pidió la sección de transcendidos solo se conservan las filas con ese estado: un backend
 * anterior ignora el parámetro y devolvería los activos, que nunca deben mostrarse como transcendidos.
 */
export function normalizarRespuestaCenso(
  respuesta: Partial<UsuariosPorCongregacionRespuesta> | null | undefined,
  estadoPedido: EstadoCenso = ESTADO_CENSO.ACTIVO,
): ListaCenso {
  const recibidos = Array.isArray(respuesta?.usuarios) ? respuesta.usuarios : [];
  const pidioSeccion = estadoPedido === ESTADO_CENSO.TRANSCENDIO || estadoPedido === ESTADO_CENSO.ELIMINADO;
  const usuarios = pidioSeccion ? recibidos.filter((usuario) => usuario?.estado === estadoPedido) : recibidos;
  const totalRecibido = Number(respuesta?.totalUsuarios);

  return {
    usuarios,
    totalUsuarios:
      usuarios.length === recibidos.length && Number.isFinite(totalRecibido) ? totalRecibido : usuarios.length,
    estado: pidioSeccion ? estadoPedido : ESTADO_CENSO.ACTIVO,
    resumen: leerResumenCenso(respuesta?.resumen),
  };
}
