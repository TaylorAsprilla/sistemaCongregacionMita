import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  EstadoCongregacionesPais,
  EstadoCongregacionesTotales,
  FiltroEstadoCongregaciones,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { ResumenEstadoPaisesComponent } from './resumen-estado-paises.component';

const pais = (datos: Partial<EstadoCongregacionesPais>): EstadoCongregacionesPais => ({
  pais_id: 1,
  pais: 'Colombia',
  congregaciones: 0,
  conAtencion: 0,
  conFavorables: 0,
  atencionPorTipo: {},
  ...datos,
});

const totales: EstadoCongregacionesTotales = {
  congregaciones: 42,
  conAtencion: 15,
  conFavorables: 30,
  atencionPorTipo: { INFORME_PENDIENTE: 4 },
};

describe('ResumenEstadoPaisesComponent', () => {
  let fixture: ComponentFixture<ResumenEstadoPaisesComponent>;
  let component: ResumenEstadoPaisesComponent;
  let emitidos: FiltroEstadoCongregaciones[];

  const cargar = (paises: EstadoCongregacionesPais[], t: EstadoCongregacionesTotales | null = totales) => {
    fixture.componentRef.setInput('paises', paises);
    fixture.componentRef.setInput('totales', t);
    fixture.detectChanges();
  };
  const tarjetas = () =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('article.tarjeta-pais')) as HTMLElement[];

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [ResumenEstadoPaisesComponent] });
    fixture = TestBed.createComponent(ResumenEstadoPaisesComponent);
    component = fixture.componentInstance;
    emitidos = [];
    component.filtrar.subscribe((f) => emitidos.push(f));
  });

  it('ordena los países alfabéticamente, no por cantidad de puntos de atención', () => {
    cargar([
      pais({ pais_id: 3, pais: 'México', congregaciones: 9, conAtencion: 9 }),
      pais({ pais_id: 1, pais: 'Colombia', congregaciones: 5, conAtencion: 1 }),
      pais({ pais_id: 2, pais: 'Ecuador', congregaciones: 3, conAtencion: 3 }),
    ]);

    expect(component.tarjetas().map((t) => t.titulo)).toEqual(['Colombia', 'Ecuador', 'México']);
    expect(tarjetas().length).toBe(3);
  });

  it('muestra congregaciones, con atención, con favorables y los tipos como chips con su número', () => {
    cargar([
      pais({
        pais_id: 2,
        pais: 'Colombia',
        congregaciones: 12,
        conAtencion: 5,
        conFavorables: 9,
        atencionPorTipo: { INFORME_PENDIENTE: 2, SECCIONES_SIN_REGISTROS: 3, DISMINUCION: 0 },
      }),
      pais({ pais_id: 3, pais: 'México', congregaciones: 4 }),
    ]);
    const colombia = tarjetas()[0];

    expect(colombia.textContent).toContain('12');
    expect(colombia.textContent).toContain('Con puntos de atención');
    expect(colombia.textContent).toContain('Con aspectos favorables');
    const chips = Array.from(colombia.querySelectorAll('button.chip')).map((c) => c.textContent?.replace(/\s+/g, ' ').trim());
    expect(chips).toEqual(['Secciones sin registros 3', 'Informe pendiente 2']);
  });

  it('al pulsar un chip pide filtrar la sección por ese país y esa clave', () => {
    cargar([
      pais({ pais_id: 2, pais: 'Colombia', congregaciones: 12, conAtencion: 5, atencionPorTipo: { INFORME_PENDIENTE: 2 } }),
      pais({ pais_id: 3, pais: 'México', congregaciones: 4 }),
    ]);

    (tarjetas()[0].querySelector('button.chip') as HTMLButtonElement).click();
    expect(emitidos).toEqual([{ pais_id: 2, pais: 'Colombia', solo: 'TODAS', tipo: 'INFORME_PENDIENTE' }]);
  });

  it('el número «con atención» filtra por país y por congregaciones con puntos de atención', () => {
    cargar([
      pais({ pais_id: 2, pais: 'Colombia', congregaciones: 12, conAtencion: 5 }),
      pais({ pais_id: 3, pais: 'México', congregaciones: 4 }),
    ]);

    (tarjetas()[0].querySelector('button.btn-numero.atencion') as HTMLButtonElement).click();
    expect(emitidos).toEqual([{ pais_id: 2, pais: 'Colombia', solo: 'ATENCION', tipo: '' }]);
  });

  it('con un solo país muestra solo la tarjeta de ese país, sin la línea de totales', () => {
    cargar([pais({ pais_id: 2, pais: 'Colombia', congregaciones: 12, conAtencion: 5 })]);

    expect(tarjetas().length).toBe(1);
    expect(component.variosPaises()).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).querySelector('.totales')).toBeNull();
  });

  it('sin desglose por país muestra los totales', () => {
    cargar([], totales);

    expect(tarjetas().length).toBe(1);
    expect(tarjetas()[0].textContent).toContain('Total del alcance');
    (tarjetas()[0].querySelector('button.chip') as HTMLButtonElement).click();
    expect(emitidos).toEqual([{ pais_id: null, pais: null, solo: 'TODAS', tipo: 'INFORME_PENDIENTE' }]);
  });

  it('una clave desconocida se muestra con la etiqueta genérica', () => {
    cargar([pais({ pais_id: 2, pais: 'Colombia', congregaciones: 3, conAtencion: 1, atencionPorTipo: { OTRA: 1 } })]);
    expect(tarjetas()[0].textContent).toContain('Otra observación');
  });
});
