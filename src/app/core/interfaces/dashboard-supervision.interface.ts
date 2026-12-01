/**
 * Contratos del Dashboard Ejecutivo de Supervisión Congregacional.
 * Reflejan exactamente los DTO del backend (`src/types/dashboardSupervision.dto.ts`).
 */

export type ModoComparacion = 'TRIMESTRE_ANTERIOR' | 'MISMO_TRIMESTRE_ANIO_ANTERIOR';
export type TipoUnidad = 'PAIS' | 'CONGREGACION' | 'CAMPO';

export const ETIQUETAS_TIPO_UNIDAD: Record<TipoUnidad, string> = {
  PAIS: 'Congregación País',
  CONGREGACION: 'Congregación Ciudad',
  CAMPO: 'Congregación Campo',
};

/** Texto de ubicación de una congregación: la ciudad (si es campo) y el país (si no es la congregación país). */
export const ubicacionUnidad = (u: {
  tipo: TipoUnidad;
  pais: string | null;
  congregacion: string | null;
}): string =>
  [u.tipo === 'CAMPO' ? u.congregacion : null, u.tipo !== 'PAIS' ? u.pais : null]
    .filter(Boolean)
    .join(' · ');
export type EstadoEntrega = 'ENTREGADO' | 'EN_ELABORACION' | 'PENDIENTE' | 'SIN_OBRERO';

export interface InformeSupervision {
  id: number;
  usuario_id: number;
  obrero: string;
  pais: string | null;
  ciudad: string | null;
  campo: string | null;
  estado: string;
  periodo: string;
}

export interface InformesSupervision {
  informes: InformeSupervision[];
  total: number;
  pagina: number;
  porPagina: number;
  totalPaginas: number;
}
export type OrdenUnidades =
  | 'NOMBRE'
  | 'PAIS'
  | 'CONGREGACION'
  | 'MAYOR_INCREMENTO'
  | 'MAYOR_DISMINUCION'
  | 'MAS_ALERTAS';

export type EstadoVariacion =
  | 'VARIACION'
  | 'SIN_BASE_COMPARATIVA'
  | 'SIN_ACTIVIDAD'
  | 'SIN_INFORMACION_PREVIA'
  | 'INFORMACION_ACTUAL_INCOMPLETA'
  | 'SIN_INFORMACION';

export type TendenciaVariacion =
  | 'INCREMENTO_SIGNIFICATIVO'
  | 'INCREMENTO_MODERADO'
  | 'ESTABLE'
  | 'DISMINUCION_MODERADA'
  | 'DISMINUCION_SIGNIFICATIVA';

export type GrupoIndicador = 'ASISTENCIA' | 'VIDA_ESPIRITUAL' | 'TRABAJO_PASTORAL' | 'ADMINISTRACION';

export type TipoAlerta =
  | 'INFORME_PENDIENTE'
  | 'SIN_OBRERO'
  | 'SECCIONES_SIN_REGISTROS'
  | 'DISMINUCION'
  | 'INCREMENTO'
  | 'TENDENCIA_DISMINUCION'
  | 'TENDENCIA_CRECIMIENTO'
  | 'ASUNTO_RECURRENTE';

export type NivelAlerta = 'ATENCION' | 'INFORMATIVA';

export interface Variacion {
  anterior: number | null;
  actual: number | null;
  diferencia: number | null;
  porcentaje: number | null;
  estado: EstadoVariacion;
  tendencia: TendenciaVariacion | null;
  direccion: 'SUBE' | 'BAJA' | 'ESTABLE' | null;
  mensaje: string;
}

export interface FiltrosDashboard {
  anio: number;
  trimestre: number;
  pais_id: number | null;
  congregacion_id: number | null;
  campo_id: number | null;
  comparacion: ModoComparacion;
}

export interface PeriodoDashboard {
  anio: number;
  trimestre: number;
  etiqueta: string;
  nombre: string;
  fechaInicio: string;
}

export interface ContextoDashboard {
  filtros: FiltrosDashboard;
  periodo: PeriodoDashboard;
  periodoComparacion: PeriodoDashboard;
  descripcionComparacion: string;
  generadoEn: string;
  integridad?: {
    informesSinAmbitoPeriodo: number;
    informesSinAmbitoComparacion: number;
    informesSinAmbitoHistorico: number;
  };
  coberturaTemporal?: {
    inicioCobertura: string;
    sinCobertura: boolean;
    enCurso: boolean;
    comparable: boolean;
    mensaje: string;
  };
}

export interface UnidadRef {
  tipo: TipoUnidad;
  id: number;
  nombre: string;
  pais_id: number | null;
  pais: string | null;
  congregacion_id: number | null;
  congregacion: string | null;
}

export interface Indicador {
  clave: string;
  etiqueta: string;
  grupo: GrupoIndicador;
  formato: 'ENTERO' | 'DECIMAL';
  valorPeriodo: number | null;
  variacion: Variacion;
}

export interface Cobertura {
  unidades: number;
  porTipo: Record<TipoUnidad, number>;
  conObrero: number;
  entregados: number;
  enElaboracion: number;
  pendientes: number;
  sinObrero: number;
  /** Porcentaje calculado entre las Congregaciones Ciudad con responsable asignado. */
  porcentajeConInforme: number | null;
  porcentajeEntregado?: number | null;
  informesPeriodo: number;
  unidadesComparadas: number;
}

export interface AsistenciaServicio {
  categoria: string;
  etiqueta: string;
  cantidad: number | null;
  asistencia: number | null;
  promedio: number | null;
  variacionPromedio: Variacion;
}

export interface CategoriaEspiritual {
  id: number;
  nombre: string;
  valorPeriodo: number | null;
  variacion: Variacion;
}

export interface EntregaPais {
  pais_id: number | null;
  pais: string;
  total: number;
  entregados: number;
  enElaboracion: number;
  pendientes: number;
  sinObrero: number;
  porcentajeConInforme: number | null;
}

export interface ResumenDashboard {
  contexto: ContextoDashboard;
  cobertura: Cobertura;
  indicadores: Indicador[];
  asistenciaPorServicio: AsistenciaServicio[];
  variacionPorServicio: VariacionServicio[];
  entregaPorPais?: EntregaPais[];
  actividadesEspiritualesPorCategoria: CategoriaEspiritual[];
  actividadEconomica: { disponible: boolean; montoRecaudado: number | null; mensaje: string };
  alertas: { total: number; porTipo: Record<string, number> };
}

export interface PuntoSerie {
  periodo: string;
  valor: number | null;
}

export interface Serie {
  clave: string;
  etiqueta: string;
  formato: 'ENTERO' | 'DECIMAL';
  puntos: PuntoSerie[];
}

export interface TendenciasDashboard {
  contexto: ContextoDashboard;
  periodos: PeriodoDashboard[];
  informesPorPeriodo: PuntoSerie[];
  series: Serie[];
  seriesMensuales?: Serie[];
}

export interface AlertaDashboard {
  id: string;
  tipo: TipoAlerta;
  nivel: NivelAlerta;
  unidad: UnidadRef;
  indicador: string | null;
  etiquetaIndicador: string | null;
  mensaje: string;
  periodo: string;
  detalle: {
    anterior?: number | null;
    actual?: number | null;
    porcentaje?: number | null;
    variaciones?: number[];
    trimestres?: number;
    asunto?: string;
  };
}

export interface AlertasDashboard {
  contexto: ContextoDashboard;
  total: number;
  porTipo: Record<string, number>;
  alertas: AlertaDashboard[];
}

export interface UnidadFila {
  unidad: UnidadRef;
  obreros: string[];
  /** Ids en el mismo orden que `obreros`; pueden faltar si el backend es anterior. */
  obrerosIds?: number[];
  estadoEntrega: EstadoEntrega;
  informes: number;
  indicadores: Record<string, Variacion>;
  alertas: number;
}

export interface UnidadesDashboard {
  contexto: ContextoDashboard;
  pagina: number;
  porPagina: number;
  total: number;
  totalPaginas: number;
  unidades: UnidadFila[];
}

export interface DetalleUnidad {
  contexto: ContextoDashboard;
  unidad: UnidadRef;
  obreros: { id: number; nombre: string; email: string | null }[];
  estadoEntrega: EstadoEntrega | null;
  entregaAgregada?: {
    ciudades: number;
    entregados: number;
    enElaboracion: number;
    pendientes: number;
    sinObrero: number;
  };
  informes: { id: number; periodo: string; estado: string; obrero: string; creado: string | null }[];
  indicadores: Indicador[];
  asistenciaPorServicio: AsistenciaServicio[];
  historico: { periodos: PeriodoDashboard[]; series: Serie[] };
  logros: { logro: string; responsable: string | null; fecha: string | null }[];
  metas: { meta: string; accion: string | null; fecha: string | null; fechaCumplimiento: string | null }[];
  asuntosPendientes: { asunto: string; tipoAsunto: string | null; responsable: string | null; recurrente: boolean }[];
  alertas: AlertaDashboard[];
}

export interface OpcionFiltro {
  id: number;
  nombre: string;
  pais_id?: number | null;
  congregacion_id?: number | null;
}

export interface FiltrosDisponibles {
  periodoActivo: PeriodoDashboard;
  anios: number[];
  trimestres: { valor: number; etiqueta: string }[];
  comparaciones: { valor: ModoComparacion; etiqueta: string }[];
  paises: OpcionFiltro[];
  congregaciones: OpcionFiltro[];
  campos: OpcionFiltro[];
  umbrales: { significativo: number; moderado: number };
  reglasAlertas?: { trimestresTendencia: number; trimestresAsuntoRecurrente: number; trimestresHistorico: number };
}

export interface ConsultaUnidades {
  busqueda?: string;
  tipo?: TipoUnidad | '';
  estado?: EstadoEntrega | '';
  orden?: OrdenUnidades;
  pagina?: number;
  porPagina?: number;
  servicio?: ClaveServicio | '';
  variacion?: FiltroVariacion | '';
}

export type ClaveServicio = 'general' | 'lunes' | 'martes' | 'miercoles' | 'jueves' | 'viernes' | 'sabado' | 'domingo';
export type GrupoVariacion = TendenciaVariacion | 'SIN_COMPARACION';
export type FiltroVariacion = GrupoVariacion | 'DISMINUYO' | 'AUMENTO';

export interface VariacionServicio {
  clave: ClaveServicio;
  etiqueta: string;
  indicador: string;
  conteo: Record<GrupoVariacion, number>;
}

export const GRUPOS_VARIACION: { valor: GrupoVariacion; etiqueta: string; clase: string; icono: string }[] = [
  { valor: 'DISMINUCION_SIGNIFICATIVA', etiqueta: 'Disminución significativa', clase: 'btn-danger', icono: 'fa-angles-down' },
  { valor: 'DISMINUCION_MODERADA', etiqueta: 'Disminución moderada', clase: 'btn-warning', icono: 'fa-angle-down' },
  { valor: 'ESTABLE', etiqueta: 'Sin variación significativa', clase: 'btn-secondary', icono: 'fa-equals' },
  { valor: 'INCREMENTO_MODERADO', etiqueta: 'Incremento moderado', clase: 'btn-info', icono: 'fa-angle-up' },
  { valor: 'INCREMENTO_SIGNIFICATIVO', etiqueta: 'Incremento significativo', clase: 'btn-success', icono: 'fa-angles-up' },
  { valor: 'SIN_COMPARACION', etiqueta: 'Sin comparación', clase: 'btn-light border', icono: 'fa-minus' },
];

export const FILTROS_VARIACION: { valor: FiltroVariacion; etiqueta: string }[] = [
  { valor: 'DISMINUYO', etiqueta: 'Disminuyó (cualquier nivel)' },
  { valor: 'AUMENTO', etiqueta: 'Aumentó (cualquier nivel)' },
  ...GRUPOS_VARIACION.map((g) => ({ valor: g.valor as FiltroVariacion, etiqueta: g.etiqueta })),
];

export const SERVICIOS_VARIACION: { valor: ClaveServicio; etiqueta: string; indicador: string }[] = [
  { valor: 'general', etiqueta: 'Todos los servicios', indicador: 'promedioAsistenciaServicio' },
  { valor: 'martes', etiqueta: 'Servicio del martes', indicador: 'promedioServicioMartes' },
  { valor: 'jueves', etiqueta: 'Servicio del jueves', indicador: 'promedioServicioJueves' },
  { valor: 'sabado', etiqueta: 'Servicio del sábado', indicador: 'promedioServicioSabado' },
  { valor: 'domingo', etiqueta: 'Servicio del domingo', indicador: 'promedioServicioDomingo' },
  { valor: 'lunes', etiqueta: 'Servicio del lunes', indicador: 'promedioServicioLunes' },
  { valor: 'miercoles', etiqueta: 'Servicio del miércoles', indicador: 'promedioServicioMiercoles' },
  { valor: 'viernes', etiqueta: 'Servicio del viernes', indicador: 'promedioServicioViernes' },
];

export const ETIQUETAS_ESTADO_ENTREGA: Record<EstadoEntrega, string> = {
  ENTREGADO: 'Entregado',
  EN_ELABORACION: 'En elaboración',
  PENDIENTE: 'Pendiente',
  SIN_OBRERO: 'Sin obrero asignado',
};

/* ------------------------------------------------------------------ */
/* Estado de las congregaciones (GET /estado-congregaciones)           */
/* ------------------------------------------------------------------ */

/**
 * Observaciones sobre una congregación comparada consigo misma. No son calificaciones ni puntuaciones.
 * El backend puede enviar claves nuevas: se muestran con una etiqueta genérica.
 */
export type ClaveObservacionAtencion =
  | 'INFORME_PENDIENTE'
  | 'CERRADO_AUTOMATICAMENTE'
  | 'SECCIONES_SIN_REGISTROS'
  | 'DISMINUCION'
  | 'TENDENCIA_DISMINUCION'
  | 'ASUNTO_RECURRENTE';

export type ClaveObservacionFavorable =
  | 'ENTREGA_A_TIEMPO'
  | 'SECCIONES_COMPLETAS'
  | 'METAS_CUMPLIDAS'
  | 'ASUNTOS_RESUELTOS'
  | 'INCREMENTO'
  | 'TENDENCIA_CRECIMIENTO';

/** Filtro «solo» del endpoint: todas, solo con puntos de atención o solo con aspectos favorables. */
export type SoloEstadoCongregaciones = 'TODAS' | 'ATENCION' | 'FAVORABLE';

export interface ObservacionCongregacion {
  clave: string;
  mensaje: string;
}

export interface EstadoCongregacionFila {
  unidad: {
    tipo: TipoUnidad;
    id: number;
    nombre: string;
    pais_id: number | null;
    pais: string | null;
    congregacion_id?: number | null;
    congregacion?: string | null;
  };
  obreros: string[];
  /** Ids en el mismo orden que `obreros`. */
  obrerosIds?: number[];
  estadoEntrega: EstadoEntrega | null;
  favorables: ObservacionCongregacion[];
  atencion: ObservacionCongregacion[];
}

export interface EstadoCongregacionesPais {
  pais_id: number | null;
  pais: string;
  congregaciones: number;
  conAtencion: number;
  conFavorables: number;
  atencionPorTipo: Record<string, number>;
}

export interface EstadoCongregacionesTotales {
  congregaciones: number;
  conAtencion: number;
  conFavorables: number;
  atencionPorTipo: Record<string, number>;
  favorablesPorTipo?: Record<string, number>;
}

export interface EstadoCongregaciones {
  contexto?: ContextoDashboard;
  total: number;
  pagina: number;
  porPagina: number;
  unidades: EstadoCongregacionFila[];
  /** Resumen de todo el alcance filtrado (no solo de la página). */
  resumenPorPais: EstadoCongregacionesPais[];
  totales: EstadoCongregacionesTotales;
}

export interface ConsultaEstadoCongregaciones {
  busqueda?: string;
  solo?: SoloEstadoCongregaciones;
  /** Clave de observación. */
  tipo?: string;
  pagina?: number;
  porPagina?: number;
  /** Sustituye el país de los filtros generales (filtro elegido desde el resumen por país). */
  pais_id?: number | null;
}

export const ETIQUETAS_OBSERVACION_ATENCION: Record<ClaveObservacionAtencion, string> = {
  INFORME_PENDIENTE: 'Informe pendiente',
  CERRADO_AUTOMATICAMENTE: 'Cerrado automáticamente',
  SECCIONES_SIN_REGISTROS: 'Secciones sin registros',
  DISMINUCION: 'Disminución significativa',
  TENDENCIA_DISMINUCION: 'Tendencia de disminución',
  ASUNTO_RECURRENTE: 'Asunto recurrente',
};

export const ETIQUETAS_OBSERVACION_FAVORABLE: Record<ClaveObservacionFavorable, string> = {
  ENTREGA_A_TIEMPO: 'Entregado a tiempo',
  SECCIONES_COMPLETAS: 'Secciones completas',
  METAS_CUMPLIDAS: 'Metas cumplidas',
  ASUNTOS_RESUELTOS: 'Asuntos resueltos',
  INCREMENTO: 'Incremento significativo',
  TENDENCIA_CRECIMIENTO: 'Tendencia de crecimiento',
};

/** Filtro que el resumen por país pide aplicar en la sección «Estado de las congregaciones». */
export interface FiltroEstadoCongregaciones {
  pais_id: number | null;
  pais: string | null;
  solo: SoloEstadoCongregaciones;
  tipo: string;
}

/** Etiqueta para claves de observación que el cliente aún no conoce. */
export const ETIQUETA_OBSERVACION_GENERICA = 'Otra observación';

export const etiquetaObservacion = (clave: string): string =>
  ETIQUETAS_OBSERVACION_ATENCION[clave as ClaveObservacionAtencion] ??
  ETIQUETAS_OBSERVACION_FAVORABLE[clave as ClaveObservacionFavorable] ??
  ETIQUETA_OBSERVACION_GENERICA;

export const ETIQUETAS_TIPO_ALERTA: Record<TipoAlerta, string> = {
  INFORME_PENDIENTE: 'Informe pendiente',
  SIN_OBRERO: 'Sin obrero asignado',
  SECCIONES_SIN_REGISTROS: 'Secciones sin registros',
  TENDENCIA_DISMINUCION: 'Tendencia de disminución',
  DISMINUCION: 'Disminución significativa',
  ASUNTO_RECURRENTE: 'Asunto recurrente',
  TENDENCIA_CRECIMIENTO: 'Tendencia de crecimiento',
  INCREMENTO: 'Incremento significativo',
};
