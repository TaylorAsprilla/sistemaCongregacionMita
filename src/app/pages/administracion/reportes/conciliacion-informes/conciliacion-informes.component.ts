import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Observable, forkJoin } from 'rxjs';
import Swal from 'sweetalert2';
import {
  AsignacionConciliacion,
  ErrorConciliacion,
  EstadoConciliacion,
  InformeConciliacion,
  MotivoSugerenciaConciliacion,
  ResumenConciliacion,
  SugerenciaConciliacion,
  TipoUnidadConciliacion,
} from 'src/app/core/interfaces/conciliacion-informes.interface';
import { CampoModel } from 'src/app/core/models/campo.model';
import { CongregacionPaisModel } from 'src/app/core/models/congregacion-pais.model';
import { CongregacionModel } from 'src/app/core/models/congregacion.model';
import { escaparHtml } from 'src/app/core/utils/escapar-html';
import { obtenerPeriodoInformeDesdeFecha } from 'src/app/core/utils/periodo-informe';
import { CampoService } from 'src/app/services/campo/campo.service';
import { ConciliacionInformesService } from 'src/app/services/conciliacion-informes/conciliacion-informes.service';
import { CongregacionService } from 'src/app/services/congregacion/congregacion.service';
import { PaisService } from 'src/app/services/pais/pais.service';

export const POR_PAGINA_CONCILIACION = 20;

interface PestanaConciliacion {
  estado: EstadoConciliacion;
  etiqueta: string;
  icono: string;
}

/** Unidad elegida a mano en «Elegir otra congregación». */
interface SeleccionManual {
  tipo: TipoUnidadConciliacion;
  paisId: number | null;
  congregacionId: number | null;
  campoId: number | null;
}

const MOTIVOS: Record<MotivoSugerenciaConciliacion, string> = {
  RESPONSABLE_AL_CIERRE: 'Era responsable al cerrar el informe',
  NOMBRE_GUARDADO: 'Coincide con el nombre guardado',
  RESPONSABLE_ACTUAL: 'El autor es responsable actualmente',
};

const TIPOS_UNIDAD: Record<TipoUnidadConciliacion, string> = {
  CONGREGACION: 'Congregación Ciudad',
  CAMPO: 'Campo',
  PAIS: 'País',
};

/**
 * Conciliación de informes trimestrales antiguos sin congregación identificada. El administrador asigna
 * cada informe a su unidad, lo marca como no atribuible o lo devuelve a «por conciliar». Mientras queden
 * pendientes, el Dashboard de Supervisión no compara periodos.
 */
@Component({
  selector: 'app-conciliacion-informes',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './conciliacion-informes.component.html',
  styleUrls: ['./conciliacion-informes.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConciliacionInformesComponent implements OnInit {
  private conciliacionService = inject(ConciliacionInformesService);
  private paisService = inject(PaisService);
  private congregacionService = inject(CongregacionService);
  private campoService = inject(CampoService);
  private destroyRef = inject(DestroyRef);

  readonly pestanas: PestanaConciliacion[] = [
    { estado: 'PENDIENTE', etiqueta: 'Por conciliar', icono: 'fa fa-list-check' },
    { estado: 'NO_ATRIBUIBLE', etiqueta: 'No atribuibles', icono: 'fa fa-ban' },
  ];
  readonly tiposUnidad: { valor: TipoUnidadConciliacion; etiqueta: string }[] = [
    { valor: 'CONGREGACION', etiqueta: TIPOS_UNIDAD.CONGREGACION },
    { valor: 'CAMPO', etiqueta: TIPOS_UNIDAD.CAMPO },
    { valor: 'PAIS', etiqueta: TIPOS_UNIDAD.PAIS },
  ];
  readonly porPagina = POR_PAGINA_CONCILIACION;

  readonly estado = signal<EstadoConciliacion>('PENDIENTE');
  readonly pagina = signal(1);
  readonly total = signal(0);
  readonly resumen = signal<ResumenConciliacion | null>(null);
  readonly informes = signal<InformeConciliacion[]>([]);
  readonly cargando = signal(false);
  readonly errorCarga = signal<string | null>(null);
  /** Informe con una acción en curso (deshabilita sus botones). */
  readonly procesandoId = signal<number | null>(null);

  /** Informe con el selector manual abierto (uno a la vez). */
  readonly seleccionAbiertaId = signal<number | null>(null);
  readonly seleccion = signal<SeleccionManual>(this.seleccionInicial());
  readonly paises = signal<CongregacionPaisModel[]>([]);
  readonly congregaciones = signal<CongregacionModel[]>([]);
  readonly campos = signal<CampoModel[]>([]);
  readonly catalogosCargados = signal(false);
  readonly errorCatalogos = signal(false);

  readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.total() / this.porPagina)));
  readonly congregacionesDelPais = computed(() => {
    const paisId = this.seleccion().paisId;
    return paisId === null ? [] : this.congregaciones().filter((c) => c.pais_id === paisId);
  });
  readonly camposDeLaCongregacion = computed(() => {
    const congregacionId = this.seleccion().congregacionId;
    return congregacionId === null ? [] : this.campos().filter((c) => c.congregacion_id === congregacionId);
  });
  /** Unidad completa elegida a mano, o null si faltan selectores. */
  readonly unidadManual = computed<{ asignacion: AsignacionConciliacion; nombre: string; pais: string } | null>(() => {
    const { tipo, paisId, congregacionId, campoId } = this.seleccion();
    const pais = this.paises().find((p) => p.id === paisId);
    if (!pais) return null;
    if (tipo === 'PAIS') {
      return { asignacion: { tipo, congregacion_id: pais.id }, nombre: pais.pais, pais: pais.pais };
    }
    const congregacion = this.congregacionesDelPais().find((c) => c.id === congregacionId);
    if (!congregacion) return null;
    if (tipo === 'CONGREGACION') {
      return {
        asignacion: { tipo, congregacion_id: congregacion.id },
        nombre: congregacion.congregacion,
        pais: pais.pais,
      };
    }
    const campo = this.camposDeLaCongregacion().find((c) => c.id === campoId);
    if (!campo) return null;
    return { asignacion: { tipo, congregacion_id: campo.id }, nombre: campo.campo, pais: pais.pais };
  });

  ngOnInit(): void {
    this.cargar();
  }

  // ---------- Carga y navegación ----------

  cargar(): void {
    this.cargando.set(true);
    this.errorCarga.set(null);
    this.conciliacionService
      .listar(this.estado(), this.pagina(), this.porPagina)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          const informes = respuesta?.informes ?? [];
          const total = Number(respuesta?.total) || 0;
          // Si una acción vació la última página, se vuelve a la anterior.
          if (informes.length === 0 && this.pagina() > 1 && total > 0) {
            this.pagina.set(Math.max(1, Math.ceil(total / this.porPagina)));
            this.cargar();
            return;
          }
          this.informes.set(informes);
          this.total.set(total);
          this.resumen.set(respuesta?.resumen ?? null);
          this.cargando.set(false);
        },
        error: (error: HttpErrorResponse) => {
          this.informes.set([]);
          this.total.set(0);
          this.errorCarga.set(this.mensajeError(error, 'No se pudieron cargar los informes.'));
          this.cargando.set(false);
        },
      });
  }

  seleccionarEstado(estado: EstadoConciliacion): void {
    if (this.estado() === estado) return;
    this.estado.set(estado);
    this.pagina.set(1);
    this.cerrarSeleccion();
    this.cargar();
  }

  irAPagina(pagina: number): void {
    if (pagina < 1 || pagina > this.totalPaginas() || pagina === this.pagina()) return;
    this.pagina.set(pagina);
    this.cerrarSeleccion();
    this.cargar();
  }

  /** Flechas, Inicio y Fin mueven el foco entre pestañas (patrón WAI-ARIA, como en el censo). */
  navegarPestanas(evento: KeyboardEvent): void {
    const desplazamiento: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const lista = (evento.currentTarget as HTMLElement)?.querySelectorAll<HTMLElement>('[role="tab"]');
    if (!lista?.length) return;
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

  conteoPestana(estado: EstadoConciliacion): number | null {
    const resumen = this.resumen();
    if (!resumen) return null;
    return estado === 'PENDIENTE' ? resumen.pendientes : resumen.noAtribuibles;
  }

  // ---------- Presentación ----------

  periodoTexto(periodo: string | null | undefined): string {
    const datos = periodo ? obtenerPeriodoInformeDesdeFecha(periodo) : null;
    return datos ? `T${datos.trimestre} · ${datos.anio}` : 'Sin periodo';
  }

  fechaTexto(fecha: string | null | undefined): string {
    if (!fecha) return 'Sin fecha';
    const valor = new Date(fecha);
    if (Number.isNaN(valor.getTime())) return 'Sin fecha';
    return new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' }).format(valor);
  }

  motivoTexto(motivo: MotivoSugerenciaConciliacion): string {
    return MOTIVOS[motivo] ?? 'Sugerencia del sistema';
  }

  tipoTexto(tipo: TipoUnidadConciliacion): string {
    return TIPOS_UNIDAD[tipo] ?? tipo;
  }

  tieneNombresGuardados(informe: InformeConciliacion): boolean {
    const nombres = informe.nombresGuardados;
    return !!nombres && !!(nombres.unidad || nombres.pais || nombres.congregacion || nombres.campo);
  }

  /** Descripción del informe para las confirmaciones (texto plano: se escapa al interpolar en HTML). */
  private descripcionInforme(informe: InformeConciliacion): string {
    const autor = informe.autor?.nombre ? ` · ${informe.autor.nombre}` : '';
    return `Informe #${informe.id} · ${this.periodoTexto(informe.periodo)}${autor}`;
  }

  // ---------- Elegir otra unidad ----------

  alternarSeleccion(informe: InformeConciliacion): void {
    if (this.seleccionAbiertaId() === informe.id) {
      this.cerrarSeleccion();
      return;
    }
    this.seleccion.set(this.seleccionInicial());
    this.seleccionAbiertaId.set(informe.id);
    this.cargarCatalogos();
  }

  cerrarSeleccion(): void {
    this.seleccionAbiertaId.set(null);
    this.seleccion.set(this.seleccionInicial());
  }

  cambiarTipo(tipo: TipoUnidadConciliacion): void {
    this.seleccion.update((s) => ({
      ...s,
      tipo,
      campoId: null,
      congregacionId: tipo === 'PAIS' ? null : s.congregacionId,
    }));
  }

  cambiarPais(paisId: number | string | null): void {
    this.seleccion.update((s) => ({ ...s, paisId: this.numeroONulo(paisId), congregacionId: null, campoId: null }));
  }

  cambiarCongregacion(congregacionId: number | string | null): void {
    this.seleccion.update((s) => ({ ...s, congregacionId: this.numeroONulo(congregacionId), campoId: null }));
  }

  cambiarCampo(campoId: number | string | null): void {
    this.seleccion.update((s) => ({ ...s, campoId: this.numeroONulo(campoId) }));
  }

  private cargarCatalogos(): void {
    if (this.catalogosCargados()) return;
    this.errorCatalogos.set(false);
    forkJoin({
      paises: this.paisService.getPaises(),
      congregaciones: this.congregacionService.getCongregaciones(),
      campos: this.campoService.getCampos(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ paises, congregaciones, campos }) => {
          const porNombre = (a: string, b: string) => (a || '').localeCompare(b || '', 'es');
          this.paises.set([...(paises ?? [])].sort((a, b) => porNombre(a.pais, b.pais)));
          this.congregaciones.set(
            [...(congregaciones ?? [])].sort((a, b) => porNombre(a.congregacion, b.congregacion)),
          );
          this.campos.set([...(campos ?? [])].sort((a, b) => porNombre(a.campo, b.campo)));
          this.catalogosCargados.set(true);
        },
        error: () => this.errorCatalogos.set(true),
      });
  }

  // ---------- Acciones ----------

  asignarSugerencia(informe: InformeConciliacion, sugerencia: SugerenciaConciliacion): void {
    if (sugerencia.ocupada) return;
    this.confirmarAsignacion(
      informe,
      { tipo: sugerencia.tipo, congregacion_id: sugerencia.id },
      sugerencia.nombre,
      sugerencia.pais,
    );
  }

  asignarManual(informe: InformeConciliacion): void {
    const unidad = this.unidadManual();
    if (!unidad) return;
    this.confirmarAsignacion(informe, unidad.asignacion, unidad.nombre, unidad.pais);
  }

  marcarNoAtribuible(informe: InformeConciliacion): void {
    this.ejecutarConConfirmacion(
      informe,
      {
        title: '¿Marcar como no atribuible?',
        html:
          `<p><strong>${escaparHtml(this.descripcionInforme(informe))}</strong></p>` +
          '<p>El informe no se borra, pero no se sumará a ninguna congregación. Podrá devolverlo a «Por conciliar» ' +
          'desde la pestaña «No atribuibles».</p>',
        confirmButtonText: 'Sí, marcar no atribuible',
      },
      () => this.conciliacionService.marcarNoAtribuible(informe.id),
      'Informe marcado como no atribuible.',
    );
  }

  devolverAPendiente(informe: InformeConciliacion): void {
    this.ejecutarConConfirmacion(
      informe,
      {
        title: '¿Devolver a por conciliar?',
        html:
          `<p><strong>${escaparHtml(this.descripcionInforme(informe))}</strong></p>` +
          '<p>El informe volverá a la lista de informes por conciliar.</p>',
        confirmButtonText: 'Sí, devolver',
      },
      () => this.conciliacionService.devolverAPendiente(informe.id),
      'Informe devuelto a por conciliar.',
    );
  }

  private confirmarAsignacion(
    informe: InformeConciliacion,
    asignacion: AsignacionConciliacion,
    nombreUnidad: string,
    pais: string | null,
  ): void {
    const unidad = `${nombreUnidad}${pais && pais !== nombreUnidad ? ` (${pais})` : ''}`;
    this.ejecutarConConfirmacion(
      informe,
      {
        title: '¿Asignar el informe?',
        html:
          `<p><strong>${escaparHtml(this.descripcionInforme(informe))}</strong></p>` +
          `<p>Se asignará a <strong>${escaparHtml(this.tipoTexto(asignacion.tipo))}: ${escaparHtml(unidad)}</strong>.</p>` +
          '<p>Solo cambia la unidad a la que pertenece el informe, no su contenido. El cambio queda registrado.</p>',
        confirmButtonText: 'Sí, asignar',
      },
      () => this.conciliacionService.asignar(informe.id, asignacion),
      'Informe asignado correctamente.',
    );
  }

  private ejecutarConConfirmacion(
    informe: InformeConciliacion,
    dialogo: { title: string; html: string; confirmButtonText: string },
    accion: () => Observable<unknown>,
    mensajeExito: string,
  ): void {
    if (this.procesandoId() !== null) return;
    Swal.fire({
      icon: 'question',
      title: dialogo.title,
      html: dialogo.html,
      showCancelButton: true,
      confirmButtonText: dialogo.confirmButtonText,
      cancelButtonText: 'Cancelar',
      focusCancel: true,
    }).then((resultado) => {
      if (!resultado?.isConfirmed) return;
      this.procesandoId.set(informe.id);
      accion()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe({
          next: () => {
            this.procesandoId.set(null);
            this.cerrarSeleccion();
            Swal.fire({ icon: 'success', title: mensajeExito, timer: 2000, showConfirmButton: false });
            this.cargar();
          },
          error: (error: HttpErrorResponse) => {
            this.procesandoId.set(null);
            const cuerpo = error?.error as ErrorConciliacion | null;
            const duplicado = error?.status === 409 || cuerpo?.code === 'INFORME_DUPLICADO';
            // El mensaje del servidor se muestra como texto, nunca como HTML.
            Swal.fire({
              icon: duplicado ? 'warning' : 'error',
              title: duplicado ? 'La unidad ya tiene un informe en este periodo' : 'No se pudo completar la acción',
              text: this.mensajeError(error, 'Inténtelo de nuevo más tarde.'),
            });
            if (duplicado) this.cargar();
          },
        });
    });
  }

  // ---------- Utilidades ----------

  private mensajeError(error: HttpErrorResponse, porDefecto: string): string {
    const cuerpo = error?.error as ErrorConciliacion | null;
    const msg = cuerpo && typeof cuerpo === 'object' ? cuerpo.msg : null;
    return typeof msg === 'string' && msg.trim() ? msg : porDefecto;
  }

  private numeroONulo(valor: number | string | null): number | null {
    if (valor === null || valor === undefined || valor === '') return null;
    const numero = Number(valor);
    return Number.isFinite(numero) ? numero : null;
  }

  private seleccionInicial(): SeleccionManual {
    return { tipo: 'CONGREGACION', paisId: null, congregacionId: null, campoId: null };
  }
}
