import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from 'environment';
import { ConciliacionInformesService } from './conciliacion-informes.service';

const api = `${environment.base_url}/conciliacion-informes`;

describe('ConciliacionInformesService', () => {
  let servicio: ConciliacionInformesService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.setItem('token', 'token-prueba');
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    servicio = TestBed.inject(ConciliacionInformesService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('token');
  });

  it('lista por estado y página con la cabecera x-token', () => {
    servicio.listar('NO_ATRIBUIBLE', 3, 20).subscribe();

    const peticion = http.expectOne((req) => req.url === api);
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.get('estado')).toBe('NO_ATRIBUIBLE');
    expect(peticion.request.params.get('pagina')).toBe('3');
    expect(peticion.request.params.get('porPagina')).toBe('20');
    expect(peticion.request.headers.get('x-token')).toBe('token-prueba');
    peticion.flush({ ok: true, informes: [] });
  });

  it('asigna con PUT /:id y solo envía tipo y congregacion_id', () => {
    servicio.asignar(12, { tipo: 'CONGREGACION', congregacion_id: 43, extra: 'x' } as any).subscribe();

    const peticion = http.expectOne(`${api}/12`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ tipo: 'CONGREGACION', congregacion_id: 43 });
    expect(peticion.request.headers.get('x-token')).toBe('token-prueba');
    peticion.flush({ ok: true });
  });

  it('marca no atribuible con PUT /:id/no-atribuible', () => {
    servicio.marcarNoAtribuible(7).subscribe();

    const peticion = http.expectOne(`${api}/7/no-atribuible`);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.headers.get('x-token')).toBe('token-prueba');
    peticion.flush({ ok: true });
  });

  it('devuelve a pendiente con PUT /:id/pendiente', () => {
    servicio.devolverAPendiente(7).subscribe();

    const peticion = http.expectOne(`${api}/7/pendiente`);
    expect(peticion.request.method).toBe('PUT');
    peticion.flush({ ok: true });
  });
});
