import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ActiveSession, ContadoresSesiones } from 'src/app/core/interfaces/active-sessions.interface';
import { SessionsStatisticsComponent } from './sessions-statistics.component';

describe('SessionsStatisticsComponent', () => {
  let component: SessionsStatisticsComponent;
  let fixture: ComponentFixture<SessionsStatisticsComponent>;

  const sesion = (id: number, datos: any = {}): ActiveSession =>
    ({
      sessionId: `s-${id}`,
      isCurrentlyActive: true,
      entidad: { tipo: 'usuario', id },
      sessionLocation: { pais: 'Puerto Rico' },
      device: { navegador: 'Chrome', tipoDispositivo: 'desktop' },
      ...datos,
    }) as ActiveSession;

  const pagina: ActiveSession[] = [
    sesion(1),
    sesion(1, { device: { navegador: 'Safari', tipoDispositivo: 'mobile' } }),
    sesion(2, { sessionLocation: { pais: 'Colombia' } }),
    sesion(9, { entidad: { tipo: 'congregacion', id: 9 }, device: { navegador: 'Chrome', tipoDispositivo: 'tablet' } }),
  ];

  const contadores: ContadoresSesiones = {
    currentlyActiveSessions: 240,
    activeNormalSessions: 200,
    activeQrSessions: 40,
    inactiveSessions: 75,
    totalSessions: 315,
  };

  const elemento = (): HTMLElement => fixture.nativeElement;
  const texto = (nodo: Element | null) => (nodo?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const tarjetas = (selector: string) =>
    Array.from(elemento().querySelectorAll(`${selector} .stat-card`)).map(
      (tarjeta) => `${texto(tarjeta.querySelector('.stat-value'))} ${texto(tarjeta.querySelector('.stat-title'))}`,
    );

  const mostrar = (entradas: Record<string, unknown>) => {
    Object.entries(entradas).forEach(([nombre, valor]) => fixture.componentRef.setInput(nombre, valor));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionsStatisticsComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(SessionsStatisticsComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });

  it('los totales salen de los contadores del servidor, no de la página recibida', () => {
    mostrar({ sessions: pagina, contadores });

    expect(tarjetas('.stats-totales')).toEqual([
      '240 Sesiones activas ahora',
      '200 Sesiones normales activas',
      '40 Sesiones QR activas',
      '75 Cerradas en las últimas 48 horas',
    ]);
  });

  it('no inventa los totales que el servidor no envía', () => {
    mostrar({ sessions: pagina, contadores: { currentlyActiveSessions: 5, inactiveSessions: 2, totalSessions: 7 } });
    expect(tarjetas('.stats-totales')).toEqual(['5 Sesiones activas ahora', '2 Cerradas en las últimas 48 horas']);

    mostrar({ contadores: null });
    expect(elemento().querySelector('.stats-totales')).toBeNull();
  });

  it('indica de forma visible que los gráficos corresponden a las sesiones mostradas en esta página', () => {
    mostrar({ sessions: pagina, contadores });

    expect(texto(elemento().querySelector('.stats-pagina .stats-heading'))).toBe('Sesiones mostradas en esta página');
    expect(texto(elemento().querySelector('.stats-nota'))).toBe(
      'Las siguientes cifras y gráficos corresponden únicamente a las sesiones mostradas en esta página (4), no a todo el sistema.',
    );
    const alcances = Array.from(elemento().querySelectorAll('.chart-alcance')).map(texto);
    expect(alcances.length).toBe(4);
    expect(alcances.every((alcance) => alcance === 'Sesiones mostradas en esta página')).toBeTrue();
  });

  it('calcula con la página los datos que solo existen en la lista', () => {
    mostrar({ sessions: pagina, contadores });

    expect(tarjetas('.stats-grid-pagina')).toEqual([
      '2 Personas',
      '1 Congregaciones',
      '2 Escritorio',
      '1 Móviles',
      '1 Tabletas',
      '2 Países',
    ]);
    expect(component.browserChartData).toEqual([
      { name: 'Chrome', value: 3 },
      { name: 'Safari', value: 1 },
    ]);
    expect(component.countryChartData).toEqual([
      { name: 'Puerto Rico', value: 3 },
      { name: 'Colombia', value: 1 },
    ]);
    expect(component.entityChartData).toEqual([
      { name: 'Personas', value: 2 },
      { name: 'Congregaciones', value: 1 },
    ]);
  });

  it('con vista «totales» o «pagina» muestra solo esa parte', () => {
    mostrar({ sessions: pagina, contadores, vista: 'totales' });
    expect(elemento().querySelector('.stats-totales')).not.toBeNull();
    expect(elemento().querySelector('.stats-pagina')).toBeNull();

    mostrar({ vista: 'pagina' });
    expect(elemento().querySelector('.stats-totales')).toBeNull();
    expect(elemento().querySelector('.stats-pagina')).not.toBeNull();
  });

  it('tolera sesiones incompletas y una página vacía', () => {
    mostrar({ sessions: [{ sessionId: 'x' } as ActiveSession], contadores });
    expect(tarjetas('.stats-grid-pagina')[0]).toBe('0 Personas');

    mostrar({ sessions: [] });
    expect(texto(elemento().querySelector('.empty-charts'))).toBe(
      'No hay sesiones en esta página para mostrar gráficos.',
    );
    expect(elemento().querySelector('.charts-section')).toBeNull();
  });
});
