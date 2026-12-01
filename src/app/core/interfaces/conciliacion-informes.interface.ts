/**
 * Conciliación de informes trimestrales antiguos sin congregación identificada (`/api/conciliacion-informes`).
 * Solo para el permiso ADMINISTRADOR. La asignación cambia la unidad a la que pertenece el informe (no su
 * contenido) y el servidor la audita.
 */

/** Pestañas de la pantalla: informes por conciliar o marcados como no atribuibles. */
export type EstadoConciliacion = 'PENDIENTE' | 'NO_ATRIBUIBLE';

/** Tipo de unidad a la que se asigna un informe. */
export type TipoUnidadConciliacion = 'PAIS' | 'CONGREGACION' | 'CAMPO';

/** Por qué el servidor sugiere una unidad. */
export type MotivoSugerenciaConciliacion = 'RESPONSABLE_AL_CIERRE' | 'NOMBRE_GUARDADO' | 'RESPONSABLE_ACTUAL';

export interface SugerenciaConciliacion {
  tipo: TipoUnidadConciliacion;
  id: number;
  nombre: string;
  pais: string | null;
  motivo: MotivoSugerenciaConciliacion;
  /** La unidad ya tiene otro informe en ese periodo: no se puede asignar. */
  ocupada: boolean;
  informeExistenteId: number | null;
}

export interface NombresGuardadosConciliacion {
  unidad: string | null;
  pais: string | null;
  congregacion: string | null;
  campo: string | null;
}

export interface InformeConciliacion {
  id: number;
  /** Fecha de inicio del trimestre (`YYYY-MM-DD`). */
  periodo: string;
  estado: string;
  fecha_cierre: string | null;
  autor: { id: number; nombre: string } | null;
  nombresGuardados: NombresGuardadosConciliacion | null;
  sugerencias: SugerenciaConciliacion[];
}

export interface ResumenConciliacion {
  pendientes: number;
  noAtribuibles: number;
}

export interface ListaConciliacionResponse {
  ok: boolean;
  estado: EstadoConciliacion;
  total: number;
  pagina: number;
  porPagina: number;
  resumen: ResumenConciliacion;
  informes: InformeConciliacion[];
}

export interface AsignacionConciliacion {
  tipo: TipoUnidadConciliacion;
  /** Id de la unidad elegida (país, congregación o campo según `tipo`). */
  congregacion_id: number;
}

export interface AsignarConciliacionResponse {
  ok: boolean;
  informe?: {
    id: number;
    tipo_congregacion: TipoUnidadConciliacion;
    congregacion_id: number;
    nombre_unidad: string;
  };
  msg?: string;
}

/** Respuesta genérica de marcar como no atribuible o devolver a pendiente. */
export interface CambioEstadoConciliacionResponse {
  ok: boolean;
  msg?: string;
}

/** Cuerpo de error del servidor (400/403/404/409). */
export interface ErrorConciliacion {
  ok: false;
  code?: string;
  msg?: string;
  informeExistenteId?: number;
}
