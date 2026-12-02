import { CUSTOM_ELEMENTS_SCHEMA, Component } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NgClass } from '@angular/common';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { UsuarioService } from '../services/usuario/usuario.service';
import { FotoPerfilAvisoService } from '../core/services/foto-perfil-aviso.service';
import { HeaderComponent } from '../shared/header/header.component';
import { proveerTranslocoPruebas } from '../testing/transloco-testing';
import { PagesComponent } from './pages.component';

@Component({ template: '', standalone: true })
class PaginaVaciaComponent {}

describe('PagesComponent menú lateral responsive', () => {
  let fixture: ComponentFixture<PagesComponent>;
  let ancho: number;

  beforeEach(async () => {
    ancho = 1366;
    spyOnProperty(window, 'innerWidth', 'get').and.callFake(() => ancho);

    await TestBed.configureTestingModule({
      imports: [PagesComponent, proveerTranslocoPruebas()],
      providers: [
        provideRouter([{ path: '**', component: PaginaVaciaComponent }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: UsuarioService, useValue: { usuario: undefined, isQRLogin: false, logout: () => undefined } },
        { provide: FotoPerfilAvisoService, useValue: { mostrarSiCorresponde: () => undefined } },
      ],
    })
      // Solo interesan el layout y la cabecera: el resto de piezas se sustituye por elementos vacíos.
      .overrideComponent(PagesComponent, {
        set: { imports: [NgClass, RouterOutlet, HeaderComponent], schemas: [CUSTOM_ELEMENTS_SCHEMA] },
      })
      .compileComponents();
  });

  function renderizar(anchoPantalla: number) {
    ancho = anchoPantalla;
    fixture = TestBed.createComponent(PagesComponent);
    fixture.detectChanges();
  }

  const raiz = (): HTMLElement => fixture.nativeElement;
  const contenedor = () => raiz().querySelector('#main-wrapper') as HTMLElement;
  const botonMenu = () => raiz().querySelector('button.sidebartoggler') as HTMLButtonElement;
  const fondo = () => raiz().querySelector('.menu-lateral-fondo') as HTMLElement | null;

  it('en celular arranca cerrado y el botón abre el panel con fondo, aria-expanded y contenido inerte', () => {
    renderizar(375);
    expect(contenedor().classList).toContain('mini-sidebar');
    expect(botonMenu().getAttribute('aria-expanded')).toBe('false');
    expect(botonMenu().getAttribute('aria-controls')).toBe('menu-lateral');
    expect(raiz().querySelector('#menu-lateral')).not.toBeNull();
    expect(fondo()).toBeNull();

    botonMenu().click();
    fixture.detectChanges();

    expect(contenedor().classList).not.toContain('mini-sidebar');
    expect(contenedor().classList).toContain('menu-superpuesto-abierto');
    expect(botonMenu().getAttribute('aria-expanded')).toBe('true');
    expect(fondo()).not.toBeNull();
    expect(raiz().querySelector('.page-wrapper')?.hasAttribute('inert')).toBeTrue();
  });

  it('tocar fuera (fondo) cierra el panel y devuelve el foco al botón', () => {
    renderizar(375);
    botonMenu().click();
    fixture.detectChanges();

    fondo()!.click();
    fixture.detectChanges();

    expect(contenedor().classList).toContain('mini-sidebar');
    expect(fondo()).toBeNull();
    expect(raiz().querySelector('.page-wrapper')?.hasAttribute('inert')).toBeFalse();
    expect(document.activeElement).toBe(botonMenu());
  });

  it('Escape cierra el panel superpuesto', () => {
    renderizar(800);
    botonMenu().click();
    fixture.detectChanges();
    expect(fondo()).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(contenedor().classList).toContain('mini-sidebar');
    expect(botonMenu().getAttribute('aria-expanded')).toBe('false');
  });

  it('al elegir una opción (navegación) el panel se cierra', fakeAsync(() => {
    renderizar(375);
    tick();
    botonMenu().click();
    fixture.detectChanges();

    TestBed.inject(Router).navigateByUrl('/sistema/otra');
    tick();
    fixture.detectChanges();

    expect(contenedor().classList).toContain('mini-sidebar');
    expect(fondo()).toBeNull();
  }));

  it('en escritorio el menú está abierto, no superpuesto, y Escape no lo cierra', () => {
    renderizar(1366);
    expect(contenedor().classList).not.toContain('mini-sidebar');
    expect(fondo()).toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(contenedor().classList).not.toContain('mini-sidebar');

    botonMenu().click();
    fixture.detectChanges();
    expect(contenedor().classList).toContain('mini-sidebar');
    expect(fondo()).toBeNull();
  });

  it('el redimensionado espera al último evento y solo actúa al cruzar el umbral de 1170 px', fakeAsync(() => {
    renderizar(1366);
    tick(); // navegación inicial

    ancho = 900;
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('resize'));
    tick(100);
    fixture.detectChanges();
    expect(contenedor().classList).not.toContain('mini-sidebar');

    tick(100);
    fixture.detectChanges();
    expect(contenedor().classList).toContain('mini-sidebar');

    // Dentro del mismo rango se respeta lo que eligió el usuario (p. ej. la barra del navegador del celular).
    botonMenu().click();
    fixture.detectChanges();
    ancho = 880;
    window.dispatchEvent(new Event('resize'));
    tick(200);
    fixture.detectChanges();
    expect(contenedor().classList).not.toContain('mini-sidebar');
  }));
});
