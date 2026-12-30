import { CONGREGACION_ID } from './../../core/enums/congregacionPais.enum';
import {
  Component,
  EventEmitter,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Output,
  SimpleChanges,
  inject,
} from '@angular/core';
import { Observable, Subscription } from 'rxjs';
import {
  EstadoCenso,
  ResumenCenso,
  UsuarioInterface,
  UsuariosPorCongregacionInterface,
} from 'src/app/core/interfaces/usuario.interface';
import { CampoModel } from 'src/app/core/models/campo.model';
import { CongregacionPaisModel } from 'src/app/core/models/congregacion-pais.model';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { TIPO_DOCUMENTO_ID } from 'src/app/core/models/tipo-documento.model';
import Swal from 'sweetalert2';
import { MinisterioModel } from 'src/app/core/models/ministerio.model';
import { VoluntariadoModel } from 'src/app/core/models/voluntariado.model';
import { CongregacionModel } from 'src/app/core/models/congregacion.model';
import { CongregacionService } from 'src/app/services/congregacion/congregacion.service';
import { PaisService } from 'src/app/services/pais/pais.service';
import { CampoService } from 'src/app/services/campo/campo.service';
import { BreakpointObserver, BreakpointState, Breakpoints } from '@angular/cdk/layout';
import { DecimalPipe, NgClass } from '@angular/common';
import { NumeroMitaPipe } from 'src/app/pipes/numeroMita/numero-mita.pipe';
import { formatearNumeroMita } from 'src/app/core/utils/numero-mita';
import { FormsModule } from '@angular/forms';
import { NgxPaginationModule } from 'ngx-pagination';
import { TelegramPipe } from '../../pipes/telegram/telegram.pipe';
import { WhatsappPipe } from '../../pipes/whatsapp/whatsapp.pipe';
import { CalcularEdadPipe } from '../../pipes/calcularEdad/calcular-edad.pipe';
import { ExportarExcelService } from 'src/app/services/exportar-excel/exportar-excel.service';
import { configuracion } from 'src/environments/config/configuration';
import { obtenerBanderaPais, obtenerCodigoIsoPais } from 'src/app/core/utils/banderas-paises.utils';
import { environment } from 'src/environments/environment';
import { AvatarUsuarioComponent } from 'src/app/shared/avatar-usuario/avatar-usuario.component';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { esFotoGestionada, iniciales } from 'src/app/core/utils/foto-perfil';
import { escaparHtml, quitarEtiquetasHtml } from 'src/app/core/utils/escapar-html';
import { ESTADO_CENSO, SIN_REGISTRO_FECHA } from 'src/app/core/utils/censo';

@Component({
  selector: 'app-ver-censo',
  templateUrl: './ver-censo.component.html',
  styleUrls: ['./ver-censo.component.scss'],
  standalone: true,
  imports: [
    FormsModule,
    NgClass,
    NgxPaginationModule,
    TelegramPipe,
    WhatsappPipe,
    CalcularEdadPipe,
    DecimalPipe,
    NumeroMitaPipe,
    AvatarUsuarioComponent,
  ],
})
export class VerCensoComponent implements OnInit, OnChanges, OnDestroy {
  private usuarioService = inject(UsuarioService);
  private paisService = inject(PaisService);
  private congregacionService = inject(CongregacionService);
  private campoService = inject(CampoService);
  private breakpointService = inject(BreakpointObserver);
  private exportarExcelService = inject(ExportarExcelService);
  private fotoPerfilService = inject(FotoPerfilService);

  @Input() usuarios: UsuariosPorCongregacionInterface[] = [];
  @Input() campos: CampoModel[] = [];

  @Input() paises: CongregacionPaisModel[] = [];
  @Input() totalUsuarios: number = 0;

  @Input() nombrePais: string = '';
  @Input() nombreCongregacion: string = '';
  @Input() nombreArchivo: string = '';
  @Input() mostrarNombreCongregacion: boolean = false;
  @Input() mostrarNombreCampo: boolean = false;
  @Input() titulo: string = '';

  /** Sección del censo que muestra la página: activos actualmente o feligreses que transcendieron. */
  @Input() estado: EstadoCenso = ESTADO_CENSO.ACTIVO;
  /** Estadística del censo (activos y transcendidos). Es null si el servidor no la envía. */
  @Input() resumen: ResumenCenso | null = null;
  /** Muestra la pestaña de eliminados. Solo la activa la página del censo general para el ADMINISTRADOR. */
  @Input() mostrarEliminados: boolean = false;
  /**
   * Los eliminados son solo de consulta: se oculta quién eliminó (dato de auditoría que solo ve el
   * ADMINISTRADOR) y no se ofrece reactivar. La activan las páginas de los obreros.
   */
  @Input() eliminadosSoloConsulta: boolean = false;
  /** La página está pidiendo la lista al servidor. */
  @Input() cargandoLista: boolean = false;

  @Output() crearUsuario = new EventEmitter<void>();
  @Output() actualizaUsuario: EventEmitter<number> = new EventEmitter<number>();
  @Output() activarUsuario: EventEmitter<number> = new EventEmitter<number>();
  @Output() borrarUsuario: EventEmitter<UsuariosPorCongregacionInterface> =
    new EventEmitter<UsuariosPorCongregacionInterface>();
  @Output() enviarEmail: EventEmitter<number> = new EventEmitter<number>();
  @Output() transferirUsuario = new EventEmitter<{
    pais: number;
    congregacion: number;
    campo: number;
    id: number;
  }>();
  @Output() transcenderUsuario: EventEmitter<number> = new EventEmitter<number>();
  /** El usuario eligió otra pestaña: la página debe volver a pedir la lista con ese estado. */
  @Output() cambioEstado = new EventEmitter<EstadoCenso>();
  /** Un feligrés volvió al censo de activos (o ya lo estaba): la página debe recargar la lista. */
  @Output() censoActualizado = new EventEmitter<void>();

  private readonly pestanasBase: { estado: EstadoCenso; etiqueta: string; descripcion: string; icono: string }[] = [
    { estado: ESTADO_CENSO.ACTIVO, etiqueta: 'Activos', descripcion: 'Activos actualmente', icono: 'fas fa-users' },
    {
      estado: ESTADO_CENSO.TRANSCENDIO,
      etiqueta: 'Transcendieron',
      descripcion: 'Transcendieron',
      icono: 'fa fa-cloud',
    },
  ];
  private readonly pestanasConEliminados = [
    ...this.pestanasBase,
    {
      estado: ESTADO_CENSO.ELIMINADO as EstadoCenso,
      etiqueta: 'Eliminados',
      descripcion: 'Eliminados',
      icono: 'fas fa-user-slash',
    },
  ];

  /** Pestañas visibles: la de eliminados solo existe cuando la página la habilita (ADMINISTRADOR u obreros). */
  get pestanas() {
    return this.mostrarEliminados ? this.pestanasConEliminados : this.pestanasBase;
  }
  readonly sinRegistroFecha = SIN_REGISTRO_FECHA;
  /** Se cambió de pestaña y aún no llega la lista nueva: no se muestran las filas de la anterior. */
  cambiandoPestana: boolean = false;
  /** Feligrés cuya reactivación está en curso (evita envíos repetidos). */
  reactivandoId: number | null = null;

  camposFiltrados: CampoModel[] = [];

  nombreCampo: string = '';
  usuariosFiltrados: UsuariosPorCongregacionInterface[] = [];
  selectedContact: number | null;
  tableSize: number = 50;

  cargando: boolean = true;
  congregaciones: CongregacionModel[] = [];
  congregacionesFiltradas: CongregacionModel[] = [];
  congregacionesFiltradasId: number[];

  pagina: number = 1;
  filtrarTexto: string = '';
  filtrarCongreTexto: string = '';
  filtrarPaisTexto: string = '';
  originalPais: string = '';
  originalCongre: string = '';
  filtrarCampoTexto: string = '';

  edadMinima: number | null = null;
  edadMaxima: number | null = null;

  paisSubscription: Subscription;
  campoSubscription: Subscription;
  usuarioSubscription: Subscription;
  congregacionSubscription: Subscription;

  isMobile: Observable<BreakpointState>;
  isFiltrosVisibles: boolean = false;

  // URL de las banderas desde environment
  banderasUrl: string = environment.banderas_url;

  // Propiedades para ordenamiento
  columnaOrdenada: string = '';
  ordenAscendente: boolean = true;

  get filterText() {
    return this.filtrarTexto;
  }

  set filterText(value: string) {
    this.filtrarTexto = value;
    this.usuariosFiltrados = this.filterUsuarios(
      this.filterText,
      this.filtrarPaisTexto,
      this.filtrarCongreTexto,
      this.filtrarCampoTexto,
      this.edadMaxima,
      this.edadMinima,
    );
    this.totalUsuarios = this.usuariosFiltrados.length;
    this.pagina = 1;
  }

  get paisesEnCenso(): string[] {
    const paisesUnicos = new Set<string>();
    this.usuariosFiltrados.forEach((usuario) => {
      const pais = usuario.usuarioCongregacionPais?.[0]?.pais;
      if (pais) {
        paisesUnicos.add(pais);
      }
    });
    return Array.from(paisesUnicos).sort();
  }

  get congregacionesEnCenso(): string[] {
    const congregacionesUnicas = new Set<string>();
    this.usuariosFiltrados.forEach((usuario) => {
      const congregacion = usuario.usuarioCongregacionCongregacion?.[0]?.congregacion;
      if (congregacion) {
        congregacionesUnicas.add(congregacion);
      }
    });
    return Array.from(congregacionesUnicas).sort();
  }

  get camposEnCenso(): string[] {
    const camposUnicos = new Set<string>();
    this.usuariosFiltrados.forEach((usuario) => {
      const campo = usuario.usuarioCongregacionCampo?.[0]?.campo;
      if (campo) {
        camposUnicos.add(campo);
      }
    });
    return Array.from(camposUnicos).sort();
  }

  obtenerColorPais(index: number): string {
    const colores = ['bg-primary', 'bg-success', 'bg-info', 'bg-warning', 'bg-danger', 'bg-secondary', 'bg-dark'];
    return colores[index % colores.length];
  }

  // Exponer las funciones de utils para uso en el template
  obtenerBanderaPais = obtenerBanderaPais;
  obtenerCodigoIsoPais = obtenerCodigoIsoPais;

  ngOnInit(): void {
    this.isMobile = this.breakpointService.observe(Breakpoints.Handset);
    this.cargarCongregaciones();
    this.cargarPaises();
    this.cargarCampos();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['estado'] && !changes['estado'].firstChange) {
      this.pagina = 1;
      this.columnaOrdenada = '';
    }
    if (changes['usuarios'] || (changes['cargandoLista'] && !this.cargandoLista)) {
      this.cambiandoPestana = false;
    }

    if (changes['usuarios']?.currentValue) {
      // Los filtros que el usuario tenga puestos siguen aplicándose a la lista recién cargada.
      if (this.hayFiltrosActivos) {
        this.usuariosFiltrados = this.filterUsuarios(
          this.filtrarTexto,
          this.filtrarPaisTexto,
          this.filtrarCongreTexto,
          this.filtrarCampoTexto,
          this.edadMaxima,
          this.edadMinima,
        );
        this.totalUsuarios = this.usuariosFiltrados.length;
        this.pagina = 1;
      } else {
        this.usuariosFiltrados = this.usuarios;
      }

      this.nombrePais = this.usuarios[0]?.usuarioCongregacionPais?.[0]?.pais ?? '';
      this.nombreCongregacion = this.usuarios[0]?.usuarioCongregacionCongregacion?.[0]?.congregacion ?? '';
      this.nombreCampo = this.usuarios[0]?.usuarioCongregacionCampo?.[0]?.campo ?? '';
    }
  }

  ngOnDestroy(): void {
    this.usuarioSubscription?.unsubscribe();
    this.congregacionSubscription?.unsubscribe();
    this.paisSubscription?.unsubscribe();
    this.campoSubscription?.unsubscribe();
  }

  onTableDataChange(event: any) {
    this.pagina = event;
  }

  cargarCongregaciones() {
    this.cargando = true;
    this.congregacionSubscription = this.congregacionService
      .getCongregaciones()
      .subscribe((congregaciones: CongregacionModel[]) => {
        this.congregaciones = congregaciones;
        this.congregacionesFiltradas = congregaciones;
        this.cargando = false;
      });
  }

  cargarPaises() {
    this.cargando = true;
    this.paisSubscription = this.paisService.getPaises().subscribe((paises: CongregacionPaisModel[]) => {
      this.paises = paises;
      this.cargando = false;
    });
  }

  cargarCampos() {
    this.cargando = true;
    this.campoSubscription = this.campoService.getCampos().subscribe((campos: CampoModel[]) => {
      this.campos = campos;
      this.camposFiltrados = campos;
      this.cargando = false;
    });
  }

  // Métodos renombrados para evitar duplicados con los EventEmitter
  crearUsuarioHandler() {
    this.crearUsuario.emit();
  }

  actualizarUsuarioHandler(usuarioId: number) {
    this.actualizaUsuario.emit(usuarioId);
  }

  activarUsuarioHandler(usuarioId: number) {
    this.activarUsuario.emit(usuarioId);
  }

  enviarEmailHandler(usuarioId: number) {
    this.enviarEmail.emit(usuarioId);
  }

  borrarUsuarioHandler(usuario: UsuariosPorCongregacionInterface) {
    this.borrarUsuario.emit(usuario);
  }

  transcenderUsuarioHandler(id: number) {
    Swal.fire({
      title: 'Transcendió',
      text: '¿El feligrés transcendió?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: configuracion.CONFIRM_BUTTON_COLOR,
      cancelButtonColor: configuracion.CANCEL_BUTTON_COLOR,
      confirmButtonText: 'Sí',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.transcenderUsuario.emit(id);
      }
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Secciones del censo: activos actualmente y feligreses que transcendieron
  // ---------------------------------------------------------------------------------------------

  /** La pestaña visible es la de feligreses que transcendieron (tabla en modo consulta). */
  get enTranscendidos(): boolean {
    return this.estado === ESTADO_CENSO.TRANSCENDIO;
  }

  /** La pestaña visible es la de eliminados (tabla en modo consulta, solo para el ADMINISTRADOR). */
  get enEliminados(): boolean {
    return this.estado === ESTADO_CENSO.ELIMINADO && this.mostrarEliminados;
  }

  /** Transcendidos o eliminados: filas de solo consulta y reactivación, con su columna de fecha. */
  get enSeccionConsulta(): boolean {
    return this.enTranscendidos || this.enEliminados;
  }

  /** Columnas de la tabla: transcendidos y eliminados añaden la fecha y quién cambió el estado. */
  get columnasTabla(): number {
    if (!this.enSeccionConsulta) {
      return 7;
    }
    return this.mostrarColumnaQuienCambio ? 9 : 8;
  }

  /** La columna «Eliminado por» no se muestra cuando los eliminados son solo de consulta (obreros). */
  get mostrarColumnaQuienCambio(): boolean {
    return this.enSeccionConsulta && !(this.enEliminados && this.eliminadosSoloConsulta);
  }

  /** Reactivar no se ofrece sobre eliminados cuando la página los muestra solo de consulta. */
  puedeReactivar(usuario: UsuariosPorCongregacionInterface): boolean {
    const eliminado = this.enEliminados || usuario?.estado === ESTADO_CENSO.ELIMINADO;
    return !(eliminado && this.eliminadosSoloConsulta);
  }

  /** Encabezado de la columna de quien cambió el estado según la sección visible. */
  get etiquetaQuienCambio(): string {
    return this.enEliminados ? 'Eliminado por' : 'Transcendió por';
  }

  /** Quién eliminó o registró la transcendencia del feligrés (null si no hay registro de auditoría). */
  quienCambioEstado(usuario: any): { id: number; nombre: string | null; numeroCelular: string | null } | null {
    return (this.enEliminados ? usuario?.eliminadoPor : usuario?.transcendidoPor) ?? null;
  }

  /** Columna de fecha de la sección visible (se usa también como clave de orden). */
  get columnaFecha(): 'fechaTranscendio' | 'fechaEliminacion' {
    return this.enEliminados ? 'fechaEliminacion' : 'fechaTranscendio';
  }

  get tituloConteo(): string {
    if (this.enEliminados) {
      return 'Feligreses eliminados';
    }
    return this.enTranscendidos ? 'Feligreses que transcendieron' : 'Feligreses activos actualmente';
  }

  /** Fecha de la sección visible para una fila (transcendió o fue eliminado). */
  fechaDeSeccion(usuario: UsuariosPorCongregacionInterface): string | null | undefined {
    return this.enEliminados ? usuario?.fechaEliminacion : usuario?.fechaTranscendio;
  }

  /**
   * El servidor actual siempre envía `resumen`; si falta al pedir transcendidos, el backend es anterior a
   * esa sección (ignora `?estado=`) y una lista vacía no significa que no haya transcendidos.
   */
  get servidorSinTranscendidos(): boolean {
    return this.enTranscendidos && !this.resumen && !this.esperandoLista;
  }

  /** Mientras llega la lista de la pestaña elegida no se dibujan filas de la pestaña anterior. */
  get esperandoLista(): boolean {
    return this.cambiandoPestana && this.cargandoLista;
  }

  get hayFiltrosActivos(): boolean {
    return (
      !!this.filtrarTexto ||
      !!this.filtrarPaisTexto ||
      !!this.filtrarCongreTexto ||
      !!this.filtrarCampoTexto ||
      this.edadMinima != null ||
      this.edadMaxima != null
    );
  }

  /**
   * Contador de una pestaña: el del resumen del servidor; si falta, el de la lista cargada cuando es la
   * pestaña visible. Devuelve null si no se conoce (no se muestra número).
   */
  conteoPestana(estado: EstadoCenso): number | null {
    if (this.resumen) {
      if (estado === ESTADO_CENSO.ELIMINADO) {
        return this.resumen.eliminados ?? null;
      }
      return estado === ESTADO_CENSO.TRANSCENDIO ? this.resumen.transcendieron : this.resumen.activos;
    }
    return estado === this.estado && !this.esperandoLista ? (this.usuarios?.length ?? 0) : null;
  }

  seleccionarEstado(estado: EstadoCenso): void {
    if (estado === this.estado) {
      return;
    }
    this.cambiandoPestana = true;
    this.pagina = 1;
    this.selectedContact = null;
    this.cambioEstado.emit(estado);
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

  /** Un feligrés transcendido solo admite consulta y reactivación, sea cual sea la pestaña. */
  esTranscendido(usuario: UsuariosPorCongregacionInterface): boolean {
    return this.enTranscendidos || usuario?.estado === ESTADO_CENSO.TRANSCENDIO;
  }

  /** Fila de solo consulta y reactivación: transcendido o eliminado, sea cual sea la pestaña. */
  esSoloConsulta(usuario: UsuariosPorCongregacionInterface): boolean {
    return (
      this.enSeccionConsulta ||
      usuario?.estado === ESTADO_CENSO.TRANSCENDIO ||
      (this.mostrarEliminados && usuario?.estado === ESTADO_CENSO.ELIMINADO)
    );
  }

  nombreCompleto(usuario: UsuariosPorCongregacionInterface): string {
    return [usuario?.primerNombre, usuario?.segundoNombre, usuario?.primerApellido, usuario?.segundoApellido]
      .filter((parte) => !!parte)
      .join(' ');
  }

  /** Devuelve al censo de activos a un feligrés marcado como transcendido por error. */
  reactivarUsuarioHandler(usuario: UsuariosPorCongregacionInterface): void {
    if (this.reactivandoId !== null) {
      return;
    }
    const nombre = this.nombreCompleto(usuario);
    const eliminado = usuario?.estado === ESTADO_CENSO.ELIMINADO || this.enEliminados;
    const motivo = eliminado ? 'se eliminó por error' : 'se marcó como transcendido por error';

    Swal.fire({
      title: 'Reactivar feligrés',
      // Se muestra como texto: el nombre nunca se interpreta como HTML.
      text: `¿Desea devolver a ${nombre} al censo de activos? Use esta opción solo si ${motivo}.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: configuracion.CONFIRM_BUTTON_COLOR,
      cancelButtonColor: configuracion.CANCEL_BUTTON_COLOR,
      confirmButtonText: 'Sí, reactivar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (!result.isConfirmed) {
        return;
      }
      this.reactivandoId = usuario.id;
      this.usuarioService.activarUsuario({ id: usuario.id }).subscribe({
        next: () => {
          this.reactivandoId = null;
          Swal.fire({
            title: 'Feligrés reactivado',
            text: `${nombre} volvió al censo de activos.`,
            icon: 'success',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: configuracion.CONFIRM_BUTTON_COLOR,
          });
          this.censoActualizado.emit();
        },
        error: (error) => {
          this.reactivandoId = null;
          // El mensaje del servidor se muestra como texto plano, nunca como HTML.
          const mensaje =
            quitarEtiquetasHtml(error?.error?.msg) || 'No se pudo reactivar al feligrés. Intente nuevamente.';
          Swal.fire({
            title: 'No se pudo reactivar',
            text: mensaje,
            icon: 'error',
            confirmButtonText: 'Aceptar',
            confirmButtonColor: configuracion.CANCEL_BUTTON_COLOR,
          });
          // 404: el feligrés ya no está como transcendido; la lista quedó desactualizada.
          if (error?.status === 404) {
            this.censoActualizado.emit();
          }
        },
      });
    });
  }

  toggleIcons(usuario: UsuariosPorCongregacionInterface) {
    this.selectedContact = this.selectedContact === usuario.id ? null : usuario.id;
  }

  filterUsuarios(
    filterTerm: string,
    pais: string,
    congregacion: string,
    campo: string,
    edadMaxima?: number,
    edadMinima?: number,
  ): UsuariosPorCongregacionInterface[] {
    const lowerFilterTerm = filterTerm.toLocaleLowerCase();
    const lowerPais = pais.toLocaleLowerCase();
    const lowerCongregacion = congregacion.toLocaleLowerCase();
    const lowerCampo = campo.toLocaleLowerCase();

    // Si no hay usuarios y los filtros están vacíos, devolvemos todos los usuarios
    if (this.usuarios.length === 0 && (lowerFilterTerm === '' || lowerPais === '' || lowerCongregacion === '')) {
      return this.usuarios;
    } else {
      return this.usuarios.filter((usuario: UsuariosPorCongregacionInterface) => {
        // Utilizamos una función de utilidad para convertir a minúsculas de forma segura
        const getSafeString = (value: string | undefined): string => (value ? value.toLocaleLowerCase() : '');

        // Concatenar el nombre completo del usuario
        const nombreCompleto = `${getSafeString(usuario.primerNombre)} ${getSafeString(
          usuario.segundoNombre,
        )} ${getSafeString(usuario.primerApellido)} ${getSafeString(usuario.segundoApellido)}`.trim();

        // Dividir el término de búsqueda en palabras individuales
        const searchTerms = lowerFilterTerm.split(' ');

        // Verificar que cada palabra en el término de búsqueda exista en el nombre completo
        const nombreCompletoMatches = searchTerms.every((term) => nombreCompleto.includes(term));

        const email = getSafeString(usuario.email);
        const numeroCelular = usuario.numeroCelular || '';

        const edadUsuario = this.calcularEdad(usuario.fechaNacimiento);
        const cumpleEdadMinima = edadMinima == null || edadUsuario >= edadMinima;
        const cumpleEdadMaxima = edadMaxima == null || edadUsuario <= edadMaxima;

        // Obtener los valores relacionados con la congregación, país y campo de forma segura
        const congregacion = usuario.usuarioCongregacionCongregacion?.[0]?.congregacion
          ? usuario.usuarioCongregacionCongregacion[0].congregacion.toLocaleLowerCase()
          : '';
        const pais = usuario.usuarioCongregacionPais?.[0]?.pais
          ? usuario.usuarioCongregacionPais[0].pais.toLocaleLowerCase()
          : '';
        const campo = usuario.usuarioCongregacionCampo?.[0]?.campo
          ? usuario.usuarioCongregacionCampo[0].campo.toLocaleLowerCase()
          : '';

        // Filtrar el usuario si alguna de las propiedades contiene el término de búsqueda
        return (
          (nombreCompletoMatches ||
            email.includes(lowerFilterTerm) ||
            numeroCelular.includes(lowerFilterTerm) ||
            usuario.id.toString().includes(lowerFilterTerm)) &&
          congregacion.includes(lowerCongregacion) &&
          pais.includes(lowerPais) &&
          campo.includes(lowerCampo) &&
          cumpleEdadMinima &&
          cumpleEdadMaxima
        );
      });
    }
  }

  filtrarCongregacionesPorPais(pais: string) {
    this.congregacionesFiltradas = this.congregaciones?.filter(
      (congregacionBuscar) => congregacionBuscar.pais_id === parseInt(pais),
    );
  }

  filtrarCamposPorCongregacion(congre: string) {
    this.camposFiltrados = this.campos?.filter((camposBuscar) => camposBuscar.congregacion_id === parseInt(congre));
  }

  filtrarCamposPorPais() {
    this.congregacionesFiltradasId = [];
    for (let i = 0; i < this.congregacionesFiltradas.length; i++) {
      this.congregacionesFiltradasId.push(this.congregacionesFiltradas[i].id);
    }
    this.camposFiltrados = this.campos?.filter((campoBuscar) =>
      this.congregacionesFiltradasId.includes(campoBuscar.congregacion_id),
    );
  }

  filtrarPais(value: any) {
    this.filtrarCongreTexto = '';
    this.filtrarCampoTexto = '';
    if (value.pais === undefined) {
      this.filtrarPaisTexto = '';
      this.congregacionesFiltradas = this.congregaciones;
      this.camposFiltrados = this.campos;
    } else {
      this.originalPais = value.pais;
      this.filtrarPaisTexto = value.pais;
      this.filtrarCongregacionesPorPais(value.id);
      this.filtrarCamposPorPais();
    }
    this.usuariosFiltrados = this.filterUsuarios(
      this.filterText,
      this.filtrarPaisTexto,
      this.filtrarCongreTexto,
      this.filtrarCampoTexto,
      this.edadMaxima,
      this.edadMinima,
    );

    this.totalUsuarios = this.usuariosFiltrados.length;
    this.pagina = 1;
  }

  filtrarCongregacion(value: any) {
    this.filtrarCampoTexto = '';
    if (value.congregacion === undefined) {
      this.filtrarCongreTexto = '';
      this.camposFiltrados = this.campos;
    } else {
      this.originalCongre = value.congregacion;
      this.filtrarCongreTexto = value.congregacion;
      this.filtrarCamposPorCongregacion(value.id);
    }
    this.usuariosFiltrados = this.filterUsuarios(
      this.filterText,
      this.filtrarPaisTexto,
      this.filtrarCongreTexto,
      this.filtrarCampoTexto,
      this.edadMaxima,
      this.edadMinima,
    );
    this.totalUsuarios = this.usuariosFiltrados.length;
    this.pagina = 1;
  }

  filtrarCampo(value: string) {
    this.filtrarCampoTexto = value;
    this.usuariosFiltrados = this.filterUsuarios(
      this.filterText,
      this.filtrarPaisTexto,
      this.filtrarCongreTexto,
      this.filtrarCampoTexto,
      this.edadMaxima,
      this.edadMinima,
    );
    this.totalUsuarios = this.usuariosFiltrados.length;
    this.pagina = 1;
  }

  calcularEdad(fechaNacimiento: Date): number {
    const hoy = new Date();
    const nacimiento = new Date(fechaNacimiento);
    let edad = hoy.getFullYear() - nacimiento.getFullYear();
    const mes = hoy.getMonth() - nacimiento.getMonth();
    if (mes < 0 || (mes === 0 && hoy.getDate() < nacimiento.getDate())) {
      edad--;
    }
    return edad;
  }

  filtrarPorEdad() {
    // Si ambos campos están vacíos, reiniciar la lista filtrada
    if (
      (this.edadMinima === null || this.edadMinima === undefined) &&
      (this.edadMaxima === null || this.edadMaxima === undefined)
    ) {
      this.usuariosFiltrados = [...this.usuarios]; // Restaurar lista original
      this.totalUsuarios = this.usuariosFiltrados.length; // Actualizar total
      this.pagina = 1; // Reiniciar la página a la primera
      return;
    }

    // Si ambos valores están definidos, realizar el filtrado
    if (
      this.edadMinima !== null &&
      this.edadMinima !== undefined &&
      this.edadMaxima !== null &&
      this.edadMaxima !== undefined
    ) {
      this.usuariosFiltrados = this.filterUsuarios(
        this.filterText,
        this.filtrarPaisTexto,
        this.filtrarCongreTexto,
        this.filtrarCampoTexto,
        this.edadMaxima,
        this.edadMinima,
      );

      // Actualizar total y reiniciar la página
      this.totalUsuarios = this.usuariosFiltrados.length;
      this.pagina = 1;
    }
  }

  resetFiltros() {
    if (!this.usuarios || this.usuarios.length === 0) {
      return; // Si no hay usuarios, no realiza ninguna operación
    }

    // Reinicia los filtros a sus valores iniciales
    this.originalPais = '';
    this.originalCongre = '';
    this.filtrarPaisTexto = '';
    this.filtrarCongreTexto = '';
    this.filtrarCampoTexto = '';
    this.filterText = '';
    this.edadMinima = null;
    this.edadMaxima = null;

    // Restaura la lista completa sin cálculos adicionales
    this.usuariosFiltrados = [...this.usuarios];

    // Actualiza los contadores y reinicia la paginación
    this.totalUsuarios = this.usuariosFiltrados.length;
    this.pagina = 1;
  }

  esconderFiltros() {
    this.isFiltrosVisibles = !this.isFiltrosVisibles;
  }

  ordenarPorColumna(columna: string) {
    // Si se hace clic en la misma columna, cambia el orden
    if (this.columnaOrdenada === columna) {
      this.ordenAscendente = !this.ordenAscendente;
    } else {
      this.columnaOrdenada = columna;
      this.ordenAscendente = true;
    }

    this.usuariosFiltrados = [...this.usuariosFiltrados].sort((a, b) => {
      let valorA: any;
      let valorB: any;

      switch (columna) {
        case 'id':
          valorA = a.id;
          valorB = b.id;
          break;
        case 'nombre':
          valorA = `${a.primerNombre} ${a.primerApellido}`.toLowerCase();
          valorB = `${b.primerNombre} ${b.primerApellido}`.toLowerCase();
          break;
        case 'email':
          valorA = (a.email || '').toLowerCase();
          valorB = (b.email || '').toLowerCase();
          break;
        case 'edad':
          valorA = this.calcularEdad(a.fechaNacimiento);
          valorB = this.calcularEdad(b.fechaNacimiento);
          break;
        case 'celular':
          valorA = a.numeroCelular || '';
          valorB = b.numeroCelular || '';
          break;
        case 'congregacion':
          valorA = (a.usuarioCongregacionCongregacion?.[0]?.congregacion || '').toLowerCase();
          valorB = (b.usuarioCongregacionCongregacion?.[0]?.congregacion || '').toLowerCase();
          break;
        case 'fechaTranscendio':
        case 'fechaEliminacion':
          // Las fechas sin registro quedan al principio en orden ascendente.
          valorA = a[columna] ? new Date(a[columna]).getTime() : 0;
          valorB = b[columna] ? new Date(b[columna]).getTime() : 0;
          break;
        default:
          return 0;
      }

      // Comparar valores
      if (valorA < valorB) {
        return this.ordenAscendente ? -1 : 1;
      }
      if (valorA > valorB) {
        return this.ordenAscendente ? 1 : -1;
      }
      return 0;
    });

    // Reiniciar a la primera página después de ordenar
    this.pagina = 1;
  }

  obtenerNombresMinisterios(ministerios: MinisterioModel[]): string {
    const nombresMinisterios = ministerios.map((ministerio) => ministerio.ministerio);
    const nombresOrdenados = nombresMinisterios.sort((a, b) => a.localeCompare(b));
    return nombresOrdenados.join(', ');
  }

  obtenerNombresVoluntariados(voluntarios: VoluntariadoModel[]): string {
    const nombresVoluntariados = voluntarios.map((voluntario) => voluntario.nombreVoluntariado);
    const nombresOrdenados = nombresVoluntariados.sort((a, b) => a.localeCompare(b));
    return nombresOrdenados.join(', ');
  }

  /** Fecha en que se registró que el feligrés transcendió (dd/MM/yyyy), o «Sin registro». */
  formatearFechaTranscendio(fecha: string | null | undefined): string {
    const valor = fecha ? new Date(fecha) : null;
    if (!valor || isNaN(valor.getTime())) {
      return SIN_REGISTRO_FECHA;
    }
    const dosDigitos = (numero: number) => String(numero).padStart(2, '0');
    return `${dosDigitos(valor.getDate())}/${dosDigitos(valor.getMonth() + 1)}/${valor.getFullYear()}`;
  }

  exportarDatosFiltrados(): void {
    const enTranscendidos = this.enTranscendidos;
    const enEliminados = this.enEliminados;
    const datosParaExportar = this.usuariosFiltrados.map((usuario) => ({
      ID: usuario.id,
      // En las secciones de transcendidos y eliminados se añade la fecha en que se registró.
      ...(enTranscendidos
        ? {
            'Fecha en que transcendió': this.formatearFechaTranscendio(usuario.fechaTranscendio),
            'Transcendió por': usuario.transcendidoPor?.nombre || 'Sin registro',
            'Número Mita de quien lo transcendió': usuario.transcendidoPor?.id ?? 'Sin registro',
            'Celular de quien lo transcendió': usuario.transcendidoPor?.numeroCelular || 'Sin registro',
          }
        : {}),
      ...(enEliminados
        ? {
            'Fecha en que se eliminó': this.formatearFechaTranscendio(usuario.fechaEliminacion),
            ...(this.eliminadosSoloConsulta
              ? {}
              : {
                  'Eliminado por': usuario.eliminadoPor?.nombre || 'Sin registro',
                  'Número Mita de quien eliminó': usuario.eliminadoPor?.id ?? 'Sin registro',
                  'Celular de quien eliminó': usuario.eliminadoPor?.numeroCelular || 'Sin registro',
                }),
          }
        : {}),
      Nombre: `${usuario.primerNombre} ${usuario.segundoNombre || ''} ${usuario.primerApellido} ${
        usuario.segundoApellido || ''
      }`,
      'Estado Civil': usuario.estadoCivil?.estadoCivil || 'N/A',
      Apodo: usuario.apodo || 'N/A',
      Edad: this.calcularEdad(usuario.fechaNacimiento),
      'Fecha Nacimiento': usuario.fechaNacimiento,
      'Es Joven': usuario.esJoven ? 'Sí' : 'No',
      Email: usuario.email || 'N/A',
      Celular: usuario.numeroCelular || 'N/A',
      'Congregación País': usuario.usuarioCongregacionPais?.[0]?.pais || 'N/A',
      Congregación: usuario.usuarioCongregacionCongregacion?.[0]?.congregacion || 'N/A',
      Campo: usuario.usuarioCongregacionCampo?.[0]?.campo || 'N/A',
      Direccion: usuario.direccion || '',
      'Departamento/Estado/Provincia': usuario.departamentoDireccion || '',
      'Ciudad Direccion': usuario.ciudadDireccion || '',
      'Codigo Postal Direccion': usuario.codigoPostalDireccion || '',
      'Pais Direccion': usuario.paisDireccion || '',
    }));

    const nombreArchivo = enTranscendidos
      ? `${this.nombreArchivo} - transcendidos`
      : enEliminados
        ? `${this.nombreArchivo} - eliminados`
        : this.nombreArchivo;
    this.exportarExcelService.exportToExcel(datosParaExportar, nombreArchivo);
  }

  masInformacion(idusuario: number) {
    this.usuarioSubscription = this.usuarioService.getUsuario(idusuario).subscribe(async (respuesta: UsuarioInterface) => {
      const usuario = respuesta.usuario;
      const fotoUrl = await this.obtenerUrlFoto(usuario.id, usuario.foto);

      const numeroMita = formatearNumeroMita(usuario.id);
      const fechaDeNacimiento = usuario.fechaNacimiento;
      const nombre = `${usuario?.primerNombre} ${usuario?.segundoNombre} ${usuario?.primerApellido} ${usuario?.segundoApellido}`;
      const apodo = usuario.apodo ? usuario.apodo : '';
      const email = usuario.email ? usuario.email : '';
      const genero = usuario.genero?.genero ? usuario.genero.genero : '';
      const estadoCivil = usuario.estadoCivil?.estadoCivil ? usuario.estadoCivil.estadoCivil : '';
      const nacionalidad = usuario.nacionalidad?.nombre ? usuario.nacionalidad?.nombre : '';
      const rolEnCasa = usuario.rolCasa?.rolCasa ? usuario.rolCasa.rolCasa : '';
      const celular = usuario.numeroCelular ? usuario.numeroCelular : '';
      const telefonoCasa = usuario.telefonoCasa ? usuario.telefonoCasa : '';
      const direccion = `${usuario?.direccion}, ${usuario?.ciudadDireccion},  ${usuario?.departamentoDireccion}, ${usuario?.paisDireccion}, ${usuario?.codigoPostalDireccion}`;
      const direccionPostal = usuario?.direccionPostal
        ? `${usuario?.direccionPostal}, ${usuario?.ciudadPostal}, ${usuario?.departamentoPostal}, ${usuario?.paisPostal}, ${usuario?.codigoPostal}`
        : '';
      const gradoAcademico = usuario.gradoAcademico?.gradoAcademico ? usuario.gradoAcademico.gradoAcademico : '';
      const ocupacion = usuario.ocupacion || '';
      const especializacionEmpleo = usuario.especializacionEmpleo ? usuario.especializacionEmpleo : '';
      const tipoMiembro = usuario.tipoMiembro?.miembro ? usuario.tipoMiembro.miembro : '';
      const esjoven = usuario.esJoven ? 'Sí' : 'No';
      const ministerio = usuario.usuarioMinisterio ? this.obtenerNombresMinisterios(usuario.usuarioMinisterio) : false;
      const voluntario = usuario.usuarioVoluntariado
        ? this.obtenerNombresVoluntariados(usuario.usuarioVoluntariado)
        : '';

      const congregacionPais = usuario.usuarioCongregacionPais?.[0]?.pais
        ? usuario.usuarioCongregacionPais[0].pais
        : '';

      const congreacionCiudad = usuario.usuarioCongregacionCongregacion?.[0]?.congregacion
        ? usuario.usuarioCongregacionCongregacion[0].congregacion
        : '';

      const congregacionCampo = usuario.usuarioCongregacionCampo?.[0]?.campo
        ? usuario.usuarioCongregacionCampo[0].campo
        : '';

      const tipoDeDocumento = usuario?.tipoDocumento?.documento
        ? usuario.tipoDocumento.documento
        : TIPO_DOCUMENTO_ID.SIN_DOCUMENTO;
      const numeroDocumento = usuario?.numeroDocumento ? usuario?.numeroDocumento : '';
      const anoConocimiento = usuario?.anoConocimiento ? usuario?.anoConocimiento : '';

      Swal.fire({
        // Con foto se muestra la fotografía circular; sin ella, las iniciales (igual que el avatar global).
        ...(fotoUrl
          ? { imageUrl: fotoUrl, imageWidth: 110, imageHeight: 110, imageAlt: `Fotografía de ${nombre}` }
          : { iconHtml: `<span class="swal-iniciales">${escaparHtml(iniciales(nombre))}</span>` }),
        customClass: { image: 'swal-foto-usuario', icon: 'border-0' },
        text: `${nombre}`,
        html: ` <table class="table table-hover text-start" style="overflow-wrap: anywhere">
                  <thead>
                    <tr>
                      <th scope="col">Item</th>
                      <th scope="col">Valor</th>

                    </tr>
                  </thead>
                  <tbody>
                  <tr>
                      <td class="col-md-5"># Mita:</td>
                      <td class="col-md-7">${escaparHtml(numeroMita)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Nombre:</td>
                      <td class="col-md-7">${escaparHtml(nombre)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Apodo:</td>
                      <td class="col-md-7">${escaparHtml(apodo)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Email:</td>
                      <td class="col-md-7">
                      ${escaparHtml(email)}
                      </td>
                    </tr>
                    <tr>
                    <td class="col-md-5">Género:</td>
                      <td class="col-md-7">${escaparHtml(genero)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Estado Civil:</td>
                      <td class="col-md-7">${escaparHtml(estadoCivil)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">País de Nacimiento:</td>
                      <td class="col-md-7">${escaparHtml(nacionalidad)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Rol en Casa:</td>
                      <td class="col-md-7">${escaparHtml(rolEnCasa)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Celular:</td>
                      <td class="col-md-7">${escaparHtml(celular)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Teléfono de la Casa:</td>
                      <td class="col-md-7">${escaparHtml(telefonoCasa)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Dirección de Residencia:</td>
                      <td class="col-md-7">${escaparHtml(direccion)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Dirección Postal:</td>
                      <td class="col-md-7">${escaparHtml(direccionPostal)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">¿Cuál es el grado académico más alto alcanzado?:</td>
                      <td class="col-md-7">${escaparHtml(gradoAcademico)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Profesión y/o Ocupación:</td>
                      <td class="col-md-7">${escaparHtml(ocupacion)}</td>
                    </tr>
                      <tr>
                      <td class="col-md-5">Especialización de empleo:</td>
                      <td class="col-md-7">${escaparHtml(especializacionEmpleo)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Informacion eclesiástica:</td>
                      <td class="col-md-7">${escaparHtml(tipoMiembro)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Es Joven:</td>
                      <td class="col-md-7">${escaparHtml(esjoven)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Ministerios:</td>
                      <td class="col-md-7">${escaparHtml(ministerio)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Voluntariados:</td>
                      <td class="col-md-7">${escaparHtml(voluntario)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Congregación País:</td>
                      <td class="col-md-7">${escaparHtml(congregacionPais)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Congregación Ciudad:</td>
                      <td class="col-md-7">${escaparHtml(congreacionCiudad)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Congregación Campo:</td>
                      <td class="col-md-7">${escaparHtml(congregacionCampo)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Año que conoció la iglesia:</td>
                      <td class="col-md-7">${escaparHtml(anoConocimiento)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Tipo de Documento:</td>
                      <td class="col-md-7">${escaparHtml(tipoDeDocumento)}</td>
                    </tr>
                    <tr>
                      <td class="col-md-5">Número de Documento:</td>
                      <td class="col-md-7">${escaparHtml(numeroDocumento)}</td>
                    </tr>
                     <tr>
                      <td class="col-md-5">Fecha de Nacimiento:</td>
                      <td class="col-md-7">${escaparHtml(fechaDeNacimiento)}</td>
                    </tr>
                  </tbody>
                </table>`,

        showCloseButton: true,
        showConfirmButton: true,
        confirmButtonText: 'Cerrar',
      });
    });
  }

  /** URL firmada de la foto del usuario, o null si no tiene (o ya cuenta con un valor heredado ignorado). */
  private async obtenerUrlFoto(id: number, foto: string | null | undefined): Promise<string | null> {
    if (foto === null || (typeof foto === 'string' && !esFotoGestionada(foto))) {
      return null;
    }
    return this.fotoPerfilService.resolverUrl(id, foto);
  }

  transferirUsuarioHandler(id: number): void {
    Swal.fire({
      title: 'Transferir Feligrés',
      html: `
        <div class="form-group mb-3">
          <label for="swalPais" class="form-label">Congregación País</label>
          <select id="swalPais" class="form-select">
            <option value="">Seleccione País</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_PAIS}">Sin Congregación País</option>
            ${this.paises.map((pais) => `<option value="${pais.id}">${escaparHtml(pais.pais)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group mb-3">
          <label for="swalCongregacion" class="form-label">Congregación Ciudad</label>
          <select id="swalCongregacion" class="form-select">
            <option value="">Seleccione Congregación</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_CIUDAD}">Sin Congregación Ciudad</option>
          </select>
        </div>
        <div class="form-group mb-3">
          <label for="swalCampo" class="form-label">Congregación Campo</label>
          <select id="swalCampo" class="form-select">
            <option value="">Seleccione Campo</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_CAMPO}">Sin Campo</option>
          </select>
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Actualizar',
      didOpen: () => {
        const paisSelect = document.getElementById('swalPais') as HTMLSelectElement;
        const congregacionSelect = document.getElementById('swalCongregacion') as HTMLSelectElement;
        const campoSelect = document.getElementById('swalCampo') as HTMLSelectElement;

        // Evento para filtrar congregaciones al cambiar de país
        paisSelect.addEventListener('change', () => {
          const paisId = paisSelect.value;
          const congregacionesFiltradas = this.congregaciones.filter((c) => c.pais_id === Number(paisId));
          congregacionSelect.innerHTML = `
            <option value="">Seleccione Congregación</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_CIUDAD}">Sin Congregación Ciudad</option>
          `;
          congregacionesFiltradas.forEach((c) => {
            congregacionSelect.innerHTML += `<option value="${c.id}">${escaparHtml(c.congregacion)}</option>`;
          });
          campoSelect.innerHTML = `
            <option value="">Seleccione Campo</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_CAMPO}">Sin Campo</option>
          `;
        });

        // Evento para filtrar campos al cambiar de congregación
        congregacionSelect.addEventListener('change', () => {
          const congregacionId = congregacionSelect.value;
          const camposFiltrados = this.campos.filter((c) => c.congregacion_id === Number(congregacionId));
          campoSelect.innerHTML = `
            <option value="">Seleccione Campo</option>
            <option value="${CONGREGACION_ID.SIN_CONGREGACION_CAMPO}">Sin Campo</option>
          `;
          camposFiltrados.forEach((c) => {
            campoSelect.innerHTML += `<option value="${c.id}">${escaparHtml(c.campo)}</option>`;
          });
        });
      },
      preConfirm: () => {
        const pais = (document.getElementById('swalPais') as HTMLSelectElement).value;
        const congregacion = (document.getElementById('swalCongregacion') as HTMLSelectElement).value;
        const campo = (document.getElementById('swalCampo') as HTMLSelectElement).value;

        if (!pais || !congregacion || !campo) {
          Swal.showValidationMessage('Por favor complete todos los campos');
        }

        return { pais: Number(pais), congregacion: Number(congregacion), campo: Number(campo) };
      },
    }).then((result) => {
      if (result.isConfirmed) {
        this.transferirUsuario.emit({ ...result.value, id });
        Swal.fire('Procesando...', 'Enviando la información al servidor.', 'info');
      }
    });
  }
}
