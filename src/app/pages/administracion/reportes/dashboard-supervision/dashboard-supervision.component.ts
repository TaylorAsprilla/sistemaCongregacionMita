import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, signal, untracked, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { Subscription, forkJoin } from 'rxjs';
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
    if (f.pais_id) return `Congregación País: ${nombre(d.paises, f.pais_id)}`;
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
          const anio = Number(this.route.snapshot.queryParamMap.get('anio'));
          const trimestre = Number(this.route.snapshot.queryParamMap.get('trimestre'));
          this.filtros.set({
            anio: d.anios.includes(anio) ? anio : d.periodoActivo.anio,
            trimestre: d.trimestres.some((t) => t.valor === trimestre) ? trimestre : d.periodoActivo.trimestre,
            pais_id: this.supervisionPais && d.paises.length === 1 ? d.paises[0].id :
              d.paises.find((p) => p.id === Number(this.route.snapshot.queryParamMap.get('pais_id')))?.id ?? null,
            congregacion_id: this.supervisionObrero ? d.congregaciones[0]?.id ?? null :
              d.congregaciones.find((c) => c.id === Number(this.route.snapshot.queryParamMap.get('congregacion_id')))?.id ?? null,
            campo_id:
              this.supervisionObrero && d.congregaciones.length === 0
                ? d.campos[0]?.id ?? null
                : d.campos.find((c) => c.id === Number(this.route.snapshot.queryParamMap.get('campo_id')))?.id ?? null,
            comparacion: 'TRIMESTRE_ANTERIOR',
          });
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

  aplicarFiltros(filtros: FiltrosDashboard): void {
    this.filtros.set({ ...filtros });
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
