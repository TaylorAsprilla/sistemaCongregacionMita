import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
import { PermisosDirective } from 'src/app/directive/permisos/permisos.directive';
import { ROLES } from 'src/app/routes/menu-items';
import Swal from 'sweetalert2';
import {
  ClaveServicio,
  EstadoCongregaciones,
  EstadoEntrega,
  FiltroEstadoCongregaciones,
  FiltroVariacion,
  FiltrosDashboard,
  FiltrosDisponibles,
  GRUPOS_VARIACION,
  GrupoIndicador,
  Indicador,
  ResumenDashboard,
  TendenciasDashboard,
  UnidadRef,
  adjetivoAgrupacion,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionExportService } from 'src/app/services/dashboard-supervision/dashboard-supervision-export.service';
import { DashboardSupervisionService } from 'src/app/services/dashboard-supervision/dashboard-supervision.service';
import { AlertasSupervisionComponent } from './components/alertas-supervision/alertas-supervision.component';
import { DetalleUnidadComponent } from './components/detalle-unidad/detalle-unidad.component';
import { EntregaPaisesComponent } from './components/entrega-paises/entrega-paises.component';
import { FiltrosSupervisionComponent } from './components/filtros-supervision/filtros-supervision.component';
import { GraficaTendenciasComponent } from './components/grafica-tendencias/grafica-tendencias.component';
import { IndicadorVariacionComponent } from './components/indicador-variacion/indicador-variacion.component';
import { TablaUnidadesComponent } from './components/tabla-unidades/tabla-unidades.component';
import { InformesObrerosComponent } from './components/informes-obreros/informes-obreros.component';
import {
  EstadoCongregacionesComponent,
  SolicitudEstadoCongregaciones,
} from './components/estado-congregaciones/estado-congregaciones.component';
import { ResumenEstadoPaisesComponent } from './components/resumen-estado-paises/resumen-estado-paises.component';
import { HistorialEntregaComponent } from './components/historial-entrega/historial-entrega.component';
import {
  AlcanceSupervision,
  borrarFiltrosGuardados,
  filtrosPorDefecto,
  guardarFiltros,
  paisesAsignados,
  resolverFiltrosIniciales,
  unidadDetalleUrl,
} from './filtros-supervision.estado';

const ICONOS_INDICADOR: Record<string, string> = {
  asistenciaGeneral: 'fa-users',
  promedioAsistenciaServicio: 'fa-chart-column',
  serviciosRealizados: 'fa-calendar-check',
  visitasTotales: 'fa-house',
  actividadesEspirituales: 'fa-heart',
};

@Component({
  selector: 'app-dashboard-supervision',
  standalone: true,
  imports: [
    DecimalPipe,
    NgTemplateOutlet,
    FiltrosSupervisionComponent,
    IndicadorVariacionComponent,
    GraficaTendenciasComponent,
    AlertasSupervisionComponent,
    TablaUnidadesComponent,
    DetalleUnidadComponent,
    EntregaPaisesComponent,
    InformesObrerosComponent,
    EstadoCongregacionesComponent,
    ResumenEstadoPaisesComponent,
    HistorialEntregaComponent,
    PermisosDirective,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard-supervision.component.html',
  styleUrls: ['./dashboard-supervision.component.scss'],
})
export class DashboardSupervisionComponent implements OnDestroy {
  private servicio = inject(DashboardSupervisionService);
  private exportador = inject(DashboardSupervisionExportService);
  private destroyRef = inject(DestroyRef);
  private route = inject(ActivatedRoute);
  readonly supervisionPais = this.route.snapshot.data['supervisionPais'] === true;
  readonly supervisionObrero = this.route.snapshot.data['supervisionObrero'] === true;
  /** Alcance con el que se recuerdan los filtros en `localStorage`. */
  readonly alcanceFiltros: AlcanceSupervision = this.supervisionObrero
    ? 'OBRERO'
    : this.supervisionPais
      ? 'PAIS'
      : 'ADMINISTRADOR';
  pestana = signal<'resumen' | 'informes'>(
    this.route.snapshot.queryParamMap.get('pestana') === 'informes' &&
    !this.supervisionPais && !this.supervisionObrero ? 'informes' : 'resumen',
  );

  disponibles = signal<FiltrosDisponibles | null>(null);
  filtros = signal<FiltrosDashboard | null>(null);
  resumen = signal<ResumenDashboard | null>(null);
  tendencias = signal<TendenciasDashboard | null>(null);

  cargandoInicial = signal(true);
  cargando = signal(false);
  exportando = signal<'excel' | 'pdf' | null>(null);
  error = signal<string | null>(null);
  unidadSeleccionada = signal<UnidadRef | null>(null);
  solicitudVariacion = signal<{ servicio: ClaveServicio; variacion: FiltroVariacion } | null>(null);
  solicitudEstado = signal<{ estado: EstadoEntrega; consecutivo: number } | null>(null);

  /** Falso cuando el backend no tiene `/estado-congregaciones` (404): se ocultan el resumen y la sección. */
  estadoDisponible = signal(true);
  /** Resumen por país del estado de las congregaciones (solo con los filtros generales). */
  estadoResumen = signal<EstadoCongregaciones | null>(null);
  solicitudEstadoCongregaciones = signal<SolicitudEstadoCongregaciones | null>(null);
  private suscripcionEstado?: Subscription;
  /** Congregación pedida en la URL (`detalle=CONGREGACION:{id}`): se abre en cuanto llegan los datos. */
  private detallePendiente: UnidadRef | null = null;

  /** Adjetivo del periodo elegido para los títulos («trimestral», «semestral», «anual»). */
  readonly adjetivoPeriodo = computed(() => adjetivoAgrupacion(this.filtros()?.agrupacion));

  /** Desglose de los entregados; solo si el backend envía los campos. */
  readonly desgloseEntrega = computed(() => {
    const c = this.resumen()?.cobertura;
    const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
    if (!c || !numero(c.entregadosManualmente) || !numero(c.cerradosAutomaticamente)) return null;
    return {
      manual: c.entregadosManualmente,
      automatico: c.cerradosAutomaticamente,
      sinDato: numero(c.cerradosSinDato) && c.cerradosSinDato > 0 ? c.cerradosSinDato : 0,
    };
  });

  /** Historial de entrega por trimestre; se oculta si falta o si ningún trimestre tiene información. */
  readonly entregaPorPeriodo = computed(() => {
    const lista = this.tendencias()?.entregaPorPeriodo;
    if (!Array.isArray(lista) || !lista.length) return null;
    return lista.some((p) => typeof p?.entregados === 'number') ? lista : null;
  });

  readonly gruposVariacion = GRUPOS_VARIACION;
  readonly hayComparacion = computed(() => (this.resumen()?.cobertura.unidadesComparadas ?? 0) > 0);
  readonly hayHistorial = computed(() => {
    const tendencias = this.tendencias();
    const periodoActual = this.resumen()?.contexto.periodo.etiqueta;
    return !!tendencias?.informesPorPeriodo.some(
      (punto) => punto.periodo !== periodoActual && (punto.valor ?? 0) > 0,
    );
  });

  /** Reglas de alertas mostradas en la nota explicativa (con valores por defecto si el backend no las envía). */
  readonly reglas = computed(() => {
    const d = this.disponibles();
    return {
      significativo: d?.umbrales?.significativo ?? 10,
      moderado: d?.umbrales?.moderado ?? 3,
      trimestresTendencia: d?.reglasAlertas?.trimestresTendencia ?? 3,
      trimestresAsuntoRecurrente: d?.reglasAlertas?.trimestresAsuntoRecurrente ?? 3,
      trimestresHistorico: d?.reglasAlertas?.trimestresHistorico ?? 8,
    };
  });

  /** Aplica en la tabla de congregaciones el servicio y la variación elegidos en el resumen. */
  verVariacion(servicio: ClaveServicio, variacion: FiltroVariacion): void {
    this.solicitudVariacion.set({ servicio, variacion });
    setTimeout(() =>
      document.getElementById('seccionCongregaciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  verPendientes(): void {
    this.solicitudEstado.update((actual) => ({
      estado: 'PENDIENTE',
      consecutivo: (actual?.consecutivo ?? 0) + 1,
    }));
    setTimeout(() =>
      document.getElementById('seccionCongregaciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  /** Filtra la sección «Estado de las congregaciones» desde el resumen por país y desplaza la vista hasta ella. */
  filtrarEstadoCongregaciones(filtro: FiltroEstadoCongregaciones): void {
    this.solicitudEstadoCongregaciones.update((actual) => ({
      ...filtro,
      consecutivo: (actual?.consecutivo ?? 0) + 1,
    }));
    setTimeout(() =>
      document.getElementById('seccionEstadoCongregaciones')?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
    );
  }

  estadoNoDisponible(): void {
    this.estadoDisponible.set(false);
    this.estadoResumen.set(null);
  }

  private suscripcion?: Subscription;

  readonly coberturaTarjetas = computed(() => {
    const c = this.resumen()?.cobertura;
    if (!c) return [];
    return [
      { etiqueta: 'Entregados', valor: c.entregados, icono: 'fa-circle-check', clase: 'exito', ayuda: 'Informes cerrados' },
      { etiqueta: 'En elaboración', valor: c.enElaboracion, icono: 'fa-pen-to-square', clase: 'info', ayuda: 'Informes abiertos' },
      { etiqueta: 'Pendientes', valor: c.pendientes, icono: 'fa-clock', clase: 'aviso', ayuda: 'Sin informe del periodo' },
      { etiqueta: 'Sin obrero', valor: c.sinObrero, icono: 'fa-user-xmark', clase: 'neutro', ayuda: 'Congregaciones sin obrero asignado' },
    ];
  });

  readonly indicadoresClave = computed(() => {
    const porClave = new Map((this.resumen()?.indicadores ?? []).map((i) => [i.clave, i]));
    return Object.keys(ICONOS_INDICADOR)
      .map((clave) => porClave.get(clave))
      .filter((i): i is Indicador => !!i);
  });
  readonly indicadoresEspirituales = computed(() => this.porGrupo('VIDA_ESPIRITUAL'));
  readonly indicadoresPastorales = computed(() => this.porGrupo('TRABAJO_PASTORAL'));
  readonly indicadoresAdministracion = computed(() => this.porGrupo('ADMINISTRACION'));

  readonly alcance = computed(() => {
    const f = this.filtros();
    const d = this.disponibles();
    if (!f || !d) return '';
    const nombre = (lista: { id: number; nombre: string }[], id: number | null) =>
      lista.find((x) => x.id === id)?.nombre ?? String(id);
    if (f.campo_id) return `Congregación Campo: ${nombre(d.campos, f.campo_id)}`;
    if (f.congregacion_id) return `Congregación Ciudad: ${nombre(d.congregaciones, f.congregacion_id)}`;
    if (f.pais_id) return `Congregación País: ${nombre([...d.paises, ...paisesAsignados(d)], f.pais_id)}`;
    return 'Todas las congregaciones';
  });

  constructor() {
    this.servicio.setSupervisionPais(this.supervisionPais);
    this.servicio.setSupervisionObrero(this.supervisionObrero);
    this.servicio
      .getFiltros()
      .pipe(takeUntilDestroyed())
      .subscribe({
        next: (d) => {
          this.disponibles.set(d);
          // Prioridad: parámetros de la URL > filtros guardados > valores por defecto.
          const parametros = this.route.snapshot.queryParamMap;
          this.detallePendiente = unidadDetalleUrl(d, parametros);
          this.filtros.set(resolverFiltrosIniciales(d, this.alcanceFiltros, parametros).filtros);
          this.cargandoInicial.set(false);
        },
        error: (e) => {
          this.error.set(e?.error?.msg ?? 'No fue posible cargar el dashboard de supervisión.');
          this.cargandoInicial.set(false);
        },
      });

    effect(() => {
      const filtros = this.filtros();
      if (filtros) untracked(() => this.cargar(filtros));
    });

    // Las gráficas de ngx-charts se dimensionan con el ancho de su contenedor; si se crearon con la
    // pestaña de resumen oculta, se recalculan al volver a ella.
    let pestanaAnterior = this.pestana();
    effect(() => {
      const pestana = this.pestana();
      if (pestana === 'resumen' && pestanaAnterior !== 'resumen') {
        untracked(() => setTimeout(() => window.dispatchEvent(new Event('resize'))));
      }
      pestanaAnterior = pestana;
    });
  }

  ngOnDestroy(): void {
    this.servicio.setSupervisionPais(false);
    this.servicio.setSupervisionObrero(false);
  }

  private porGrupo(grupo: GrupoIndicador): Indicador[] {
    return (this.resumen()?.indicadores ?? []).filter((i) => i.grupo === grupo);
  }

  private cargar(filtros: FiltrosDashboard): void {
    this.suscripcion?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.suscripcion = forkJoin({
      resumen: this.servicio.getResumen(filtros),
      tendencias: this.servicio.getTendencias(filtros),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ resumen, tendencias }) => {
          this.resumen.set(resumen);
          this.tendencias.set(tendencias);
          this.cargando.set(false);
          this.abrirDetallePendiente();
        },
        error: (e) => {
          this.error.set(e?.error?.msg ?? 'No fue posible cargar la información con los filtros seleccionados.');
          this.cargando.set(false);
        },
      });
    this.cargarResumenEstado(filtros);
  }

  /**
   * Resumen por país del estado de las congregaciones. Va aparte del `forkJoin` para que un backend
   * sin el endpoint (404) o un fallo de esta consulta no afecte al resto del dashboard.
   */
  private cargarResumenEstado(filtros: FiltrosDashboard): void {
    this.suscripcionEstado?.unsubscribe();
    if (!this.estadoDisponible()) return;
    this.estadoResumen.set(null);
    this.suscripcionEstado = this.servicio
      .getEstadoCongregaciones(filtros, { pagina: 1, porPagina: 10 })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (estado) => this.estadoResumen.set(estado),
        error: (e) => {
          if (e?.status === 404) this.estadoNoDisponible();
          else this.estadoResumen.set(null);
        },
      });
  }

  /** Abre (una sola vez) el detalle de la congregación pedida en la URL. */
  private abrirDetallePendiente(): void {
    const unidad = this.detallePendiente;
    if (!unidad) return;
    this.detallePendiente = null;
    this.unidadSeleccionada.set(unidad);
  }

  aplicarFiltros(filtros: FiltrosDashboard): void {
    guardarFiltros(this.alcanceFiltros, filtros);
    this.filtros.set({ ...filtros, ...(this.incluirPruebas() ? { incluirPruebas: true } : {}) });
  }

  get ROLES() {
    return ROLES;
  }

  /** Solo ADMINISTRADOR (dashboard completo): incluye los informes de práctica en las cifras. */
  readonly incluirPruebas = signal(false);

  alternarIncluirPruebas(incluir: boolean): void {
    this.incluirPruebas.set(incluir);
    const actuales = this.filtros();
    if (!actuales) return;
    const { incluirPruebas: _anterior, ...resto } = actuales;
    this.filtros.set(incluir ? { ...resto, incluirPruebas: true } : resto);
  }

  /** Vuelve a los valores por defecto del alcance y olvida los filtros guardados. */
  restablecerFiltros(): void {
    const d = this.disponibles();
    borrarFiltrosGuardados(this.alcanceFiltros);
    if (d) this.filtros.set(filtrosPorDefecto(d, this.alcanceFiltros));
  }

  icono(clave: string): string {
    return ICONOS_INDICADOR[clave] ?? 'fa-circle';
  }

  async exportar(formato: 'excel' | 'pdf'): Promise<void> {
    const filtros = this.filtros();
    if (!filtros || this.exportando()) return;
    this.exportando.set(formato);
    try {
      if (formato === 'excel') {
        await this.exportador.exportarExcel(filtros, this.alcance());
      } else {
        await this.exportador.exportarPdf(filtros, this.alcance());
      }
    } catch (e) {
      console.error('Error al exportar el dashboard de supervisión:', e);
      Swal.fire({ title: 'Error', text: 'No se pudo generar el archivo. Intente nuevamente.', icon: 'error' });
    } finally {
      this.exportando.set(null);
    }
  }
}
