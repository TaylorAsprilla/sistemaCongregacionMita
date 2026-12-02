import { convertToParamMap } from '@angular/router';
import { FiltrosDisponibles } from 'src/app/core/interfaces/dashboard-supervision.interface';
import {
  borrarFiltrosGuardados,
  claveFiltrosGuardados,
  congregacionDetalleUrl,
  filtrosPorDefecto,
  guardarFiltros,
  leerFiltrosGuardados,
  resolverFiltrosIniciales,
  unidadDetalleUrl,
} from './filtros-supervision.estado';

const periodo = { anio: 2026, trimestre: 3, etiqueta: 'T3 2026', nombre: 'Tercer trimestre', fechaInicio: '2026-07-01' };

const disponibles = (extra: Partial<FiltrosDisponibles> = {}): FiltrosDisponibles => ({
  periodoActivo: periodo,
  anios: [2025, 2026],
  trimestres: [1, 2, 3, 4].map((t) => ({ valor: t, etiqueta: `T${t}` })),
  comparaciones: [],
  paises: [
    { id: 2, nombre: 'Colombia' },
    { id: 3, nombre: 'México' },
  ],
  congregaciones: [
    { id: 43, nombre: 'Bogotá', pais_id: 2 },
    { id: 50, nombre: 'Monterrey', pais_id: 3 },
  ],
  campos: [{ id: 7, nombre: 'Soacha', pais_id: 2, congregacion_id: 43 }],
  umbrales: { significativo: 10, moderado: 3 },
  ...extra,
});

describe('Filtros del Dashboard de Supervisión: URL, guardados y valores por defecto', () => {
  const sinUrl = convertToParamMap({});

  const limpiarGuardados = () => {
    for (const alcance of ['ADMINISTRADOR', 'PAIS', 'OBRERO'] as const) {
      try {
        localStorage.removeItem(claveFiltrosGuardados(alcance));
      } catch {
        // Algunas pruebas sustituyen localStorage por uno que lanza.
      }
    }
  };
  beforeEach(limpiarGuardados);
  afterEach(limpiarGuardados);

  it('sin URL ni guardados usa los valores por defecto', () => {
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', sinUrl);
    expect(r.filtros).toEqual({
      anio: 2026,
      trimestre: 3,
      agrupacion: 'TRIMESTRE',
      comparacion: 'TRIMESTRE_ANTERIOR',
      pais_id: null,
      congregacion_id: null,
      campo_id: null,
    });
    expect(r.origen).toEqual({ periodo: 'DEFECTO', alcance: 'DEFECTO' });
  });

  it('lee de la URL año, trimestre, país, agrupación y comparación', () => {
    const url = convertToParamMap({
      anio: '2025',
      trimestre: '2',
      pais_id: '3',
      agrupacion: 'SEMESTRE',
      comparacion: 'MISMO_PERIODO_ANIO_ANTERIOR',
    });
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', url);
    expect(r.filtros).toEqual(
      jasmine.objectContaining({
        anio: 2025,
        trimestre: 2,
        pais_id: 3,
        agrupacion: 'SEMESTRE',
        comparacion: 'MISMO_PERIODO_ANIO_ANTERIOR',
      }),
    );
    expect(r.origen).toEqual({ periodo: 'URL', alcance: 'URL' });
  });

  it('ignora los valores no válidos de la URL', () => {
    const url = convertToParamMap({
      anio: '1990',
      trimestre: '9',
      pais_id: '999',
      agrupacion: 'DECADA',
      comparacion: 'CUALQUIERA',
      congregacion_id: 'abc',
    });
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', url);
    expect(r.filtros).toEqual(filtrosPorDefecto(disponibles(), 'ADMINISTRADOR'));
  });

  it('en año no acepta «mismo periodo del año anterior» desde la URL', () => {
    const url = convertToParamMap({ agrupacion: 'ANIO', comparacion: 'MISMO_PERIODO_ANIO_ANTERIOR' });
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', url);
    expect(r.filtros.agrupacion).toBe('ANIO');
    expect(r.filtros.comparacion).toBe('PERIODO_ANTERIOR');
  });

  it('en trimestre acepta los valores nuevos y los traduce a los antiguos', () => {
    const url = convertToParamMap({ comparacion: 'MISMO_PERIODO_ANIO_ANTERIOR' });
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', url);
    expect(r.filtros.comparacion).toBe('MISMO_TRIMESTRE_ANIO_ANTERIOR');
  });

  it('lee detalle=CONGREGACION:{id} y arma la unidad si la congregación existe', () => {
    expect(congregacionDetalleUrl(convertToParamMap({ detalle: 'CONGREGACION:43' }))).toBe(43);
    expect(congregacionDetalleUrl(convertToParamMap({ detalle: 'CAMPO:43' }))).toBeNull();
    expect(congregacionDetalleUrl(convertToParamMap({ detalle: 'CONGREGACION:x' }))).toBeNull();

    const unidad = unidadDetalleUrl(disponibles(), convertToParamMap({ detalle: 'CONGREGACION:43' }));
    expect(unidad).toEqual(
      jasmine.objectContaining({ tipo: 'CONGREGACION', id: 43, nombre: 'Bogotá', pais_id: 2, pais: 'Colombia' }),
    );
    expect(unidadDetalleUrl(disponibles(), convertToParamMap({ detalle: 'CONGREGACION:999' }))).toBeNull();
  });

  it('prioridad: URL > guardado > defecto', () => {
    guardarFiltros('ADMINISTRADOR', {
      anio: 2025,
      trimestre: 1,
      agrupacion: 'SEMESTRE',
      comparacion: 'PERIODO_ANTERIOR',
      pais_id: 3,
      congregacion_id: 50,
      campo_id: null,
    });

    const guardado = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', sinUrl);
    expect(guardado.origen).toEqual({ periodo: 'GUARDADO', alcance: 'GUARDADO' });
    expect(guardado.filtros).toEqual(
      jasmine.objectContaining({ anio: 2025, agrupacion: 'SEMESTRE', pais_id: 3, congregacion_id: 50 }),
    );

    // La URL con periodo gana sobre lo guardado; el alcance guardado se mantiene si la URL no trae alcance.
    const conUrl = resolverFiltrosIniciales(
      disponibles(),
      'ADMINISTRADOR',
      convertToParamMap({ anio: '2026', trimestre: '4' }),
    );
    expect(conUrl.origen).toEqual({ periodo: 'URL', alcance: 'GUARDADO' });
    expect(conUrl.filtros).toEqual(
      jasmine.objectContaining({
        anio: 2026,
        trimestre: 4,
        agrupacion: 'TRIMESTRE',
        comparacion: 'TRIMESTRE_ANTERIOR',
        pais_id: 3,
        congregacion_id: 50,
      }),
    );
  });

  it('descarta los filtros guardados que ya no son válidos (país que ya no existe)', () => {
    guardarFiltros('ADMINISTRADOR', {
      anio: 2026,
      trimestre: 3,
      agrupacion: 'TRIMESTRE',
      comparacion: 'TRIMESTRE_ANTERIOR',
      pais_id: 99,
      congregacion_id: null,
      campo_id: null,
    });
    const r = resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', sinUrl);
    expect(r.guardadoDescartado).toBeTrue();
    expect(r.filtros).toEqual(filtrosPorDefecto(disponibles(), 'ADMINISTRADOR'));
    expect(leerFiltrosGuardados('ADMINISTRADOR')).toBeNull();
  });

  it('guarda por separado cada alcance', () => {
    guardarFiltros('PAIS', { ...filtrosPorDefecto(disponibles(), 'PAIS'), anio: 2025 });
    expect(leerFiltrosGuardados('PAIS')?.anio).toBe(2025);
    expect(leerFiltrosGuardados('ADMINISTRADOR')).toBeNull();
    expect(leerFiltrosGuardados('OBRERO')).toBeNull();
    borrarFiltrosGuardados('PAIS');
    expect(leerFiltrosGuardados('PAIS')).toBeNull();
  });

  it('un localStorage que lanza no rompe la lectura, la escritura ni el borrado', () => {
    spyOn(localStorage, 'getItem').and.throwError('SecurityError');
    spyOn(localStorage, 'setItem').and.throwError('QuotaExceededError');
    spyOn(localStorage, 'removeItem').and.throwError('SecurityError');

    expect(() => guardarFiltros('ADMINISTRADOR', filtrosPorDefecto(disponibles(), 'ADMINISTRADOR'))).not.toThrow();
    expect(leerFiltrosGuardados('ADMINISTRADOR')).toBeNull();
    expect(() => borrarFiltrosGuardados('ADMINISTRADOR')).not.toThrow();
    expect(resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', sinUrl).origen.periodo).toBe('DEFECTO');
  });

  it('un valor guardado corrupto se ignora', () => {
    localStorage.setItem(claveFiltrosGuardados('ADMINISTRADOR'), '{no es json');
    expect(leerFiltrosGuardados('ADMINISTRADOR')).toBeNull();
    expect(resolverFiltrosIniciales(disponibles(), 'ADMINISTRADOR', sinUrl).origen.periodo).toBe('DEFECTO');
  });

  describe('obrero País con varios países', () => {
    const conAsignados = () =>
      disponibles({
        paises: [{ id: 3, nombre: 'México' }],
        paisesAsignados: [
          { id: 3, nombre: 'México' },
          { id: 2, nombre: 'Colombia' },
        ],
      });

    it('por defecto usa el primer país alfabético', () => {
      expect(filtrosPorDefecto(conAsignados(), 'PAIS').pais_id).toBe(2);
    });

    it('acepta de la URL uno de sus países y rechaza los ajenos', () => {
      expect(resolverFiltrosIniciales(conAsignados(), 'PAIS', convertToParamMap({ pais_id: '3' })).filtros.pais_id).toBe(3);
      expect(resolverFiltrosIniciales(conAsignados(), 'PAIS', convertToParamMap({ pais_id: '8' })).filtros.pais_id).toBe(2);
    });

    it('con un solo país el país es fijo', () => {
      const d = disponibles({ paises: [{ id: 2, nombre: 'Colombia' }] });
      expect(resolverFiltrosIniciales(d, 'PAIS', convertToParamMap({ pais_id: '3' })).filtros.pais_id).toBe(2);
    });
  });

  it('el obrero de Ciudad recibe por defecto su primera congregación', () => {
    const d = disponibles({ paises: [], congregaciones: [{ id: 43, nombre: 'Bogotá', pais_id: 2 }], campos: [] });
    const r = resolverFiltrosIniciales(d, 'OBRERO', convertToParamMap({ pais_id: '2' }));
    expect(r.filtros.pais_id).toBeNull();
    expect(r.filtros.congregacion_id).toBe(43);
  });
});
