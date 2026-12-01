import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of } from 'rxjs';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { INTERVALO_SESIONES_MS } from 'src/app/components/active-sessions-viewer/active-sessions-viewer.component';
import { SesionesActivasComponent } from './sesiones-activas.component';

describe('SesionesActivasComponent', () => {
  let component: SesionesActivasComponent;
  let fixture: ComponentFixture<SesionesActivasComponent>;
  let getActiveSessions: jasmine.Spy;

  beforeEach(async () => {
    getActiveSessions = jasmine.createSpy('getActiveSessions').and.returnValue(
      of({
        ok: true,
        currentlyActiveSessions: 0,
        activeNormalSessions: 0,
        activeQrSessions: 0,
        inactiveSessions: 0,
        totalSessions: 0,
        totalFiltrado: 0,
        sessions: [],
      }),
    );

    await TestBed.configureTestingModule({
      imports: [SesionesActivasComponent],
      providers: [
        provideNoopAnimations(),
        { provide: SessionMonitorService, useValue: { token: '', getActiveSessions } },
        {
          provide: FotoPerfilService,
          useValue: { resolverUrl: () => Promise.resolve(null), cambio: () => ({ id: 0, foto: null, revision: 0 }) },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(SesionesActivasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('muestra el monitoreo con la pestaña de activas por defecto', () => {
    expect(fixture.nativeElement.querySelector('app-active-sessions-viewer')).not.toBeNull();
    expect(getActiveSessions).toHaveBeenCalledOnceWith(50, 0, { estado: 'ACTIVAS' });
  });

  it('el texto sobre la actualización automática coincide con el intervalo real', () => {
    const descripcion: string = fixture.nativeElement.querySelector('.page-description').textContent;
    expect(INTERVALO_SESIONES_MS).toBe(30_000);
    expect(descripcion).toContain('cada 30 segundos');
    expect(descripcion).toContain('mientras esta pestaña del navegador esté visible');
  });
});
