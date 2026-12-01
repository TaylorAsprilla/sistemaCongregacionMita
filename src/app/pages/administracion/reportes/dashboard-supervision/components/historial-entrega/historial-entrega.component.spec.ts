import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EntregaPeriodo } from 'src/app/core/interfaces/dashboard-supervision.interface';
import { HistorialEntregaComponent } from './historial-entrega.component';

const periodos: EntregaPeriodo[] = [
  {
    periodo: '2026-T1',
    etiqueta: 'T1 2026',
    esperadas: null,
    entregados: null,
    enElaboracion: null,
    pendientes: null,
    entregadosManualmente: null,
    cerradosAutomaticamente: null,
  },
  {
    periodo: '2026-T2',
    etiqueta: 'T2 2026',
    esperadas: 10,
    entregados: 6,
    enElaboracion: 0,
    pendientes: 4,
    entregadosManualmente: 4,
    cerradosAutomaticamente: 2,
  },
  {
    periodo: '2026-T3',
    etiqueta: 'T3 2026',
    esperadas: 10,
    entregados: 0,
    enElaboracion: 3,
    pendientes: 7,
  },
];

describe('HistorialEntregaComponent', () => {
  let fixture: ComponentFixture<HistorialEntregaComponent>;
  const elemento = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HistorialEntregaComponent] });
    fixture = TestBed.createComponent(HistorialEntregaComponent);
    fixture.componentRef.setInput('periodos', periodos);
    fixture.detectChanges();
  });

  it('muestra los trimestres con null como «Sin información», no como cero', () => {
    const filas = Array.from(elemento().querySelectorAll('li.fila')) as HTMLElement[];
    expect(filas.length).toBe(3);
    expect(filas[0].textContent).toContain('T1 2026');
    expect(filas[0].textContent).toContain('Sin información');
    expect(filas[0].querySelector('.barra')).toBeNull();
    expect(filas[0].textContent).not.toContain('0 de');
  });

  it('dibuja las barras apiladas de los trimestres con datos', () => {
    const fila = elemento().querySelectorAll('li.fila')[1] as HTMLElement;
    expect(fila.textContent).toContain('6 de 10 entregados');
    const segmentos = Array.from(fila.querySelectorAll('.progress')) as HTMLElement[];
    expect(segmentos.length).toBe(2);
    expect(segmentos[0].style.width).toBe('60%');
    expect(fila.textContent).toContain('Por el obrero: 4');
    expect(fila.textContent).toContain('Cerrados automáticamente: 2');
  });

  it('sin desglose del backend no muestra la línea manual/automático', () => {
    const fila = elemento().querySelectorAll('li.fila')[2] as HTMLElement;
    expect(fila.textContent).toContain('0 de 10 entregados');
    expect(fila.textContent).not.toContain('Por el obrero');
  });
});
