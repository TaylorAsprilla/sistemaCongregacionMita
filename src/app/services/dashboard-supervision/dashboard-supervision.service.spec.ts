import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'environment';
import { EstadoCongregaciones, FiltrosDashboard } from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionService } from './dashboard-supervision.service';

const filtros: FiltrosDashboard = {
  anio: 2026,
  trimestre: 3,
  pais_id: 2,
  congregacion_id: null,
  campo_id: null,
  comparacion: 'TRIMESTRE_ANTERIOR',
};

const respuesta = (): EstadoCongregaciones => ({
  total: 1,
  pagina: 1,
  porPagina: 10,
  unidades: [
    {
      unidad: { tipo: 'CONGREGACION', id: 43, nombre: 'Bogotá', pais_id: 2, pais: 'Colombia' },
      obreros: ['Nombre Apellido'],
      obrerosIds: [2182],
      estadoEntrega: 'ENTREGADO',
      favorables: [{ clave: 'ENTREGA_A_TIEMPO', mensaje: 'Entregó antes del cierre.' }],
      atencion: [],
    },
  ],
  resumenPorPais: [],
  totales: { congregaciones: 1, conAtencion: 0, conFavorables: 1, atencionPorTipo: {}, favorablesPorTipo: {} },
});

describe('DashboardSupervisionService: estado de las congregaciones', () => {
  let servicio: DashboardSupervisionService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(DashboardSupervisionService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    servicio.setSupervisionPais(false);
    servicio.setSupervisionObrero(false);
    http.verify();
  });

  const casos: { alcance: string; pais: boolean; obrero: boolean; prefijo: string }[] = [
    { alcance: 'administrador', pais: false, obrero: false, prefijo: 'dashboard-supervision' },
    { alcance: 'obrero País', pais: true, obrero: false, prefijo: 'supervision-pais' },
    { alcance: 'obrero de Ciudad', pais: false, obrero: true, prefijo: 'supervision-obrero' },
  ];

  for (const caso of casos) {
    it(`usa el prefijo ${caso.prefijo} para el alcance ${caso.alcance} y envía los parámetros`, () => {
      servicio.setSupervisionPais(caso.pais);
      servicio.setSupervisionObrero(caso.obrero);
      let recibido: EstadoCongregaciones | undefined;

      const consulta = { busqueda: 'bog', solo: 'ATENCION' as const, tipo: 'DISMINUCION', pagina: 2, porPagina: 25 };
      servicio.getEstadoCongregaciones(filtros, consulta).subscribe((r) => (recibido = r));

      const req = http.expectOne((r) => r.url === `${environment.base_url}/${caso.prefijo}/estado-congregaciones`);
      expect(req.request.method).toBe('GET');
      const p = req.request.params;
      expect(p.get('anio')).toBe('2026');
      expect(p.get('trimestre')).toBe('3');
      expect(p.get('pais_id')).toBe('2');
      expect(p.get('comparacion')).toBe('TRIMESTRE_ANTERIOR');
      expect(p.get('busqueda')).toBe('bog');
      expect(p.get('solo')).toBe('ATENCION');
      expect(p.get('tipo')).toBe('DISMINUCION');
      expect(p.get('pagina')).toBe('2');
      expect(p.get('porPagina')).toBe('25');
      expect(p.has('congregacion_id')).toBeFalse();
      req.flush(respuesta());

      expect(recibido?.unidades[0].unidad.nombre).toBe('Bogotá');
    });
  }

  it('el país elegido en la consulta sustituye al de los filtros generales', () => {
    servicio.getEstadoCongregaciones(filtros, { pais_id: 7 }).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/estado-congregaciones'));
    expect(req.request.params.get('pais_id')).toBe('7');
    req.flush(respuesta());
  });

  it('sin país en la consulta conserva el de los filtros generales', () => {
    servicio.getEstadoCongregaciones(filtros, { pais_id: null, tipo: '' }).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/estado-congregaciones'));
    expect(req.request.params.get('pais_id')).toBe('2');
    expect(req.request.params.has('tipo')).toBeFalse();
    req.flush(respuesta());
  });

  it('acepta la respuesta envuelta y completa las listas que falten', () => {
    let recibido: EstadoCongregaciones | undefined;
    servicio.getEstadoCongregaciones(filtros).subscribe((r) => (recibido = r));
    const datos = respuesta() as unknown as Record<string, unknown>;
    delete datos['resumenPorPais'];
    (datos['unidades'] as Record<string, unknown>[])[0]['atencion'] = undefined;
    http.expectOne((r) => r.url.endsWith('/estado-congregaciones')).flush({ ok: true, estado: datos });

    expect(recibido?.unidades.length).toBe(1);
    expect(recibido?.unidades[0].atencion).toEqual([]);
    expect(recibido?.resumenPorPais).toEqual([]);
  });

  it('sin agrupación en los filtros envía agrupacion=TRIMESTRE', () => {
    servicio.getEstadoCongregaciones(filtros).subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/estado-congregaciones'));
    expect(req.request.params.get('agrupacion')).toBe('TRIMESTRE');
    req.flush(respuesta());
  });

  for (const caso of casos) {
    it(`envía agrupacion y comparacion en todas las peticiones del alcance ${caso.alcance}`, () => {
      servicio.setSupervisionPais(caso.pais);
      servicio.setSupervisionObrero(caso.obrero);
      const anual: FiltrosDashboard = { ...filtros, agrupacion: 'ANIO', comparacion: 'PERIODO_ANTERIOR' };

      servicio.getResumen(anual).subscribe();
      servicio.getTendencias(anual).subscribe();
      servicio.getAlertas(anual).subscribe();
      servicio.getUnidades(anual).subscribe();
      servicio.getEstadoCongregaciones(anual).subscribe();
      servicio.getDetalleUnidad(anual, 'CONGREGACION', 43).subscribe();

      const peticiones = http.match((r) => r.url.startsWith(`${environment.base_url}/${caso.prefijo}/`));
      expect(peticiones.length).toBe(6);
      for (const req of peticiones) {
        expect(req.request.params.get('agrupacion')).withContext(req.request.url).toBe('ANIO');
        expect(req.request.params.get('comparacion')).withContext(req.request.url).toBe('PERIODO_ANTERIOR');
        expect(req.request.params.get('anio')).toBe('2026');
        expect(req.request.params.get('pais_id')).toBe('2');
        req.flush({});
      }
    });
  }

  it('el listado de informes también envía la agrupación', () => {
    servicio
      .getInformes({ ...filtros, agrupacion: 'SEMESTRE', comparacion: 'PERIODO_ANTERIOR' }, { busqueda: '', pagina: 1, porPagina: 10 })
      .subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/informes'));
    expect(req.request.params.get('agrupacion')).toBe('SEMESTRE');
    req.flush({ ok: true, informes: { informes: [], total: 0, pagina: 1, porPagina: 10, totalPaginas: 0 } });
  });

  it('propaga el 404 de un backend anterior', () => {
    let estado: number | undefined;
    servicio.getEstadoCongregaciones(filtros).subscribe({ error: (e) => (estado = e.status) });
    http
      .expectOne((r) => r.url.endsWith('/estado-congregaciones'))
      .flush({ msg: 'No encontrado' }, { status: 404, statusText: 'Not Found' });
    expect(estado).toBe(404);
  });
});
