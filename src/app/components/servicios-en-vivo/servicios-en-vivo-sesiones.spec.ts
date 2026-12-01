import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { EventoEnVivoService } from 'src/app/services/evento-en-vivo/evento-en-vivo.service';
import { ServiciosEnVivoComponent } from './servicios-en-vivo.component';

describe('ServiciosEnVivoComponent: número de personas conectadas', () => {
  let fixture: ComponentFixture<ServiciosEnVivoComponent>;
  let componente: ServiciosEnVivoComponent;
  let getActiveSessions: jasmine.Spy;
  let oculta: jasmine.Spy;

  beforeEach(async () => {
    jasmine.clock().install();
    oculta = spyOnProperty(document, 'hidden', 'get').and.returnValue(false);
    // Quien no es de la administración recibe solo los contadores.
    getActiveSessions = jasmine
      .createSpy('getActiveSessions')
      .and.returnValue(of({ ok: true, currentlyActiveSessions: 37, inactiveSessions: 4, totalSessions: 41, sessions: [] }));
    await TestBed.configureTestingModule({
      imports: [ServiciosEnVivoComponent],
      providers: [
        { provide: SessionMonitorService, useValue: { getActiveSessions } },
        { provide: EventoEnVivoService, useValue: { obtenerUltimoEvento: () => of({ ultimoEvento: null }) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ServiciosEnVivoComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    jasmine.clock().uninstall();
  });

  it('pide lo mínimo (limit=1) y muestra currentlyActiveSessions', () => {
    expect(getActiveSessions).toHaveBeenCalledOnceWith(1);
    expect(componente.sesionesActivas).toBe(37);
  });

  it('vuelve a consultar cada 30 segundos, también después de un error', () => {
    getActiveSessions.and.returnValue(throwError(() => ({ status: 500 })));
    jasmine.clock().tick(30_000);
    expect(getActiveSessions).toHaveBeenCalledTimes(2);
    expect(componente.sesionesActivas).toBe(0);

    getActiveSessions.and.returnValue(of({ ok: true, currentlyActiveSessions: 5, sessions: [] }));
    jasmine.clock().tick(30_000);
    expect(getActiveSessions).toHaveBeenCalledTimes(3);
    expect(getActiveSessions.calls.allArgs()).toEqual([[1], [1], [1]]);
    expect(componente.sesionesActivas).toBe(5);
  });

  it('se pausa con la pestaña del navegador oculta y refresca al volver', () => {
    oculta.and.returnValue(true);
    document.dispatchEvent(new Event('visibilitychange'));
    jasmine.clock().tick(120_000);
    expect(getActiveSessions).toHaveBeenCalledTimes(1);

    oculta.and.returnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    expect(getActiveSessions).toHaveBeenCalledTimes(2);
  });

  it('deja de consultar al destruirse', () => {
    fixture.destroy();
    jasmine.clock().tick(90_000);
    expect(getActiveSessions).toHaveBeenCalledTimes(1);
  });
});
