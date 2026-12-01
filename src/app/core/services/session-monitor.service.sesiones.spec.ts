import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router } from '@angular/router';
import { environment } from 'environment';
import { SKIP_LOADING } from '../interceptors/loading/loading.interceptor';
import { SessionMonitorService } from './session-monitor.service';

describe('SessionMonitorService: listado y cierre de sesiones', () => {
  let servicio: SessionMonitorService;
  let http: HttpTestingController;
  const url = `${environment.base_url}/login/active-sessions`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: { navigateByUrl: () => Promise.resolve(true) } }],
    });
    servicio = TestBed.inject(SessionMonitorService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('pide la página con limit y offset, sin filtros si no se indican, y sin indicador de carga global', () => {
    servicio.getActiveSessions().subscribe();

    const peticion = http.expectOne((req) => req.url === url);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.get('limit')).toBe('50');
    expect(peticion.request.params.get('offset')).toBe('0');
    expect(peticion.request.params.has('tipo')).toBeFalse();
    expect(peticion.request.params.has('estado')).toBeFalse();
    expect(peticion.request.context.get(SKIP_LOADING)).toBeTrue();
    peticion.flush({ ok: true, sessions: [] });
  });

  it('envía los filtros tipo y estado al servidor', () => {
    servicio.getActiveSessions(25, 50, { tipo: 'QR', estado: 'ACTIVAS' }).subscribe();

    const peticion = http.expectOne((req) => req.url === url);
    expect(peticion.request.urlWithParams).toBe(`${url}?limit=25&offset=50&tipo=QR&estado=ACTIVAS`);
    peticion.flush({ ok: true, sessions: [] });
  });

  it('cierra una sesión con POST /login/close-session y el sessionId', () => {
    servicio.cerrarSesionPorAdministracion('sesion-9').subscribe();

    const peticion = http.expectOne(`${environment.base_url}/login/close-session`);
    expect(peticion.request.method).toBe('POST');
    expect(peticion.request.body).toEqual({ sessionId: 'sesion-9' });
    peticion.flush({ ok: true, msg: 'La sesión se cerró correctamente.' });
  });
});
