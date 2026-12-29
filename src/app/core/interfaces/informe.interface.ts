
export interface VerificarInformeAbiertoResponseInterface {
  tieneInformeAbierto: boolean;
  informe?: {
    id: number;
    usuario_id: number;
    estado: string;
    periodo?: string | null;
    createdAt: string;
    updatedAt: string;
  };
  msg: string;
}

export interface EstatusSeccionesInforme {
  actividades: boolean;
  metas: boolean;
  visitas: boolean;
  situacionVisitas: boolean;
  logros: boolean;
  aspectoEspiritual: boolean;
  actividadesEconomicas: boolean;
  asuntosPendientes: boolean;
  aspectoContable: boolean;
}

export interface ResumenInformeResponseInterface {
  ok: boolean;
  tieneInformeAbierto: boolean;
  informe: {
    id: number;
    usuario_id: number;
    estado: string;
    periodo?: string | null;
    createdAt: string;
    updatedAt: string;
  } | null;
  secciones: EstatusSeccionesInforme | null;
  msg?: string;
}

// Interfaces para informes del trimestre por país
export interface ResponsableInformeInterface {
  usuario_id: number;
  nombre_responsable: string;
  tipo_responsabilidad: string;
}

export interface AmbitoInformeInterface {
  tipo_congregacion: 'PAIS' | 'CONGREGACION' | 'CAMPO';
  congregacion_id: number;
  nombre_unidad: string;
  nombre_pais: string | null;
  nombre_congregacion: string | null;
  nombre_campo: string | null;
  responsables: ResponsableInformeInterface[];
  informe: {
    id: number;
    usuario_id: number;
    estado: string;
    periodo: string | null;
    /** Informe de práctica (capacitación): no es un dato real. */
    es_prueba?: boolean;
    createdAt: string;
    updatedAt: string;
  } | null;
}

export interface MisResponsabilidadesInformeResponse {
  ok: boolean;
  periodo: string;
  ambitos: AmbitoInformeInterface[];
  legados: {
    id: number;
    usuario_id: number;
    estado: string;
    periodo: string | null;
    createdAt: string;
    updatedAt: string;
  }[];
}

export interface InformeTrimestrePaisResponse {
  ok: boolean;
  informes: InformeCompletoPais[];
  pendientes: UnidadInformePendiente[];
  msg: string;
  estadisticas: EstadisticasPais;
}

export interface UnidadInformePendiente {
  id: number;
  nombre: string;
  tipo: 'CONGREGACION' | 'CAMPO';
  congregacion_id: number;
  campo_id: number | null;
  responsables: Pick<UsuarioInforme, 'id' | 'primerNombre' | 'segundoNombre' | 'primerApellido' | 'segundoApellido' | 'numeroCelular'>[];
}

export interface EstadoListaInformesPais {
  usuarioId: number;
  paisId: number;
  trimestre: number;
  anio: number;
  todosPeriodos: boolean;
  busqueda: string;
  congregacionSeleccionada: number;
  campoSeleccionado: number;
  paginaInformes: number;
  informesPorPagina: number;
  ordenInformes: 'obrero' | 'congregacion' | 'campo' | 'estado';
  ordenInformesAscendente: boolean;
  mostrarFiltros: boolean;
}

export interface InformeCompletoPais {
  id: number;
  usuario_id: number;
  estado: string;
  periodo?: string | null;
  createdAt: string;
  updatedAt: string;
  usuario: UsuarioInforme;
  actividades: ActividadEclesiastica[];
  actividadesEconomicas: ActividadEconomica[];
  visitas: Visita[];
  situacionVisita: SituacionVisita[];
  aspectoContable: AspectosContable[];
  logros: Logro[];
  metas: Meta[];
}

export interface UsuarioInforme {
  id: number;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  segundoApellido: string;
  email: string;
  numeroCelular?: string;
  congregacion?: {
    id?: number;
    nombre: string;
  };
  campo?: {
    id?: number;
    congregacion_id?: number;
    nombre: string;
  };
}

export interface ActividadEclesiastica {
  id: number;
  fecha: string;
  responsable: string;
  asistencia: number;
  observaciones: string;
  informe_id: number;
  tipoActividad_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface ActividadEconomica {
  id: number;
  fecha: string;
  cantidadRecaudada: string;
  responsable: string;
  asistencia: number;
  observaciones: string;
  informe_id: number;
  tipoActividadEconomica_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface Visita {
  id: number;
  mes: number;
  referidasOots: number;
  visitasHogares: number;
  visitaHospital: number;
  observaciones: string;
  estado: boolean;
  informe_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface SituacionVisita {
  id: number;
  fecha: string;
  nombreFeligres: string;
  situacion: string;
  intervencion: string;
  seguimiento: string;
  observaciones: string;
  informe_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface AspectosContable {
  id: number;
  sobresRestrictos: number;
  sobresNoRestrictos: number;
  restrictos: number;
  noRestrictos: number;
  mes: number;
  informe_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface Logro {
  id: number;
  logro: string;
  responsable: string;
  fecha: string | null;
  comentarios: string | null;
  estado: boolean;
  informe_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface Meta {
  id: number;
  fecha: string;
  meta: string;
  accion: string;
  comentarios: string;
  estado: boolean;
  informe_id: number;
  tipoStatus_id: number;
  createdAt: string;
  updatedAt: string;
}

export interface EstadisticasPais {
  trimestre: number;
  año: number;
  pais: string;
  fechaInicio: string;
  fechaFin: string;
  totalCongregaciones: number;
  totalCampos: number;
  totalObreros: number;
  totalInformes: number;
  unidadesConInforme: number;
  unidadesPendientes: number;
  unidadesSinObrero: number;
  porcentajeEntregado: number | null;
}
