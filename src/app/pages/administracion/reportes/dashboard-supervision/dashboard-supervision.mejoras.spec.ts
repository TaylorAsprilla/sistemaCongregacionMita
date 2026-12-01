import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import {
  Cobertura,
  ContextoDashboard,
  FiltrosDisponibles,
  ResumenDashboard,
  TendenciasDashboard,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionExportService } from 'src/app/services/dashboard-supervision/dashboard-supervision-export.service';
import { DashboardSupervisionService } from 'src/app/services/dashboard-supervision/dashboard-supervision.service';
import { HistorialEntregaComponent } from './components/historial-entrega/historial-entrega.component';
import { DashboardSupervisionComponent } from './dashboard-supervision.component';
import { claveFiltrosGuardados, guardarFiltros } from './filtros-supervision.estado';

const periodo = { anio: 2026, trimestre: 3, etiqueta: 'T3 2026', nombre: 'Tercer trimestre', fechaInicio: '2026-07-01' };

const contexto: ContextoDashboard = {
  filtros: {
    anio: 2026,
    trimestre: 3,
    pais_id: null,
    congregacion_id: null,
    campo_id: null,
    comparacion: 'TRIMESTRE_ANTERIOR',
  },
  periodo,
  periodoComparacion: { ...periodo, trimestre: 2, etiqueta: 'T2 2026' },
  descripcionComparacion: 'trimestre anterior',
  generadoEn: '2026-08-01T00:00:00Z',
};

const disponibles: FiltrosDisponibles = {
  periodoActivo: periodo,
  anios: [2025, 2026],
  trimestres: [1, 2, 3, 4].map((t) => ({ valor: t, etiqueta: `T${t}` })),
  comparaciones: [],
  paises: [
    { id: 2, nombre: 'Colombia' },
    { id: 3, nombre: 'México' },
  ],
  congregaciones: [{ id: 43, nombre: 'Bogotá', pais_id: 2 }],
  campos: [],
  umbrales: { significativo: 10, moderado: 3 },
};

const cobertura: Cobertura = {
  unidades: 2,
  porTipo: { PAIS: 0, CONGREGACION: 2, CAMPO: 0 },
  conObrero: 2,
  entregados: 1,
  enElaboracion: 0,
  pendientes: 1,
  sinObrero: 0,
  porcentajeConInforme: 50,
  informesPeriodo: 1,
  unidadesComparadas: 0,
};

const resumenCon = (extra: Partial<Cobertura> = {}): ResumenDashboard => ({
  contexto,
  cobertura: { ...cobertura, ...extra },
  indicadores: [],
  asistenciaPorServicio: [],
  variacionPorServicio: [],
  actividadesEspiritualesPorCategoria: [],
  actividadEconomica: { disponible: false, montoRecaudado: null, mensaje: 'Sin datos' },
  alertas: { total: 0, porTipo: {} },
});

const tendenciasBase: TendenciasDashboard = { contexto, periodos: [], informesPorPeriodo: [], series: [] };

const CLAVE_ADMIN = claveFiltrosGuardados('ADMINISTRADOR');

describe('DashboardSupervisionComponent: mejoras de filtros y entrega', () => {
  let fixture: ComponentFixture<DashboardSupervisionComponent>;
  let servicio: jasmine.SpyObj<DashboardSupervisionService>;

  const elemento = () => fixture.nativeElement as HTMLElement;
  const componente = () => fixture.componentInstance;

  const configurar = (
    opciones: {
      resumen?: ResumenDashboard;
      tendencias?: TendenciasDashboard;
      parametros?: Record<string, string>;
    } = {},
  ) => {
    servicio = jasmine.createSpyObj<DashboardSupervisionService>('DashboardSupervisionService', [
      'setSupervisionPais',
      'setSupervisionObrero',
      'getFiltros',
      'getResumen',
      'getTendencias',
      'getEstadoCongregaciones',
    ]);
    servicio.getFiltros.and.returnValue(of(disponibles));
    servicio.getResumen.and.returnValue(of(opciones.resumen ?? resumenCon()));
    servicio.getTendencias.and.returnValue(of(opciones.tendencias ?? tendenciasBase));
    servicio.getEstadoCongregaciones.and.returnValue(
      of({
        total: 0,
        pagina: 1,
        porPagina: 10,
        unidades: [],
        resumenPorPais: [],
        totales: { congregaciones: 0, conAtencion: 0, conFavorables: 0, atencionPorTipo: {} },
      }),
    );

    TestBed.configureTestingModule({
      imports: [DashboardSupervisionComponent],
      providers: [
        { provide: DashboardSupervisionService, useValue: servicio },
        { provide: DashboardSupervisionExportService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data: {}, queryParamMap: convertToParamMap(opciones.parametros ?? {}) } },
        },
      ],
    });
    TestBed.overrideComponent(DashboardSupervisionComponent, {
      set: {
        imports: [DecimalPipe, NgTemplateOutlet, HistorialEntregaComponent],
        schemas: [NO_ERRORS_SCHEMA],
      },
    });
    fixture = TestBed.createComponent(DashboardSupervisionComponent);
    fixture.detectChanges();
    fixture.detectChanges();
  };

  const limpiarGuardado = () => {
    try {
      localStorage.removeItem(CLAVE_ADMIN);
    } catch {
      // Algunas pruebas sustituyen localStorage por uno que lanza.
    }
  };
  beforeEach(limpiarGuardado);
  afterEach(limpiarGuardado);

  describe('desglose de entregados', () => {
    it('se muestra si el backend envía los campos', () => {
      configurar({ resumen: resumenCon({ entregadosManualmente: 3, cerradosAutomaticamente: 2, cerradosSinDato: 0 }) });
      const texto = elemento().querySelector('.desglose-entrega')?.textContent ?? '';
      expect(texto).toContain('Entregados por el obrero: 3');
      expect(texto).toContain('Cerrados automáticamente al vencer el plazo: 2');
      expect(texto).not.toContain('Sin dato de cierre');
    });

    it('muestra «Sin dato de cierre» solo si es mayor que cero', () => {
      configurar({ resumen: resumenCon({ entregadosManualmente: 3, cerradosAutomaticamente: 2, cerradosSinDato: 1 }) });
      expect(elemento().querySelector('.desglose-entrega')?.textContent).toContain('Sin dato de cierre: 1');
    });

    it('no se muestra si faltan los campos', () => {
      configurar();
      expect(elemento().querySelector('.desglose-entrega')).toBeNull();
    });
  });

  describe('historial de entrega', () => {
    it('se muestra con entregaPorPeriodo', () => {
      configurar({
        tendencias: {
          ...tendenciasBase,
          entregaPorPeriodo: [
            {
              periodo: '2026-T2',
              etiqueta: 'T2 2026',
              esperadas: null,
              entregados: null,
              enElaboracion: null,
              pendientes: null,
            },
            {
              periodo: '2026-T3',
              etiqueta: 'T3 2026',
              esperadas: 2,
              entregados: 1,
              enElaboracion: 0,
              pendientes: 1,
            },
          ],
        },
      });
      expect(elemento().textContent).toContain('Entrega del informe por trimestre');
      expect(elemento().querySelector('app-historial-entrega')?.textContent).toContain('Sin información');
    });

    it('no se muestra si el backend no envía entregaPorPeriodo', () => {
      configurar();
      expect(elemento().querySelector('app-historial-entrega')).toBeNull();
    });
  });

  describe('parámetros de la URL y filtros guardados', () => {
    it('envía al servicio los filtros leídos de la URL', () => {
      configurar({ parametros: { anio: '2025', trimestre: '4', agrupacion: 'SEMESTRE', pais_id: '2' } });
      const filtros = servicio.getResumen.calls.mostRecent().args[0];
      expect(filtros).toEqual(
        jasmine.objectContaining({ anio: 2025, trimestre: 4, agrupacion: 'SEMESTRE', pais_id: 2, comparacion: 'PERIODO_ANTERIOR' }),
      );
    });

    it('detalle=CONGREGACION:{id} abre el detalle de esa congregación al llegar los datos', () => {
      configurar({ parametros: { anio: '2026', trimestre: '3', pais_id: '2', detalle: 'CONGREGACION:43' } });
      expect(componente().unidadSeleccionada()).toEqual(
        jasmine.objectContaining({ tipo: 'CONGREGACION', id: 43, nombre: 'Bogotá' }),
      );
    });

    it('un detalle no válido se ignora', () => {
      configurar({ parametros: { detalle: 'CONGREGACION:999' } });
      expect(componente().unidadSeleccionada()).toBeNull();
    });

    it('restaura los filtros guardados si la URL no trae parámetros', () => {
      guardarFiltros('ADMINISTRADOR', {
        anio: 2025,
        trimestre: 1,
        agrupacion: 'ANIO',
        comparacion: 'PERIODO_ANTERIOR',
        pais_id: 3,
        congregacion_id: null,
        campo_id: null,
      });
      configurar();
      expect(servicio.getResumen.calls.mostRecent().args[0]).toEqual(
        jasmine.objectContaining({ anio: 2025, agrupacion: 'ANIO', pais_id: 3 }),
      );
    });

    it('al aplicar filtros los guarda y «Restablecer filtros» vuelve a los valores por defecto y los borra', () => {
      configurar();
      componente().aplicarFiltros({
        anio: 2025,
        trimestre: 2,
        agrupacion: 'SEMESTRE',
        comparacion: 'PERIODO_ANTERIOR',
        pais_id: 2,
        congregacion_id: null,
        campo_id: null,
      });
      expect(JSON.parse(localStorage.getItem(CLAVE_ADMIN) ?? '{}').agrupacion).toBe('SEMESTRE');

      componente().restablecerFiltros();
      expect(localStorage.getItem(CLAVE_ADMIN)).toBeNull();
      expect(componente().filtros()).toEqual({
        anio: 2026,
        trimestre: 3,
        agrupacion: 'TRIMESTRE',
        comparacion: 'TRIMESTRE_ANTERIOR',
        pais_id: null,
        congregacion_id: null,
        campo_id: null,
      });
    });

    it('un localStorage que lanza no rompe el dashboard', () => {
      spyOn(localStorage, 'getItem').and.throwError('SecurityError');
      spyOn(localStorage, 'setItem').and.throwError('QuotaExceededError');
      spyOn(localStorage, 'removeItem').and.throwError('SecurityError');
      configurar();

      expect(componente().error()).toBeNull();
      expect(componente().filtros()?.anio).toBe(2026);
      expect(() => componente().aplicarFiltros({ ...componente().filtros()!, anio: 2025 })).not.toThrow();
      expect(() => componente().restablecerFiltros()).not.toThrow();
      expect(componente().filtros()?.anio).toBe(2026);
    });
  });
});
