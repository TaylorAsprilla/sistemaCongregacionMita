import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { environment } from 'environment';
import { CLAVE_IDIOMA, IdiomaService } from 'src/app/core/services/idioma.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { proveerTranslocoPruebas } from 'src/app/testing/transloco-testing';
import { SelectorIdiomaComponent } from './selector-idioma.component';

describe('SelectorIdiomaComponent', () => {
  let fixture: ComponentFixture<SelectorIdiomaComponent>;
  let lenguajes: jasmine.Spy;

  const host = () => fixture.nativeElement as HTMLElement;
  const boton = () => host().querySelector('button.selector-idioma__boton') as HTMLButtonElement;
  const opciones = () => Array.from(host().querySelectorAll<HTMLButtonElement>('button.selector-idioma__opcion'));

  const remota = (iso: string) => `${environment.banderas_url}${iso.toLowerCase()}.png`;
  const local = (iso: string) => `assets/i18n/banderas/${iso.toLowerCase()}.svg`;
  const imagenes = () => opciones().map((opcion) => opcion.querySelector('img'));
  const banderasMenu = () => imagenes().map((img) => img?.getAttribute('src') ?? null);
  const banderaBoton = () => boton().querySelector('img')?.getAttribute('src') ?? null;
  /** Simula que la imagen no carga (CDN caído, sin red…). */
  const fallar = (img: HTMLImageElement) => {
    img.dispatchEvent(new Event('error'));
    fixture.detectChanges();
  };
  const todas = () => Array.from(host().querySelectorAll<HTMLImageElement>('img.selector-idioma__bandera'));
  /** Falla una vez cada imagen distinta que hay en pantalla (la del idioma activo está en el botón y en el menú). */
  const fallarTodas = () =>
    new Set(todas().map((img) => img.getAttribute('src'))).forEach((src) =>
      fallar(todas().find((img) => img.getAttribute('src') === src)),
    );
  const sesion = (nombrePais: string | null) => {
    TestBed.inject(IdiomaService).establecerPaisSesion(nombrePais);
    fixture.detectChanges();
  };

  beforeEach(async () => {
    localStorage.removeItem(CLAVE_IDIOMA);
    lenguajes = spyOnProperty(window.navigator, 'languages', 'get').and.returnValue(['es']);
    await TestBed.configureTestingModule({
      imports: [SelectorIdiomaComponent, proveerTranslocoPruebas()],
      // Sin sesión: el cambio de idioma no llama al backend.
      providers: [{ provide: UsuarioService, useValue: { usuario: null, isQRLogin: false, token: '' } }],
    }).compileComponents();
    fixture = TestBed.createComponent(SelectorIdiomaComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem(CLAVE_IDIOMA);
    TestBed.inject(DOCUMENT).documentElement.lang = 'es';
  });

  it('ofrece los cuatro idiomas con su nombre propio, bandera decorativa de tamaño fijo y atributo lang', () => {
    expect(opciones().map((opcion) => opcion.textContent.trim())).toEqual([
      'Español',
      'English',
      'Français',
      'Italiano',
    ]);
    expect(opciones().map((opcion) => opcion.getAttribute('lang'))).toEqual(['es', 'en', 'fr', 'it']);

    // Sin sesión y sin región en el navegador: banderas generales.
    expect(banderasMenu()).toEqual([remota('es'), remota('us'), remota('fr'), remota('it')]);
    [...imagenes(), boton().querySelector('img')].forEach((img) => {
      expect(img.getAttribute('alt')).toBe('');
      expect(img.getAttribute('width')).toBe('24');
      expect(img.getAttribute('height')).toBe('16');
    });
  });

  describe('bandera según el país del usuario', () => {
    it('con usuario de Colombia y español activo muestra la bandera de Colombia', () => {
      sesion('Colombia');

      expect(banderaBoton()).toBe(remota('co'));
      expect(banderasMenu()).toEqual([remota('co'), remota('us'), remota('fr'), remota('it')]);
    });

    it('con usuario de Estados Unidos: inglés → US y, al cambiar a español, España', () => {
      sesion('Estados Unidos');
      opciones()[1].click();
      fixture.detectChanges();
      expect(banderaBoton()).toBe(remota('us'));

      opciones()[0].click();
      fixture.detectChanges();
      expect(banderaBoton()).toBe(remota('es'));
      expect(banderasMenu()).toEqual([remota('es'), remota('us'), remota('fr'), remota('it')]);
    });

    it('con usuario de Canadá el inglés y el francés llevan la bandera de Canadá', () => {
      sesion('Canadá');

      expect(banderasMenu()).toEqual([remota('es'), remota('ca'), remota('ca'), remota('it')]);
    });

    it('al cerrar sesión vuelve a la región del navegador', () => {
      sesion('Colombia');
      lenguajes.and.returnValue(['es-MX', 'en-US']);

      sesion(null);

      expect(banderaBoton()).toBe(remota('mx'));
      expect(banderasMenu()).toEqual([remota('mx'), remota('us'), remota('fr'), remota('it')]);
    });

    it('sin sesión ni región en el navegador usa las banderas generales', () => {
      sesion(null);

      expect(banderaBoton()).toBe(remota('es'));
      expect(banderasMenu()).toEqual([remota('es'), remota('us'), remota('fr'), remota('it')]);
    });
  });

  describe('respaldo si la imagen no carga', () => {
    it('una bandera remota que falla se sustituye por el SVG local de la bandera general del idioma', () => {
      sesion('Colombia');

      fallar(imagenes()[0]);

      // Español en Colombia: falla la de Colombia y queda la general (España) en local.
      expect(banderasMenu()).toEqual([local('es'), remota('us'), remota('fr'), remota('it')]);
      expect(banderaBoton()).toBe(local('es'));
    });

    it('si el CDN no responde quedan los cuatro SVG locales, también el de inglés', () => {
      fallarTodas();

      expect(banderasMenu()).toEqual([local('es'), local('us'), local('fr'), local('it')]);
      expect(banderaBoton()).toBe(local('es'));
      imagenes().forEach((img) => {
        expect(img.getAttribute('alt')).toBe('');
        expect(img.getAttribute('width')).toBe('24');
        expect(img.getAttribute('height')).toBe('16');
      });
    });

    it('si tampoco carga el SVG local se muestra solo el código del idioma', () => {
      fallarTodas();
      fallarTodas();

      expect(host().querySelectorAll('img').length).toBe(0);
      const codigos = opciones().map((opcion) => opcion.querySelector('.selector-idioma__bandera--codigo'));
      expect(codigos.map((codigo) => codigo.textContent.trim())).toEqual(['ES', 'EN', 'FR', 'IT']);
      codigos.forEach((codigo) => expect(codigo.getAttribute('aria-hidden')).toBe('true'));
      // El nombre del idioma y la etiqueta accesible no cambian.
      expect(opciones().map((opcion) => opcion.querySelector('.selector-idioma__nombre').textContent)).toEqual([
        'Español',
        'English',
        'Français',
        'Italiano',
      ]);
      expect(boton().getAttribute('aria-label')).toBe('Idioma: Español');
    });
  });

  it('el botón indica el idioma activo con etiqueta accesible y muestra solo la bandera', () => {
    expect(boton().getAttribute('aria-label')).toBe('Idioma: Español');
    expect(boton().getAttribute('aria-haspopup')).toBe('true');
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    // Solo la bandera (o el código si no hay imagen): ni el nombre ni un código aparte.
    expect(boton().querySelector('.selector-idioma__bandera')).not.toBeNull();
    expect(boton().querySelector('.selector-idioma__nombre')).toBeNull();
    expect(boton().querySelector('.selector-idioma__codigo')).toBeNull();
    // La lista de opciones sí muestra bandera y nombre.
    opciones().forEach((opcion) => {
      expect(opcion.querySelector('.selector-idioma__bandera')).not.toBeNull();
      expect(opcion.querySelector('.selector-idioma__nombre')).not.toBeNull();
    });
  });

  it('marca solo la opción activa con aria-current', () => {
    expect(opciones().map((opcion) => opcion.getAttribute('aria-current'))).toEqual(['true', null, null, null]);
    expect(opciones()[0].classList).toContain('active');
    expect(opciones()[1].classList).not.toContain('active');
  });

  it('se abre desde el botón y sus opciones son botones enfocables', () => {
    boton().click();
    fixture.detectChanges();
    expect(boton().getAttribute('aria-expanded')).toBe('true');
    opciones().forEach((opcion) => expect(opcion.tabIndex).toBeGreaterThanOrEqual(0));
  });

  it('al elegir un idioma cambia de inmediato la interfaz, la marca activa y <html lang>', () => {
    opciones()[2].click();
    fixture.detectChanges();

    expect(boton().getAttribute('aria-label')).toBe('Langue : Français');
    expect(opciones().map((opcion) => opcion.getAttribute('aria-current'))).toEqual([null, null, 'true', null]);
    expect(TestBed.inject(DOCUMENT).documentElement.lang).toBe('fr');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('fr');

    opciones()[0].click();
    fixture.detectChanges();
    expect(boton().getAttribute('aria-label')).toBe('Idioma: Español');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('es');
  });
});
