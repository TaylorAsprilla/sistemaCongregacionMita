import { ParamMap } from '@angular/router';
import {
  AGRUPACION_POR_DEFECTO,
  AgrupacionPeriodo,
  FiltrosDashboard,
  FiltrosDisponibles,
  OpcionFiltro,
  UnidadRef,
  agrupacionesDisponibles,
  ajustarComparacion,
  esAgrupacionPeriodo,
  semestreDeTrimestre,
} from 'src/app/core/interfaces/dashboard-supervision.interface';

/**
 * Estado inicial de los filtros del Dashboard de Supervisión: valores por defecto, lectura de la URL
 * y filtros recordados en `localStorage` por alcance.
 *
 * Prioridad: parámetros de la URL > filtros guardados > valores por defecto. Se resuelve por bloques
 * para no mezclar valores incoherentes: el bloque de periodo (año, trimestre, agrupación, comparación)
 * y el de alcance organizativo (país, ciudad, campo) se toman de la URL si esta trae al menos un valor
 * válido de ese bloque; si no, de lo guardado; y si no, por defecto.
 */

export type AlcanceSupervision = 'ADMINISTRADOR' | 'PAIS' | 'OBRERO';

const PREFIJO_CLAVE = 'cmar.dashboardSupervision.filtros.';

export const claveFiltrosGuardados = (alcance: AlcanceSupervision): string => `${PREFIJO_CLAVE}${alcance}`;

/* ------------------------------------------------------------------ */
/* Opciones de periodo                                                 */
/* ------------------------------------------------------------------ */

/** Semestres que se pueden elegir: los que contienen al menos un trimestre disponible. */
export const semestresDisponibles = (d: FiltrosDisponibles): { valor: 1 | 2; etiqueta: string }[] =>
  ([1, 2] as const)
    .filter((s) => d.trimestres.some((t) => semestreDeTrimestre(t.valor) === s))
    .map((s) => ({ valor: s, etiqueta: `S${s}` }));

/** Trimestre que representa a un semestre en la petición (el primero disponible de ese semestre). */
export const trimestreDeSemestre = (d: FiltrosDisponibles, semestre: number): number | null =>
  d.trimestres.map((t) => t.valor).find((t) => semestreDeTrimestre(t) === Number(semestre)) ?? null;

/* ------------------------------------------------------------------ */
/* Países del obrero País                                              */
/* ------------------------------------------------------------------ */

const ordenarPorNombre = (lista: OpcionFiltro[]): OpcionFiltro[] =>
  [...lista].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

/** Países asignados al obrero País ordenados alfabéticamente (vacío si el backend no los envía). */
export const paisesAsignados = (d: FiltrosDisponibles | null | undefined): OpcionFiltro[] =>
  Array.isArray(d?.paisesAsignados) ? ordenarPorNombre(d!.paisesAsignados.filter((p) => p && p.id != null)) : [];

/* ------------------------------------------------------------------ */
/* Valores por defecto                                                 */
/* ------------------------------------------------------------------ */

/** País fijo del alcance obrero País (o null si no se puede determinar). */
const paisPorDefectoObreroPais = (d: FiltrosDisponibles): number | null => {
  const asignados = paisesAsignados(d);
  if (asignados.length) return asignados[0].id;
  return d.paises.length === 1 ? d.paises[0].id : null;
};

export function filtrosPorDefecto(d: FiltrosDisponibles, alcance: AlcanceSupervision): FiltrosDashboard {
  const agrupacion: AgrupacionPeriodo = agrupacionesDisponibles(d).some((a) => a.valor === AGRUPACION_POR_DEFECTO)
    ? AGRUPACION_POR_DEFECTO
    : agrupacionesDisponibles(d)[0].valor;
  const obrero = alcance === 'OBRERO';
  return {
    anio: d.periodoActivo.anio,
    trimestre: d.periodoActivo.trimestre,
    agrupacion,
    pais_id: alcance === 'PAIS' ? paisPorDefectoObreroPais(d) : null,
    congregacion_id: obrero ? (d.congregaciones[0]?.id ?? null) : null,
    campo_id: obrero && d.congregaciones.length === 0 ? (d.campos[0]?.id ?? null) : null,
    comparacion: ajustarComparacion(d, agrupacion, null),
  };
}

/* ------------------------------------------------------------------ */
/* Validación por bloques                                              */
/* ------------------------------------------------------------------ */

type BloquePeriodo = Pick<FiltrosDashboard, 'anio' | 'trimestre' | 'agrupacion' | 'comparacion'>;
type BloqueAlcance = Pick<FiltrosDashboard, 'pais_id' | 'congregacion_id' | 'campo_id'>;

/** Entrada sin validar: valores crudos (de la URL o de `localStorage`). */
interface EntradaFiltros {
  anio?: unknown;
  trimestre?: unknown;
  agrupacion?: unknown;
  comparacion?: unknown;
  pais_id?: unknown;
  congregacion_id?: unknown;
  campo_id?: unknown;
}

const presente = (v: unknown): boolean => v !== undefined && v !== null && v !== '';

/** Número entero positivo o null si no lo es. */
const entero = (v: unknown): number | null => {
  if (!presente(v)) return null;
  const n = Number(v);
  return Number.isInteger(n) && n > 0 ? n : null;
};

interface ResultadoBloque<T> {
  valores: T;
  /** Cantidad de valores presentes que resultaron válidos. */
  validos: number;
  /** Cantidad de valores presentes que no son válidos. */
  invalidos: number;
}

function validarPeriodo(
  d: FiltrosDisponibles,
  e: EntradaFiltros,
  defecto: BloquePeriodo,
): ResultadoBloque<BloquePeriodo> {
  let validos = 0;
  let invalidos = 0;
  const contar = (dado: unknown, ok: boolean) => {
    if (!presente(dado)) return;
    if (ok) validos++;
    else invalidos++;
  };

  const anio = entero(e.anio);
  const anioOk = anio !== null && d.anios.includes(anio);
  contar(e.anio, anioOk);

  const agrupacionOk =
    esAgrupacionPeriodo(e.agrupacion) && agrupacionesDisponibles(d).some((a) => a.valor === e.agrupacion);
  contar(e.agrupacion, agrupacionOk);
  const agrupacion = agrupacionOk ? (e.agrupacion as AgrupacionPeriodo) : defecto.agrupacion!;

  const trimestre = entero(e.trimestre);
  const trimestreOk = trimestre !== null && d.trimestres.some((t) => t.valor === trimestre);
  contar(e.trimestre, trimestreOk);

  const comparacion = presente(e.comparacion) ? ajustarComparacion(d, agrupacion, e.comparacion, true) : null;
  contar(e.comparacion, comparacion !== null);

  return {
    valores: {
      anio: anioOk ? anio! : defecto.anio,
      trimestre: trimestreOk ? trimestre! : defecto.trimestre,
      agrupacion,
      comparacion: comparacion ?? ajustarComparacion(d, agrupacion, defecto.comparacion),
    },
    validos,
    invalidos,
  };
}

function validarAlcance(
  d: FiltrosDisponibles,
  alcance: AlcanceSupervision,
  e: EntradaFiltros,
  defecto: BloqueAlcance,
): ResultadoBloque<BloqueAlcance> {
  let validos = 0;
  let invalidos = 0;
  const contar = (dado: unknown, ok: boolean) => {
    if (!presente(dado)) return;
    if (ok) validos++;
    else invalidos++;
  };

  // País
  let pais_id = defecto.pais_id;
  const paisDado = entero(e.pais_id);
  if (alcance === 'ADMINISTRADOR') {
    const ok = paisDado !== null && d.paises.some((p) => p.id === paisDado);
    contar(e.pais_id, ok);
    if (ok) pais_id = paisDado;
  } else if (alcance === 'PAIS') {
    // Con varios países asignados se puede elegir uno de ellos; con uno solo, el país es fijo.
    const asignados = paisesAsignados(d);
    const ok =
      paisDado !== null &&
      (asignados.length > 1
        ? asignados.some((p) => p.id === paisDado)
        : defecto.pais_id !== null
          ? paisDado === defecto.pais_id
          : d.paises.some((p) => p.id === paisDado));
    contar(e.pais_id, ok);
    if (ok) pais_id = paisDado;
  } else {
    // El obrero de Ciudad no filtra por país.
    contar(e.pais_id, false);
  }

  // Congregación Ciudad (del país elegido, si hay país)
  const congregacionDada = entero(e.congregacion_id);
  const congregacion = congregacionDada !== null ? d.congregaciones.find((c) => c.id === congregacionDada) : undefined;
  const congregacionOk =
    !!congregacion && (pais_id === null || congregacion.pais_id == null || congregacion.pais_id === pais_id);
  contar(e.congregacion_id, congregacionOk);

  // Congregación Campo
  const campoDado = entero(e.campo_id);
  const campoOk = campoDado !== null && d.campos.some((c) => c.id === campoDado);
  contar(e.campo_id, campoOk);

  let congregacion_id = congregacionOk ? congregacionDada : null;
  let campo_id = campoOk ? campoDado : null;
  if (alcance === 'OBRERO' && congregacion_id === null && campo_id === null) {
    congregacion_id = defecto.congregacion_id;
    campo_id = defecto.campo_id;
  }

  return { valores: { pais_id, congregacion_id, campo_id }, validos, invalidos };
}

/* ------------------------------------------------------------------ */
/* localStorage                                                        */
/* ------------------------------------------------------------------ */

/** Lee los filtros guardados del alcance. Nunca lanza: si `localStorage` falla o el dato no es válido, null. */
export function leerFiltrosGuardados(alcance: AlcanceSupervision): EntradaFiltros | null {
  try {
    const texto = localStorage.getItem(claveFiltrosGuardados(alcance));
    if (!texto) return null;
    const datos = JSON.parse(texto);
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? (datos as EntradaFiltros) : null;
  } catch {
    return null;
  }
}

/** Guarda los filtros elegidos. Nunca lanza (modo privado, cuota llena o almacenamiento bloqueado). */
export function guardarFiltros(alcance: AlcanceSupervision, filtros: FiltrosDashboard): void {
  try {
    const datos: FiltrosDashboard = {
      anio: filtros.anio,
      trimestre: filtros.trimestre,
      agrupacion: filtros.agrupacion ?? AGRUPACION_POR_DEFECTO,
      comparacion: filtros.comparacion,
      pais_id: filtros.pais_id,
      congregacion_id: filtros.congregacion_id,
      campo_id: filtros.campo_id,
    };
    localStorage.setItem(claveFiltrosGuardados(alcance), JSON.stringify(datos));
  } catch {
    // Sin almacenamiento disponible: los filtros simplemente no se recuerdan.
  }
}

/** Borra los filtros guardados del alcance. Nunca lanza. */
export function borrarFiltrosGuardados(alcance: AlcanceSupervision): void {
  try {
    localStorage.removeItem(claveFiltrosGuardados(alcance));
  } catch {
    // Sin almacenamiento disponible: no hay nada que borrar.
  }
}

/* ------------------------------------------------------------------ */
/* URL                                                                 */
/* ------------------------------------------------------------------ */

const CLAVES_URL = [
  'anio',
  'trimestre',
  'agrupacion',
  'comparacion',
  'pais_id',
  'congregacion_id',
  'campo_id',
] as const;

const entradaDeUrl = (params: ParamMap): EntradaFiltros => {
  const entrada: EntradaFiltros = {};
  for (const clave of CLAVES_URL) {
    const valor = params.get(clave);
    if (presente(valor)) entrada[clave] = valor;
  }
  return entrada;
};

/** Id de la congregación de `detalle=CONGREGACION:{id}`, o null si el valor no es válido. */
export const congregacionDetalleUrl = (params: ParamMap): number | null => {
  const coincidencia = /^CONGREGACION:(\d+)$/.exec((params.get('detalle') ?? '').trim());
  return coincidencia ? entero(coincidencia[1]) : null;
};

/** Unidad que abre el detalle pedido en la URL, si la congregación está entre las disponibles. */
export function unidadDetalleUrl(d: FiltrosDisponibles, params: ParamMap): UnidadRef | null {
  const id = congregacionDetalleUrl(params);
  if (id === null) return null;
  const congregacion = d.congregaciones.find((c) => c.id === id);
  if (!congregacion) return null;
  const pais_id = congregacion.pais_id ?? null;
  const pais = [...d.paises, ...paisesAsignados(d)].find((p) => p.id === pais_id)?.nombre ?? null;
  return {
    tipo: 'CONGREGACION',
    id,
    nombre: congregacion.nombre,
    pais_id,
    pais,
    congregacion_id: id,
    congregacion: congregacion.nombre,
  };
}

/* ------------------------------------------------------------------ */
/* Resolución de los filtros iniciales                                 */
/* ------------------------------------------------------------------ */

export interface FiltrosIniciales {
  filtros: FiltrosDashboard;
  /** Origen de cada bloque, útil para depurar y para las pruebas. */
  origen: { periodo: 'URL' | 'GUARDADO' | 'DEFECTO'; alcance: 'URL' | 'GUARDADO' | 'DEFECTO' };
  /** Los filtros guardados se descartaron por no ser válidos con los datos actuales de `/filtros`. */
  guardadoDescartado: boolean;
}

export function resolverFiltrosIniciales(
  d: FiltrosDisponibles,
  alcance: AlcanceSupervision,
  params: ParamMap,
): FiltrosIniciales {
  const defecto = filtrosPorDefecto(d, alcance);
  const url = entradaDeUrl(params);
  const urlPeriodo = validarPeriodo(d, url, defecto);
  const urlAlcance = validarAlcance(d, alcance, url, defecto);

  // Filtros guardados: si alguno de sus valores ya no es válido, se descartan por completo.
  const guardado = leerFiltrosGuardados(alcance);
  let guardadoDescartado = false;
  let guardadoPeriodo: ResultadoBloque<BloquePeriodo> | null = null;
  let guardadoAlcance: ResultadoBloque<BloqueAlcance> | null = null;
  if (guardado) {
    guardadoPeriodo = validarPeriodo(d, guardado, defecto);
    guardadoAlcance = validarAlcance(d, alcance, guardado, defecto);
    if (guardadoPeriodo.invalidos || guardadoAlcance.invalidos) {
      guardadoPeriodo = guardadoAlcance = null;
      guardadoDescartado = true;
      borrarFiltrosGuardados(alcance);
    }
  }

  const periodo =
    urlPeriodo.validos > 0
      ? { valores: urlPeriodo.valores, origen: 'URL' as const }
      : guardadoPeriodo
        ? { valores: guardadoPeriodo.valores, origen: 'GUARDADO' as const }
        : { valores: defecto as BloquePeriodo, origen: 'DEFECTO' as const };
  const ambito =
    urlAlcance.validos > 0
      ? { valores: urlAlcance.valores, origen: 'URL' as const }
      : guardadoAlcance
        ? { valores: guardadoAlcance.valores, origen: 'GUARDADO' as const }
        : { valores: defecto as BloqueAlcance, origen: 'DEFECTO' as const };

  return {
    filtros: {
      anio: periodo.valores.anio,
      trimestre: periodo.valores.trimestre,
      agrupacion: periodo.valores.agrupacion,
      comparacion: periodo.valores.comparacion,
      pais_id: ambito.valores.pais_id,
      congregacion_id: ambito.valores.congregacion_id,
      campo_id: ambito.valores.campo_id,
    },
    origen: { periodo: periodo.origen, alcance: ambito.origen },
    guardadoDescartado,
  };
}
