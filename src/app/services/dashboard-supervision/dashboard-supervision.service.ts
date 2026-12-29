import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environment';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  AGRUPACION_POR_DEFECTO,
  AlertasDashboard,
  ConsultaEstadoCongregaciones,
  ConsultaUnidades,
  DetalleUnidad,
  EstadoCongregaciones,
  FiltrosDashboard,
  FiltrosDisponibles,
  ResumenDashboard,
  TendenciasDashboard,
  TipoUnidad,
  UnidadesDashboard,
  InformesSupervision,
} from 'src/app/core/interfaces/dashboard-supervision.interface';

const base_url = `${environment.base_url}/dashboard-supervision`;
const base_url_pais = `${environment.base_url}/supervision-pais`;
const base_url_obrero = `${environment.base_url}/supervision-obrero`;

@Injectable({
  providedIn: 'root',
})
export class DashboardSupervisionService {
  private httpClient = inject(HttpClient);
  private supervisionPais = false;
  private supervisionObrero = false;

  setSupervisionPais(activado: boolean): void {
    this.supervisionPais = activado;
  }

  setSupervisionObrero(activado: boolean): void {
    this.supervisionObrero = activado;
  }

  private get endpoint(): string {
    if (this.supervisionObrero) return base_url_obrero;
    return this.supervisionPais ? base_url_pais : base_url;
  }

  get token(): string {
    return localStorage.getItem('token') || '';
  }

  getInformes(
    filtros: FiltrosDashboard,
    consulta: { busqueda: string; pagina: number; porPagina: number },
  ): Observable<InformesSupervision> {
    return this.httpClient
      .get<{ ok: boolean; informes: InformesSupervision }>(
        `${base_url}/informes`,
        this.opciones({ ...this.parametrosFiltros(filtros), ...consulta }),
      )
      .pipe(map((r) => r.informes));
  }

  private opciones(parametros: Record<string, unknown> = {}) {
    let params = new HttpParams();
    for (const [clave, valor] of Object.entries(parametros)) {
      if (valor !== null && valor !== undefined && valor !== '') {
        params = params.set(clave, String(valor));
      }
    }
    return { headers: { 'x-token': this.token }, params };
  }

  /**
   * Parámetros comunes a todas las peticiones del dashboard. `agrupacion` se envía siempre
   * (TRIMESTRE por defecto): un backend que aún no lo conozca lo ignora.
   */
  private parametrosFiltros(filtros: FiltrosDashboard): Record<string, unknown> {
    return {
      anio: filtros.anio,
      trimestre: filtros.trimestre,
      agrupacion: filtros.agrupacion ?? AGRUPACION_POR_DEFECTO,
      pais_id: filtros.pais_id,
      congregacion_id: filtros.congregacion_id,
      campo_id: filtros.campo_id,
      comparacion: filtros.comparacion,
      // Solo se envía cuando está activo; el backend lo ignora si quien consulta no es ADMINISTRADOR.
      incluir_pruebas: filtros.incluirPruebas ? true : undefined,
    };
  }

  getFiltros(): Observable<FiltrosDisponibles> {
    return this.httpClient
      .get<{ ok: boolean; filtros: FiltrosDisponibles }>(`${this.endpoint}/filtros`, this.opciones())
      .pipe(map((r) => r.filtros));
  }

  getResumen(filtros: FiltrosDashboard): Observable<ResumenDashboard> {
    return this.httpClient
      .get<{ ok: boolean; resumen: ResumenDashboard }>(
        `${this.endpoint}/resumen`,
        this.opciones(this.parametrosFiltros(filtros)),
      )
      .pipe(map((r) => r.resumen));
  }

  getTendencias(filtros: FiltrosDashboard): Observable<TendenciasDashboard> {
    return this.httpClient
      .get<{ ok: boolean; tendencias: TendenciasDashboard }>(
        `${this.endpoint}/tendencias`,
        this.opciones(this.parametrosFiltros(filtros)),
      )
      .pipe(map((r) => r.tendencias));
  }

  getAlertas(filtros: FiltrosDashboard, tipo?: string, nivel?: string): Observable<AlertasDashboard> {
    return this.httpClient
      .get<{ ok: boolean; alertas: AlertasDashboard }>(
        `${this.endpoint}/alertas`,
        this.opciones({ ...this.parametrosFiltros(filtros), tipo, nivel }),
      )
      .pipe(map((r) => r.alertas));
  }

  getUnidades(filtros: FiltrosDashboard, consulta: ConsultaUnidades = {}): Observable<UnidadesDashboard> {
    return this.httpClient
      .get<{ ok: boolean; unidades: UnidadesDashboard }>(
        `${this.endpoint}/unidades`,
        this.opciones({ ...this.parametrosFiltros(filtros), ...consulta }),
      )
      .pipe(map((r) => r.unidades));
  }

  /**
   * Estado de las congregaciones: observaciones favorables y puntos de atención de cada congregación,
   * paginado en el servidor, con el resumen por país de todo el alcance filtrado.
   * Un backend anterior responde 404; el error se propaga para que la vista oculte la sección.
   */
  getEstadoCongregaciones(
    filtros: FiltrosDashboard,
    consulta: ConsultaEstadoCongregaciones = {},
  ): Observable<EstadoCongregaciones> {
    const { pais_id, ...resto } = consulta;
    const parametros: Record<string, unknown> = { ...this.parametrosFiltros(filtros), ...resto };
    if (pais_id !== undefined && pais_id !== null) parametros['pais_id'] = pais_id;
    return this.httpClient
      .get<unknown>(`${this.endpoint}/estado-congregaciones`, this.opciones(parametros))
      .pipe(map((r) => this.normalizarEstado(r)));
  }

  /** Acepta la respuesta directa o envuelta (`{ ok, estado }`) y completa las listas ausentes. */
  private normalizarEstado(respuesta: unknown): EstadoCongregaciones {
    const r = (respuesta ?? {}) as Record<string, any>;
    const datos: Record<string, any> = Array.isArray(r['unidades'])
      ? r
      : (r['estado'] ?? r['estadoCongregaciones'] ?? r);
    const unidades = Array.isArray(datos['unidades']) ? datos['unidades'] : [];
    const totales = datos['totales'] ?? {};
    return {
      contexto: datos['contexto'],
      total: Number(datos['total'] ?? unidades.length) || 0,
      pagina: Number(datos['pagina'] ?? 1) || 1,
      porPagina: Number(datos['porPagina'] ?? (unidades.length || 10)) || 10,
      unidades: unidades.map((u: Record<string, any>) => ({
        ...u,
        obreros: Array.isArray(u['obreros']) ? u['obreros'] : [],
        favorables: Array.isArray(u['favorables']) ? u['favorables'] : [],
        atencion: Array.isArray(u['atencion']) ? u['atencion'] : [],
      })),
      resumenPorPais: (Array.isArray(datos['resumenPorPais']) ? datos['resumenPorPais'] : []).map(
        (p: Record<string, any>) => ({ ...p, atencionPorTipo: p['atencionPorTipo'] ?? {} }),
      ),
      totales: {
        congregaciones: Number(totales['congregaciones'] ?? 0) || 0,
        conAtencion: Number(totales['conAtencion'] ?? 0) || 0,
        conFavorables: Number(totales['conFavorables'] ?? 0) || 0,
        atencionPorTipo: totales['atencionPorTipo'] ?? {},
        favorablesPorTipo: totales['favorablesPorTipo'] ?? {},
      },
    } as EstadoCongregaciones;
  }

  getDetalleUnidad(filtros: FiltrosDashboard, tipo: TipoUnidad, id: number): Observable<DetalleUnidad> {
    return this.httpClient
      .get<{ ok: boolean; detalle: DetalleUnidad }>(
        `${this.endpoint}/unidades/${tipo}/${id}`,
        this.opciones({
          ...this.parametrosFiltros(filtros),
          congregacion_id: tipo === 'CONGREGACION' ? id : filtros.congregacion_id,
          campo_id: tipo === 'CAMPO' ? id : filtros.campo_id,
        }),
      )
      .pipe(map((r) => r.detalle));
  }
}
