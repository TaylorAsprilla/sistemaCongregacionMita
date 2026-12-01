import Swal from 'sweetalert2';
import {
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  SimpleChanges,
  OnInit,
  OnChanges,
  inject,
} from '@angular/core';
import { FormBuilder, FormControl, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { ESTADO_SOLICITUD_MULTIMEDIA_ENUM } from 'src/app/core/enums/solicitudMultimendia.enum';
import {
  UsuarioQueRegistraInterface,
  UsuarioSolicitudInterface,
} from 'src/app/core/interfaces/solicitud-multimedia.interface';
import { UsuarioSolicitudMultimediaModel } from 'src/app/core/models/usuario-solicitud.model';
import { ROLES, RUTAS } from 'src/app/routes/menu-items';
import { CommonModule, DecimalPipe } from '@angular/common';
import { NumeroMitaPipe } from 'src/app/pipes/numeroMita/numero-mita.pipe';
import { NgxPaginationModule } from 'ngx-pagination';
import { TelegramPipe } from 'src/app/pipes/telegram/telegram.pipe';
import { WhatsappPipe } from 'src/app/pipes/whatsapp/whatsapp.pipe';
import { PermisosDirective } from 'src/app/directive/permisos/permisos.directive';
import { CalcularEdadPipe } from 'src/app/pipes/calcularEdad/calcular-edad.pipe';
import { ExportarExcelService } from 'src/app/services/exportar-excel/exportar-excel.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { AvatarUsuarioComponent } from 'src/app/shared/avatar-usuario/avatar-usuario.component';
import { escaparHtml } from 'src/app/core/utils/escapar-html';

@Component({
  selector: 'app-solicitudes-multimedia',
  standalone: true,
  imports: [
    NumeroMitaPipe,
    AvatarUsuarioComponent,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NgxPaginationModule,
    TelegramPipe,
    WhatsappPipe,
    PermisosDirective,
    DecimalPipe,
    CalcularEdadPipe,
  ],
  templateUrl: './solicitudes-multimedia.component.html',
  styleUrl: './solicitudes-multimedia.component.scss',
})
export class SolicitudesMultimediaComponent implements OnInit, OnChanges {
  private router = inject(Router);
  private formBuilder = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private exportarExcelService = inject(ExportarExcelService);
  private usuarioService = inject(UsuarioService);

  @Input() solicitudes: UsuarioSolicitudMultimediaModel[] = [];
  @Input() usuarioId: number;

  @Input() nombreArchivo: string = '';

  @Output() crearAccesoMultimedia: EventEmitter<UsuarioSolicitudInterface> =
    new EventEmitter<UsuarioSolicitudInterface>();

  @Output() denegarAccesoMultimedia: EventEmitter<UsuarioSolicitudInterface> =
    new EventEmitter<UsuarioSolicitudInterface>();

  @Output() eliminarSolicitudMultimedia: EventEmitter<UsuarioSolicitudMultimediaModel> =
    new EventEmitter<UsuarioSolicitudMultimediaModel>();

  @Output() extenderAccesoMultimedia: EventEmitter<UsuarioSolicitudInterface> =
    new EventEmitter<UsuarioSolicitudInterface>();

  filteredSolicitudes: UsuarioSolicitudMultimediaModel[] = [];

  paises = new FormControl();
  congregaciones = new FormControl();
  campos = new FormControl();
  estados = new FormControl();
  filterForm: FormGroup;
  pagina = 1;
  pageSize = 50;

  solicitudSeleccionada: UsuarioSolicitudMultimediaModel | null = null;
  filaExpandida: number | null = null;
  selectedContact: number | null = null;

  paisesList: string[] = [];
  congregacionesList: string[] = [];
  camposList: string[] = [];
  estadosList: string[] = [];

  paisSeleccionado: string = '';
  congregacionSeleccionada: string = '';

  filterText: string = '';

  mostrarFiltros: boolean = false;

  // Propiedades para el ordenamiento
  sortColumn: string = '';
  sortDirection: 'asc' | 'desc' = 'asc';

  estadoColors: { [key in ESTADO_SOLICITUD_MULTIMEDIA_ENUM]: string } = {
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.DENEGADA]: 'badge-danger', // Color rojo
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.APROBADA]: 'badge-success', // Color verde
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.ELIMINADA]: 'badge-secondary', // Color gris
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.PENDIENTE]: 'badge-warning', // Color amarillo
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.CADUCADA]: 'badge-dark',
    [ESTADO_SOLICITUD_MULTIMEDIA_ENUM.EMAIL_NO_VERIFICADO]: 'badge-info',
  };

  get estadosSolicitud() {
    return ESTADO_SOLICITUD_MULTIMEDIA_ENUM;
  }

  get ROLES() {
    return ROLES;
  }

  ngOnInit(): void {
    this.filterForm = this.formBuilder.group({
      paises: ['', Validators.required],
      congregaciones: ['', Validators.required],
      campos: ['', Validators.required],
      estados: ['', Validators.required],
      filtroGeneral: ['', Validators.required],
    });

    this.filterForm.valueChanges.subscribe(() => {
      this.applyFilter(); // Aplica el filtro cuando cambie cualquier campo
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['solicitudes']?.currentValue) {
      this.solicitudes = this.mapSolicitudes(this.solicitudes);
      this.filteredSolicitudes = [...this.solicitudes]; // Usar una copia para evitar modificaciones accidentales
      this.transformarFiltros();
    }
  }

  mapSolicitudes(data: UsuarioSolicitudMultimediaModel[]): UsuarioSolicitudMultimediaModel[] {
    return data.map(
      (item: UsuarioSolicitudMultimediaModel) =>
        new UsuarioSolicitudMultimediaModel(
          item.id,
          item.primerNombre,
          item.segundoNombre,
          item.primerApellido,
          item.segundoApellido,
          item.numeroCelular,
          item.email,
          item.fechaNacimiento,
          item.direccion,
          item.ciudadDireccion,
          item.departamentoDireccion,
          item.paisDireccion,
          item.login,
          item.solicitudes,
          item.tipoMiembro,
          item.usuarioCongregacion,
        ),
    );
  }

  transformarFiltros(): void {
    const paisesSet = new Set<string>();
    const congregacionesSet = new Set<string>();
    const camposSet = new Set<string>();
    const estadosSet = new Set<string>();

    this.solicitudes.forEach((solicitud) => {
      paisesSet.add(solicitud.pais || '');
      congregacionesSet.add(solicitud.congregacion || '');
      camposSet.add(solicitud.campo || '');
      estadosSet.add(solicitud.estadoUltimaSolicitud || '');
    });

    this.paisesList = Array.from(paisesSet);
    this.congregacionesList = Array.from(congregacionesSet);
    this.camposList = Array.from(camposSet);
    this.estadosList = Array.from(estadosSet);
  }

  applyFilter(): void {
    const { paises, congregaciones, campos, estados, filtroGeneral } = this.filterForm.value;

    this.filteredSolicitudes = this.solicitudes.filter((solicitud) => {
      return (
        (paises ? solicitud.pais === paises : true) &&
        (congregaciones ? solicitud.congregacion === congregaciones : true) &&
        (campos ? solicitud.campo === campos : true) &&
        (estados ? solicitud.estadoUltimaSolicitud === estados : true) &&
        (filtroGeneral ? this.coincideFiltroGeneral(solicitud, filtroGeneral) : true)
      );
    });
    this.pagina = 1;
  }

  coincideFiltroGeneral(solicitud: any, filtro: string): boolean {
    // Función segura para manejar strings nulos
    const getSafeString = (value: string | undefined | null): string => (value ? value.toLowerCase().trim() : '');

    const numeroMita = solicitud.id ? solicitud.id.toString() : '';
    const nombreCompleto = getSafeString(solicitud.nombreCompleto);
    const email = getSafeString(solicitud.email);
    const numeroCelular = getSafeString(solicitud.numeroCelular);

    // Dividir el filtro en palabras individuales
    const palabrasFiltro = filtro.toLowerCase().trim().split(/\s+/);

    // Verificar si todas las palabras del filtro coinciden en alguno de los campos
    return palabrasFiltro.every(
      (palabra) =>
        nombreCompleto.includes(palabra) ||
        email.includes(palabra) ||
        numeroCelular.includes(palabra) ||
        numeroMita.includes(palabra),
    );
  }

  onTableDataChange(event: any) {
    this.pagina = event;
  }

  onPaisChange(): void {
    const selectedPais = this.filterForm.get('paises')?.value;

    // Filtrar las solicitudes según el país seleccionado
    this.filteredSolicitudes = this.solicitudes.filter((solicitud) => {
      return !selectedPais || solicitud.pais === selectedPais;
    });

    // Resetear el campo 'campos' del formulario
    this.filterForm.get('campos')?.reset('');
    this.filterForm.get('congregaciones')?.reset('');

    // Actualizar las congregaciones disponibles según el país seleccionado
    this.actualizarCongregacionesDisponibles(selectedPais);

    // Si no hay congregaciones para el país, resetear el valor de 'congregaciones'
    if (!this.congregacionesList.length) {
      this.filterForm.get('congregaciones')?.setValue('');
    }

    // Aplicar el filtro de nuevo para que se actualice la vista
    this.applyFilter();
  }

  onCongregacionChange(): void {
    const selectedCongregacion = this.filterForm.get('congregaciones')?.value;

    // Actualizar la lista de campos disponibles según la congregación seleccionada
    this.actualizarCamposDisponibles(selectedCongregacion);

    // Resetear el campo 'campos' del formulario
    this.filterForm.get('campos')?.reset('');

    // Aplicar el filtro de nuevo para que se actualice la vista
    this.applyFilter();
  }
  // Método que actualiza la lista de congregaciones
  actualizarCongregacionesDisponibles(pais: string): void {
    const congregacionesSet = new Set<string>();
    this.solicitudes.forEach((solicitud) => {
      if (solicitud.pais === pais) {
        congregacionesSet.add(solicitud.congregacion || '');
      }
    });

    this.congregacionesList = [...congregacionesSet];
    this.cdr.detectChanges(); // Forzar la detección de cambios
  }

  actualizarCamposDisponibles(congregacion: string): void {
    const camposSet = new Set<string>();
    this.solicitudes.forEach((solicitud) => {
      if (solicitud.congregacion === congregacion) {
        camposSet.add(solicitud.campo || '');
      }
    });

    this.camposList = [...camposSet];
    this.cdr.detectChanges();
  }

  limpiarFiltros(): void {
    // Resetear todos los campos del formulario a su valor por defecto
    this.filterForm.reset({
      paises: '',
      congregaciones: '',
      campos: '',
      estados: '',
      filtroGeneral: '',
    });

    // Aplicar el filtro sin ningún valor (esto limpiará las solicitudes filtradas)
    this.applyFilter();
  }

  crearSolicitud() {
    const nuevo = 'nuevo';
    this.router.navigateByUrl(`${RUTAS.SISTEMA}/${RUTAS.SOLICITUD_MULTIMEDIA}/${nuevo}`);
  }

  emitirCrearAccesoMultimedia(solicitud: UsuarioSolicitudInterface) {
    this.crearAccesoMultimedia.emit(solicitud);
  }

  calcularFechaDeAprobacion(opcion: string): Date | null {
    const cantidad = parseInt(opcion);

    if (isNaN(cantidad) || cantidad <= 0) {
      console.error('La opción debe ser un número entero positivo.');
      return null; // Devolver nulo si la conversión no fue exitosa o si es un número inválido
    }

    const hoy = new Date();
    const fechaFutura = new Date(hoy.getTime() + cantidad * 24 * 60 * 60 * 1000); // Calcular la fecha futura en milisegundos

    return fechaFutura;
  }

  emitirEliminarSolicitudMultimedia(solicitud: UsuarioSolicitudMultimediaModel) {
    this.eliminarSolicitudMultimedia.emit(solicitud);
  }

  emitirDenegarAccesoMultimedia(solicitud: UsuarioSolicitudInterface): void {
    this.denegarAccesoMultimedia.emit(solicitud);
  }

  emitirExtenderAccesoMultimedia(solicitud: UsuarioSolicitudInterface): void {
    this.extenderAccesoMultimedia.emit(solicitud);
  }

  toggleExpand(index: number, solicitud: UsuarioSolicitudMultimediaModel): void {
    this.solicitudSeleccionada = solicitud;
    // Si la fila ya está expandida, la colapsamos
    if (this.filaExpandida === index) {
      this.filaExpandida = null;
    } else {
      this.filaExpandida = index;
    }
  }

  handleError(error: any) {
    console.error(error);
    Swal.fire({
      title: 'Error',
      icon: 'error',
      html: `Ocurrió un error al cargar las solicitudes de acceso a CMAR LIVE. <br> ${escaparHtml(error?.error?.msg)}`,
    });
  }

  formatTiempoSugerido(dias: number): string {
    if (dias < 30) {
      return `${dias} días`;
    } else if (dias < 365) {
      const meses = Math.floor(dias / 30);
      return meses === 1 ? '1 Mes' : `${meses} Meses`;
    } else {
      const años = Math.floor(dias / 365);
      return años === 1 ? '1 Año' : `${años} Años`;
    }
  }

  toggleIcons(solicitud: UsuarioSolicitudInterface) {
    this.selectedContact = this.selectedContact === solicitud.id ? null : solicitud.id;
  }

  toggleFiltros(): void {
    this.mostrarFiltros = !this.mostrarFiltros;
  }

  get puedeExportarAuditoria(): boolean {
    return this.usuarioService.usuario?.usuarioPermiso?.some(
      ({ permiso }) => permiso?.toUpperCase().trim() === ROLES.ADMINISTRADOR,
    ) ?? false;
  }

  exportarDatosFiltrados(): void {
    const datosParaExportar = this.puedeExportarAuditoria
      ? this.datosAuditoria()
      : this.filteredSolicitudes.map((solicitud) => ({
          Numero_mita: solicitud.id,
          Nombre: solicitud.nombreCompleto,
          Email: solicitud.email,
          Celular: solicitud.numeroCelular,
          Congregacion: solicitud.congregacion,
          Campo: solicitud.campo,
          Estado: solicitud.estadoUltimaSolicitud,
          Razon_solicitud: solicitud.ultimaSolicitud?.razonSolicitud?.solicitud ?? '',
          Otra_razon: solicitud.ultimaSolicitud?.otraRazon ?? '',
          Usuario_registra: this.nombreResponsable(solicitud.ultimaSolicitud?.usuarioQueRegistra),
          Fecha_registro: this.fechaExportacion(solicitud.ultimaSolicitud?.createdAt),
          Fecha_aprobacion: this.fechaExportacion(solicitud.ultimaSolicitud?.fechaAprobacion),
          Duracion_aprobada_dias: solicitud.ultimaSolicitud?.duracionAprobadaDias ?? '',
          Aprobado_hasta: this.fechaExportacion(solicitud.ultimaSolicitud?.tiempoAprobacion),
        }));
    if (datosParaExportar.length === 0) {
      Swal.fire('Sin solicitudes', 'No hay solicitudes para exportar con los filtros actuales.', 'info');
      return;
    }
    this.exportarExcelService.exportToExcel(datosParaExportar, this.nombreArchivo || 'Solicitudes_multimedia');
  }

  private nombreResponsable(usuario: UsuarioQueRegistraInterface | null | undefined): string {
    return [usuario?.primerNombre, usuario?.segundoNombre, usuario?.primerApellido, usuario?.segundoApellido]
      .filter(Boolean)
      .join(' ');
  }

  private fechaExportacion(valor: string | Date | null | undefined): string {
    return valor instanceof Date ? valor.toISOString() : valor ?? '';
  }

  private datosAuditoria() {
    const nombreCompleto = (usuario: UsuarioQueRegistraInterface | null | undefined): string =>
      this.nombreResponsable(usuario);
    const booleano = (valor: boolean | null | undefined): string =>
      valor == null ? '' : valor ? 'Sí' : 'No';
    const fecha = (valor: string | Date | null | undefined): string =>
      this.fechaExportacion(valor);

    return this.filteredSolicitudes.flatMap((usuario) =>
      usuario.solicitudes.map((solicitud) => ({
        Numero_mita: usuario.id,
        Nombre: nombreCompleto(usuario),
        Email: usuario.email,
        Celular: usuario.numeroCelular ?? '',
        Fecha_nacimiento: fecha(usuario.fechaNacimiento),
        Tipo_miembro: usuario.tipoMiembro?.miembro ?? '',
        Direccion: usuario.direccion ?? '',
        Ciudad_direccion: usuario.ciudadDireccion ?? '',
        Departamento_direccion: usuario.departamentoDireccion ?? '',
        Pais_direccion: usuario.paisDireccion ?? '',
        Login: usuario.login ?? '',
        Pais: usuario.pais,
        Congregacion: usuario.congregacion,
        Campo: usuario.campo,
        ID_obrero_pais: usuario.usuarioCongregacion?.pais?.obreroEncargado?.id ?? '',
        Obrero_pais: nombreCompleto(usuario.usuarioCongregacion?.pais?.obreroEncargado),
        ID_obrero_congregacion: usuario.usuarioCongregacion?.congregacion?.obreroEncargado?.id ?? '',
        Obrero_congregacion: nombreCompleto(usuario.usuarioCongregacion?.congregacion?.obreroEncargado),
        ID_obrero_campo: usuario.usuarioCongregacion?.campo?.obreroEncargado?.id ?? '',
        Obrero_campo: nombreCompleto(usuario.usuarioCongregacion?.campo?.obreroEncargado),
        ID_solicitud: solicitud.id,
        Estado: solicitud.estado,
        Fecha_creacion: fecha(solicitud.createdAt),
        Fecha_ultima_actualizacion: fecha(solicitud.updatedAt),
        Email_verificado: booleano(solicitud.emailVerificado),
        Terminos_aceptados: booleano(solicitud.terminos),
        Razon_solicitud: solicitud.razonSolicitud?.solicitud ?? '',
        Otra_razon: solicitud.otraRazon ?? '',
        Tiempo_distancia: solicitud.tiempoDistancia ?? '',
        Congregacion_cercana: solicitud.congregacionCercana ?? '',
        Hora_templo_mas_cercano: solicitud.horaTemploMasCercano ?? '',
        Tipo_transporte: solicitud.opcionTransporte?.tipoTransporte ?? '',
        Persona_encamada: booleano(solicitud.personaEncamada),
        Persona_encargada: solicitud.personaEncargada ?? '',
        Celular_persona_encargada: solicitud.celularPersonaEncargada ?? '',
        Parentesco: solicitud.parentesco?.nombre ?? '',
        Enfermedad_cronica: booleano(solicitud.enfermedadCronica),
        Enfermedad_que_padece: solicitud.enfermedadQuePadece ?? '',
        Tipo_estudio: solicitud.tipoEstudio?.estudio ?? '',
        Pais_donde_estudia: solicitud.paisDondeEstudia ?? '',
        Ciudad_donde_estudia: solicitud.ciudadDondeEstudia ?? '',
        Fin_periodo_estudio: fecha(solicitud.duracionDelPeriodoDeEstudio),
        Base_militar: solicitud.baseMilitar ?? '',
        Tiempo_sugerido_dias: solicitud.tiempoSugerido ?? '',
        Fecha_vencimiento_aprobacion: fecha(solicitud.tiempoAprobacion),
        Fecha_aprobacion: fecha(solicitud.fechaAprobacion),
        Duracion_aprobada_dias: solicitud.duracionAprobadaDias ?? '',
        Observaciones: solicitud.observaciones ?? '',
        Motivo_negacion: solicitud.motivoDeNegacion ?? '',
        ID_usuario_registra: solicitud.usuarioQueRegistra?.id ?? '',
        Usuario_registra: nombreCompleto(solicitud.usuarioQueRegistra),
        ID_usuario_aprobo: solicitud.usuarioQueAprobo?.id ?? '',
        Usuario_aprobo: nombreCompleto(solicitud.usuarioQueAprobo),
      })),
    );
  }

  /**
   * Ordena la tabla por la columna especificada
   * @param column - Nombre de la columna a ordenar
   */
  sortTable(column: string): void {
    // Si ya está ordenando por esta columna, cambiar dirección
    if (this.sortColumn === column) {
      this.sortDirection = this.sortDirection === 'asc' ? 'desc' : 'asc';
    } else {
      // Nueva columna, empezar con orden ascendente
      this.sortColumn = column;
      this.sortDirection = 'asc';
    }

    // Realizar el ordenamiento
    this.filteredSolicitudes.sort((a, b) => {
      let valueA: any;
      let valueB: any;

      switch (column) {
        case 'id':
          valueA = a.id || 0;
          valueB = b.id || 0;
          break;
        case 'nombre':
          valueA = a.nombreCompleto?.toLowerCase() || '';
          valueB = b.nombreCompleto?.toLowerCase() || '';
          break;
        case 'email':
          valueA = a.email?.toLowerCase() || '';
          valueB = b.email?.toLowerCase() || '';
          break;
        case 'celular':
          valueA = a.numeroCelular || '';
          valueB = b.numeroCelular || '';
          break;
        case 'pais':
          valueA = a.pais?.toLowerCase() || '';
          valueB = b.pais?.toLowerCase() || '';
          break;
        case 'congregacion':
          valueA = a.congregacion?.toLowerCase() || '';
          valueB = b.congregacion?.toLowerCase() || '';
          break;
        case 'campo':
          valueA = a.campo?.toLowerCase() || '';
          valueB = b.campo?.toLowerCase() || '';
          break;
        case 'estado':
          valueA = a.estadoUltimaSolicitud?.toLowerCase() || '';
          valueB = b.estadoUltimaSolicitud?.toLowerCase() || '';
          break;
        default:
          return 0;
      }

      // Comparar valores
      let comparison = 0;
      if (valueA > valueB) {
        comparison = 1;
      } else if (valueA < valueB) {
        comparison = -1;
      }

      // Aplicar dirección de ordenamiento
      return this.sortDirection === 'asc' ? comparison : -comparison;
    });
  }

  /**
   * Devuelve el icono apropiado para el encabezado de la columna
   * @param column - Nombre de la columna
   * @returns Clase del icono a mostrar
   */
  getSortIcon(column: string): string {
    if (this.sortColumn !== column) {
      return 'fas fa-sort'; // Icono neutral cuando no está ordenado
    }
    return this.sortDirection === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
  }
}
