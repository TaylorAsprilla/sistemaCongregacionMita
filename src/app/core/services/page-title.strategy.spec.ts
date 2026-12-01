import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter, Route, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from 'environment';
import { routes as rutasRaiz } from '../../app.routes';
import authRoutes from '../../auth/auth.routes';
import { childRoutes } from '../../routes/child-routes/child.routes';
import multimediaRoutes from '../../pages/multimedia/multimedia.routes';
import paginasRoutes from '../../pages/pages.routes';
import { proveerTranslocoPruebas, TRADUCCIONES_PRUEBA } from '../../testing/transloco-testing';
import { PageTitleStrategy } from './page-title.strategy';

@Component({ standalone: true, template: '' })
class PaginaPruebaComponent {}

describe('PageTitleStrategy', () => {
  const prefijo = () => (environment.production ? '' : 'PRUEBAS · ');

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [proveerTranslocoPruebas()],
      providers: [
        provideRouter([
          ...authRoutes.map((route) => ({ ...route, component: PaginaPruebaComponent })),
          {
            path: 'sistema',
            title: 'menu.pagina.inicio',
            children: [
              {
                path: 'historial',
                component: PaginaPruebaComponent,
                title: 'menu.pagina.historial-de-accesos-qr',
              },
            ],
          },
          { path: 'sin-titulo', component: PaginaPruebaComponent },
          { path: '**', component: PaginaPruebaComponent, title: 'menu.pagina.pagina-no-encontrada' },
        ]),
        { provide: TitleStrategy, useClass: PageTitleStrategy },
      ],
    });
  });

  it('distingue login normal y QR incluso cambiando solo los parametros', async () => {
    const harness = await RouterTestingHarness.create('/login');
    const titulo = TestBed.inject(Title);
    expect(titulo.getTitle()).toBe(`${prefijo()}Iniciar sesión | CMAR LIVE`);
    await harness.navigateByUrl('/login?ticket=prueba');
    expect(titulo.getTitle()).toBe(`${prefijo()}Acceso QR | CMAR LIVE`);
    await harness.navigateByUrl('/login');
    expect(titulo.getTitle()).toBe(`${prefijo()}Iniciar sesión | CMAR LIVE`);
  });

  it('identifica recuperacion y cambio de contraseña sin exponer el token', async () => {
    const harness = await RouterTestingHarness.create('/recuperar-cuenta');
    const titulo = TestBed.inject(Title);
    expect(titulo.getTitle()).toBe(`${prefijo()}Recuperar cuenta | CMAR LIVE`);
    await harness.navigateByUrl('/nueva-contrasena/token-prueba');
    expect(titulo.getTitle()).toBe(`${prefijo()}Crear nueva contraseña | CMAR LIVE`);
    expect(titulo.getTitle()).not.toContain('token-prueba');
  });

  it('usa el titulo de la pagina hija en rutas anidadas', async () => {
    await RouterTestingHarness.create('/sistema/historial');
    expect(TestBed.inject(Title).getTitle()).toBe(`${prefijo()}Historial de accesos QR | CMAR LIVE`);
  });

  it('restablece un titulo base cuando no hay titulo y distingue paginas inexistentes', async () => {
    const harness = await RouterTestingHarness.create('/login');
    await harness.navigateByUrl('/sin-titulo');
    expect(TestBed.inject(Title).getTitle()).toBe(`${prefijo()}CMAR LIVE`);
    await harness.navigateByUrl('/no-existe');
    expect(TestBed.inject(Title).getTitle()).toBe(`${prefijo()}Página no encontrada | CMAR LIVE`);
  });

  it('traduce el titulo y lo recalcula al cambiar de idioma sin navegar', async () => {
    const harness = await RouterTestingHarness.create('/sistema/historial');
    const titulo = TestBed.inject(Title);
    const transloco = TestBed.inject(TranslocoService);

    transloco.setActiveLang('en');
    expect(titulo.getTitle()).toBe(`${prefijo()}QR access history | CMAR LIVE`);
    transloco.setActiveLang('fr');
    expect(titulo.getTitle()).toBe(`${prefijo()}Historique des accès QR | CMAR LIVE`);
    transloco.setActiveLang('it');
    expect(titulo.getTitle()).toBe(`${prefijo()}Cronologia degli accessi QR | CMAR LIVE`);

    // El idioma elegido se conserva al navegar.
    await harness.navigateByUrl('/login?ticket=prueba');
    expect(titulo.getTitle()).toBe(`${prefijo()}Accesso QR | CMAR LIVE`);
    transloco.setActiveLang('es');
    expect(titulo.getTitle()).toBe(`${prefijo()}Acceso QR | CMAR LIVE`);
  });

  it('cubre todas las paginas privadas y publicas con titulos explicitos', () => {
    for (const route of [...childRoutes, ...authRoutes, ...multimediaRoutes]) {
      expect(route.title).withContext(`Ruta sin titulo: ${route.path}`).toBeDefined();
    }
  });

  it('el titulo de cada ruta es una clave que existe en los cuatro idiomas', () => {
    const idiomas = ['es', 'en', 'fr', 'it'] as const;
    const existe = (idioma: (typeof idiomas)[number], clave: string): boolean => {
      const valor = clave
        .split('.')
        .reduce<unknown>((nodo, parte) => (nodo as Record<string, unknown>)?.[parte], TRADUCCIONES_PRUEBA[idioma]);
      return typeof valor === 'string' && valor.trim() !== '';
    };
    const comprobar = (clave: unknown, ruta: Route) => {
      expect(typeof clave).withContext(`Título no literal en la ruta: ${ruta.path}`).toBe('string');
      for (const idioma of idiomas) {
        expect(existe(idioma, clave as string))
          .withContext(`Falta '${clave}' en ${idioma} (ruta: ${ruta.path})`)
          .toBeTrue();
      }
    };

    const rutas = [...rutasRaiz, ...paginasRoutes, ...childRoutes, ...authRoutes, ...multimediaRoutes];
    let comprobadas = 0;
    for (const ruta of rutas.filter((r) => r.title !== undefined)) {
      if (typeof ruta.title === 'function') {
        // Login: el título depende de si llega un ticket QR.
        const consulta = (ticket: string | null) => ({ queryParamMap: { get: () => ticket } });
        const resolver = ruta.title as unknown as (r: unknown, s: unknown) => unknown;
        comprobar(resolver(consulta(null), null), ruta);
        comprobar(resolver(consulta('ticket'), null), ruta);
      } else {
        comprobar(ruta.title, ruta);
      }
      comprobadas++;
    }
    expect(comprobadas).toBeGreaterThan(75);
  });
});
