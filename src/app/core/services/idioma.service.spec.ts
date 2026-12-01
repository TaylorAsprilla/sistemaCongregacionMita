import { DOCUMENT } from '@angular/common';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from 'environment';
import { firstValueFrom } from 'rxjs';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { proveerTranslocoPruebas } from 'src/app/testing/transloco-testing';
import { SKIP_LOADING } from '../interceptors/loading/loading.interceptor';
import { CLAVE_IDIOMA, IdiomaService } from './idioma.service';

describe('IdiomaService', () => {
  const urlPreferencia = `${environment.base_url}/preferencias/idioma`;
  let servicio: IdiomaService;
  let http: HttpTestingController;
  let documento: Document;
  let sesion: { usuario: { id: number } | null; multimediaCongregacion: unknown; isQRLogin: boolean; token: string };
  let lenguajes: jasmine.Spy;

  beforeEach(() => {
    localStorage.removeItem(CLAVE_IDIOMA);
    sesion = { usuario: { id: 7 }, multimediaCongregacion: null, isQRLogin: false, token: 'token-prueba' };
    lenguajes = spyOnProperty(window.navigator, 'languages', 'get').and.returnValue(['es-PR']);

    TestBed.configureTestingModule({
      imports: [proveerTranslocoPruebas()],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: UsuarioService, useValue: sesion }],
    });
    servicio = TestBed.inject(IdiomaService);
    http = TestBed.inject(HttpTestingController);
    documento = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    http.verify();
    localStorage.removeItem(CLAVE_IDIOMA);
    documento.documentElement.lang = 'es';
  });

  describe('detección del idioma del navegador', () => {
    const casos: [string[], string | null][] = [
      [['it-IT', 'en'], 'it'],
      [['fr-CA'], 'fr'],
      [['en-US'], 'en'],
      [['es-PR'], 'es'],
      [['de', 'fr'], 'fr'],
      [['de', 'pt'], null],
      [[], null],
    ];

    casos.forEach(([lista, esperado]) => {
      it(`[${lista.join(', ')}] → ${esperado ?? 'ninguno (se usa es)'}`, () => {
        expect(IdiomaService.detectarIdiomaNavegador(lista)).toBe(esperado);
        lenguajes.and.returnValue(lista);
        expect(servicio.resolverIdioma()).toBe(esperado ?? 'es');
      });
    });
  });

  describe('prioridad manual > perfil > navegador > es', () => {
    it('la selección manual gana al perfil y al navegador', () => {
      localStorage.setItem(CLAVE_IDIOMA, 'it');
      lenguajes.and.returnValue(['en-US']);
      expect(servicio.resolverIdioma('fr')).toBe('it');
    });

    it('sin selección manual, el perfil gana al navegador', () => {
      lenguajes.and.returnValue(['en-US']);
      expect(servicio.resolverIdioma('fr')).toBe('fr');
    });

    it('sin selección manual ni perfil, se usa el navegador', () => {
      lenguajes.and.returnValue(['en-US']);
      expect(servicio.resolverIdioma(null)).toBe('en');
    });

    it('sin nada soportado, se usa español', () => {
      lenguajes.and.returnValue(['de', 'pt']);
      expect(servicio.resolverIdioma(undefined)).toBe('es');
      expect(servicio.resolverIdioma('de')).toBe('es');
    });

    it('ignora un valor manual no soportado', () => {
      localStorage.setItem(CLAVE_IDIOMA, 'de');
      lenguajes.and.returnValue(['fr-CA']);
      expect(servicio.resolverIdioma()).toBe('fr');
    });
  });

  it('inicializar activa el idioma resuelto, lo carga y actualiza <html lang>', async () => {
    lenguajes.and.returnValue(['fr-CA']);
    await firstValueFrom(servicio.inicializar());

    expect(servicio.idioma()).toBe('fr');
    expect(servicio.idiomaActual().nombre).toBe('Français');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('fr');
    expect(documento.documentElement.lang).toBe('fr');
    // El idioma detectado no es una selección manual: no se guarda.
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
  });

  it('cambiarIdioma aplica el cambio, lo guarda y lo envía al perfil sin spinner', () => {
    servicio.cambiarIdioma('en');

    expect(servicio.idioma()).toBe('en');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('en');
    expect(TestBed.inject(TranslocoService).translate('comun.boton.cancelar')).toBe('Cancel');
    expect(documento.documentElement.lang).toBe('en');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('en');

    const peticion = http.expectOne(urlPreferencia);
    expect(peticion.request.method).toBe('PUT');
    expect(peticion.request.body).toEqual({ idioma: 'en' });
    expect(peticion.request.headers.get('x-token')).toBe('token-prueba');
    expect(peticion.request.context.get(SKIP_LOADING)).toBeTrue();
    peticion.flush({ ok: true });
  });

  it('ignora un idioma no soportado', () => {
    servicio.cambiarIdioma('de');
    expect(servicio.idioma()).toBe('es');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
    http.expectNone(urlPreferencia);
  });

  it('no falla si localStorage lanza al leer o al escribir', () => {
    spyOn(Storage.prototype, 'getItem').and.throwError('bloqueado');
    spyOn(Storage.prototype, 'setItem').and.throwError('bloqueado');

    expect(servicio.seleccionManual).toBeNull();
    expect(() => servicio.resolverIdioma()).not.toThrow();
    expect(() => servicio.cambiarIdioma('it')).not.toThrow();
    expect(servicio.idioma()).toBe('it');
    expect(documento.documentElement.lang).toBe('it');
    http.expectOne(urlPreferencia).flush({ ok: true });
  });

  it('una sesión QR no llama al backend', () => {
    sesion.usuario = null;
    sesion.isQRLogin = true;
    servicio.cambiarIdioma('fr');

    expect(servicio.idioma()).toBe('fr');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('fr');
    http.expectNone(urlPreferencia);
  });

  it('una sesión de congregación o sin sesión no llama al backend', () => {
    sesion.usuario = null;
    sesion.multimediaCongregacion = { id: 3 };
    servicio.cambiarIdioma('fr');
    http.expectNone(urlPreferencia);
    expect(servicio.idioma()).toBe('fr');

    sesion.multimediaCongregacion = null;
    sesion.token = '';
    servicio.cambiarIdioma('it');
    http.expectNone(urlPreferencia);
    expect(servicio.idioma()).toBe('it');
  });

  it('un fallo del backend no revierte el cambio ni muestra error', () => {
    servicio.cambiarIdioma('it');
    http.expectOne(urlPreferencia).flush({ ok: false }, { status: 503, statusText: 'Service Unavailable' });

    expect(servicio.idioma()).toBe('it');
    expect(TestBed.inject(TranslocoService).getActiveLang()).toBe('it');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('it');
    expect(documento.documentElement.lang).toBe('it');
  });

  describe('sincronización con el perfil al iniciar o renovar la sesión', () => {
    it('sin selección manual aplica la preferencia del servidor sin guardarla ni volver a subirla', () => {
      servicio.sincronizarConPerfil('fr', 7);

      expect(servicio.idioma()).toBe('fr');
      expect(documento.documentElement.lang).toBe('fr');
      expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
      http.expectNone(urlPreferencia);
    });

    it('sin selección manual y sin preferencia en el servidor no cambia nada', () => {
      servicio.sincronizarConPerfil(null, 7);
      servicio.sincronizarConPerfil(undefined, 7);

      expect(servicio.idioma()).toBe('es');
      http.expectNone(urlPreferencia);
    });

    it('con selección manual distinta, la local manda y se sube una sola vez', () => {
      localStorage.setItem(CLAVE_IDIOMA, 'en');
      servicio.sincronizarConPerfil('fr', 7);

      expect(servicio.idioma()).toBe('en');
      const peticion = http.expectOne(urlPreferencia);
      expect(peticion.request.body).toEqual({ idioma: 'en' });
      peticion.flush({ ok: true });

      // La renovación siguiente todavía trae el valor anterior: no se repite la subida.
      servicio.sincronizarConPerfil('fr', 7);
      http.expectNone(urlPreferencia);
    });

    it('con selección manual igual a la del servidor no sube nada', () => {
      localStorage.setItem(CLAVE_IDIOMA, 'it');
      servicio.sincronizarConPerfil('it', 7);

      expect(servicio.idioma()).toBe('it');
      http.expectNone(urlPreferencia);
    });
  });

  describe('país para la bandera del idioma', () => {
    it('sin sesión usa la región del navegador', () => {
      expect(servicio.pais()).toBe('PR');
    });

    it('sin sesión y sin región en el navegador el país es desconocido', () => {
      lenguajes.and.returnValue(['es', 'en']);
      expect(servicio.pais()).toBeNull();
    });

    it('con sesión manda el país de la congregación del usuario', () => {
      servicio.establecerPaisSesion('Colombia');
      expect(servicio.pais()).toBe('CO');

      servicio.establecerPaisSesion('Estados Unidos');
      expect(servicio.pais()).toBe('US');
    });

    it('al cerrar sesión vuelve a la región del navegador', () => {
      servicio.establecerPaisSesion('Colombia');
      lenguajes.and.returnValue(['fr-CA']);

      servicio.establecerPaisSesion(null);
      expect(servicio.pais()).toBe('CA');
    });

    it('un país no reconocido o vacío cae en la región del navegador', () => {
      servicio.establecerPaisSesion('Atlántida');
      expect(servicio.pais()).toBe('PR');

      servicio.establecerPaisSesion('Sin Congregación País');
      expect(servicio.pais()).toBe('PR');

      servicio.establecerPaisSesion(undefined);
      expect(servicio.pais()).toBe('PR');
    });

    it('el país no cambia el idioma activo ni llama al backend', () => {
      servicio.establecerPaisSesion('Estados Unidos');

      expect(servicio.idioma()).toBe('es');
      expect(localStorage.getItem(CLAVE_IDIOMA)).toBeNull();
      http.expectNone(urlPreferencia);
    });
  });
});
