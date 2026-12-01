import { NgZone } from '@angular/core';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { Router, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { NotificacionService } from 'src/app/core/services/notificacion.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { ROLES } from 'src/app/routes/menu-items';
import { configuracion } from 'src/environments/config/configuration';

import { UsuarioService } from './usuario.service';

describe('UsuarioService', () => {
  let service: UsuarioService;
  let notificaciones: { reiniciar: jasmine.Spy };
  let fotos: { limpiarCache: jasmine.Spy };

  beforeEach(() => {
    notificaciones = { reiniciar: jasmine.createSpy('reiniciar') };
    fotos = { limpiarCache: jasmine.createSpy('limpiarCache') };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: SessionMonitorService, useValue: { stopMonitoring: () => undefined } },
        { provide: NotificacionService, useValue: notificaciones },
        { provide: FotoPerfilService, useValue: fotos },
      ],
    });
    service = TestBed.inject(UsuarioService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('reconoce el rol ADMINISTRADOR PAÍS con tilde', () => {
    spyOnProperty(service, 'role', 'get').and.returnValue([ROLES.ADMINISTRADOR_PAIS]);
    expect(service.isAdministradorPais).toBeTrue();
  });

  it('no reconoce otros roles como administrador del país', () => {
    spyOnProperty(service, 'role', 'get').and.returnValue([ROLES.OBRERO_PAIS]);
    expect(service.isAdministradorPais).toBeFalse();
  });

  it('role devuelve una lista vacía cuando no hay usuario (sesión de congregación o QR)', () => {
    service.usuario = null;
    expect(service.role).toEqual([]);
    expect(service.isAdministradorPais).toBeFalse();
  });

  describe('temporizador de inactividad', () => {
    it('no crea intervalos y limita la reprogramación ante actividad continua', () => {
      const intervalo = spyOn(window, 'setInterval').and.callThrough();
      const reprogramar = spyOn(service, 'resetInactiveTimer').and.callThrough();

      for (let i = 0; i < 50; i++) {
        window.dispatchEvent(new Event('mousemove'));
        window.dispatchEvent(new Event('keypress'));
      }

      expect(reprogramar).not.toHaveBeenCalled();
      expect(intervalo).not.toHaveBeenCalled();

      // Pasado el intervalo de limitación, la actividad reprograma una sola vez.
      const despues = Date.now() + 6000;
      spyOn(Date, 'now').and.returnValue(despues);
      for (let i = 0; i < 50; i++) {
        window.dispatchEvent(new Event('mousemove'));
      }

      expect(reprogramar).toHaveBeenCalledTimes(1);
      expect(intervalo).not.toHaveBeenCalled();
    });

    it('la actividad del usuario se procesa fuera de la zona de Angular', () => {
      let dentroDeLaZona: boolean | undefined;
      (service as any).ultimaReprogramacion = 0;
      spyOn(service, 'resetInactiveTimer').and.callFake(() => {
        dentroDeLaZona = NgZone.isInAngularZone();
      });

      TestBed.inject(NgZone).run(() => window.dispatchEvent(new Event('mousemove')));

      expect(dentroDeLaZona).toBeFalse();
    });

    it('mantiene un único temporizador y muestra el aviso dentro de la zona al vencer', fakeAsync(() => {
      let dentroDeLaZona: boolean | undefined;
      const aviso = spyOn(service, 'showSessionExpirationAlert').and.callFake(() => {
        dentroDeLaZona = NgZone.isInAngularZone();
      });

      service.resetInactiveTimer();
      service.resetInactiveTimer();
      service.resetInactiveTimer();

      tick(configuracion.inactividad.INACTIVE_TIMEOUT_MS - 1);
      expect(aviso).not.toHaveBeenCalled();

      tick(1);
      expect(aviso).toHaveBeenCalledTimes(1);
      expect(dentroDeLaZona).toBeTrue();
    }));
  });

  describe('cierre de sesión', () => {
    it('limpiarEstadoSesion borra el estado en memoria y reinicia notificaciones y fotografías', () => {
      service.usuario = { id: 5, usuarioPermiso: [] } as any;
      service.multimediaCongregacion = { id: 9 } as any;
      service.nombreQR = 'Visitante';
      service.idUsuario = 5;

      service.limpiarEstadoSesion();

      expect(service.usuario).toBeNull();
      expect(service.multimediaCongregacion).toBeNull();
      expect(service.nombreQR).toBe('');
      expect(service.usuarioId).toBeFalsy();
      expect(notificaciones.reiniciar).toHaveBeenCalledTimes(1);
      expect(fotos.limpiarCache).toHaveBeenCalledTimes(1);
    });

    it('logout limpia el estado tras navegar al login y conserva el login recordado', async () => {
      const router = TestBed.inject(Router);
      const navegacion = Promise.resolve(true);
      spyOn(router, 'navigateByUrl').and.returnValue(navegacion);
      const tokenPrevio = localStorage.getItem('token');
      const loginPrevio = localStorage.getItem('login');
      localStorage.removeItem('token');
      localStorage.setItem('login', 'recordado@prueba.test');
      service.usuario = { id: 5, usuarioPermiso: [] } as any;

      try {
        service.logout();
        await navegacion;
        await Promise.resolve();

        expect(router.navigateByUrl).toHaveBeenCalledOnceWith('/login');
        expect(service.usuario).toBeNull();
        expect(notificaciones.reiniciar).toHaveBeenCalled();
        expect(localStorage.getItem('login')).toBe('recordado@prueba.test');
      } finally {
        if (tokenPrevio !== null) localStorage.setItem('token', tokenPrevio);
        if (loginPrevio === null) localStorage.removeItem('login');
        else localStorage.setItem('login', loginPrevio);
      }
    });

    it('validarToken no conserva el usuario anterior al entrar por QR', (done) => {
      const http = (service as any).httpClient;
      spyOn(http, 'get').and.returnValue(
        of({
          congregacion: { id: 3, congregacion: 'Cayey', email: 'c@prueba.test', pais_id: 1, idObreroEncargado: 2 },
        }),
      );
      const nombrePrevio = sessionStorage.getItem('nombre');
      const qrPrevio = sessionStorage.getItem('isQRLogin');
      sessionStorage.setItem('nombre', 'Visitante');
      sessionStorage.setItem('isQRLogin', 'isQRLogin');
      service.usuario = { id: 5, usuarioPermiso: [{ permiso: ROLES.ADMINISTRADOR }] } as any;
      (service as any).sessionMonitor.startMonitoring = () => undefined;

      service.validarToken().subscribe((valido) => {
        if (nombrePrevio === null) sessionStorage.removeItem('nombre');
        else sessionStorage.setItem('nombre', nombrePrevio);
        if (qrPrevio === null) sessionStorage.removeItem('isQRLogin');
        else sessionStorage.setItem('isQRLogin', qrPrevio);

        expect(valido).toBeTrue();
        expect(service.usuario).toBeNull();
        expect(service.nombreQR).toBe('Visitante');
        expect(service.multimediaCongregacion.id).toBe(3);
        done();
      });
    });
  });
});
