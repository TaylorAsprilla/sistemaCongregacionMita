import { DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription, debounceTime } from 'rxjs';
import {
  ClaveObservacionAtencion,
  ClaveObservacionFavorable,
  ConsultaEstadoCongregaciones,
  ETIQUETAS_ESTADO_ENTREGA,
  ETIQUETAS_OBSERVACION_ATENCION,
  ETIQUETAS_OBSERVACION_FAVORABLE,
  ETIQUETAS_TIPO_UNIDAD,
  EstadoCongregacionFila,
  EstadoCongregaciones,
  EstadoEntrega,
  FiltroEstadoCongregaciones,
  FiltrosDashboard,
  SoloEstadoCongregaciones,
  UnidadRef,
  etiquetaObservacion,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionService } from 'src/app/services/dashboard-supervision/dashboard-supervision.service';
import { AvatarUsuarioComponent } from 'src/app/shared/avatar-usuario/avatar-usuario.component';

const ICONOS_OBSERVACION: Record<ClaveObservacionAtencion | ClaveObservacionFavorable, string> = {
  INFORME_PENDIENTE: 'fa-clock',
  CERRADO_AUTOMATICAMENTE: 'fa-lock',
  SECCIONES_SIN_REGISTROS: 'fa-list-check',
  DISMINUCION: 'fa-arrow-down',
  TENDENCIA_DISMINUCION: 'fa-arrow-trend-down',
  ASUNTO_RECURRENTE: 'fa-rotate',
  ENTREGA_A_TIEMPO: 'fa-circle-check',
  SECCIONES_COMPLETAS: 'fa-clipboard-check',
  METAS_CUMPLIDAS: 'fa-bullseye',
  ASUNTOS_RESUELTOS: 'fa-check-double',
  INCREMENTO: 'fa-arrow-up',
  TENDENCIA_CRECIMIENTO: 'fa-arrow-trend-up',
};

/** Solicitud de filtro desde el resumen por país; `consecutivo` permite repetir el mismo filtro. */
export type SolicitudEstadoCongregaciones = FiltroEstadoCongregaciones & { consecutivo: number };

/**
 * Estado de las congregaciones: hechos favorables y puntos de atención de cada congregación comparada
 * consigo misma. No hay calificaciones ni clasificaciones; el orden lo define el servidor.
 */
@Component({
  selector: 'app-estado-congregaciones',
  standalone: true,
  imports: [DecimalPipe, FormsModule, AvatarUsuarioComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './estado-congregaciones.component.html',
  styleUrls: ['./estado-congregaciones.component.scss'],
})
export class EstadoCongregacionesComponent {
  private servicio = inject(DashboardSupervisionService);
  private destroyRef = inject(DestroyRef);

  filtros = input.required<FiltrosDashboard>();
  solicitud = input<SolicitudEstadoCongregaciones | null>(null);
  verUnidad = output<UnidadRef>();
  /** El backend no tiene el endpoint (404): el dashboard oculta la sección. */
  noDisponible = output<void>();

  readonly etiquetasEstado = ETIQUETAS_ESTADO_ENTREGA;
  readonly etiquetasTipoUnidad = ETIQUETAS_TIPO_UNIDAD;
  readonly opcionesSolo: { valor: SoloEstadoCongregaciones; etiqueta: string }[] = [
    { valor: 'TODAS', etiqueta: 'Todas' },
    { valor: 'ATENCION', etiqueta: 'Con puntos de atención' },
    { valor: 'FAVORABLE', etiqueta: 'Con aspectos favorables' },
  ];
  readonly tiposAtencion = Object.entries(ETIQUETAS_OBSERVACION_ATENCION).map(([valor, etiqueta]) => ({
    valor,
    etiqueta,
  }));
  readonly tiposFavorables = Object.entries(ETIQUETAS_OBSERVACION_FAVORABLE).map(([valor, etiqueta]) => ({
    valor,
    etiqueta,
  }));
  readonly opcionesPorPagina = [10, 25, 50];

  textoBusqueda = signal('');
  busqueda = signal('');
  solo = signal<SoloEstadoCongregaciones>('TODAS');
  tipo = signal('');
  /** País elegido desde el resumen por país (sustituye al de los filtros generales). */
  pais = signal<{ id: number; nombre: string | null } | null>(null);
  pagina = signal(1);
  porPagina = signal(10);

  cargando = signal(false);
  error = signal<string | null>(null);
  disponible = signal(true);
  datos = signal<EstadoCongregaciones | null>(null);

  readonly totalPaginas = computed(() => {
    const d = this.datos();
    if (!d) return 1;
    return Math.max(1, Math.ceil((d.total ?? 0) / (d.porPagina || this.porPagina())));
  });

  /** Etiqueta del tipo de observación elegido (también para claves que llegan desde el resumen). */
  readonly etiquetaTipo = computed(() => (this.tipo() ? etiquetaObservacion(this.tipo()) : ''));
  readonly tipoDesconocido = computed(
    () =>
      !!this.tipo() &&
      !this.tiposAtencion.some((t) => t.valor === this.tipo()) &&
      !this.tiposFavorables.some((t) => t.valor === this.tipo()),
  );
  readonly hayFiltrosPropios = computed(
    () => !!this.busqueda() || this.solo() !== 'TODAS' || !!this.tipo() || !!this.pais(),
  );

  private busquedaEntrada = new Subject<string>();
  private suscripcion?: Subscription;

  constructor() {
    effect(() => {
      const s = this.solicitud();
      if (!s) return;
      untracked(() => {
        this.pais.set(s.pais_id !== null && s.pais_id !== undefined ? { id: s.pais_id, nombre: s.pais } : null);
        this.solo.set(s.solo ?? 'TODAS');
        this.tipo.set(s.tipo ?? '');
        this.textoBusqueda.set('');
        this.busqueda.set('');
        this.pagina.set(1);
      });
    });

    this.busquedaEntrada.pipe(debounceTime(350), takeUntilDestroyed()).subscribe((texto) => {
      const limpio = texto.trim();
      if (limpio === this.busqueda()) return;
      this.pagina.set(1);
      this.busqueda.set(limpio);
    });

    let filtrosPrevios: FiltrosDashboard | null = null;
    effect(() => {
      const filtros = this.filtros();
      if (filtrosPrevios !== null && filtrosPrevios !== filtros) {
        // Los filtros generales cambiaron: vuelve a la página 1 y descarta el país elegido en el resumen.
        untracked(() => {
          this.pagina.set(1);
          this.pais.set(null);
        });
      }
      filtrosPrevios = filtros;
      const consulta: ConsultaEstadoCongregaciones = {
        busqueda: this.busqueda(),
        solo: this.solo(),
        tipo: this.tipo(),
        pagina: this.pagina(),
        porPagina: this.porPagina(),
        pais_id: this.pais()?.id ?? null,
      };
      untracked(() => this.cargar(filtros, consulta));
    });
  }

  private cargar(filtros: FiltrosDashboard, consulta: ConsultaEstadoCongregaciones): void {
    if (!this.disponible()) return;
    this.suscripcion?.unsubscribe();
    this.cargando.set(true);
    this.error.set(null);
    this.suscripcion = this.servicio
      .getEstadoCongregaciones(filtros, consulta)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (r) => {
          this.datos.set(r);
          this.cargando.set(false);
        },
        error: (e) => {
          this.cargando.set(false);
          if (e?.status === 404) {
            this.disponible.set(false);
            this.noDisponible.emit();
            return;
          }
          this.error.set(e?.error?.msg ?? 'No fue posible cargar el estado de las congregaciones.');
        },
      });
  }

  reintentar(): void {
    this.cargar(this.filtros(), {
      busqueda: this.busqueda(),
      solo: this.solo(),
      tipo: this.tipo(),
      pagina: this.pagina(),
      porPagina: this.porPagina(),
      pais_id: this.pais()?.id ?? null,
    });
  }

  buscar(texto: string): void {
    this.textoBusqueda.set(texto);
    this.busquedaEntrada.next(texto);
  }

  cambiarSolo(valor: SoloEstadoCongregaciones): void {
    if (this.solo() === valor) return;
    this.pagina.set(1);
    this.solo.set(valor);
  }

  cambiarTipo(valor: string): void {
    this.pagina.set(1);
    this.tipo.set(valor ?? '');
  }

  cambiarPorPagina(valor: number): void {
    this.pagina.set(1);
    this.porPagina.set(Number(valor) || 10);
  }

  quitarPais(): void {
    this.pagina.set(1);
    this.pais.set(null);
  }

  limpiarFiltros(): void {
    this.textoBusqueda.set('');
    this.busqueda.set('');
    this.solo.set('TODAS');
    this.tipo.set('');
    this.pais.set(null);
    this.pagina.set(1);
  }

  irAPagina(pagina: number): void {
    if (pagina >= 1 && pagina <= this.totalPaginas() && pagina !== this.pagina()) this.pagina.set(pagina);
  }

  etiqueta(clave: string): string {
    return etiquetaObservacion(clave);
  }

  icono(clave: string): string {
    return ICONOS_OBSERVACION[clave as keyof typeof ICONOS_OBSERVACION] ?? 'fa-circle-info';
  }

  ubicacion(f: EstadoCongregacionFila): string {
    const u = f.unidad;
    return [u.tipo === 'CAMPO' ? u.congregacion : null, u.tipo !== 'PAIS' ? u.pais : null].filter(Boolean).join(' · ');
  }

  claseEstado(estado: EstadoEntrega | null): string {
    switch (estado) {
      case 'ENTREGADO':
        return 'estado-entregado';
      case 'EN_ELABORACION':
        return 'estado-elaboracion';
      case 'PENDIENTE':
        return 'estado-pendiente';
      default:
        return 'estado-neutro';
    }
  }

  iconoEstado(estado: EstadoEntrega | null): string {
    switch (estado) {
      case 'ENTREGADO':
        return 'fa-check';
      case 'EN_ELABORACION':
        return 'fa-pencil';
      case 'PENDIENTE':
        return 'fa-clock';
      default:
        return 'fa-user-xmark';
    }
  }

  /** Abre el detalle de unidad existente; completa los campos que este endpoint no envía. */
  verDetalle(f: EstadoCongregacionFila): void {
    const u = f.unidad;
    this.verUnidad.emit({
      tipo: u.tipo,
      id: u.id,
      nombre: u.nombre,
      pais_id: u.pais_id ?? null,
      pais: u.pais ?? null,
      congregacion_id: u.congregacion_id ?? null,
      congregacion: u.congregacion ?? null,
    });
  }
}
