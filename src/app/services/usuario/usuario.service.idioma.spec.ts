import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'environment';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { CLAVE_IDIOMA, IdiomaService } from 'src/app/core/services/idioma.service';
import { NotificacionService } from 'src/app/core/services/notificacion.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';

import { UsuarioService } from './usuario.service';

describe('UsuarioService: idioma del perfil', () => {
  const base = environment.base_url;
  let service: UsuarioService;
  let http: HttpTestingController;
  let idioma: { sincronizarConPerfil: jasmine.Spy; establecerPaisSesion: jasmine.Spy };

  beforeEach(() => {
    idioma = {
      sincronizarConPerfil: jasmine.createSpy('sincronizarConPerfil'),
      establecerPaisSesion: jasmine.createSpy('establecerPaisSesion'),
    };
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'login', children: [] }]),
        { provide: SessionMonitorService, useValue: { startMonitoring: () => undefined, stopMonitoring: () => undefined } },
        { provide: NotificacionService, useValue: { reiniciar: () => undefined } },
        { provide: FotoPerfilService, useValue: { limpiarCache: () => undefined } },
        { provide: IdiomaService, useValue: idioma },
      ],
    });
    service = TestBed.inject(UsuarioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem('token');
    localStorage.removeItem(CLAVE_IDIOMA);
    sessionStorage.clear();
  });

  it('al iniciar sesión un usuario sincroniza con idiomaPreferido', () => {
    service.login({ login: 'a@b.c', password: 'x' } as never).subscribe();
    http.expectOne(`${base}/login`).flush({ token: 't', usuario: { id: 7, primerNombre: 'Ana' }, idiomaPreferido: 'fr' });

    expect(idioma.sincronizarConPerfil).toHaveBeenCalledOnceWith('fr', 7);
  });

  it('si la respuesta aún no trae idiomaPreferido lo trata como null', () => {
    service.login({ login: 'a@b.c', password: 'x' } as never).subscribe();
    http.expectOne(`${base}/login`).flush({ token: 't', usuario: { id: 7, primerNombre: 'Ana' } });

    expect(idioma.sincronizarConPerfil).toHaveBeenCalledOnceWith(null, 7);
  });

  it('una sesión de congregación no sincroniza el idioma', () => {
    service.login({ login: 'a@b.c', password: 'x' } as never).subscribe();
    http.expectOne(`${base}/login`).flush({ token: 't', congregacion: { id: 3, congregacion: 'C', email: 'c@c.c' } });

    expect(idioma.sincronizarConPerfil).not.toHaveBeenCalled();
  });

  it('al renovar el token de un usuario sincroniza con idiomaPreferido', () => {
    let valido: boolean | undefined;
    service.validarToken().subscribe((resultado) => (valido = resultado));
    http.expectOne(`${base}/login/renew`).flush({ token: 't2', usuario: { id: 9 }, idiomaPreferido: 'it' });

    expect(valido).toBeTrue();
    expect(idioma.sincronizarConPerfil).toHaveBeenCalledOnceWith('it', 9);
  });

  it('una sesión QR renovada no sincroniza el idioma', () => {
    sessionStorage.setItem('isQRLogin', 'isQRLogin');
    sessionStorage.setItem('nombre', 'Visita');
    service.validarToken().subscribe();
    http
      .expectOne(`${base}/login/renew`)
      .flush({ token: 't2', congregacion: { id: 3, congregacion: 'C', email: 'c@c.c' }, idiomaPreferido: 'it' });

    expect(idioma.sincronizarConPerfil).not.toHaveBeenCalled();
  });

  it('un fallo al sincronizar el idioma no invalida la sesión', () => {
    idioma.sincronizarConPerfil.and.throwError('sin traducciones');
    spyOn(console, 'warn');
    let valido: boolean | undefined;
    service.validarToken().subscribe((resultado) => (valido = resultado));
    http.expectOne(`${base}/login/renew`).flush({ token: 't2', usuario: { id: 9 } });

    expect(valido).toBeTrue();
  });

  describe('país para la bandera del idioma', () => {
    const congregacion = { id: 3, congregacion: 'C', email: 'c@c.c', pais_id: 2 };

    it('al renovar el token de un usuario informa el país de su congregación', () => {
      service.validarToken().subscribe();
      http
        .expectOne(`${base}/login/renew`)
        .flush({ token: 't2', usuario: { id: 9, usuarioCongregacionPais: [{ id: 1, pais: 'Colombia' }] } });

      expect(idioma.establecerPaisSesion).toHaveBeenCalledOnceWith('Colombia');
    });

    it('un usuario sin país de congregación deja el país sin definir', () => {
      service.validarToken().subscribe();
      http.expectOne(`${base}/login/renew`).flush({ token: 't2', usuario: { id: 9 } });

      expect(idioma.establecerPaisSesion).toHaveBeenCalledOnceWith(null);
    });

    it('una sesión de congregación no fija país (se usa el navegador)', () => {
      service.validarToken().subscribe();
      http.expectOne(`${base}/login/renew`).flush({ token: 't2', congregacion });

      expect(idioma.establecerPaisSesion).toHaveBeenCalledOnceWith(null);
    });

    it('una sesión QR no fija país (se usa el navegador)', () => {
      sessionStorage.setItem('isQRLogin', 'isQRLogin');
      sessionStorage.setItem('nombre', 'Visita');
      service.validarToken().subscribe();
      http.expectOne(`${base}/login/renew`).flush({ token: 't2', congregacion });

      expect(idioma.establecerPaisSesion).toHaveBeenCalledOnceWith(null);
    });

    it('al limpiar el estado de la sesión se olvida el país', () => {
      service.limpiarEstadoSesion();

      expect(idioma.establecerPaisSesion).toHaveBeenCalledOnceWith(null);
    });

    it('un fallo al informar el país no invalida la sesión', () => {
      idioma.establecerPaisSesion.and.throwError('sin servicio');
      let valido: boolean | undefined;
      service.validarToken().subscribe((resultado) => (valido = resultado));
      http.expectOne(`${base}/login/renew`).flush({ token: 't2', usuario: { id: 9 } });

      expect(valido).toBeTrue();
    });
  });

  it('cerrar sesión conserva la selección manual del idioma', async () => {
    localStorage.setItem(CLAVE_IDIOMA, 'en');
    localStorage.removeItem('token');

    service.logout();
    // Deja terminar la navegación a /login y la limpieza del estado en memoria.
    await new Promise((resolver) => setTimeout(resolver));

    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('en');
  });
});
