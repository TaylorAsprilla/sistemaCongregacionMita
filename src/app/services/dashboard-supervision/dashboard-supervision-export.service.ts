import { Injectable, inject } from '@angular/core';
import type { Worksheet } from 'exceljs';
import { saveAs } from 'file-saver';
import pdfMake from 'pdfmake/build/pdfmake';
import pdfFonts from 'pdfmake/build/vfs_fonts';
import { Observable, firstValueFrom } from 'rxjs';
import {
  AlertaDashboard,
  Cobertura,
  ETIQUETAS_ESTADO_ENTREGA,
  ETIQUETAS_TIPO_ALERTA,
  ETIQUETAS_TIPO_UNIDAD,
  FiltrosDashboard,
  GRUPOS_VARIACION,
  ResumenDashboard,
  Serie,
  UnidadFila,
  Variacion,
  semestreDeTrimestre,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionService } from './dashboard-supervision.service';

/**
 * Nota de las exportaciones. Sin las frases del antiguo aviso de cobertura («Cobertura desde…»,
 * «Los informes abiertos son provisionales…») ni la del histórico pendiente de conciliación, que ya no
 * se muestran en la pantalla.
 */
export const NOTA_COMPARACION =
  'Las variaciones se calculan únicamente entre periodos completos con cobertura y congregaciones con informes cerrados en ambos periodos. ' +
  'Los indicadores describen la información registrada; la interpretación corresponde al administrador.';

const TITULO_EXPORTACION = 'Dashboard Ejecutivo de Supervisión Congregacional';

/** Desglose de los entregados, solo si el backend envía los campos. */
export const desgloseEntregados = (
  c: Cobertura,
): { manual: number; automatico: number; sinDato: number } | null => {
  const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
  if (!numero(c.entregadosManualmente) || !numero(c.cerradosAutomaticamente)) return null;
  return {
    manual: c.entregadosManualmente,
    automatico: c.cerradosAutomaticamente,
    sinDato: numero(c.cerradosSinDato) ? c.cerradosSinDato : 0,
  };
};

/** Exporta el estado actual del dashboard (mismos filtros) a Excel y PDF. */
@Injectable({
  providedIn: 'root',
})
export class DashboardSupervisionExportService {
  private servicio = inject(DashboardSupervisionService);

  private async obtenerDatos(filtros: FiltrosDashboard, conUnidades = true) {
    const [resumen, alertas, unidades, tendencias] = await Promise.all([
      firstValueFrom(this.servicio.getResumen(filtros)),
      firstValueFrom(this.servicio.getAlertas(filtros)),
      conUnidades ? this.obtenerTodasLasUnidades(filtros) : Promise.resolve([] as UnidadFila[]),
      firstValueFrom(this.servicio.getTendencias(filtros)),
    ]);
    return { resumen, alertas: alertas.alertas, unidades, seriesMensuales: tendencias.seriesMensuales ?? [] };
  }

  private async obtenerTodasLasUnidades(filtros: FiltrosDashboard): Promise<UnidadFila[]> {
    const porPagina = 100;
    const primera = await firstValueFrom(this.servicio.getUnidades(filtros, { pagina: 1, porPagina }));
    const restantes: Observable<{ unidades: UnidadFila[] }>[] = [];
    for (let p = 2; p <= primera.totalPaginas; p++) {
      restantes.push(this.servicio.getUnidades(filtros, { pagina: p, porPagina }));
    }
    const paginas = await Promise.all(restantes.map((o) => firstValueFrom(o)));
    return [primera, ...paginas].flatMap((p) => p.unidades);
  }

  /** Nombre del archivo según la agrupación: `Supervision_Q3_2026`, `Supervision_S2_2026` o `Supervision_2026`. */
  nombreArchivo(resumen: ResumenDashboard, filtros: FiltrosDashboard, extension: string): string {
    const p = resumen.contexto.periodo;
    const anio = p?.anio ?? filtros.anio;
    const trimestre = p?.trimestre ?? filtros.trimestre;
    const agrupacion = resumen.contexto.filtros?.agrupacion ?? filtros.agrupacion;
    if (agrupacion === 'ANIO') return `Supervision_${anio}.${extension}`;
    if (agrupacion === 'SEMESTRE') return `Supervision_S${semestreDeTrimestre(trimestre)}_${anio}.${extension}`;
    return `Supervision_Q${trimestre}_${anio}.${extension}`;
  }

  /** Título con la etiqueta del periodo que envía el backend («T3 2026», «S2 2026», «2026»). */
  tituloExportacion(resumen: ResumenDashboard): string {
    const etiqueta = resumen.contexto.periodo?.etiqueta;
    return etiqueta ? `${TITULO_EXPORTACION} · ${etiqueta}` : TITULO_EXPORTACION;
  }

  private textoVariacion(v: Variacion | undefined): string {
    if (!v) return '';
    if (v.estado !== 'VARIACION' || v.porcentaje === null) return v.mensaje;
    const signo = v.porcentaje > 0 ? '+' : '';
    return `${signo}${v.porcentaje.toLocaleString('es', { maximumFractionDigits: 1 })} %`;
  }

  // ---------------------------------------------------------------- Excel

  async exportarExcel(filtros: FiltrosDashboard, alcance: string): Promise<void> {
    const { resumen, alertas, unidades, seriesMensuales } = await this.obtenerDatos(filtros);
    // exceljs pesa cientos de kB: se carga solo al exportar.
    const { Workbook } = await import('exceljs');
    const libro = new Workbook();
    libro.creator = 'Sistema CMI';
    libro.created = new Date();

    this.hojaResumen(libro.addWorksheet('Resumen'), resumen, alcance);
    this.hojaAsistencia(libro.addWorksheet('Asistencia por servicio'), resumen);
    this.hojaUnidades(libro.addWorksheet('Congregaciones'), unidades);
    this.hojaAlertas(libro.addWorksheet('Alertas'), alertas);
    this.hojaMensual(libro.addWorksheet('Servicios mensuales'), seriesMensuales);

    const buffer = await libro.xlsx.writeBuffer();
    saveAs(
      new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
      this.nombreArchivo(resumen, filtros, 'xlsx'),
    );
  }

  private encabezado(hoja: Worksheet, columnas: { header: string; key: string; width: number }[]): void {
    hoja.columns = columnas;
    const fila = hoja.getRow(1);
    fila.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    fila.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E66B8' } };
    fila.alignment = { vertical: 'middle', wrapText: true };
    hoja.views = [{ state: 'frozen', ySplit: 1 }];
  }

  hojaResumen(hoja: Worksheet, r: ResumenDashboard, alcance: string): void {
    hoja.columns = [
      { key: 'a', width: 42 },
      { key: 'b', width: 18 },
      { key: 'c', width: 18 },
      { key: 'd', width: 28 },
    ];
    hoja.addRow([this.tituloExportacion(r)]).font = { bold: true, size: 14 };
    hoja.addRow(['Periodo', r.contexto.periodo.etiqueta]);
    hoja.addRow(['Comparado con el', r.contexto.descripcionComparacion]);
    hoja.addRow(['Alcance', alcance]);
    hoja.addRow(['Generado', new Date(r.contexto.generadoEn).toLocaleString('es')]);
    hoja.addRow([]);

    hoja.addRow(['Cobertura']).font = { bold: true };
    const c = r.cobertura;
    hoja.addRow(['Congregaciones', c.unidades]);
    hoja.addRow(['  Congregación País', c.porTipo.PAIS]);
    hoja.addRow(['  Congregación Ciudad', c.porTipo.CONGREGACION]);
    hoja.addRow(['  Congregación Campo', c.porTipo.CAMPO]);
    hoja.addRow(['Congregaciones con obrero asignado', c.conObrero]);
    hoja.addRow(['Informes entregados (cerrados)', c.entregados]);
    const desglose = desgloseEntregados(c);
    if (desglose) {
      hoja.addRow(['  Entregados por el obrero', desglose.manual]);
      hoja.addRow(['  Cerrados automáticamente al vencer el plazo', desglose.automatico]);
      if (desglose.sinDato > 0) hoja.addRow(['  Sin dato de cierre', desglose.sinDato]);
    }
    hoja.addRow(['Informes en elaboración', c.enElaboracion]);
    hoja.addRow([r.contexto.integridad?.informesSinAmbitoPeriodo ? 'Ciudades sin informe identificado (conciliación pendiente)' : 'Informes pendientes', c.pendientes]);
    hoja.addRow(['Congregaciones sin obrero', c.sinObrero]);
    hoja.addRow(['% de congregaciones con informe', c.porcentajeConInforme === null ? '' : c.porcentajeConInforme / 100]).getCell(2).numFmt = '0.0%';
    hoja.addRow(['% de informes entregados (cerrados)', c.porcentajeEntregado == null ? '' : c.porcentajeEntregado / 100]).getCell(2).numFmt = '0.0%';
    hoja.addRow(['Congregaciones comparadas (con informes cerrados en ambos periodos)', c.unidadesComparadas]);
    hoja.addRow([]);

    const titulo = hoja.addRow(['Indicador', 'Periodo anterior', 'Periodo actual', 'Variación']);
    titulo.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E66B8' } };
    for (const i of r.indicadores) {
      hoja.addRow([i.etiqueta, i.variacion.anterior, i.valorPeriodo, this.textoVariacion(i.variacion)]);
    }
    hoja.addRow([]);
    hoja.addRow(['Actividad económica', r.actividadEconomica.disponible ? r.actividadEconomica.montoRecaudado : r.actividadEconomica.mensaje]);
    hoja.addRow([]);
    hoja.addRow([NOTA_COMPARACION]).font = { italic: true, color: { argb: 'FF6B7280' } };
  }

  private hojaMensual(hoja: Worksheet, series: Serie[]): void {
    this.encabezado(hoja, [
      { header: 'Mes', key: 'mes', width: 16 },
      ...series.map((s) => ({ header: s.etiqueta, key: s.clave, width: 34 })),
    ]);
    for (const punto of series[0]?.puntos ?? []) {
      hoja.addRow([
        punto.periodo,
        ...series.map((s) => s.puntos.find((p) => p.periodo === punto.periodo)?.valor ?? null),
      ]);
    }
    hoja.addRow(['Mes en curso provisional; celdas vacías = sin información. Asistencia = participaciones, no personas únicas.']);
  }

  private hojaAsistencia(hoja: Worksheet, r: ResumenDashboard): void {
    this.encabezado(hoja, [
      { header: 'Servicio', key: 'servicio', width: 30 },
      { header: 'Cantidad de servicios', key: 'cantidad', width: 20 },
      { header: 'Asistencia total', key: 'asistencia', width: 18 },
      { header: 'Promedio', key: 'promedio', width: 14 },
      { header: 'Variación del promedio', key: 'variacion', width: 28 },
    ]);
    for (const s of r.asistenciaPorServicio) {
      hoja.addRow({
        servicio: s.etiqueta,
        cantidad: s.cantidad,
        asistencia: s.asistencia,
        promedio: s.promedio,
        variacion: this.textoVariacion(s.variacionPromedio),
      });
    }

    if (r.variacionPorServicio?.length) {
      hoja.addRow([]);
      hoja.addRow(['Variación de asistencia por servicio (cantidad de congregaciones)']).font = { bold: true };
      const titulo = hoja.addRow(['Servicio', ...GRUPOS_VARIACION.map((g) => g.etiqueta)]);
      titulo.font = { bold: true, color: { argb: 'FFFFFFFF' } };
      titulo.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E66B8' } };
      for (const s of r.variacionPorServicio) {
        hoja.addRow([s.etiqueta, ...GRUPOS_VARIACION.map((g) => s.conteo[g.valor])]);
      }
    }
  }

  private hojaUnidades(hoja: Worksheet, unidades: UnidadFila[]): void {
    this.encabezado(hoja, [
      { header: 'Tipo', key: 'tipo', width: 22 },
      { header: 'Congregación', key: 'unidad', width: 32 },
      { header: 'Congregación Ciudad', key: 'congregacion', width: 28 },
      { header: 'Congregación País', key: 'pais', width: 20 },
      { header: 'Obrero(s)', key: 'obreros', width: 36 },
      { header: 'Estado del informe', key: 'estado', width: 20 },
      { header: 'Asistencia general', key: 'asistencia', width: 26 },
      { header: 'Prom. por servicio', key: 'promedio', width: 26 },
      { header: 'Prom. lunes', key: 'lunes', width: 22 },
      { header: 'Prom. martes', key: 'martes', width: 22 },
      { header: 'Prom. miércoles', key: 'miercoles', width: 22 },
      { header: 'Prom. jueves', key: 'jueves', width: 22 },
      { header: 'Prom. viernes', key: 'viernes', width: 22 },
      { header: 'Prom. sábado', key: 'sabado', width: 22 },
      { header: 'Prom. domingo', key: 'domingo', width: 22 },
      { header: 'Visitas', key: 'visitas', width: 26 },
      { header: 'Act. espirituales', key: 'espirituales', width: 26 },
      { header: 'Alertas', key: 'alertas', width: 10 },
    ]);
    for (const f of unidades) {
      hoja.addRow({
        tipo: ETIQUETAS_TIPO_UNIDAD[f.unidad.tipo],
        unidad: f.unidad.nombre,
        congregacion: f.unidad.congregacion ?? '',
        pais: f.unidad.pais ?? '',
        obreros: f.obreros.join(', '),
        estado: ETIQUETAS_ESTADO_ENTREGA[f.estadoEntrega],
        asistencia: this.textoVariacion(f.indicadores['asistenciaGeneral']),
        promedio: this.textoVariacion(f.indicadores['promedioAsistenciaServicio']),
        lunes: this.textoVariacion(f.indicadores['promedioServicioLunes']),
        martes: this.textoVariacion(f.indicadores['promedioServicioMartes']),
        miercoles: this.textoVariacion(f.indicadores['promedioServicioMiercoles']),
        jueves: this.textoVariacion(f.indicadores['promedioServicioJueves']),
        viernes: this.textoVariacion(f.indicadores['promedioServicioViernes']),
        sabado: this.textoVariacion(f.indicadores['promedioServicioSabado']),
        domingo: this.textoVariacion(f.indicadores['promedioServicioDomingo']),
        visitas: this.textoVariacion(f.indicadores['visitasTotales']),
        espirituales: this.textoVariacion(f.indicadores['actividadesEspirituales']),
        alertas: f.alertas,
      });
    }
    hoja.autoFilter = { from: 'A1', to: 'R1' };
  }

  private hojaAlertas(hoja: Worksheet, alertas: AlertaDashboard[]): void {
    this.encabezado(hoja, [
      { header: 'Nivel', key: 'nivel', width: 18 },
      { header: 'Tipo', key: 'tipo', width: 26 },
      { header: 'Tipo de congregación', key: 'tipoUnidad', width: 22 },
      { header: 'Congregación', key: 'unidad', width: 30 },
      { header: 'Congregación Ciudad', key: 'congregacion', width: 26 },
      { header: 'Congregación País', key: 'pais', width: 20 },
      { header: 'Mensaje', key: 'mensaje', width: 80 },
    ]);
    for (const a of alertas) {
      hoja.addRow({
        nivel: a.nivel === 'ATENCION' ? 'Requiere atención' : 'Informativa',
        tipo: ETIQUETAS_TIPO_ALERTA[a.tipo],
        tipoUnidad: ETIQUETAS_TIPO_UNIDAD[a.unidad.tipo],
        unidad: a.unidad.nombre,
        congregacion: a.unidad.congregacion ?? '',
        pais: a.unidad.pais ?? '',
        mensaje: a.mensaje,
      });
    }
    hoja.autoFilter = { from: 'A1', to: 'G1' };
  }

  // ---------------------------------------------------------------- PDF

  async exportarPdf(filtros: FiltrosDashboard, alcance: string): Promise<void> {
    const { resumen: r, alertas, seriesMensuales } = await this.obtenerDatos(filtros, false);
    const c = r.cobertura;
    const encabezadoTabla = (textos: string[]) => textos.map((t) => ({ text: t, style: 'th' }));
    const numero = (v: number | null) => (v === null ? '—' : v.toLocaleString('es', { maximumFractionDigits: 1 }));
    const desglose = desgloseEntregados(c);

    const contenido: any[] = [
      { text: this.tituloExportacion(r), style: 'titulo' },
      {
        text: [
          { text: 'Periodo: ', bold: true }, `${r.contexto.periodo.etiqueta}   `,
          { text: 'Comparado con el ', bold: true }, `${r.contexto.descripcionComparacion}   `,
          { text: 'Alcance: ', bold: true }, alcance,
        ],
        margin: [0, 0, 0, 10],
      },
      { text: 'Cobertura', style: 'subtitulo' },
      { text: `Entregados: ${c.entregados} de ${c.conObrero} (${numero(c.porcentajeEntregado ?? null)} %). Iniciados: ${numero(c.porcentajeConInforme)} %.`, style: 'nota' },
      ...(desglose
        ? [
            {
              text:
                `Entregados por el obrero: ${desglose.manual} · ` +
                `Cerrados automáticamente al vencer el plazo: ${desglose.automatico}` +
                (desglose.sinDato > 0 ? ` · Sin dato de cierre: ${desglose.sinDato}` : ''),
              style: 'nota',
            },
          ]
        : []),
      {
        table: {
          widths: ['*', '*', '*', '*', '*', '*'],
          body: [
            encabezadoTabla(['Congregaciones', 'Con obrero', 'Entregados', 'En elaboración',
              r.contexto.integridad?.informesSinAmbitoPeriodo ? 'Sin informe identificado' : 'Pendientes', '% con informe']),
            [c.unidades, c.conObrero, c.entregados, c.enElaboracion, c.pendientes,
              c.porcentajeConInforme === null ? '—' : `${numero(c.porcentajeConInforme)} %`].map((t) => ({ text: String(t), alignment: 'center' })),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 0, 0, 4],
      },
      {
        text: `Congregación País: ${c.porTipo.PAIS} · Congregación Ciudad: ${c.porTipo.CONGREGACION} · Congregación Campo: ${c.porTipo.CAMPO}`,
        fontSize: 8,
        color: '#6b7280',
        margin: [0, 0, 0, 10],
      },
      { text: 'Indicadores', style: 'subtitulo' },
      {
        table: {
          headerRows: 1,
          widths: ['*', 70, 70, 120],
          body: [
            encabezadoTabla(['Indicador', 'Anterior', 'Actual', 'Variación']),
            ...r.indicadores.map((i) => [
              i.etiqueta,
              { text: numero(i.variacion.anterior), alignment: 'right' },
              { text: numero(i.valorPeriodo), alignment: 'right' },
              { text: this.textoVariacion(i.variacion), alignment: 'right' },
            ]),
          ],
        },
        layout: 'lightHorizontalLines',
        margin: [0, 0, 0, 10],
      },
    ];

    if (seriesMensuales[0]?.puntos.length) {
      contenido.push(
        { text: 'Servicios mensuales (mes en curso provisional)', style: 'subtitulo' },
        {
          table: {
            headerRows: 1,
            widths: [60, ...seriesMensuales.map(() => '*')],
            body: [
              encabezadoTabla(['Mes', ...seriesMensuales.map((s) => s.etiqueta)]),
              ...seriesMensuales[0].puntos.map((p) => [
                p.periodo,
                ...seriesMensuales.map((s) => ({
                  text: numero(s.puntos.find((v) => v.periodo === p.periodo)?.valor ?? null),
                  alignment: 'right',
                })),
              ]),
            ],
          },
          layout: 'lightHorizontalLines',
          margin: [0, 0, 0, 10],
        },
      );
    }

    if (r.asistenciaPorServicio.length) {
      contenido.push(
        { text: 'Asistencia por servicio', style: 'subtitulo' },
        {
          table: {
            headerRows: 1,
            widths: ['*', 60, 70, 60, 120],
            body: [
              encabezadoTabla(['Servicio', 'Cantidad', 'Asistencia', 'Promedio', 'Variación']),
              ...r.asistenciaPorServicio.map((s) => [
                s.etiqueta,
                { text: numero(s.cantidad), alignment: 'right' },
                { text: numero(s.asistencia), alignment: 'right' },
                { text: numero(s.promedio), alignment: 'right' },
                { text: this.textoVariacion(s.variacionPromedio), alignment: 'right' },
              ]),
            ],
          },
          layout: 'lightHorizontalLines',
          margin: [0, 0, 0, 10],
        },
      );
    }

    if (r.variacionPorServicio?.length) {
      contenido.push(
        { text: 'Variación de asistencia por servicio (cantidad de congregaciones)', style: 'subtitulo' },
        {
          table: {
            headerRows: 1,
            widths: ['*', ...GRUPOS_VARIACION.map(() => 55)],
            body: [
              encabezadoTabla(['Servicio', ...GRUPOS_VARIACION.map((g) => g.etiqueta)]),
              ...r.variacionPorServicio.map((s) => [
                s.etiqueta,
                ...GRUPOS_VARIACION.map((g) => ({ text: String(s.conteo[g.valor]), alignment: 'center' })),
              ]),
            ],
          },
          layout: 'lightHorizontalLines',
          margin: [0, 0, 0, 10],
        },
      );
    }

    contenido.push(
      { text: `Alertas (${alertas.length})`, style: 'subtitulo', pageBreak: 'before' },
      alertas.length
        ? {
            table: {
              headerRows: 1,
              widths: [80, 110, '*'],
              body: [
                encabezadoTabla(['Tipo', 'Unidad', 'Mensaje']),
                ...alertas.map((a) => [ETIQUETAS_TIPO_ALERTA[a.tipo], a.unidad.nombre, a.mensaje]),
              ],
            },
            layout: 'lightHorizontalLines',
            fontSize: 8,
          }
        : { text: 'No hay alertas para los filtros seleccionados.', italics: true },
      { text: NOTA_COMPARACION, style: 'nota', margin: [0, 15, 0, 0] },
    );

    const documento: any = {
      pageSize: 'LETTER',
      pageOrientation: 'landscape',
      pageMargins: [30, 30, 30, 40],
      content: contenido,
      footer: (actual: number, total: number) => ({
        text: `Generado ${new Date(r.contexto.generadoEn).toLocaleString('es')} · Página ${actual} de ${total}`,
        alignment: 'center',
        fontSize: 8,
        color: '#6b7280',
      }),
      styles: {
        titulo: { fontSize: 16, bold: true, color: '#1e66b8', margin: [0, 0, 0, 6] },
        subtitulo: { fontSize: 12, bold: true, color: '#1e66b8', margin: [0, 6, 0, 4] },
        th: { bold: true, fillColor: '#e8f0fb' },
        nota: { fontSize: 8, italics: true, color: '#6b7280' },
      },
      defaultStyle: { fontSize: 9 },
    };

    if (!(pdfMake as any).vfs) {
      (pdfMake as any).vfs = (pdfFonts as any).pdfMake?.vfs || pdfFonts;
    }
    pdfMake.createPdf(documento).download(this.nombreArchivo(r, filtros, 'pdf'));
  }
}
