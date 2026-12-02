import { TestBed } from '@angular/core/testing';
import { Workbook } from 'exceljs';
import pdfMake from 'pdfmake/build/pdfmake';
import { of } from 'rxjs';
import {
  Cobertura,
  ContextoDashboard,
  FiltrosDashboard,
  ResumenDashboard,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionExportService, NOTA_COMPARACION } from './dashboard-supervision-export.service';
import { DashboardSupervisionService } from './dashboard-supervision.service';

const periodoSemestre = { anio: 2026, trimestre: 3, etiqueta: 'S2 2026', nombre: 'Segundo semestre', fechaInicio: '2026-07-01' };

const filtros: FiltrosDashboard = {
  anio: 2026,
  trimestre: 3,
  agrupacion: 'SEMESTRE',
  pais_id: null,
  congregacion_id: null,
  campo_id: null,
  comparacion: 'PERIODO_ANTERIOR',
};

const contexto: ContextoDashboard = {
  filtros,
  periodo: periodoSemestre,
  periodoComparacion: { ...periodoSemestre, trimestre: 1, etiqueta: 'S1 2026' },
  descripcionComparacion: 'semestre anterior',
  generadoEn: '2026-08-01T00:00:00Z',
  // Datos que antes producían las notas retiradas de la pantalla.
  integridad: { informesSinAmbitoPeriodo: 0, informesSinAmbitoComparacion: 2, informesSinAmbitoHistorico: 5 },
  coberturaTemporal: {
    inicioCobertura: '2026-07-01',
    sinCobertura: false,
    enCurso: true,
    comparable: true,
    mensaje: 'Los informes abiertos son provisionales.',
  },
};

const cobertura: Cobertura = {
  unidades: 2,
  porTipo: { PAIS: 0, CONGREGACION: 2, CAMPO: 0 },
  conObrero: 2,
  entregados: 5,
  enElaboracion: 0,
  pendientes: 1,
  sinObrero: 0,
  porcentajeConInforme: 50,
  informesPeriodo: 1,
  unidadesComparadas: 0,
};

const resumen = (extra: Partial<Cobertura> = {}): ResumenDashboard => ({
  contexto,
  cobertura: { ...cobertura, ...extra },
  indicadores: [],
  asistenciaPorServicio: [],
  variacionPorServicio: [],
  actividadesEspiritualesPorCategoria: [],
  actividadEconomica: { disponible: false, montoRecaudado: null, mensaje: 'Sin datos' },
  alertas: { total: 0, porTipo: {} },
});

const textoHoja = (r: ResumenDashboard, exportador: DashboardSupervisionExportService): string => {
  const hoja = new Workbook().addWorksheet('Resumen');
  exportador.hojaResumen(hoja, r, 'Todas las congregaciones');
  const textos: string[] = [];
  hoja.eachRow((fila) => fila.eachCell((celda) => textos.push(String(celda.value ?? ''))));
  return textos.join('\n');
};

const NOTAS_RETIRADAS = ['Cobertura desde', 'Inicio de cobertura', 'Cobertura temporal', 'provisionales', 'Histórico pendiente de conciliación'];

describe('DashboardSupervisionExportService', () => {
  let exportador: DashboardSupervisionExportService;
  let servicio: jasmine.SpyObj<DashboardSupervisionService>;

  beforeEach(() => {
    servicio = jasmine.createSpyObj<DashboardSupervisionService>('DashboardSupervisionService', [
      'getResumen',
      'getAlertas',
      'getTendencias',
      'getUnidades',
    ]);
    TestBed.configureTestingModule({ providers: [{ provide: DashboardSupervisionService, useValue: servicio }] });
    exportador = TestBed.inject(DashboardSupervisionExportService);
  });

  it('la nota común ya no incluye las frases retiradas de la pantalla', () => {
    for (const nota of NOTAS_RETIRADAS) expect(NOTA_COMPARACION).not.toContain(nota);
  });

  it('el Excel no incluye las notas de cobertura ni de conciliación y titula con la etiqueta del periodo', () => {
    const texto = textoHoja(resumen(), exportador);
    for (const nota of NOTAS_RETIRADAS) expect(texto).not.toContain(nota);
    expect(texto).toContain('Dashboard Ejecutivo de Supervisión Congregacional · S2 2026');
    expect(texto).not.toContain('Entregados por el obrero');
  });

  it('el Excel añade el desglose manual/automático si el backend lo envía', () => {
    const texto = textoHoja(resumen({ entregadosManualmente: 3, cerradosAutomaticamente: 2, cerradosSinDato: 0 }), exportador);
    expect(texto).toContain('Entregados por el obrero');
    expect(texto).toContain('Cerrados automáticamente al vencer el plazo');
    expect(texto).not.toContain('Sin dato de cierre');
  });

  it('el nombre del archivo sigue la agrupación', () => {
    const r = resumen();
    expect(exportador.nombreArchivo(r, filtros, 'xlsx')).toBe('Supervision_S2_2026.xlsx');
    const anual = { ...r, contexto: { ...r.contexto, filtros: { ...filtros, agrupacion: 'ANIO' as const } } };
    expect(exportador.nombreArchivo(anual, filtros, 'pdf')).toBe('Supervision_2026.pdf');
    const trimestral = { ...r, contexto: { ...r.contexto, filtros: { ...filtros, agrupacion: undefined } } };
    expect(exportador.nombreArchivo(trimestral, { ...filtros, agrupacion: undefined }, 'pdf')).toBe(
      'Supervision_Q3_2026.pdf',
    );
  });

  it('el PDF no incluye las dos notas retiradas y usa la etiqueta del periodo en el título', async () => {
    servicio.getResumen.and.returnValue(of(resumen({ entregadosManualmente: 3, cerradosAutomaticamente: 2 })));
    servicio.getAlertas.and.returnValue(of({ contexto, total: 0, porTipo: {}, alertas: [] }));
    servicio.getTendencias.and.returnValue(of({ contexto, periodos: [], informesPorPeriodo: [], series: [] }));
    const descargar = jasmine.createSpy('download');
    const crear = spyOn(pdfMake as any, 'createPdf').and.returnValue({ download: descargar } as any);

    await exportador.exportarPdf(filtros, 'Todas las congregaciones');

    expect(crear).toHaveBeenCalledTimes(1);
    const documento = crear.calls.mostRecent().args[0] as { content: unknown[] };
    const texto = JSON.stringify(documento.content);
    for (const nota of NOTAS_RETIRADAS) expect(texto).not.toContain(nota);
    expect(texto).toContain('Dashboard Ejecutivo de Supervisión Congregacional · S2 2026');
    expect(texto).toContain('Entregados por el obrero: 3');
    expect(descargar).toHaveBeenCalledWith('Supervision_S2_2026.pdf');
  });
});
