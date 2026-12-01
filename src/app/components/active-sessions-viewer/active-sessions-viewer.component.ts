import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Observable, Subject, Subscription, of } from 'rxjs';
import { catchError, map, switchMap } from 'rxjs/operators';
import Swal from 'sweetalert2';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import {
  ActiveSession,
  ActiveSessionsResponse,
  ActiveSessionUsuario,
  ActiveSessionCongregacion,
  ContadoresSesiones,
  EstadoSesiones,
  FiltrosSesiones,
  TipoSesion,
} from 'src/app/core/interfaces/active-sessions.interface';
import { SondeoVisible, iniciarSondeoVisible } from 'src/app/core/utils/sondeo-visible';
import { leerSessionIdDelToken } from 'src/app/core/utils/token-sesion';
import { SessionsStatisticsComponent } from '../sessions-statistics/sessions-statistics.component';
import { AvatarUsuarioComponent } from 'src/app/shared/avatar-usuario/avatar-usuario.component';

/** Cada cuánto se actualiza la lista mientras la pestaña del navegador está visible. */
export const INTERVALO_SESIONES_MS = 30 * 1000;

type ResultadoCarga = { respuesta: ActiveSessionsResponse } | { error: unknown };

/**
 * Monitoreo de sesiones: «Activas ahora» y «Cerradas recientemente» (últimas 48 horas).
 *
 * La pestaña, el filtro por tipo y la paginación se resuelven en el servidor. La lista se actualiza cada
 * 30 segundos mientras la pestaña del navegador está visible y al volver a ella.
 *
 * @example
 * <app-active-sessions-viewer></app-active-sessions-viewer>
 */
@Component({
  selector: 'app-active-sessions-viewer',
  standalone: true,
  imports: [CommonModule, SessionsStatisticsComponent, AvatarUsuarioComponent],
  templateUrl: './active-sessions-viewer.component.html',
  styleUrls: ['./active-sessions-viewer.component.scss'],
})
export class ActiveSessionsViewerComponent implements OnInit, OnDestroy {
  private sessionMonitor = inject(SessionMonitorService);

  // Exponer Math para el template
  Math = Math;

  readonly pestanas: { estado: EstadoSesiones; etiqueta: string; descripcion: string; icono: string }[] = [
    {
      estado: 'ACTIVAS',
      etiqueta: 'Activas ahora',
      descripcion: 'Sesiones abiertas en este momento',
      icono: 'fas fa-signal',
    },
    {
      estado: 'CERRADAS',
      etiqueta: 'Cerradas recientemente',
      descripcion: 'Sesiones cerradas en las últimas 48 horas',
      icono: 'fas fa-history',
    },
  ];

  readonly tipos: { valor: TipoSesion | ''; etiqueta: string }[] = [
    { valor: '', etiqueta: 'Todas' },
    { valor: 'NORMAL', etiqueta: 'Normal' },
    { valor: 'QR', etiqueta: 'QR' },
  ];

  /** Pestaña visible: se envía al servidor como `estado`. */
  pestana: EstadoSesiones = 'ACTIVAS';
  /** Filtro por tipo: vacío significa todas. */
  tipo: TipoSesion | '' = '';

  activeSessions: ActiveSession[] = [];
  sortedSessions: ActiveSession[] = [];
  /** Contadores de todo el sistema; null hasta la primera respuesta. */
  contadores: ContadoresSesiones | null = null;
  /** Total de sesiones que cumplen la pestaña y el filtro (base de la paginación). */
  totalFiltrado: number = 0;
  activeNowCount: number = 0; // Sesiones activas ahora
  isLoading: boolean = true;
  hasError: boolean = false;
  /** La última actualización automática falló: se conservan los datos anteriores y se avisa. */
  actualizacionFallida: boolean = false;

  /** Sesión con la que se consulta (leída del token); null si no se conoce. */
  sessionIdPropio: string | null = null;
  /** Sesión que se está cerrando en este momento. */
  cerrandoSessionId: string | null = null;

  // Sorting
  sortColumn: string = '';
  sortAscending: boolean = true;

  // Pagination
  limit: number = 50;
  offset: number = 0;
  currentPage: number = 1;
  totalPages: number = 1;

  private readonly cargas$ = new Subject<void>();
  private cargasSubscription: Subscription | null = null;
  private sondeo: SondeoVisible | null = null;

  ngOnInit(): void {
    this.sessionIdPropio = leerSessionIdDelToken(this.sessionMonitor.token);

    // Una sola petición vigente: la más reciente cancela a la anterior (evita respuestas fuera de orden).
    this.cargasSubscription = this.cargas$
      .pipe(switchMap(() => this.pedirSesiones()))
      .subscribe((resultado) => this.procesarResultado(resultado));

    this.cargar();

    // Actualización automática: en pausa con la pestaña del navegador oculta, y al volver se refresca.
    this.sondeo = iniciarSondeoVisible(() => this.cargar(true), INTERVALO_SESIONES_MS, { inmediato: false });
  }

  ngOnDestroy(): void {
    this.sondeo?.detener();
    this.cargasSubscription?.unsubscribe();
  }

  /** Filtros que se envían al servidor según la pestaña y el tipo elegidos. */
  get filtros(): FiltrosSesiones {
    return { estado: this.pestana, ...(this.tipo ? { tipo: this.tipo } : {}) };
  }

  get emptyMessage(): string {
    return this.pestana === 'ACTIVAS'
      ? 'No hay sesiones activas en este momento.'
      : 'No hay sesiones cerradas en las últimas 48 horas.';
  }

  /**
   * Pide al servidor la página actual. Con `silencioso` (actualización automática) no se muestra el
   * indicador de carga ni se oculta la lista.
   */
  cargar(silencioso: boolean = false): void {
    if (!silencioso) {
      this.isLoading = true;
      this.hasError = false;
    }
    this.cargas$.next();
  }

  private pedirSesiones(): Observable<ResultadoCarga> {
    return this.sessionMonitor.getActiveSessions(this.limit, this.offset, this.filtros).pipe(
      map((respuesta): ResultadoCarga => ({ respuesta })),
      catchError((error): Observable<ResultadoCarga> => of({ error })),
    );
  }

  private procesarResultado(resultado: ResultadoCarga): void {
    const respuesta = 'respuesta' in resultado ? resultado.respuesta : null;
    if (!respuesta?.ok || !Array.isArray(respuesta.sessions)) {
      console.error('Error al cargar las sesiones:', 'error' in resultado ? resultado.error : respuesta);
      // Si ya había datos en pantalla y era una actualización automática, se conservan y se avisa.
      if (this.isLoading || this.contadores === null) {
        this.hasError = true;
      } else {
        this.actualizacionFallida = true;
      }
      this.isLoading = false;
      return;
    }
    this.updateSessionsData(respuesta);
  }

  /**
   * Actualiza los datos de sesiones
   */
  private updateSessionsData(response: ActiveSessionsResponse): void {
    const numero = (valor: unknown): number | undefined =>
      typeof valor === 'number' && Number.isFinite(valor) ? valor : undefined;

    this.contadores = {
      currentlyActiveSessions: numero(response.currentlyActiveSessions) ?? 0,
      activeNormalSessions: numero(response.activeNormalSessions),
      activeQrSessions: numero(response.activeQrSessions),
      inactiveSessions: numero(response.inactiveSessions) ?? 0,
      totalSessions: numero(response.totalSessions) ?? response.sessions.length,
    };
    this.activeNowCount = this.contadores.currentlyActiveSessions;

    // Un servidor antiguo no envía `totalFiltrado`: se usa el total general como respaldo.
    this.totalFiltrado = numero(response.totalFiltrado) ?? this.contadores.totalSessions;
    this.totalPages = Math.max(1, Math.ceil(this.totalFiltrado / this.limit));

    // La página pedida dejó de existir (por ejemplo, se cerraron sesiones): se pide la última.
    if (this.currentPage > this.totalPages) {
      this.irAPagina(this.totalPages, true);
      return;
    }

    this.activeSessions = response.sessions;
    this.sortedSessions = [...response.sessions];
    this.isLoading = false;
    this.hasError = false;
    this.actualizacionFallida = false;

    // Reaplica el ordenamiento si existe
    if (this.sortColumn) {
      this.applySorting();
    }
  }

  // ========== Pestañas y filtros ==========

  /** Contador de una pestaña (de todo el sistema); null si aún no se conoce. */
  conteoPestana(estado: EstadoSesiones): number | null {
    if (!this.contadores) return null;
    return estado === 'ACTIVAS' ? this.contadores.currentlyActiveSessions : this.contadores.inactiveSessions;
  }

  /** Contador de un tipo: el servidor solo lo informa para las sesiones activas. */
  conteoTipo(tipo: TipoSesion | ''): number | null {
    if (!this.contadores || this.pestana !== 'ACTIVAS') return null;
    const conteo =
      tipo === 'NORMAL'
        ? this.contadores.activeNormalSessions
        : tipo === 'QR'
          ? this.contadores.activeQrSessions
          : this.contadores.currentlyActiveSessions;
    return conteo ?? null;
  }

  seleccionarPestana(estado: EstadoSesiones): void {
    if (estado === this.pestana) return;
    this.pestana = estado;
    this.reiniciarLista();
  }

  seleccionarTipo(tipo: TipoSesion | ''): void {
    if (tipo === this.tipo) return;
    this.tipo = tipo;
    this.reiniciarLista();
  }

  /** Al cambiar de pestaña o de filtro se vuelve a la primera página. */
  private reiniciarLista(): void {
    this.activeSessions = [];
    this.sortedSessions = [];
    this.irAPagina(1);
  }

  /** Flechas, Inicio y Fin mueven el foco entre pestañas; Enter o Espacio activan la enfocada. */
  navegarPestanas(evento: KeyboardEvent): void {
    const desplazamiento: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const lista = (evento.currentTarget as HTMLElement)?.querySelectorAll<HTMLElement>('[role="tab"]');
    if (!lista?.length) {
      return;
    }
    const botones = Array.from(lista);
    const actual = Math.max(botones.indexOf(evento.target as HTMLElement), 0);
    let destino: number;
    if (evento.key in desplazamiento) {
      destino = (actual + desplazamiento[evento.key] + botones.length) % botones.length;
    } else if (evento.key === 'Home') {
      destino = 0;
    } else if (evento.key === 'End') {
      destino = botones.length - 1;
    } else {
      return;
    }
    evento.preventDefault();
    botones[destino].focus();
  }

  // ========== Cierre de una sesión ==========

  /** La fila corresponde a la sesión con la que se está consultando. */
  esSesionPropia(session: ActiveSession): boolean {
    return !!this.sessionIdPropio && session?.sessionId === this.sessionIdPropio;
  }

  /** Solo se ofrece cerrar sesiones abiertas, en «Activas ahora», y nunca la propia. */
  puedeCerrar(session: ActiveSession): boolean {
    return this.pestana === 'ACTIVAS' && session?.isCurrentlyActive !== false && !this.esSesionPropia(session);
  }

  /** Nombre para los textos de la acción de cerrar. */
  nombreParaCerrar(session: ActiveSession): string {
    const nombre = this.getNombreEntidad(session);
    return nombre === 'N/A' ? 'esta persona' : nombre;
  }

  async cerrarSesion(session: ActiveSession): Promise<void> {
    if (!this.puedeCerrar(session) || this.cerrandoSessionId) return;

    const confirmacion = await Swal.fire({
      title: 'Cerrar sesión',
      text: `¿Desea cerrar la sesión de ${this.nombreParaCerrar(session)}? La persona tendrá que volver a iniciar sesión.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar la sesión',
      cancelButtonText: 'Cancelar',
    });
    if (!confirmacion.isConfirmed) return;

    this.cerrandoSessionId = session.sessionId;
    this.sessionMonitor.cerrarSesionPorAdministracion(session.sessionId).subscribe({
      next: (respuesta) => {
        this.cerrandoSessionId = null;
        void Swal.fire({
          title: 'Sesión cerrada',
          text: this.textoDelServidor(respuesta?.msg) || 'La sesión se cerró correctamente.',
          icon: 'success',
          timer: 2500,
          showConfirmButton: false,
        });
        this.cargar(true);
      },
      error: (error) => {
        this.cerrandoSessionId = null;
        // El mensaje del servidor se muestra como texto, nunca como HTML.
        void Swal.fire({
          title: 'No se pudo cerrar la sesión',
          text: this.textoDelServidor(error?.error?.msg) || 'No fue posible cerrar la sesión. Inténtelo de nuevo.',
          icon: 'error',
          confirmButtonText: 'Aceptar',
        });
        // La sesión ya no estaba activa: la lista quedó desactualizada.
        if (error?.status === 404) this.cargar(true);
      },
    });
  }

  private textoDelServidor(mensaje: unknown): string {
    return typeof mensaje === 'string' ? mensaje.trim() : '';
  }

  /**
   * Ordena la tabla por columna
   */
  sortTable(column: string): void {
    if (this.sortColumn === column) {
      this.sortAscending = !this.sortAscending;
    } else {
      this.sortColumn = column;
      this.sortAscending = true;
    }
    this.applySorting();
  }

  /**
   * Aplica el ordenamiento
   */
  private applySorting(): void {
    this.sortedSessions = [...this.activeSessions].sort((a, b) => {
      let valueA: any;
      let valueB: any;

      switch (this.sortColumn) {
        case 'usuario':
          valueA = this.getNombreEntidad(a)?.toLowerCase() || '';
          valueB = this.getNombreEntidad(b)?.toLowerCase() || '';
          break;
        case 'congregacion':
          valueA = this.getCongregacionInfo(a)?.toLowerCase() || '';
          valueB = this.getCongregacionInfo(b)?.toLowerCase() || '';
          break;
        case 'ubicacion':
          valueA = `${a.sessionLocation?.ciudad || ''} ${a.sessionLocation?.pais || ''}`.toLowerCase();
          valueB = `${b.sessionLocation?.ciudad || ''} ${b.sessionLocation?.pais || ''}`.toLowerCase();
          break;
        case 'dispositivo':
          valueA = `${a.device?.navegador || ''} ${a.device?.so || ''}`.toLowerCase();
          valueB = `${b.device?.navegador || ''} ${b.device?.so || ''}`.toLowerCase();
          break;
        case 'actividad':
          valueA = new Date(a.timestamps?.lastActivityAt || 0).getTime();
          valueB = new Date(b.timestamps?.lastActivityAt || 0).getTime();
          break;
        default:
          return 0;
      }

      if (valueA < valueB) return this.sortAscending ? -1 : 1;
      if (valueA > valueB) return this.sortAscending ? 1 : -1;
      return 0;
    });
  }

  /**
   * Obtiene el ícono de ordenamiento
   */
  getSortIcon(column: string): string {
    if (this.sortColumn !== column) {
      return 'fas fa-sort';
    }
    return this.sortAscending ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }

  /**
   * Obtiene el icono según el tipo de dispositivo
   */
  getDeviceIcon(tipoDispositivo: string): string {
    switch (tipoDispositivo) {
      case 'desktop':
        return 'fa-desktop';
      case 'mobile':
        return 'fa-mobile-alt';
      case 'tablet':
        return 'fa-tablet-alt';
      default:
        return 'fa-laptop';
    }
  }

  /**
   * Formatea la fecha de actividad para mostrarla de forma amigable
   */
  getTimeAgo(timestamp: string): string {
    if (!timestamp) return 'Sin actividad';

    const time = new Date(timestamp).getTime();
    if (isNaN(time)) return 'Sin actividad';

    const now = new Date().getTime();
    const diff = now - time;

    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);

    if (minutes < 1) return 'Ahora mismo';
    if (minutes < 60) return `Hace ${minutes} min`;
    if (hours < 24) return `Hace ${hours} h`;
    return 'Hace más de 1 día';
  }

  /**
   * Obtiene el color del badge según el tiempo de actividad
   */
  getActivityBadgeClass(timestamp: string): string {
    if (!timestamp) return 'badge-secondary';

    const time = new Date(timestamp).getTime();
    if (isNaN(time)) return 'badge-secondary';

    const now = new Date().getTime();
    const diff = now - time;
    const minutes = Math.floor(diff / 60000);

    if (minutes < 5) return 'badge-success'; // Verde - muy reciente
    if (minutes < 15) return 'badge-info'; // Azul - reciente
    if (minutes < 30) return 'badge-warning'; // Amarillo - hace rato
    return 'badge-secondary'; // Gris - inactivo
  }

  /**
   * Obtiene la clase de estado según la actividad
   */
  getStatusClass(timestamp: string): string {
    if (!timestamp) return 'status-inactive';

    const time = new Date(timestamp).getTime();
    if (isNaN(time)) return 'status-inactive';

    const now = new Date().getTime();
    const diff = now - time;
    const minutes = Math.floor(diff / 60000);

    if (minutes < 5) return 'status-active';
    if (minutes < 15) return 'status-idle';
    return 'status-inactive';
  }

  /**
   * Determina si la entidad es un usuario (type guard)
   */
  isUsuario(session: ActiveSession): session is ActiveSession & { entidad: ActiveSessionUsuario } {
    return session?.entidad?.tipo === 'usuario';
  }

  /** Id del usuario cuando la sesión es de una persona (para mostrar su fotografía); undefined si es congregación. */
  getUsuarioId(session: ActiveSession): number | undefined {
    return this.isUsuario(session) ? session.entidad.id : undefined;
  }

  /**
   * Determina si la entidad es una congregación (type guard)
   */
  isCongregacion(session: ActiveSession): session is ActiveSession & { entidad: ActiveSessionCongregacion } {
    return session?.entidad?.tipo === 'congregacion';
  }

  /**
   * Obtiene el nombre de la entidad (usuario o congregación)
   */
  getNombreEntidad(session: ActiveSession): string {
    if (!session?.entidad) return 'N/A';
    if (this.isUsuario(session)) {
      return session.entidad.nombreCompleto || 'N/A';
    }
    if (this.isCongregacion(session)) {
      return session.entidad.nombre || 'N/A';
    }
    return 'N/A';
  }

  /**
   * Obtiene el email de la entidad
   */
  getEmailEntidad(session: ActiveSession): string {
    return session?.entidad?.email || 'N/A';
  }

  /**
   * Obtiene información de congregación para mostrar
   */
  getCongregacionInfo(session: ActiveSession): string {
    if (!session?.entidad) return 'N/A';
    if (this.isUsuario(session)) {
      const cong = session.entidad.congregacion;
      if (!cong) return 'N/A';
      return `${cong.pais} ${cong.nombre} ${cong.campo}`;
    }
    if (this.isCongregacion(session)) {
      return session.entidad.pais || 'N/A';
    }
    return 'N/A';
  }

  /**
   * Obtiene el icono según el tipo de entidad
   */
  getEntidadIcon(session: ActiveSession): string {
    if (!session?.entidad) return 'fa-question';
    return this.isUsuario(session) ? 'fa-user' : 'fa-home';
  }

  /**
   * Obtiene información de congregación para usuarios
   */
  getCongregacionUsuario(session: ActiveSession): any {
    if (!session?.entidad) return null;
    if (this.isUsuario(session)) {
      return session.entidad.congregacion || null;
    }
    return null;
  }

  /**
   * Obtiene el país de la congregación (cuando la entidad es congregación)
   */
  getPaisCongregacion(session: ActiveSession): string {
    if (!session?.entidad) return 'N/A';
    if (this.isCongregacion(session)) {
      return session.entidad.pais || 'N/A';
    }
    return 'N/A';
  }

  /**
   * Navega a la página anterior
   */
  previousPage(): void {
    this.goToPage(this.currentPage - 1);
  }

  /**
   * Navega a la página siguiente
   */
  nextPage(): void {
    this.goToPage(this.currentPage + 1);
  }

  /**
   * Navega a una página específica
   */
  goToPage(page: number): void {
    if (page >= 1 && page <= this.totalPages && page !== this.currentPage) {
      this.irAPagina(page);
    }
  }

  /** Pide al servidor la página indicada (`offset` = sesiones que se saltan). */
  private irAPagina(page: number, silencioso: boolean = false): void {
    this.currentPage = page;
    this.offset = (page - 1) * this.limit;
    this.cargar(silencioso);
  }

  /**
   * Cambia el límite de elementos por página
   */
  changeLimit(newLimit: number): void {
    this.limit = newLimit;
    this.irAPagina(1);
  }

  /**
   * Genera un array de números de página para mostrar
   */
  getPageNumbers(): number[] {
    const maxPages = 5;
    const pages: number[] = [];

    let startPage = Math.max(1, this.currentPage - Math.floor(maxPages / 2));
    let endPage = Math.min(this.totalPages, startPage + maxPages - 1);

    if (endPage - startPage < maxPages - 1) {
      startPage = Math.max(1, endPage - maxPages + 1);
    }

    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }

    return pages;
  }
}
