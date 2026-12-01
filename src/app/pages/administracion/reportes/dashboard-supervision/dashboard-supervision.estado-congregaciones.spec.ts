import { DecimalPipe, NgTemplateOutlet } from '@angular/common';
import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, flush } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import {
  ContextoDashboard,
  EstadoCongregaciones,
  FiltrosDisponibles,
  ResumenDashboard,
  TendenciasDashboard,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionExportService } from 'src/app/services/dashboard-supervision/dashboard-supervision-export.service';
import { DashboardSupervisionService } from 'src/app/services/dashboard-supervision/dashboard-supervision.service';
import { EstadoCongregacionesComponent } from './components/estado-congregaciones/estado-congregaciones.component';
import { ResumenEstadoPaisesComponent } from './components/resumen-estado-paises/resumen-estado-paises.component';
import { DashboardSupervisionComponent } from './dashboard-supervision.component';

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
  anios: [2026],
  trimestres: [{ valor: 3, etiqueta: 'T3' }],
  comparaciones: [],
  paises: [
    { id: 2, nombre: 'Colombia' },
    { id: 3, nombre: 'México' },
  ],
  congregaciones: [{ id: 43, nombre: 'Bogotá', pais_id: 2 }],
  campos: [],
  umbrales: { significativo: 10, moderado: 3 },
};

const resumen: ResumenDashboard = {
  contexto,
  cobertura: {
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
  },
  indicadores: [],
  asistenciaPorServicio: [],
  variacionPorServicio: [],
  actividadesEspiritualesPorCategoria: [],
  actividadEconomica: { disponible: false, montoRecaudado: null, mensaje: 'Sin datos' },
  alertas: { total: 0, porTipo: {} },
};

const tendencias: TendenciasDashboard = { contexto, periodos: [], informesPorPeriodo: [], series: [] };

const estado: EstadoCongregaciones = {
  contexto,
  total: 1,
  pagina: 1,
  porPagina: 10,
  unidades: [
    {
      unidad: { tipo: 'CONGREGACION', id: 43, nombre: 'Bogotá', pais_id: 2, pais: 'Colombia' },
      obreros: ['Nombre Apellido'],
      obrerosIds: [2182],
      estadoEntrega: 'ENTREGADO',
      favorables: [{ clave: 'ENTREGA_A_TIEMPO', mensaje: 'Entregó a tiempo.' }],
      atencion: [{ clave: 'SECCIONES_SIN_REGISTROS', mensaje: 'Sin visitas registradas.' }],
    },
  ],
  resumenPorPais: [
    {
      pais_id: 3,
      pais: 'México',
      congregaciones: 4,
      conAtencion: 0,
      conFavorables: 2,
      atencionPorTipo: {},
    },
    {
      pais_id: 2,
      pais: 'Colombia',
      congregaciones: 12,
      conAtencion: 5,
      conFavorables: 9,
      atencionPorTipo: { INFORME_PENDIENTE: 2, SECCIONES_SIN_REGISTROS: 3 },
    },
  ],
  totales: { congregaciones: 16, conAtencion: 5, conFavorables: 11, atencionPorTipo: {}, favorablesPorTipo: {} },
};

describe('DashboardSupervisionComponent: estado de las congregaciones', () => {
  let fixture: ComponentFixture<DashboardSupervisionComponent>;
  let servicio: jasmine.SpyObj<DashboardSupervisionService>;

  const elemento = () => fixture.nativeElement as HTMLElement;

  const configurar = (respuestaEstado: () => Observable<EstadoCongregaciones>, datosRuta: Record<string, unknown> = {}) => {
    servicio = jasmine.createSpyObj<DashboardSupervisionService>('DashboardSupervisionService', [
      'setSupervisionPais',
      'setSupervisionObrero',
      'getFiltros',
      'getResumen',
      'getTendencias',
      'getEstadoCongregaciones',
    ]);
    servicio.getFiltros.and.returnValue(of(disponibles));
    servicio.getResumen.and.returnValue(of(resumen));
    servicio.getTendencias.and.returnValue(of(tendencias));
    servicio.getEstadoCongregaciones.and.callFake(() => respuestaEstado());

    TestBed.configureTestingModule({
      imports: [DashboardSupervisionComponent],
      providers: [
        { provide: DashboardSupervisionService, useValue: servicio },
        { provide: DashboardSupervisionExportService, useValue: {} },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { data: datosRuta, queryParamMap: convertToParamMap({}) } },
        },
        {
          provide: FotoPerfilService,
          useValue: {
            cambio: signal({ id: 0, foto: null, revision: 0 }),
            resolverUrl: () => Promise.resolve(null),
            invalidar: () => undefined,
          },
        },
      ],
    });
    // Solo se montan los componentes de esta funcionalidad; el resto del dashboard queda como elementos vacíos.
    TestBed.overrideComponent(DashboardSupervisionComponent, {
      set: {
        imports: [DecimalPipe, NgTemplateOutlet, EstadoCongregacionesComponent, ResumenEstadoPaisesComponent],
        schemas: [NO_ERRORS_SCHEMA],
      },
    });
    fixture = TestBed.createComponent(DashboardSupervisionComponent);
    fixture.detectChanges();
    fixture.detectChanges();
  };

  it('muestra el resumen por país y la sección de estado', () => {
    configurar(() => of(estado));

    expect(elemento().querySelector('app-resumen-estado-paises')).not.toBeNull();
    expect(elemento().querySelector('#seccionEstadoCongregaciones app-estado-congregaciones')).not.toBeNull();
    expect(elemento().textContent).toContain('Estado de las congregaciones por país');
    expect(elemento().querySelectorAll('article.ficha').length).toBe(1);
  });

  it('al pulsar un chip del resumen filtra la sección por ese país y esa clave', fakeAsync(() => {
    configurar(() => of(estado));
    const colombia = Array.from(elemento().querySelectorAll('article.tarjeta-pais')).find((t) =>
      t.textContent?.includes('Colombia'),
    ) as HTMLElement;
    const chip = Array.from(colombia.querySelectorAll('button.chip')).find((c) =>
      c.textContent?.includes('Informe pendiente'),
    ) as HTMLButtonElement;

    chip.click();
    fixture.detectChanges();
    flush();

    const consulta = servicio.getEstadoCongregaciones.calls.mostRecent().args[1];
    expect(consulta).toEqual(jasmine.objectContaining({ pais_id: 2, tipo: 'INFORME_PENDIENTE', pagina: 1 }));
    expect(elemento().querySelector('#seccionEstadoCongregaciones')?.textContent).toContain('País: Colombia');
  }));

  it('un 404 oculta el resumen y la sección sin romper el resto del dashboard', () => {
    configurar(() => throwError(() => ({ status: 404, error: { msg: 'No encontrado' } })));

    expect(fixture.componentInstance.estadoDisponible()).toBeFalse();
    expect(elemento().querySelector('app-resumen-estado-paises')).toBeNull();
    expect(elemento().querySelector('#seccionEstadoCongregaciones')).toBeNull();
    expect(fixture.componentInstance.error()).toBeNull();
    expect(elemento().querySelector('.alert')).toBeNull();
    expect(elemento().textContent).toContain('Indicadores principales');
    expect(elemento().querySelector('#tituloAlertas')).not.toBeNull();
    expect(elemento().querySelector('#tituloUnidades')).not.toBeNull();
  });

  it('se incluye también en el alcance del obrero de Ciudad', () => {
    configurar(() => of({ ...estado, resumenPorPais: [estado.resumenPorPais[1]] }), { supervisionObrero: true });

    expect(servicio.setSupervisionObrero).toHaveBeenCalledWith(true);
    expect(elemento().querySelector('#seccionEstadoCongregaciones app-estado-congregaciones')).not.toBeNull();
    expect(elemento().querySelectorAll('article.tarjeta-pais').length).toBe(1);
  });
});
