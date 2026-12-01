import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { ActiveSession, ActiveSessionsResponse } from 'src/app/core/interfaces/active-sessions.interface';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { ActiveSessionsViewerComponent, INTERVALO_SESIONES_MS } from './active-sessions-viewer.component';

describe('ActiveSessionsViewerComponent', () => {
  let fixture: ComponentFixture<ActiveSessionsViewerComponent>;
  let componente: ActiveSessionsViewerComponent;
  let getActiveSessions: jasmine.Spy;
  let cerrarSesionPorAdministracion: jasmine.Spy;
  let fire: jasmine.Spy;
  let oculta: jasmine.Spy;
  let respuesta: Partial<ActiveSessionsResponse>;

  const SESION_PROPIA = 'sesion-1';
  const tokenPropio = `c.${btoa(JSON.stringify({ id: 1, sessionId: SESION_PROPIA }))}.f`;

  const sesion = (numero: number, datos: Partial<ActiveSession> = {}): ActiveSession =>
    ({
      sessionId: `sesion-${numero}`,
      sessionType: 'NORMAL',
      isActive: true,
      isCurrentlyActive: true,
      isExpired: false,
      invalidationReason: null,
      entidad: {
        tipo: 'usuario',
        id: 100 + numero,
        nombreCompleto: `Persona ${numero}`,
        email: `persona${numero}@prueba.test`,
        congregacion: { pais: 'Puerto Rico', nombre: 'San Juan', campo: 'N/A' },
      },
      sessionLocation: { pais: 'Puerto Rico', ciudad: 'San Juan', region: '' },
      device: { navegador: 'Chrome', so: 'Windows', dispositivo: '', tipoDispositivo: 'desktop' },
      network: { ip: '10.0.0.1', isp: '' },
      timestamps: {
        createdAt: '2026-01-01T10:00:00.000Z',
        lastActivityAt: '2026-01-01T10:05:00.000Z',
        expiresAt: '2026-01-01T22:00:00.000Z',
        invalidatedAt: null,
      },
      ...datos,
    }) as ActiveSession;

  const respuestaNueva = (extra: Partial<ActiveSessionsResponse> = {}): Partial<ActiveSessionsResponse> => ({
    ok: true,
    currentlyActiveSessions: 12,
    activeNormalSessions: 9,
    activeQrSessions: 3,
    inactiveSessions: 7,
    totalSessions: 19,
    totalFiltrado: 12,
    sessions: [sesion(1), sesion(2), sesion(3, { sessionType: 'QR' })],
    ...extra,
  });

  const elemento = (): HTMLElement => fixture.nativeElement;
  const pestanas = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const filtros = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('.sesiones-filtro'));
  const filas = () => Array.from(elemento().querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const botonesCerrar = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('tbody .btn-cerrar-sesion'));
  const ultimaPeticion = () => getActiveSessions.calls.mostRecent().args;
  const texto = (nodo: Element | null) => (nodo?.textContent ?? '').replace(/\s+/g, ' ').trim();
  /** Etiqueta y contador de una pestaña o de un filtro (en pantalla los separa el espaciado, no un espacio). */
  const partes = (nodo: Element) => Array.from(nodo.querySelectorAll('span')).map(texto).join(' ');

  /** Deja resolver la confirmación (promesa de SweetAlert) y vuelve a pintar. */
  const esperar = async () => {
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
  };

  const crear = () => {
    fixture = TestBed.createComponent(ActiveSessionsViewerComponent);
    componente = fixture.componentInstance;
    fixture.detectChanges();
  };

  beforeEach(async () => {
    jasmine.clock().install();
    oculta = spyOnProperty(document, 'hidden', 'get').and.returnValue(false);
    respuesta = respuestaNueva();
    getActiveSessions = jasmine.createSpy('getActiveSessions').and.callFake(() => of(respuesta));
    cerrarSesionPorAdministracion = jasmine
      .createSpy('cerrarSesionPorAdministracion')
      .and.returnValue(of({ ok: true, msg: 'La sesión se cerró correctamente.' }));
    fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);
    spyOn(console, 'error');

    await TestBed.configureTestingModule({
      imports: [ActiveSessionsViewerComponent],
      providers: [
        provideNoopAnimations(),
        {
          provide: SessionMonitorService,
          useValue: { token: tokenPropio, getActiveSessions, cerrarSesionPorAdministracion },
        },
        {
          provide: FotoPerfilService,
          useValue: { resolverUrl: () => Promise.resolve(null), cambio: () => ({ id: 0, foto: null, revision: 0 }) },
        },
      ],
    }).compileComponents();
  });

  afterEach(() => {
    fixture?.destroy();
    jasmine.clock().uninstall();
  });

  describe('pestañas y filtros', () => {
    it('por defecto muestra «Activas ahora» y pide estado=ACTIVAS', () => {
      crear();

      expect(getActiveSessions).toHaveBeenCalledOnceWith(50, 0, { estado: 'ACTIVAS' });
      expect(elemento().querySelector('[role="tablist"]')).not.toBeNull();
      expect(pestanas().map((p) => p.getAttribute('aria-selected'))).toEqual(['true', 'false']);
      expect(pestanas().map((p) => p.getAttribute('tabindex'))).toEqual(['0', '-1']);
      expect(partes(pestanas()[0])).toBe('Activas ahora 12');
      expect(partes(pestanas()[1])).toBe('Cerradas recientemente 7');
      expect(elemento().querySelector('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe(
        'sesiones-pestana-ACTIVAS',
      );
      expect(filas().length).toBe(3);
    });

    it('al cambiar de pestaña vuelve a la página 1 y pide estado=CERRADAS', () => {
      respuesta = respuestaNueva({ totalFiltrado: 120 });
      crear();
      componente.goToPage(2);
      expect(ultimaPeticion()).toEqual([50, 50, { estado: 'ACTIVAS' }]);

      respuesta = respuestaNueva({ totalFiltrado: 7, sessions: [sesion(8, { isActive: false, isCurrentlyActive: false })] });
      pestanas()[1].click();
      fixture.detectChanges();

      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'CERRADAS' }]);
      expect(componente.currentPage).toBe(1);
      expect(pestanas().map((p) => p.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    });

    it('el filtro por tipo se envía al servidor y reinicia la página', () => {
      respuesta = respuestaNueva({ totalFiltrado: 120 });
      crear();
      componente.goToPage(3);

      filtros()[2].click();
      fixture.detectChanges();
      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'ACTIVAS', tipo: 'QR' }]);
      expect(componente.currentPage).toBe(1);
      expect(filtros().map((f) => f.getAttribute('aria-pressed'))).toEqual(['false', 'false', 'true']);

      filtros()[1].click();
      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'ACTIVAS', tipo: 'NORMAL' }]);

      filtros()[0].click();
      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'ACTIVAS' }]);
    });

    it('muestra el contador de cada tipo solo en la pestaña de activas', () => {
      crear();
      expect(filtros().map(partes)).toEqual(['Todas 12', 'Normal 9', 'QR 3']);

      pestanas()[1].click();
      fixture.detectChanges();
      expect(filtros().map(partes)).toEqual(['Todas', 'Normal', 'QR']);
    });

    it('las flechas mueven el foco entre pestañas', () => {
      crear();
      pestanas()[0].focus();
      pestanas()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).toBe(pestanas()[1]);
      pestanas()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      expect(document.activeElement).toBe(pestanas()[0]);
    });

    it('muestra un estado vacío propio de cada pestaña', () => {
      respuesta = respuestaNueva({ currentlyActiveSessions: 0, totalFiltrado: 0, sessions: [] });
      crear();
      expect(texto(elemento().querySelector('.empty-state'))).toBe('No hay sesiones activas en este momento.');

      pestanas()[1].click();
      fixture.detectChanges();
      expect(texto(elemento().querySelector('.empty-state'))).toBe('No hay sesiones cerradas en las últimas 48 horas.');
    });
  });

  describe('paginación', () => {
    it('usa totalFiltrado y pide la página al servidor con su offset', () => {
      respuesta = respuestaNueva({ totalFiltrado: 120 });
      crear();

      expect(componente.totalPages).toBe(3);
      expect(texto(elemento().querySelector('.showing-text'))).toBe('Mostrando 1 - 3 de 120 sesiones');

      elemento().querySelector<HTMLButtonElement>('[aria-label="Página siguiente"]').click();
      expect(ultimaPeticion()).toEqual([50, 50, { estado: 'ACTIVAS' }]);

      componente.goToPage(3);
      expect(ultimaPeticion()).toEqual([50, 100, { estado: 'ACTIVAS' }]);

      componente.changeLimit(25);
      expect(ultimaPeticion()).toEqual([25, 0, { estado: 'ACTIVAS' }]);
      expect(componente.totalPages).toBe(5);
    });

    it('tolera un servidor antiguo: sin totalFiltrado usa totalSessions y no muestra contadores que no llegan', () => {
      respuesta = {
        ok: true,
        totalSessions: 130,
        currentlyActiveSessions: 12,
        inactiveSessions: 7,
        sessions: [sesion(1), sesion(2)],
      };
      crear();

      expect(componente.totalFiltrado).toBe(130);
      expect(componente.totalPages).toBe(3);
      expect(filas().length).toBe(2);
      expect(filtros().map(partes)).toEqual(['Todas 12', 'Normal', 'QR']);
      expect(elemento().querySelector('.error-state')).toBeNull();
    });

    it('si la página pedida dejó de existir, pide la última', () => {
      respuesta = respuestaNueva({ totalFiltrado: 120 });
      crear();
      respuesta = respuestaNueva({ totalFiltrado: 60, sessions: [] });
      componente.goToPage(3);

      expect(ultimaPeticion()).toEqual([50, 50, { estado: 'ACTIVAS' }]);
      expect(componente.currentPage).toBe(2);
    });
  });

  describe('cerrar una sesión', () => {
    it('ofrece el botón solo en «Activas ahora» y nunca en la sesión propia', () => {
      crear();

      // La primera fila es la sesión de quien consulta.
      expect(filas()[0].querySelector('.btn-cerrar-sesion')).toBeNull();
      expect(texto(filas()[0].querySelector('.sesion-propia'))).toBe('Su sesión');
      expect(botonesCerrar().map((b) => b.getAttribute('aria-label'))).toEqual([
        'Cerrar la sesión de Persona 2',
        'Cerrar la sesión de Persona 3',
      ]);

      pestanas()[1].click();
      fixture.detectChanges();
      expect(filas().length).toBe(3);
      expect(elemento().querySelectorAll('.btn-cerrar-sesion').length).toBe(0);
    });

    it('si no se conoce la sesión propia, muestra el botón en todas las filas', () => {
      TestBed.overrideProvider(SessionMonitorService, {
        useValue: { token: '', getActiveSessions, cerrarSesionPorAdministracion },
      });
      crear();
      expect(botonesCerrar().length).toBe(3);
    });

    it('confirma, llama a close-session y recarga la lista y los contadores', async () => {
      crear();
      const peticionesAntes = getActiveSessions.calls.count();

      botonesCerrar()[0].click();
      expect(cerrarSesionPorAdministracion).not.toHaveBeenCalled();
      const confirmacion = fire.calls.first().args[0];
      expect(confirmacion.text).toBe(
        '¿Desea cerrar la sesión de Persona 2? La persona tendrá que volver a iniciar sesión.',
      );
      expect(confirmacion.html).toBeUndefined();
      expect(confirmacion.showCancelButton).toBeTrue();

      respuesta = respuestaNueva({ currentlyActiveSessions: 11, totalFiltrado: 11, sessions: [sesion(1), sesion(3)] });
      await esperar();

      expect(cerrarSesionPorAdministracion).toHaveBeenCalledOnceWith('sesion-2');
      expect(getActiveSessions.calls.count()).toBe(peticionesAntes + 1);
      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'ACTIVAS' }]);
      expect(filas().length).toBe(2);
      expect(partes(pestanas()[0])).toBe('Activas ahora 11');
    });

    it('si se cancela la confirmación no cierra nada', async () => {
      fire.and.resolveTo({ isConfirmed: false } as any);
      crear();

      botonesCerrar()[0].click();
      await esperar();

      expect(cerrarSesionPorAdministracion).not.toHaveBeenCalled();
      expect(getActiveSessions).toHaveBeenCalledTimes(1);
    });

    it('un 400 (es la propia sesión) muestra el mensaje del servidor como texto', async () => {
      const msg = 'Para cerrar su propia sesión use la opción <b>Cerrar sesión</b>.';
      cerrarSesionPorAdministracion.and.returnValue(
        throwError(() => ({ status: 400, error: { ok: false, code: 'ES_LA_PROPIA_SESION', msg } })),
      );
      crear();

      botonesCerrar()[0].click();
      await esperar();

      const aviso = fire.calls.mostRecent().args[0];
      expect(aviso.icon).toBe('error');
      expect(aviso.text).toBe(msg);
      expect(aviso.html).toBeUndefined();
      expect(getActiveSessions).toHaveBeenCalledTimes(1);
      expect(botonesCerrar()[0].disabled).toBeFalse();
    });

    it('un 404 (ya no está activa) muestra el mensaje y recarga la lista', async () => {
      cerrarSesionPorAdministracion.and.returnValue(
        throwError(() => ({
          status: 404,
          error: { ok: false, code: 'SESSION_NOT_FOUND', msg: 'La sesión ya no está activa.' },
        })),
      );
      crear();

      botonesCerrar()[1].click();
      await esperar();

      expect(cerrarSesionPorAdministracion).toHaveBeenCalledOnceWith('sesion-3');
      expect(fire.calls.mostRecent().args[0].text).toBe('La sesión ya no está activa.');
      expect(getActiveSessions).toHaveBeenCalledTimes(2);
    });

    it('sin mensaje del servidor muestra uno genérico', async () => {
      cerrarSesionPorAdministracion.and.returnValue(throwError(() => ({ status: 500, error: null })));
      crear();

      botonesCerrar()[0].click();
      await esperar();

      expect(fire.calls.mostRecent().args[0].text).toBe('No fue posible cerrar la sesión. Inténtelo de nuevo.');
    });
  });

  describe('actualización automática', () => {
    it('vuelve a pedir la misma página y filtros cada 30 segundos', () => {
      crear();
      filtros()[2].click();
      expect(getActiveSessions).toHaveBeenCalledTimes(2);

      jasmine.clock().tick(INTERVALO_SESIONES_MS);
      expect(getActiveSessions).toHaveBeenCalledTimes(3);
      expect(ultimaPeticion()).toEqual([50, 0, { estado: 'ACTIVAS', tipo: 'QR' }]);
      expect(componente.isLoading).toBeFalse();
    });

    it('se pausa con la pestaña del navegador oculta y refresca al volver', () => {
      crear();
      expect(getActiveSessions).toHaveBeenCalledTimes(1);

      oculta.and.returnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      jasmine.clock().tick(INTERVALO_SESIONES_MS * 4);
      expect(getActiveSessions).toHaveBeenCalledTimes(1);

      oculta.and.returnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
      expect(getActiveSessions).toHaveBeenCalledTimes(2);
    });

    it('deja de actualizar al destruirse', () => {
      crear();
      fixture.destroy();
      jasmine.clock().tick(INTERVALO_SESIONES_MS * 2);
      document.dispatchEvent(new Event('visibilitychange'));
      expect(getActiveSessions).toHaveBeenCalledTimes(1);
    });

    it('si una actualización automática falla, conserva la lista y avisa', () => {
      crear();
      getActiveSessions.and.returnValue(throwError(() => ({ status: 0 })));

      jasmine.clock().tick(INTERVALO_SESIONES_MS);
      fixture.detectChanges();

      expect(filas().length).toBe(3);
      expect(elemento().querySelector('.error-state')).toBeNull();
      expect(elemento().querySelector('.aviso-actualizacion')).not.toBeNull();

      // El sondeo sigue vivo tras el error.
      getActiveSessions.and.callFake(() => of(respuesta));
      jasmine.clock().tick(INTERVALO_SESIONES_MS);
      fixture.detectChanges();
      expect(elemento().querySelector('.aviso-actualizacion')).toBeNull();
    });
  });

  it('si la carga falla muestra el error y permite reintentar', () => {
    getActiveSessions.and.returnValue(throwError(() => ({ status: 500 })));
    crear();

    expect(texto(elemento().querySelector('.error-state p'))).toBe('No se pudieron cargar las sesiones.');
    expect(filas().length).toBe(0);

    getActiveSessions.and.callFake(() => of(respuesta));
    elemento().querySelector<HTMLButtonElement>('.error-state button').click();
    fixture.detectChanges();

    expect(elemento().querySelector('.error-state')).toBeNull();
    expect(filas().length).toBe(3);
  });

  it('los totales salen de los contadores del servidor y los gráficos se rotulan como de esta página', () => {
    crear();
    const totales = Array.from(elemento().querySelectorAll('.stats-totales .stat-card')).map(
      (tarjeta) => `${texto(tarjeta.querySelector('.stat-value'))} ${texto(tarjeta.querySelector('.stat-title'))}`,
    );
    expect(totales).toEqual([
      '12 Sesiones activas ahora',
      '9 Sesiones normales activas',
      '3 Sesiones QR activas',
      '7 Cerradas en las últimas 48 horas',
    ]);
    expect(texto(elemento().querySelector('.stats-nota'))).toContain('sesiones mostradas en esta página (3)');
  });
});
