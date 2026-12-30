import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CommonModule } from '@angular/common';
import { LocalDatePipe } from 'src/app/pipes/localDate/local-date.pipe';
import { ActivatedRoute, Router } from '@angular/router';
import { forkJoin } from 'rxjs';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { InformeService } from 'src/app/services/informe/informe.service';
import { ActividadService } from 'src/app/services/actividad/actividad.service';
import { ActividadEconomicaService } from 'src/app/services/actividad-economica/actividad-economica.service';
import { MetaService } from 'src/app/services/meta/meta.service';
import { VisitaService } from 'src/app/services/visita/visita.service';
import { SituacionVisitaService } from 'src/app/services/situacion-visita/situacion-visita.service';
import { LogroService } from 'src/app/services/logro/logro.service';
import { DiezmoService } from 'src/app/services/diezmo/diezmo.service';
import { AspectoEspiritualService } from 'src/app/services/aspecto-espiritual/aspecto-espiritual.service';
import { AsuntoPendienteService } from 'src/app/services/asunto-pendiente/asunto-pendiente.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { TipoActividadService } from 'src/app/services/tipo-actividad/tipo-actividad.service';
import { TipoActividadEconomicaService } from 'src/app/services/tipo-actividad-economica/tipo-actividad-economica.service';
import { VisitaModel, totalizarVisitas } from 'src/app/core/models/visita.model';
import { SituacionVisitaModel } from 'src/app/core/models/situacion-visita.model';
import { LogroModel } from 'src/app/core/models/logro.model';
import { MetaModel } from 'src/app/core/models/meta.model';
import { ActividadModel } from 'src/app/core/models/actividad.model';
import { ActividadEconomicaModel } from 'src/app/core/models/actividad-economica.model';
import { DiezmoModel } from 'src/app/core/models/diezmo.model';
import { AspectoEspiritualModel } from 'src/app/core/models/aspecto-espiritual.model';
import { AsuntoPendienteModel, obtenerEtiquetaTipoAsunto } from 'src/app/core/models/asunto-pendiente.model';
import { TipoActividadModel } from 'src/app/core/models/tipo-actividad.model';
import { TipoActividadEconomicaModel } from 'src/app/core/models/tipo-actividad-economica.model';
import Swal from 'sweetalert2';
import { RUTAS } from 'src/app/routes/menu-items';
import {
  obtenerFechasPeriodoInforme,
  obtenerPeriodoInforme,
  obtenerPeriodoInformeDesdeFecha,
} from 'src/app/core/utils/periodo-informe';
import { AvatarUsuarioComponent } from 'src/app/shared/avatar-usuario/avatar-usuario.component';

@Component({
  selector: 'app-ver-informe',
  templateUrl: './ver-informe.component.html',
  styleUrls: ['./ver-informe.component.scss'],
  standalone: true,
  imports: [CommonModule, LocalDatePipe, AvatarUsuarioComponent],
})
export class VerInformeComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private usuarioService = inject(UsuarioService);
  private tipoActividadService = inject(TipoActividadService);
  private tipoActividadEconomicaService = inject(TipoActividadEconomicaService);
  private informeService = inject(InformeService);
  private actividadService = inject(ActividadService);
  private actividadEconomicaService = inject(ActividadEconomicaService);
  private metaService = inject(MetaService);
  private visitaService = inject(VisitaService);
  private situacionVisitaService = inject(SituacionVisitaService);
  private logroService = inject(LogroService);
  private diezmoService = inject(DiezmoService);
  private aspectoEspiritualService = inject(AspectoEspiritualService);
  private asuntoPendienteService = inject(AsuntoPendienteService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  cargando: boolean = false;
  descargandoPDF: boolean = false;
  informeIdParam: number | null = null;
  informesDisponibles: { id: number; etiqueta: string }[] = [];
  informeConsultaId: number | null = null;
  informeCargado = false;
  /** El informe mostrado es de práctica (capacitación): no es un dato real. */
  informeDePractica = false;

  // Información del usuario
  nombreUsuario: string = '';
  fechaActual: Date = new Date();
  congregacionPais: string = 'N/A';
  congregacionCiudad: string = 'N/A';
  congregacionCampo: string = 'N/A';
  responsablesInforme: {
    usuario_id: number | null;
    nombre_responsable: string;
    tipo_responsabilidad: string;
  }[] = [];

  // Información del trimestre
  trimestre: string = '';
  numeroTrimestre: number = 1;
  anioTrimestre: number = new Date().getFullYear();

  // Datos del informe
  actividades: ActividadModel[] = [];
  actividadesEclesiasticas: ActividadModel[] = [];
  actividadesEconomicas: ActividadEconomicaModel[] = [];
  metas: MetaModel[] = [];
  visitas: VisitaModel[] = [];
  situacionVisitas: SituacionVisitaModel[] = [];
  logros: LogroModel[] = [];
  diezmos: DiezmoModel[] = [];
  aspectosEspirituales: AspectoEspiritualModel[] = [];
  asuntosPendientes: AsuntoPendienteModel[] = [];
  tiposActividad: TipoActividadModel[] = [];
  tiposActividadEconomica: TipoActividadEconomicaModel[] = [];

  ngOnInit(): void {
    // Verificar si viene un ID de informe por parámetro de ruta
    this.route.params.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      if (params['id']) {
        this.informeIdParam = Number(params['id']);
      }
    });

    if (!this.informeIdParam) {
      this.nombreUsuario = 'Información histórica no disponible';
    }
    this.cargarTiposActividad();
    this.cargarTiposActividadEconomica();
    this.calcularTrimestre();
    this.verificarYCargarInforme();
  }

  /**
   * Carga los tipos de actividad
   */
  private cargarTiposActividad(): void {
    this.tipoActividadService
      .getTipoActividad()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tipos: TipoActividadModel[]) => {
          this.tiposActividad = tipos;
        },
        error: (error) => {
          console.error('Error al cargar tipos de actividad:', error);
        },
      });
  }

  /**
   * Carga los tipos de actividad económica
   */
  private cargarTiposActividadEconomica(): void {
    this.tipoActividadEconomicaService
      .getTipoActividadEconomica()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (tipos: TipoActividadEconomicaModel[]) => {
          this.tiposActividadEconomica = tipos;
        },
        error: (error) => {
          console.error('Error al cargar tipos de actividad económica:', error);
        },
      });
  }

  /**
   * Busca el nombre del tipo de actividad por ID
   */
  buscarNombreTipoActividad(idTipoActividad: number): string {
    const tipo = this.tiposActividad.find((t) => t.id === idTipoActividad);
    return tipo?.nombre || 'N/A';
  }

  /**
   * Calcula el trimestre actual y sus meses
   */
  private calcularTrimestre(): void {
    const periodo = obtenerPeriodoInforme();
    this.numeroTrimestre = periodo.trimestre;
    this.anioTrimestre = periodo.anio;
    this.actualizarNombreTrimestre();
  }

  private actualizarNombreTrimestre(): void {
    switch (this.numeroTrimestre) {
      case 1:
        this.trimestre = 'Enero, Febrero y Marzo';
        break;
      case 2:
        this.trimestre = 'Abril, Mayo y Junio';
        break;
      case 3:
        this.trimestre = 'Julio, Agosto y Septiembre';
        break;
      case 4:
        this.trimestre = 'Octubre, Noviembre y Diciembre';
        break;
    }
  }

  /**
   * Verifica si hay un informe activo y carga sus datos
   */
  private verificarYCargarInforme(): void {
    const informeId = this.informeIdParam;
    if (!informeId) {
      this.intentarCargarInformeActivo();
      return;
    }

    this.cargarInformePorId(informeId);
  }

  seleccionarInformeConsulta(id: string): void {
    const informe = this.informesDisponibles.find((opcion) => opcion.id === Number(id));
    if (!informe || this.cargando) return;
    this.cargarInformePorId(informe.id);
  }

  private cargarInformePorId(informeId: number): void {
    this.informeConsultaId = informeId;
    this.informeCargado = false;
    this.cargando = true;
    this.informeService
      .getInforme(informeId)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (informe: any) => {
          const informeData = informe?.informacioninforme || informe?.[0];
          if (informeData) {
            this.actualizarPeriodoDesdeInforme(informeData);
            this.cargarInformacionUnidadInforme(informeData);
            this.cargarDatosInforme(informeId);
          } else {
            this.cargando = false;
            console.error('No se encontró el informe solicitado:', informeId);
            Swal.fire({
              title: 'Error',
              text: 'No se encontró el informe solicitado.',
              icon: 'error',
            });
          }
        },
        error: (error) => {
          this.cargando = false;
          console.error('Error al cargar el informe solicitado:', error);
          Swal.fire({
            title: 'Error',
            text: 'No se pudo cargar el informe.',
            icon: 'error',
          });
        },
      });
  }

  private actualizarPeriodoDesdeInforme(informe: { periodo?: string | null; createdAt?: string } | null): void {
    const fechaPeriodo = informe?.periodo || informe?.createdAt;
    if (!fechaPeriodo) {
      return;
    }

    const periodo = obtenerPeriodoInformeDesdeFecha(fechaPeriodo);
    if (!periodo) {
      console.error('No se pudo determinar el trimestre del informe:', fechaPeriodo);
      return;
    }

    this.numeroTrimestre = periodo.trimestre;
    this.anioTrimestre = periodo.anio;
    this.actualizarNombreTrimestre();
  }

  /**
   * Ofrece los informes abiertos de las Congregaciones asignadas para consulta.
   */
  private intentarCargarInformeActivo(): void {
    const usuarioId = this.usuarioService.usuario?.id;

    if (!usuarioId) {
      console.error('❌ No hay usuario autenticado');
      this.mostrarErrorSinInforme();
      return;
    }

    const { fechaInicio } = this.obtenerFechasTrimestreActual();

    this.cargando = true;
    this.informeService
      .getMisResponsabilidades(fechaInicio)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (response) => {
          const tipos = {
            PAIS: 'Congregación País',
            CONGREGACION: 'Congregación Ciudad',
            CAMPO: 'Congregación Campo',
          };
          this.informesDisponibles = response.ambitos.flatMap((ambito) =>
            ambito.informe?.estado === 'Abierto'
              ? [{
                  id: ambito.informe.id,
                  etiqueta: `${ambito.nombre_unidad} — ${tipos[ambito.tipo_congregacion]}${ambito.nombre_pais && ambito.tipo_congregacion !== 'PAIS' ? ` · ${ambito.nombre_pais}` : ''}`,
                }]
              : [],
          );
          this.informesDisponibles.push(
            ...response.legados.map((informe) => ({
              id: informe.id,
              etiqueta: `Informe anterior #${informe.id} — Congregación no identificada`,
            })),
          );
          const seleccionado = this.informesDisponibles.find(
            (informe) => informe.id === this.informeService.informeActivoId,
          ) ?? this.informesDisponibles[0];
          if (seleccionado) {
            this.cargarInformePorId(seleccionado.id);
          } else {
            this.cargando = false;
            console.warn('⚠️ No se encontró informe activo');
            this.mostrarErrorSinInforme();
          }
        },
        error: (error) => {
          console.error('❌ Error al cargar informe activo:', error);
          this.cargando = false;
          this.mostrarErrorSinInforme();
        },
      });
  }

  /**
   * Muestra el mensaje de error cuando no hay informe activo
   */
  private mostrarErrorSinInforme(): void {
    Swal.fire({
      title: 'Sin informe activo',
      text: 'No hay un informe activo. Por favor, genera un informe primero.',
      icon: 'warning',
      confirmButtonText: 'Ir a Informes',
    }).then(() => {
      this.router.navigateByUrl(this.informeService.rutaPaginaInforme);
    });
  }

  /**
   * Obtiene las fechas de inicio y fin del trimestre actual
   */
  private obtenerFechasTrimestreActual(): { fechaInicio: string; fechaFin: string } {
    const periodo = obtenerFechasPeriodoInforme();

    return {
      fechaInicio: periodo.min,
      fechaFin: periodo.max,
    };
  }

  private cargarInformacionUnidadInforme(informe: any): void {
    const unidad = informe.unidad ?? informe;
    this.informeDePractica = informe.es_prueba === true;
    const sinSnapshot = 'Información histórica no disponible';
    this.responsablesInforme = Array.isArray(informe.responsables)
      ? informe.responsables
      : [];
    const responsablePrincipal = this.responsablesInforme.find(
      (responsable) =>
        responsable.tipo_responsabilidad === 'PRINCIPAL' ||
        responsable.tipo_responsabilidad === 'OBRERO_PAIS',
    );
    this.nombreUsuario =
      responsablePrincipal?.nombre_responsable ??
      this.responsablesInforme[0]?.nombre_responsable ??
      sinSnapshot;
    this.congregacionPais = unidad.nombre_pais ?? sinSnapshot;
    this.congregacionCiudad = unidad.nombre_congregacion ?? sinSnapshot;
    this.congregacionCampo = unidad.nombre_campo ?? sinSnapshot;
  }

  /**
   * Carga todos los datos del informe en paralelo, ya filtrados por el backend según informeId
   */
  private cargarDatosInforme(informeId: number): void {
    this.cargando = true;

    forkJoin({
      actividades: this.actividadService.getActividadesByInforme(informeId),
      actividadesEconomicas: this.actividadEconomicaService.getActividadEconomicaByInforme(informeId),
      metas: this.metaService.getMetasByInforme(informeId),
      visitas: this.visitaService.getVisitasByInforme(informeId),
      situacionVisitas: this.situacionVisitaService.getSituacionVisitasByInforme(informeId),
      logros: this.logroService.getLogrosByInforme(informeId),
      diezmos: this.diezmoService.getDiezmosByInforme(informeId),
      aspectosEspirituales: this.aspectoEspiritualService.getAspectosEspiritualesByInforme(informeId),
      asuntosPendientes: this.asuntoPendienteService.getAsuntosPendientesByInforme(informeId),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (datos) => {
          // Solo se filtra el estado activo; el informe_id ya lo filtró el backend
          this.actividades = (datos.actividades || []).filter((a: any) => a.estado !== false);
          this.actividadesEclesiasticas = this.actividades;

          this.actividadesEconomicas = (datos.actividadesEconomicas || []).filter((a: any) => a.estado !== false);

          this.metas = (datos.metas || []).filter((m: any) => m.estado !== false);
          this.visitas = (datos.visitas || []).filter((v: any) => v.estado !== false);
          this.situacionVisitas = (datos.situacionVisitas || []).filter((s: any) => s.estado !== false);
          this.logros = (datos.logros || []).filter((l: any) => l.estado !== false);
          this.diezmos = (datos.diezmos || []).filter((d: any) => d.estado !== false);
          this.aspectosEspirituales = (datos.aspectosEspirituales || []).filter((a: any) => a.estado !== false);
          this.asuntosPendientes = (datos.asuntosPendientes || []).filter((a: any) => a.estado !== false);

          this.informeCargado = true;
          this.cargando = false;
        },
        error: (error) => {
          this.cargando = false;
          Swal.fire({
            title: 'Error',
            text: 'No se pudieron cargar los datos del informe',
            icon: 'error',
          });
        },
      });
  }

  /**
   * Obtiene el ordinal del trimestre (1er, 2do, 3er, 4to)
   */
  getOrdinalTrimestre(): string {
    switch (this.numeroTrimestre) {
      case 1:
        return '1er';
      case 2:
        return '2do';
      case 3:
        return '3er';
      case 4:
        return '4to';
      default:
        return '';
    }
  }

  /**
   * Descarga el informe como PDF usando pdfmake
   */
  descargarPDF(): void {
    this.descargandoPDF = true;

    try {
      // Definir el documento PDF
      const docDefinition: any = {
        pageSize: 'A4',
        pageMargins: [40, 60, 40, 60],
        content: [
          // Encabezado principal con mejor diseño
          {
            canvas: [
              {
                type: 'rect',
                x: 0,
                y: 0,
                w: 515,
                h: 120,
                r: 5,
                lineColor: '#3498db',
                lineWidth: 2,
              },
            ],
            margin: [0, 0, 0, 10],
          },
          {
            text: this.informeDePractica ? 'INFORME TRIMESTRAL (PRÁCTICA)' : 'INFORME TRIMESTRAL',
            style: 'header',
            alignment: 'center',
            margin: [0, -110, 0, 15],
          },
          {
            text: `${this.getOrdinalTrimestre()} Trimestre ${this.anioTrimestre}`,
            style: 'subheader',
            alignment: 'center',
            margin: [0, 0, 0, 8],
          },
          {
            text: this.trimestre,
            style: 'trimestre',
            alignment: 'center',
            margin: [0, 0, 0, 25],
          },

          // Información del usuario y congregación con mejor formato
          {
            table: {
              widths: ['*', '*'],
              body: [
                [
                  { text: 'Responsables:', style: 'infoLabel', border: [false, false, false, false] },
                  {
                    stack: this.obtenerNombresResponsables().map((nombre) => ({
                      text: nombre,
                      style: 'infoValue',
                    })),
                    border: [false, false, false, false],
                  },
                ],
                [
                  { text: 'Fecha:', style: 'infoLabel', border: [false, false, false, false] },
                  {
                    text: this.fechaActual.toLocaleDateString(),
                    style: 'infoValue',
                    border: [false, false, false, false],
                  },
                ],
                [
                  { text: 'País:', style: 'infoLabel', border: [false, false, false, false] },
                  { text: this.congregacionPais, style: 'infoValue', border: [false, false, false, false] },
                ],
                [
                  { text: 'Campo:', style: 'infoLabel', border: [false, false, false, false] },
                  { text: this.congregacionCampo, style: 'infoValue', border: [false, false, false, false] },
                ],
                [
                  { text: 'Congregación:', style: 'infoLabel', border: [false, false, false, false] },
                  { text: this.congregacionCiudad, style: 'infoValue', border: [false, false, false, false] },
                ],
              ],
            },
            margin: [40, 10, 40, 30],
          },

          // A. ACTIVIDADES ECLESIÁSTICAS
          { text: 'A. ACTIVIDADES ECLESIÁSTICAS', style: 'sectionTitle', pageBreak: 'before' },
          this.actividadesEclesiasticas.length > 0
            ? this.crearTablaActividades()
            : { text: 'No hay actividades eclesiásticas registradas.', style: 'noData' },

          // B. RESUMEN DE VISITAS REALIZADAS
          { text: 'B. RESUMEN DE VISITAS REALIZADAS', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.visitas.length > 0 ? this.crearTablaVisitas() : { text: 'No hay visitas registradas.', style: 'noData' },

          // C. SITUACIONES ENCONTRADAS DURANTE LAS VISITAS
          {
            text: 'C. SITUACIONES ENCONTRADAS DURANTE LAS VISITAS',
            style: 'sectionTitle',
            margin: [0, 20, 0, 10],
          },
          this.situacionVisitas.length > 0
            ? this.crearTablaSituaciones()
            : { text: 'No hay situaciones registradas.', style: 'noData' },

          // D. ASPECTO ESPIRITUAL Y PERSONAL
          {
            text: 'D. ACTIVIDADES RELACIONADAS AL ASPECTO ESPIRITUAL Y PERSONAL',
            style: 'sectionTitle',
            margin: [0, 20, 0, 10],
            pageBreak: 'before',
          },
          this.aspectosEspirituales.length > 0
            ? this.crearTablaAspectosEspirituales()
            : { text: 'No hay actividades espirituales registradas.', style: 'noData' },

          // E. ACTIVIDADES ECONÓMICAS
          { text: 'E. ACTIVIDADES ECONÓMICAS', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.actividadesEconomicas.length > 0
            ? this.crearTablaActividadesEconomicas()
            : { text: 'No hay actividades económicas registradas.', style: 'noData' },

          // F. RESUMEN DE DIEZMOS
          { text: 'F. RESUMEN DE DIEZMOS', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.diezmos.length > 0 ? this.crearTablaDiezmos() : { text: 'No hay diezmos registrados.', style: 'noData' },

          // G. LOGROS OBTENIDOS
          { text: 'G. LOGROS OBTENIDOS', style: 'sectionTitle', margin: [0, 20, 0, 10], pageBreak: 'before' },
          this.logros.length > 0 ? this.crearTablaLogros() : { text: 'No hay logros registrados.', style: 'noData' },

          // H. METAS PARA EL PRÓXIMO TRIMESTRE
          { text: 'H. METAS PARA EL PRÓXIMO TRIMESTRE', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.metas.length > 0 ? this.crearTablaMetas() : { text: 'No hay metas registradas.', style: 'noData' },

          // I. ASUNTOS PENDIENTES
          { text: 'I. ASUNTOS PENDIENTES', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.asuntosPendientes.length > 0
            ? this.crearTablaAsuntosPendientes()
            : { text: 'No hay asuntos pendientes registrados.', style: 'noData' },

          // RESUMEN DEL TRIMESTRE
          { text: 'RESUMEN DEL TRIMESTRE', style: 'sectionTitle', margin: [0, 20, 0, 10] },
          this.crearTablaResumen(),
        ],
        styles: {
          header: {
            fontSize: 24,
            bold: true,
            color: '#2c3e50',
          },
          subheader: {
            fontSize: 16,
            bold: true,
            color: '#2980b9',
          },
          trimestre: {
            fontSize: 13,
            color: '#7f8c8d',
            italics: true,
          },
          infoLabel: {
            fontSize: 11,
            bold: true,
            color: '#34495e',
          },
          infoValue: {
            fontSize: 11,
            color: '#2c3e50',
          },
          info: {
            fontSize: 11,
            color: '#7f8c8d',
          },
          sectionTitle: {
            fontSize: 14,
            bold: true,
            color: '#2980b9',
            margin: [0, 10, 0, 10],
          },
          tableHeader: {
            bold: true,
            fontSize: 11,
            color: '#ffffff',
            fillColor: '#3498db',
          },
          tableCell: {
            fontSize: 10,
          },
          noData: {
            fontSize: 10,
            italics: true,
            color: '#95a5a6',
            margin: [0, 5, 0, 15],
          },
        },
        defaultStyle: {
          fontSize: 10,
        },
      };

      // Inicializar fuentes de pdfmake si aún no están configuradas
      if (!(pdfMake as any).vfs) {
        (pdfMake as any).vfs = (pdfFonts as any).pdfMake?.vfs || pdfFonts;
      }

      // Generar y descargar el PDF
      pdfMake
        .createPdf(docDefinition)
        .download(`Informe_${this.getOrdinalTrimestre()}_Trimestre_${this.anioTrimestre}.pdf`);

      this.descargandoPDF = false;

      Swal.fire({
        title: 'Éxito',
        text: 'El informe se ha descargado correctamente',
        icon: 'success',
        timer: 2000,
      });
    } catch (error) {
      this.descargandoPDF = false;
      console.error('Error al generar PDF:', error);
      Swal.fire({
        title: 'Error',
        text: 'No se pudo generar el PDF. Intente nuevamente.',
        icon: 'error',
      });
    }
  }

  /**
   * Crea la tabla de actividades eclesiásticas para el PDF
   */
  private crearTablaActividades(): any {
    const fechaLocal = new LocalDatePipe();
    return {
      table: {
        headerRows: 1,
        widths: ['auto', '*', 'auto', 'auto', '*'],
        body: [
          [
            { text: 'Fecha', style: 'tableHeader' },
            { text: 'Tipo de Actividad', style: 'tableHeader' },
            { text: 'Responsable', style: 'tableHeader' },
            { text: 'Asistencia', style: 'tableHeader' },
            { text: 'Observaciones', style: 'tableHeader' },
          ],
          ...this.actividadesEclesiasticas.map((act) => [
            {
              stack: [
                { text: fechaLocal.transform(act.fecha), bold: true },
                {
                  text: fechaLocal.transform(act.fecha, 'weekday'),
                  fontSize: 8,
                  color: '#607D8B',
                  margin: [0, 3, 0, 0],
                },
              ],
              style: 'tableCell',
              alignment: 'center',
            },
            { text: this.buscarNombreTipoActividad(act.tipoActividad_id), style: 'tableCell' },
            { text: act.responsable || '-', style: 'tableCell' },
            { text: act.asistencia?.toString() || '0', style: 'tableCell', alignment: 'center' },
            { text: act.observaciones || '-', style: 'tableCell' },
          ]),
          [
            {
              text: `TOTAL (${this.actividadesEclesiasticas.length} actividades)`,
              style: 'tableHeader',
              colSpan: 3,
            },
            {},
            {},
            { text: this.totalAsistencia.toString(), style: 'tableHeader', alignment: 'center' },
            { text: `Promedio: ${this.promedioAsistencia.toFixed(1)}`, style: 'tableHeader' },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de actividades económicas para el PDF
   */
  private crearTablaActividadesEconomicas(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['auto', '*', 'auto', 'auto', '*'],
        body: [
          [
            { text: 'Fecha', style: 'tableHeader' },
            { text: 'Tipo de Actividad', style: 'tableHeader' },
            { text: 'Responsable', style: 'tableHeader' },
            { text: 'Cantidad Recaudada', style: 'tableHeader' },
            { text: 'Observaciones', style: 'tableHeader' },
          ],
          ...this.actividadesEconomicas.map((act) => [
            { text: new Date(act.fecha).toLocaleDateString(), style: 'tableCell' },
            { text: this.buscarNombreTipoActividadEconomica(act.tipoActividadEconomica_id), style: 'tableCell' },
            { text: act.responsable || '-', style: 'tableCell' },
            { text: `$${Number(act.cantidadRecaudada || 0).toFixed(2)}`, style: 'tableCell', alignment: 'right' },
            { text: act.observaciones || '-', style: 'tableCell' },
          ]),
          [
            { text: 'TOTAL', style: 'tableHeader', colSpan: 3 },
            {},
            {},
            { text: this.formatoMonto(this.totalRecaudado), style: 'tableHeader', alignment: 'right' },
            { text: '', style: 'tableHeader' },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de visitas para el PDF: cada contador se separa entre el Obrero encargado y las diaconizas.
   */
  private crearTablaVisitas(): any {
    const total = this.totalesVisitas;
    const centro = (texto: string | number, estilo: string = 'tableCell') => ({
      text: texto.toString(),
      style: estilo,
      alignment: 'center',
    });
    const grupo = (texto: string) => ({ text: texto, style: 'tableHeader', alignment: 'center', colSpan: 2 });
    const sub = (texto: string) => ({ text: texto, style: 'tableHeader', alignment: 'center', fontSize: 8 });
    return {
      table: {
        headerRows: 2,
        widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto', 'auto', '*'],
        body: [
          [
            { text: 'Mes', style: 'tableHeader', rowSpan: 2 },
            grupo('Visitas Hogares'),
            {},
            grupo('Referidas OOTS'),
            {},
            grupo('Visitas Hospital'),
            {},
            grupo('Casos Vía Remota'),
            {},
            { text: 'Observaciones', style: 'tableHeader', rowSpan: 2 },
          ],
          [
            {},
            sub('Obrero'),
            sub('Diaconizas'),
            sub('Obrero'),
            sub('Diaconizas'),
            sub('Obrero'),
            sub('Diaconizas'),
            sub('Obrero'),
            sub('Diaconizas'),
            {},
          ],
          ...this.visitas.map((visita) => [
            { text: this.getNombreMes(visita.mes), style: 'tableCell' },
            centro(visita.visitasHogares || 0),
            centro(visita.visitasHogaresDiaconizas || 0),
            centro(visita.referidasOots || 0),
            centro(visita.referidasOotsDiaconizas || 0),
            centro(visita.visitaHospital || 0),
            centro(visita.visitaHospitalDiaconizas || 0),
            centro(visita.visitaRemota ?? 0),
            centro(visita.visitaRemotaDiaconizas || 0),
            { text: visita.observaciones || '-', style: 'tableCell' },
          ]),
          [
            { text: 'TOTAL', style: 'tableHeader' },
            centro(total.obrero.hogares, 'tableHeader'),
            centro(total.diaconizas.hogares, 'tableHeader'),
            centro(total.obrero.oots, 'tableHeader'),
            centro(total.diaconizas.oots, 'tableHeader'),
            centro(total.obrero.hospital, 'tableHeader'),
            centro(total.diaconizas.hospital, 'tableHeader'),
            centro(total.obrero.remota, 'tableHeader'),
            centro(total.diaconizas.remota, 'tableHeader'),
            { text: '', style: 'tableHeader' },
          ],
          [
            { text: 'TOTAL GENERAL', style: 'tableHeader' },
            { text: total.general.hogares.toString(), style: 'tableHeader', alignment: 'center', colSpan: 2 },
            {},
            { text: total.general.oots.toString(), style: 'tableHeader', alignment: 'center', colSpan: 2 },
            {},
            { text: total.general.hospital.toString(), style: 'tableHeader', alignment: 'center', colSpan: 2 },
            {},
            { text: total.general.remota.toString(), style: 'tableHeader', alignment: 'center', colSpan: 2 },
            {},
            { text: 'Obrero + Diaconizas', style: 'tableHeader' },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla con el resumen consolidado de totales del trimestre para el PDF
   */
  private crearTablaResumen(): any {
    return {
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: ['auto', '*', 'auto'],
        body: [
          [
            { text: 'Sección', style: 'tableHeader' },
            { text: 'Concepto', style: 'tableHeader' },
            { text: 'Total', style: 'tableHeader', alignment: 'right' },
          ],
          ...this.resumenTrimestre.map((fila) => [
            { text: fila.seccion, style: 'tableCell' },
            { text: fila.concepto, style: 'tableCell' },
            { text: fila.total, style: 'tableCell', alignment: 'right', bold: true },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de diezmos para el PDF
   */
  private crearTablaDiezmos(): any {
    const totalSobresRestrictos = this.calcularTotal(this.diezmos, 'sobresRestrictos');
    const totalSobresNoRestrictos = this.calcularTotal(this.diezmos, 'sobresNoRestrictos');
    const totalRestrictos = this.calcularTotal(this.diezmos, 'restrictos');
    const totalNoRestrictos = this.calcularTotal(this.diezmos, 'noRestrictos');
    const totalGeneral = totalRestrictos + totalNoRestrictos;

    return {
      table: {
        headerRows: 1,
        widths: ['auto', 'auto', 'auto', 'auto', 'auto', 'auto'],
        body: [
          [
            { text: 'Mes', style: 'tableHeader' },
            { text: 'Sobres Restrictos', style: 'tableHeader' },
            { text: 'Sobres No Restrictos', style: 'tableHeader' },
            { text: 'Restrictos ($)', style: 'tableHeader' },
            { text: 'No Restrictos ($)', style: 'tableHeader' },
            { text: 'Total ($)', style: 'tableHeader' },
          ],
          ...this.diezmos.map((diezmo) => [
            { text: this.getNombreMes(diezmo.mes), style: 'tableCell' },
            { text: (diezmo.sobresRestrictos || 0).toString(), style: 'tableCell', alignment: 'center' },
            { text: (diezmo.sobresNoRestrictos || 0).toString(), style: 'tableCell', alignment: 'center' },
            { text: `$${Number(diezmo.restrictos || 0).toFixed(2)}`, style: 'tableCell', alignment: 'right' },
            { text: `$${Number(diezmo.noRestrictos || 0).toFixed(2)}`, style: 'tableCell', alignment: 'right' },
            {
              text: `$${(Number(diezmo.restrictos || 0) + Number(diezmo.noRestrictos || 0)).toFixed(2)}`,
              style: 'tableCell',
              alignment: 'right',
            },
          ]),
          [
            { text: 'TOTAL', style: 'tableHeader' },
            { text: totalSobresRestrictos.toString(), style: 'tableHeader', alignment: 'center' },
            { text: totalSobresNoRestrictos.toString(), style: 'tableHeader', alignment: 'center' },
            { text: `$${totalRestrictos.toFixed(2)}`, style: 'tableHeader', alignment: 'right' },
            { text: `$${totalNoRestrictos.toFixed(2)}`, style: 'tableHeader', alignment: 'right' },
            { text: `$${totalGeneral.toFixed(2)}`, style: 'tableHeader', alignment: 'right' },
          ],
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de situaciones para el PDF
   */
  private crearTablaSituaciones(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['auto', 'auto', '*', '*', 'auto', '*'],
        body: [
          [
            { text: 'Fecha', style: 'tableHeader' },
            { text: 'Nombre Feligrés', style: 'tableHeader' },
            { text: 'Situación', style: 'tableHeader' },
            { text: 'Intervención', style: 'tableHeader' },
            { text: 'Seguimiento', style: 'tableHeader' },
            { text: 'Observaciones', style: 'tableHeader' },
          ],
          ...this.situacionVisitas.map((sit) => [
            { text: new Date(sit.fecha).toLocaleDateString(), style: 'tableCell' },
            { text: sit.nombreFeligres || '-', style: 'tableCell' },
            { text: sit.situacion || '-', style: 'tableCell' },
            { text: sit.intervencion || '-', style: 'tableCell' },
            { text: sit.seguimiento || '-', style: 'tableCell' },
            { text: sit.observaciones || '-', style: 'tableCell' },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de logros para el PDF
   */
  private crearTablaLogros(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['*'],
        body: [
          [{ text: 'Logro', style: 'tableHeader' }],
          ...this.logros.map((logro) => [{ text: logro.logro || '-', style: 'tableCell' }]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de metas para el PDF
   */
  private crearTablaMetas(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['*'],
        body: [
          [{ text: 'Meta', style: 'tableHeader' }],
          ...this.metas.map((meta) => [{ text: meta.meta || '-', style: 'tableCell' }]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de aspectos espirituales para el PDF
   */
  private crearTablaAspectosEspirituales(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['auto', '*', '*', 'auto'],
        body: [
          [
            { text: 'Fecha', style: 'tableHeader' },
            { text: 'Categoría', style: 'tableHeader' },
            { text: 'Observaciones', style: 'tableHeader' },
            { text: 'Responsable', style: 'tableHeader' },
          ],
          ...this.aspectosEspirituales.map((asp) => [
            { text: asp.fecha ? new Date(asp.fecha).toLocaleDateString() : '-', style: 'tableCell' },
            { text: asp.categoria?.nombre || `Categoría #${asp.categoria_id}`, style: 'tableCell' },
            { text: asp.observaciones || '-', style: 'tableCell' },
            { text: asp.responsable || '-', style: 'tableCell' },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Crea la tabla de asuntos pendientes para el PDF
   */
  private crearTablaAsuntosPendientes(): any {
    return {
      table: {
        headerRows: 1,
        widths: ['auto', '*', 'auto', '*'],
        body: [
          [
            { text: 'Tipo', style: 'tableHeader' },
            { text: 'Asunto', style: 'tableHeader' },
            { text: 'Responsable', style: 'tableHeader' },
            { text: 'Observaciones', style: 'tableHeader' },
          ],
          ...this.asuntosPendientes.map((asunto) => [
            { text: this.obtenerEtiquetaTipoAsunto(asunto.tipo), style: 'tableCell' },
            { text: asunto.asunto || '-', style: 'tableCell' },
            { text: asunto.responsable || '-', style: 'tableCell' },
            { text: asunto.observaciones || '-', style: 'tableCell' },
          ]),
        ],
      },
      layout: 'lightHorizontalLines',
      margin: [0, 0, 0, 10],
    };
  }

  /**
   * Navega de regreso a la página de informe
   */
  obtenerNombresResponsables(): string[] {
    return this.responsablesInforme.length
      ? this.responsablesInforme.map((responsable) => responsable.nombre_responsable)
      : [this.nombreUsuario];
  }

  volverAlInforme(): void {
    // Si viene de ver-informes-pais (tiene informeIdParam), volver ahí
    if (this.informeIdParam) {
      const origen = this.route.snapshot.queryParamMap.get('origen');
      if (origen === RUTAS.INFORME) {
        this.router.navigateByUrl(`${RUTAS.SISTEMA}/${RUTAS.INFORME}`);
        return;
      }
      if (origen === RUTAS.INFORME_PRACTICA) {
        this.router.navigateByUrl(`${RUTAS.SISTEMA}/${RUTAS.INFORME_PRACTICA}`);
        return;
      }
      if (origen === RUTAS.DASHBOARD_SUPERVISION) {
        this.router.navigate(['/sistema', RUTAS.DASHBOARD_SUPERVISION], {
          queryParams: {
            pestana: 'informes',
            anio: this.anioTrimestre, trimestre: this.numeroTrimestre,
            pais_id: this.route.snapshot.queryParamMap.get('pais_id'),
            congregacion_id: this.route.snapshot.queryParamMap.get('congregacion_id'),
            campo_id: this.route.snapshot.queryParamMap.get('campo_id'),
          },
        });
        return;
      }
      const destino = origen === RUTAS.MIS_INFORMES ? RUTAS.MIS_INFORMES : RUTAS.VER_INFORMES_PAIS;
      this.router.navigateByUrl(`${RUTAS.SISTEMA}/${destino}`);
    } else {
      // Si es el informe del usuario actual, volver a la página de informe (real o de práctica)
      this.router.navigateByUrl(this.informeService.rutaPaginaInforme);
    }
  }

  /**
   * Busca el nombre del tipo de actividad económica por ID
   */
  buscarNombreTipoActividadEconomica(id: number): string {
    const tipo = this.tiposActividadEconomica.find((t) => t.id === id);
    return tipo?.nombre || 'N/A';
  }

  obtenerEtiquetaTipoAsunto(tipo?: string | null): string {
    return obtenerEtiquetaTipoAsunto(tipo);
  }

  /** Totales de visitas: del Obrero encargado, de las diaconizas y general. */
  get totalesVisitas() {
    return totalizarVisitas(this.visitas);
  }

  /** Suma de la asistencia de las actividades eclesiásticas. */
  get totalAsistencia(): number {
    return this.calcularTotal(this.actividadesEclesiasticas, 'asistencia');
  }

  /** Promedio de asistencia por actividad (0 si no hay actividades). */
  get promedioAsistencia(): number {
    const cantidad = this.actividadesEclesiasticas.length;
    return cantidad ? this.totalAsistencia / cantidad : 0;
  }

  /** Suma de lo recaudado en las actividades económicas. */
  get totalRecaudado(): number {
    return this.calcularTotal(this.actividadesEconomicas, 'cantidadRecaudada');
  }

  formatoMonto(valor: number): string {
    return `$${Number(valor || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }

  /** Resumen consolidado del trimestre: un total por cada sección numérica. */
  get resumenTrimestre(): { seccion: string; concepto: string; total: string }[] {
    const v = this.totalesVisitas;
    const desglose = (o: number, d: number) => `Obrero ${o} + Diaconizas ${d}`;
    const sobresRestrictos = this.calcularTotal(this.diezmos, 'sobresRestrictos');
    const sobresNoRestrictos = this.calcularTotal(this.diezmos, 'sobresNoRestrictos');
    const restrictos = this.calcularTotal(this.diezmos, 'restrictos');
    const noRestrictos = this.calcularTotal(this.diezmos, 'noRestrictos');
    return [
      { seccion: 'Actividades eclesiásticas', concepto: 'Actividades realizadas', total: `${this.actividadesEclesiasticas.length}` },
      { seccion: 'Actividades eclesiásticas', concepto: 'Asistencia total', total: `${this.totalAsistencia}` },
      { seccion: 'Actividades eclesiásticas', concepto: 'Asistencia promedio por actividad', total: this.promedioAsistencia.toFixed(1) },
      { seccion: 'Visitas realizadas', concepto: `Visitas a hogares (${desglose(v.obrero.hogares, v.diaconizas.hogares)})`, total: `${v.general.hogares}` },
      { seccion: 'Visitas realizadas', concepto: `Referidas a la OOTS (${desglose(v.obrero.oots, v.diaconizas.oots)})`, total: `${v.general.oots}` },
      { seccion: 'Visitas realizadas', concepto: `Visitas a hospitales (${desglose(v.obrero.hospital, v.diaconizas.hospital)})`, total: `${v.general.hospital}` },
      { seccion: 'Visitas realizadas', concepto: `Casos vía remota (${desglose(v.obrero.remota, v.diaconizas.remota)})`, total: `${v.general.remota}` },
      { seccion: 'Actividades económicas', concepto: 'Total recaudado', total: this.formatoMonto(this.totalRecaudado) },
      { seccion: 'Diezmos', concepto: 'Sobres restrictos', total: `${sobresRestrictos}` },
      { seccion: 'Diezmos', concepto: 'Sobres no restrictos', total: `${sobresNoRestrictos}` },
      { seccion: 'Diezmos', concepto: 'Restrictos', total: this.formatoMonto(restrictos) },
      { seccion: 'Diezmos', concepto: 'No restrictos', total: this.formatoMonto(noRestrictos) },
      { seccion: 'Diezmos', concepto: 'Total de diezmos', total: this.formatoMonto(restrictos + noRestrictos) },
    ];
  }

  /**
   * Calcula el total de una propiedad numérica en un array
   */
  calcularTotal(items: any[], propiedad: string): number {
    return items.reduce((total, item) => total + (Number(item[propiedad]) || 0), 0);
  }

  /**
   * Obtiene el nombre del mes a partir del número
   */
  getNombreMes(mes: number): string {
    const meses = [
      'Enero',
      'Febrero',
      'Marzo',
      'Abril',
      'Mayo',
      'Junio',
      'Julio',
      'Agosto',
      'Septiembre',
      'Octubre',
      'Noviembre',
      'Diciembre',
    ];
    return meses[mes - 1] || '-';
  }
}
