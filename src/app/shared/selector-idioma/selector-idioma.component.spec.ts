import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CLAVE_IDIOMA } from 'src/app/core/services/idioma.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { proveerTranslocoPruebas } from 'src/app/testing/transloco-testing';
import { SelectorIdiomaComponent } from './selector-idioma.component';

describe('SelectorIdiomaComponent', () => {
  let fixture: ComponentFixture<SelectorIdiomaComponent>;

  const host = () => fixture.nativeElement as HTMLElement;
  const boton = () => host().querySelector('button.selector-idioma__boton') as HTMLButtonElement;
  const opciones = () => Array.from(host().querySelectorAll<HTMLButtonElement>('button.selector-idioma__opcion'));

  beforeEach(async () => {
    localStorage.removeItem(CLAVE_IDIOMA);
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

  it('ofrece los cuatro idiomas con su nombre propio, bandera local y atributo lang', () => {
    expect(opciones().map((opcion) => opcion.textContent.trim())).toEqual([
      'Español',
      'English',
      'Français',
      'Italiano',
    ]);
    expect(opciones().map((opcion) => opcion.getAttribute('lang'))).toEqual(['es', 'en', 'fr', 'it']);

    const banderas = opciones().map((opcion) => opcion.querySelector('img'));
    expect(banderas.map((img) => img.getAttribute('src'))).toEqual([
      'assets/i18n/banderas/es.svg',
      'assets/i18n/banderas/gb.svg',
      'assets/i18n/banderas/fr.svg',
      'assets/i18n/banderas/it.svg',
    ]);
    banderas.forEach((img) => {
      expect(img.getAttribute('alt')).toBe('');
      expect(img.getAttribute('width')).toBe('24');
      expect(img.getAttribute('height')).toBe('16');
    });
  });

  it('el botón indica el idioma activo con etiqueta accesible y muestra nombre y código', () => {
    expect(boton().getAttribute('aria-label')).toBe('Idioma: Español');
    expect(boton().getAttribute('aria-haspopup')).toBe('true');
    expect(boton().getAttribute('aria-expanded')).toBe('false');
    expect(boton().querySelector('.selector-idioma__nombre').textContent).toBe('Español');
    expect(boton().querySelector('.selector-idioma__codigo').textContent).toBe('ES');
    // El nombre completo se oculta por debajo de md y el código desde md.
    expect(boton().querySelector('.selector-idioma__nombre').classList).toContain('d-none');
    expect(boton().querySelector('.selector-idioma__codigo').classList).toContain('d-md-none');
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
    expect(boton().querySelector('.selector-idioma__codigo').textContent).toBe('FR');
    expect(opciones().map((opcion) => opcion.getAttribute('aria-current'))).toEqual([null, null, 'true', null]);
    expect(TestBed.inject(DOCUMENT).documentElement.lang).toBe('fr');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('fr');

    opciones()[0].click();
    fixture.detectChanges();
    expect(boton().getAttribute('aria-label')).toBe('Idioma: Español');
    expect(localStorage.getItem(CLAVE_IDIOMA)).toBe('es');
  });
});
