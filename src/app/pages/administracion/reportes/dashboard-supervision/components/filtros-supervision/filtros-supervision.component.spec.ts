import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  FiltrosDashboard,
  FiltrosDisponibles,
  ajustarComparacion,
  comparacionesDisponibles,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { FiltrosSupervisionComponent } from './filtros-supervision.component';

const periodo = { anio: 2026, trimestre: 2, etiqueta: 'T2 2026', nombre: 'Segundo trimestre', fechaInicio: '2026-04-01' };

const disponibles = (extra: Partial<FiltrosDisponibles> = {}): FiltrosDisponibles => ({
  periodoActivo: periodo,
  anios: [2025, 2026],
  trimestres: [
    { valor: 1, etiqueta: 'T1' },
    { valor: 2, etiqueta: 'T2' },
    { valor: 3, etiqueta: 'T3' },
    { valor: 4, etiqueta: 'T4' },
  ],
  comparaciones: [],
  paises: [
    { id: 2, nombre: 'Colombia' },
    { id: 3, nombre: 'México' },
  ],
  congregaciones: [
    { id: 43, nombre: 'Bogotá', pais_id: 2 },
    { id: 50, nombre: 'Monterrey', pais_id: 3 },
  ],
  campos: [],
  umbrales: { significativo: 10, moderado: 3 },
  ...extra,
});

const filtrosBase: FiltrosDashboard = {
  anio: 2026,
  trimestre: 2,
  agrupacion: 'TRIMESTRE',
  pais_id: null,
  congregacion_id: null,
  campo_id: null,
  comparacion: 'TRIMESTRE_ANTERIOR',
};

describe('FiltrosSupervisionComponent: agrupación, comparación y país', () => {
  let fixture: ComponentFixture<FiltrosSupervisionComponent>;
  let componente: FiltrosSupervisionComponent;
  let emitidos: FiltrosDashboard[];

  const elemento = () => fixture.nativeElement as HTMLElement;
  const opciones = (id: string) =>
    Array.from(elemento().querySelectorAll(`#${id} option`)).map((o) => o.textContent?.trim());

  const montar = (d: FiltrosDisponibles, filtros: FiltrosDashboard = filtrosBase, entradas: Record<string, unknown> = {}) => {
    TestBed.configureTestingModule({ imports: [FiltrosSupervisionComponent] });
    fixture = TestBed.createComponent(FiltrosSupervisionComponent);
    componente = fixture.componentInstance;
    fixture.componentRef.setInput('disponibles', d);
    fixture.componentRef.setInput('filtros', filtros);
    for (const [clave, valor] of Object.entries(entradas)) fixture.componentRef.setInput(clave, valor);
    emitidos = [];
    componente.aplicar.subscribe((f) => emitidos.push(f));
    fixture.detectChanges();
  };

  it('muestra el selector de agrupación con Trimestre, Semestre y Año', () => {
    montar(disponibles());
    expect(opciones('filtroAgrupacion')).toEqual(['Trimestre', 'Semestre', 'Año']);
    expect(opciones('filtroComparacion')).toEqual(['Trimestre anterior', 'Mismo trimestre del año anterior']);
    expect(elemento().querySelector('#filtroTrimestre')).not.toBeNull();
  });

  it('en Semestre cambia el trimestre por S1/S2 y ajusta las comparaciones', () => {
    montar(disponibles());
    componente.cambiarAgrupacion('SEMESTRE');
    fixture.detectChanges();

    expect(elemento().querySelector('#filtroTrimestre')).toBeNull();
    expect(opciones('filtroSemestre')).toEqual(['S1', 'S2']);
    expect(opciones('filtroComparacion')).toEqual(['Semestre anterior', 'Mismo semestre del año anterior']);
    expect(componente.comparacion()).toBe('PERIODO_ANTERIOR');

    componente.cambiarSemestre(2);
    componente.enviar();
    expect(emitidos[0]).toEqual(
      jasmine.objectContaining({ agrupacion: 'SEMESTRE', trimestre: 3, comparacion: 'PERIODO_ANTERIOR' }),
    );
  });

  it('conserva la comparación equivalente al pasar de trimestre a semestre', () => {
    montar(disponibles(), { ...filtrosBase, comparacion: 'MISMO_TRIMESTRE_ANIO_ANTERIOR' });
    componente.cambiarAgrupacion('SEMESTRE');
    expect(componente.comparacion()).toBe('MISMO_PERIODO_ANIO_ANTERIOR');
    componente.cambiarAgrupacion('TRIMESTRE');
    expect(componente.comparacion()).toBe('MISMO_TRIMESTRE_ANIO_ANTERIOR');
  });

  it('en Año oculta el trimestre y solo ofrece «Año anterior»', () => {
    montar(disponibles(), { ...filtrosBase, comparacion: 'MISMO_TRIMESTRE_ANIO_ANTERIOR' });
    componente.cambiarAgrupacion('ANIO');
    fixture.detectChanges();

    expect(elemento().querySelector('#filtroTrimestre')).toBeNull();
    expect(elemento().querySelector('#filtroSemestre')).toBeNull();
    expect(opciones('filtroComparacion')).toEqual(['Año anterior']);

    componente.enviar();
    expect(emitidos[0]).toEqual(jasmine.objectContaining({ agrupacion: 'ANIO', comparacion: 'PERIODO_ANTERIOR' }));
  });

  it('usa las agrupaciones y comparaciones de /filtros cuando las envía', () => {
    montar(
      disponibles({
        agrupaciones: ['TRIMESTRE', 'ANIO', 'DESCONOCIDA' as never],
        comparacionesPorAgrupacion: { ANIO: [{ valor: 'PERIODO_ANTERIOR', etiqueta: 'Año previo' }] },
      }),
    );
    expect(opciones('filtroAgrupacion')).toEqual(['Trimestre', 'Año']);
    componente.cambiarAgrupacion('ANIO');
    fixture.detectChanges();
    expect(opciones('filtroComparacion')).toEqual(['Año previo']);
  });

  it('las comparaciones válidas dependen de la agrupación', () => {
    expect(comparacionesDisponibles(null, 'TRIMESTRE').map((c) => c.valor)).toEqual([
      'TRIMESTRE_ANTERIOR',
      'MISMO_TRIMESTRE_ANIO_ANTERIOR',
    ]);
    expect(comparacionesDisponibles(null, 'SEMESTRE').map((c) => c.valor)).toEqual([
      'PERIODO_ANTERIOR',
      'MISMO_PERIODO_ANIO_ANTERIOR',
    ]);
    expect(comparacionesDisponibles(null, 'ANIO').map((c) => c.valor)).toEqual(['PERIODO_ANTERIOR']);
    expect(ajustarComparacion(null, 'ANIO', 'MISMO_PERIODO_ANIO_ANTERIOR', true)).toBeNull();
    expect(ajustarComparacion(null, 'ANIO', 'MISMO_PERIODO_ANIO_ANTERIOR')).toBe('PERIODO_ANTERIOR');
    expect(ajustarComparacion(null, 'TRIMESTRE', 'PERIODO_ANTERIOR', true)).toBe('TRIMESTRE_ANTERIOR');
  });

  it('el botón «Restablecer filtros» emite la petición de restablecer', () => {
    montar(disponibles());
    let pedido = false;
    componente.restablecer.subscribe(() => (pedido = true));
    const boton = elemento().querySelector('.boton-restablecer') as HTMLButtonElement;
    expect(boton.textContent).toContain('Restablecer filtros');
    boton.click();
    expect(pedido).toBeTrue();
  });

  describe('obrero País', () => {
    const asignados = [
      { id: 3, nombre: 'México' },
      { id: 2, nombre: 'Colombia' },
    ];

    it('con varios países asignados muestra un selector de país que envía pais_id', () => {
      montar(disponibles({ paisesAsignados: asignados }), { ...filtrosBase, pais_id: 2 }, { paisFijo: true });

      expect(opciones('filtroPaisAsignado')).toEqual(['Colombia', 'México']);
      componente.cambiarPais(3);
      componente.enviar();
      expect(emitidos[0].pais_id).toBe(3);
    });

    it('no acepta un país que no está entre los asignados', () => {
      montar(disponibles({ paisesAsignados: asignados }), { ...filtrosBase, pais_id: 2 }, { paisFijo: true });
      componente.cambiarPais(99);
      expect(componente.paisId()).toBe(2);
    });

    it('con un solo país asignado no muestra selector', () => {
      montar(disponibles({ paisesAsignados: [asignados[1]] }), { ...filtrosBase, pais_id: 2 }, { paisFijo: true });
      expect(elemento().querySelector('#filtroPaisAsignado')).toBeNull();
      expect(elemento().textContent).toContain('Colombia');
    });

    it('sin paisesAsignados (backend anterior) no muestra selector', () => {
      montar(disponibles({ paises: [{ id: 2, nombre: 'Colombia' }] }), { ...filtrosBase, pais_id: 2 }, { paisFijo: true });
      expect(elemento().querySelector('#filtroPaisAsignado')).toBeNull();
    });

    it('el administrador no ve el selector de países asignados', () => {
      montar(disponibles({ paisesAsignados: asignados }));
      expect(elemento().querySelector('#filtroPaisAsignado')).toBeNull();
      expect(elemento().querySelector('#filtroPais')).not.toBeNull();
    });
  });
});
