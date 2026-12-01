import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from 'environment';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { IdiomaService } from 'src/app/core/services/idioma.service';
import { NotificacionService } from 'src/app/core/services/notificacion.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { AyudanteService } from './ayudante/ayudante.service';
import { UsuarioService } from './usuario/usuario.service';
import { UsuariosPorCongregacionService } from './usuarios-por-congregacion/usuarios-por-congregacion.service';

describe('Servicios del censo: sección de transcendidos', () => {
  const base = environment.base_url;
  let http: HttpTestingController;

  const transcendido = { id: 9, primerNombre: 'Ana', estado: 'TRANSCENDIO', fechaTranscendio: null };
  const respuestaTranscendidos = {
    ok: true,
    usuarios: [transcendido],
    totalUsuarios: 1,
    estado: 'TRANSCENDIO',
    resumen: { activos: 40, transcendieron: 1 },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: SessionMonitorService,
          useValue: { startMonitoring: () => undefined, stopMonitoring: () => undefined },
        },
        { provide: NotificacionService, useValue: { reiniciar: () => undefined } },
        { provide: FotoPerfilService, useValue: { limpiarCache: () => undefined } },
        { provide: IdiomaService, useValue: { sincronizarConPerfil: () => undefined, establecerPaisSesion: () => undefined } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  describe('UsuarioService (censo general)', () => {
    it('sin estado pide los activos con la URL de siempre', () => {
      let lista: any;
      TestBed.inject(UsuarioService)
        .listarUsuarios()
        .subscribe((respuesta) => (lista = respuesta));
      http.expectOne(`${base}/usuarios?desde=0`).flush({ usuarios: [], totalUsuarios: 0 });

      // Backend anterior: sin `resumen` ni `estado`.
      expect(lista).toEqual({ usuarios: [], totalUsuarios: 0, estado: 'ACTIVO', resumen: null });
    });

    it('añade ?estado=TRANSCENDIO y entrega el resumen y la fecha', () => {
      let lista: any;
      TestBed.inject(UsuarioService)
        .listarUsuarios(0, 'TRANSCENDIO')
        .subscribe((respuesta) => (lista = respuesta));
      http.expectOne(`${base}/usuarios?desde=0&estado=TRANSCENDIO`).flush(respuestaTranscendidos);

      expect(lista.estado).toBe('TRANSCENDIO');
      expect(lista.resumen).toEqual({ activos: 40, transcendieron: 1 });
      expect(lista.usuarios[0].fechaTranscendio).toBeNull();
    });

    it('reactivar usa PUT /usuarios/activar/:id', () => {
      TestBed.inject(UsuarioService).activarUsuario({ id: 9 }).subscribe();
      const peticion = http.expectOne(`${base}/usuarios/activar/9`);

      expect(peticion.request.method).toBe('PUT');
      peticion.flush({ ok: true, msg: 'El usuario se activó' });
    });
  });

  describe('UsuariosPorCongregacionService (censo del obrero y del supervisor)', () => {
    it('por país: sin estado no añade el parámetro; con TRANSCENDIO sí', () => {
      const servicio = TestBed.inject(UsuariosPorCongregacionService);

      servicio.listarUsuariosPorPais(5).subscribe();
      http.expectOne(`${base}/usuariocongregacion/pais?idUsuario=5`).flush({ usuarios: [], totalUsuarios: 0 });

      let lista: any;
      servicio.listarUsuariosPorPais(5, 'TRANSCENDIO').subscribe((respuesta) => (lista = respuesta));
      http.expectOne(`${base}/usuariocongregacion/pais?idUsuario=5&estado=TRANSCENDIO`).flush(respuestaTranscendidos);

      expect(lista.resumen).toEqual({ activos: 40, transcendieron: 1 });
      expect(lista.usuarios.length).toBe(1);
    });

    it('por congregación: sin estado no añade el parámetro; con TRANSCENDIO sí', () => {
      const servicio = TestBed.inject(UsuariosPorCongregacionService);

      servicio.listarUsuariosPorCongregacion(5, 'ACTIVO').subscribe();
      const activos = http.expectOne(`${base}/usuariocongregacion/congregacion?idUsuario=5`);
      activos.flush({ usuarios: [], totalUsuarios: 0 });

      let lista: any;
      servicio.listarUsuariosPorCongregacion(5, 'TRANSCENDIO').subscribe((respuesta) => (lista = respuesta));
      const transcendidos = http.expectOne(`${base}/usuariocongregacion/congregacion?idUsuario=5&estado=TRANSCENDIO`);
      transcendidos.flush(respuestaTranscendidos);

      expect(activos.request.params.keys().length + transcendidos.request.params.keys().length).toBe(0);
      expect(lista.estado).toBe('TRANSCENDIO');
    });
  });

  describe('AyudanteService (censo del ayudante)', () => {
    it('pide expresamente cada sección, también la de activos', () => {
      const servicio = TestBed.inject(AyudanteService);

      let activos: any;
      servicio.listarUsuariosPorIdUsuario(3, 'ACTIVO').subscribe((respuesta) => (activos = respuesta));
      http.expectOne(`${base}/ayudante/?idUsuario=3&estado=ACTIVO`).flush({ usuarios: [], totalUsuarios: 0 });

      let transcendidos: any;
      servicio.listarUsuariosPorIdUsuario(3, 'TRANSCENDIO').subscribe((respuesta) => (transcendidos = respuesta));
      http.expectOne(`${base}/ayudante/?idUsuario=3&estado=TRANSCENDIO`).flush(respuestaTranscendidos);

      expect(activos.estado).toBe('ACTIVO');
      expect(transcendidos.usuarios.length).toBe(1);
    });

    it('sin estado conserva la URL anterior', () => {
      let lista: any;
      TestBed.inject(AyudanteService)
        .listarUsuariosPorIdUsuario(3)
        .subscribe((respuesta) => (lista = respuesta));
      http.expectOne(`${base}/ayudante/?idUsuario=3`).flush({ usuarios: [], totalUsuarios: 0 });

      expect(lista.resumen).toBeNull();
    });
  });
});
