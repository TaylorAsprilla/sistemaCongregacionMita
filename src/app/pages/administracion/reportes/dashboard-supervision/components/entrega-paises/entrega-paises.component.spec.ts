import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntregaPais } from 'src/app/core/interfaces/dashboard-supervision.interface';
import { EntregaPaisesComponent } from './entrega-paises.component';

const pais = (datos: Partial<EntregaPais>): EntregaPais => ({
  pais_id: 1,
  pais: 'Colombia',
  total: 0,
  entregados: 0,
  enElaboracion: 0,
  pendientes: 0,
  sinObrero: 0,
  porcentajeConInforme: null,
  ...datos,
});

describe('EntregaPaisesComponent: congregaciones sin obrero', () => {
  let fixture: ComponentFixture<EntregaPaisesComponent>;
  let component: EntregaPaisesComponent;

  const cargar = (paises: EntregaPais[]) => {
    fixture.componentRef.setInput('paises', paises);
    fixture.detectChanges();
  };
  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [EntregaPaisesComponent] });
    fixture = TestBed.createComponent(EntregaPaisesComponent);
    component = fixture.componentInstance;
  });

  it('no muestra el segmento ni la leyenda «Sin obrero»', () => {
    cargar([pais({ total: 10, entregados: 4, pendientes: 2, sinObrero: 4, porcentajeConInforme: 66.7 })]);

    expect(component.segmentos.map((s) => s.etiqueta)).toEqual(['Entregado', 'En elaboración', 'Pendiente']);
    expect(texto()).not.toContain('Sin obrero');
  });

  it('las barras ocupan el 100 % solo con las congregaciones con obrero', () => {
    const colombia = pais({ total: 10, entregados: 4, pendientes: 2, sinObrero: 4 });
    const entregados = component.segmentos[0];
    const pendientes = component.segmentos[2];

    expect(component.esperadas(colombia)).toBe(6);
    expect(component.ancho(colombia, entregados)).toBeCloseTo(66.67, 1);
    expect(component.ancho(colombia, pendientes)).toBeCloseTo(33.33, 1);
  });

  it('oculta los países que no tienen ninguna congregación con obrero', () => {
    cargar([
      pais({ pais_id: 1, pais: 'Colombia', total: 3, entregados: 3, porcentajeConInforme: 100 }),
      pais({ pais_id: 2, pais: 'Chile', total: 2, sinObrero: 2 }),
    ]);

    expect(component.filas().map((p) => p.pais)).toEqual(['Colombia']);
    expect(texto()).not.toContain('Chile');
  });

  it('el total suma solo congregaciones con obrero', () => {
    cargar([
      pais({ pais_id: 1, pais: 'Colombia', total: 5, entregados: 2, enElaboracion: 1, pendientes: 1, sinObrero: 1 }),
      pais({ pais_id: 3, pais: 'México', total: 4, entregados: 4 }),
      pais({ pais_id: 2, pais: 'Chile', total: 2, sinObrero: 2 }),
    ]);
    const total = component.totales();

    expect(component.esperadas(total)).toBe(8);
    expect(component.conInforme(total)).toBe(7);
    expect(total.porcentajeConInforme).toBe(87.5);
  });

  it('sin congregaciones con obrero muestra el estado vacío', () => {
    cargar([pais({ total: 2, sinObrero: 2 })]);

    expect(component.filas().length).toBe(0);
    expect(texto()).toContain('No hay Congregaciones Ciudad con obrero a cargo');
  });
});
