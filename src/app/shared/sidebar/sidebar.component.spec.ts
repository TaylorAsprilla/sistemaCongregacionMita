import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoService } from '@jsverse/transloco';
import { RouteInfo } from 'src/app/core/interfaces/route-info.interfase';
import { ROUTES } from 'src/app/routes/menu-items';
import { proveerTranslocoPruebas } from 'src/app/testing/transloco-testing';

import { SidebarComponent } from './sidebar.component';

describe('SidebarComponent', () => {
  let component: SidebarComponent;
  let fixture: ComponentFixture<SidebarComponent>;

  const aplanar = (items: RouteInfo[]): RouteInfo[] => items.flatMap((item) => [item, ...aplanar(item.submenu ?? [])]);

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SidebarComponent, proveerTranslocoPruebas()],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(SidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('cada entrada del menú tiene un id estable y único, y su título es una clave de traducción', () => {
    const entradas = aplanar(ROUTES);
    const ids = entradas.map(({ id }) => id);

    expect(entradas.length).toBe(66);
    expect(ids.every((id) => !!id)).toBeTrue();
    expect(new Set(ids).size).toBe(ids.length);
    entradas.forEach(({ title }) => expect(title).toMatch(/^menu\.[a-z0-9-]+$/));
  });

  it('abre y cierra los menús por id, no por el texto visible', () => {
    component.addExpandClass('administracion');
    expect(component.showMenu).toBe('administracion');

    // Cambiar de idioma no cierra el menú abierto: el identificador no depende de la traducción.
    TestBed.inject(TranslocoService).setActiveLang('fr');
    expect(component.showMenu).toBe('administracion');
    expect(component.sidebarnavItems.some(({ id }) => id === component.showMenu)).toBeTrue();

    component.addExpandClass('administracion');
    expect(component.showMenu).toBe('0');

    component.addActiveClass('reportes');
    expect(component.showSubMenu).toBe('reportes');
    component.addActiveClass('reportes');
    expect(component.showSubMenu).toBe('0');
  });

  it('ordena cada submenú por el título traducido y lo reordena al cambiar de idioma', () => {
    const transloco = TestBed.inject(TranslocoService);
    const titulos = (id: string) =>
      component.sidebarnavItems.find((item) => item.id === id).submenu.map(({ title }) => transloco.translate(title));
    const ordenados = (lista: string[]) =>
      [...lista].sort((a, b) => (a.toUpperCase() > b.toUpperCase() ? 1 : -1));

    expect(titulos('configuracion')[0]).toBe('Categoría de Profesión');
    expect(titulos('configuracion')).toEqual(ordenados(titulos('configuracion')));

    transloco.setActiveLang('en');
    expect(titulos('configuracion')).toContain('Marital Status');
    expect(titulos('configuracion')).toEqual(ordenados(titulos('configuracion')));

    // El menú original no se modifica ni cambia de roles o rutas.
    expect(ROUTES.find(({ id }) => id === 'configuracion').submenu[0].id).toBe('ministerios');
  });
});
