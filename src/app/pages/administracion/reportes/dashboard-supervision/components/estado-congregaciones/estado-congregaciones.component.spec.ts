import { signal } from '@angular/core';
import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import {
  ConsultaEstadoCongregaciones,
  EstadoCongregacionFila,
  EstadoCongregaciones,
  FiltrosDashboard,
  UnidadRef,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { DashboardSupervisionService } from 'src/app/services/dashboard-supervision/dashboard-supervision.service';
import { EstadoCongregacionesComponent } from './estado-congregaciones.component';

const filtros = (cambios: Partial<FiltrosDashboard> = {}): FiltrosDashboard => ({
  anio: 2026,
  trimestre: 3,
  pais_id: null,
  congregacion_id: null,
  campo_id: null,
  comparacion: 'TRIMESTRE_ANTERIOR',
  ...cambios,
});

const fila = (cambios: Partial<EstadoCongregacionFila> = {}): EstadoCongregacionFila => ({
  unidad: { tipo: 'CONGREGACION', id: 43, nombre: 'Bogotá', pais_id: 2, pais: 'Colombia' },
  obreros: ['Nombre Apellido'],
  obrerosIds: [2182],
  estadoEntrega: 'ENTREGADO',
  favorables: [{ clave: 'ENTREGA_A_TIEMPO', mensaje: 'Entregó antes del cierre del trimestre.' }],
  atencion: [
    { clave: 'SECCIONES_SIN_REGISTROS', mensaje: 'La sección de visitas no tiene registros.' },
    { clave: 'CLAVE_NUEVA_DEL_SERVIDOR', mensaje: 'Observación que el cliente aún no conoce.' },
  ],
  ...cambios,
});

const respuesta = (cambios: Partial<EstadoCongregaciones> = {}): EstadoCongregaciones => ({
  total: 42,
  pagina: 1,
  porPagina: 10,
  unidades: [fila()],
  resumenPorPais: [],
  totales: { congregaciones: 42, conAtencion: 15, conFavorables: 30, atencionPorTipo: {} },
  ...cambios,
});

describe('EstadoCongregacionesComponent', () => {
  let fixture: ComponentFixture<EstadoCongregacionesComponent>;
  let component: EstadoCongregacionesComponent;
  let servicio: jasmine.SpyObj<DashboardSupervisionService>;

  const texto = () => (fixture.nativeElement as HTMLElement).textContent ?? '';
  const ultimaConsulta = (): ConsultaEstadoCongregaciones => servicio.getEstadoCongregaciones.calls.mostRecent().args[1];
  const ultimosFiltros = (): FiltrosDashboard => servicio.getEstadoCongregaciones.calls.mostRecent().args[0];

  const crear = (datos: EstadoCongregaciones = respuesta()) => {
    servicio.getEstadoCongregaciones.and.returnValue(of(datos));
    fixture = TestBed.createComponent(EstadoCongregacionesComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('filtros', filtros());
    fixture.detectChanges();
  };

  beforeEach(() => {
    servicio = jasmine.createSpyObj<DashboardSupervisionService>('DashboardSupervisionService', [
      'getEstadoCongregaciones',
    ]);
    TestBed.configureTestingModule({
      imports: [EstadoCongregacionesComponent],
      providers: [
        { provide: DashboardSupervisionService, useValue: servicio },
        {
          provide: FotoPerfilService,
          useValue: {
            cambio: signal({ id: 0, foto: null, revision: 0 }),
            resolverUrl: () => Promise.resolve(null),
            invalidar: () => undefined,
          },
        },
      ],
    });
  });

  it('muestra cada ficha con aspectos favorables, puntos de atención y obreros con avatar', () => {
    crear();
    const ficha = (fixture.nativeElement as HTMLElement).querySelector('article.ficha') as HTMLElement;

    expect(ficha.textContent).toContain('Bogotá');
    expect(ficha.textContent).toContain('Colombia');
    expect(ficha.textContent).toContain('Entregado');
    expect(ficha.textContent).toContain('Aspectos favorables');
    expect(ficha.textContent).toContain('Puntos de atención');
    expect(ficha.querySelectorAll('li.observacion.favorable').length).toBe(1);
    expect(ficha.querySelectorAll('li.observacion.atencion').length).toBe(2);
    expect(ficha.textContent).toContain('Entregado a tiempo');
    expect(ficha.textContent).toContain('Entregó antes del cierre del trimestre.');
    expect(ficha.textContent).toContain('Secciones sin registros');
    expect(ficha.querySelectorAll('app-avatar-usuario').length).toBe(1);
  });

  it('muestra una etiqueta genérica y un icono neutro para una clave desconocida', () => {
    crear();
    const atencion = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('li.observacion.atencion'),
    ) as HTMLElement[];
    const desconocida = atencion[1];

    expect(desconocida.textContent).toContain('Otra observación');
    expect(desconocida.textContent).toContain('Observación que el cliente aún no conoce.');
    expect(desconocida.querySelector('i')?.classList).toContain('fa-circle-info');
  });

  it('indica cuando una lista está vacía', () => {
    crear(respuesta({ unidades: [fila({ favorables: [], atencion: [] })] }));

    expect(texto()).toContain('Sin aspectos favorables en este periodo.');
    expect(texto()).toContain('Sin puntos de atención en este periodo.');
  });

  it('pide al servidor la primera página con los filtros generales', () => {
    crear();

    expect(servicio.getEstadoCongregaciones).toHaveBeenCalledTimes(1);
    expect(ultimosFiltros().anio).toBe(2026);
    expect(ultimaConsulta()).toEqual(
      jasmine.objectContaining({ busqueda: '', solo: 'TODAS', tipo: '', pagina: 1, porPagina: 10, pais_id: null }),
    );
  });

  it('la búsqueda espera el debounce y vuelve a la página 1', fakeAsync(() => {
    crear(respuesta({ pagina: 1, total: 42 }));
    component.irAPagina(3);
    fixture.detectChanges();
    expect(ultimaConsulta().pagina).toBe(3);
    const llamadas = servicio.getEstadoCongregaciones.calls.count();

    const input = (fixture.nativeElement as HTMLElement).querySelector('input[type=search]') as HTMLInputElement;
    input.value = 'bog';
    input.dispatchEvent(new Event('input'));
    tick(100);
    fixture.detectChanges();
    expect(servicio.getEstadoCongregaciones.calls.count()).toBe(llamadas);

    tick(350);
    fixture.detectChanges();
    expect(servicio.getEstadoCongregaciones.calls.count()).toBe(llamadas + 1);
    expect(ultimaConsulta()).toEqual(jasmine.objectContaining({ busqueda: 'bog', pagina: 1 }));
  }));

  it('los botones Todas / Con puntos de atención / Con aspectos favorables filtran en el servidor', () => {
    crear();
    const botones = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('.grupo-solo button'),
    ) as HTMLButtonElement[];
    expect(botones.map((b) => b.textContent?.trim())).toEqual([
      'Todas',
      'Con puntos de atención',
      'Con aspectos favorables',
    ]);

    botones[1].click();
    fixture.detectChanges();
    expect(ultimaConsulta().solo).toBe('ATENCION');

    botones[2].click();
    fixture.detectChanges();
    expect(ultimaConsulta().solo).toBe('FAVORABLE');
    expect(botones[2].getAttribute('aria-pressed')).toBe('true');
  });

  it('el tipo de observación filtra en el servidor y vuelve a la página 1', () => {
    crear();
    component.irAPagina(2);
    fixture.detectChanges();

    component.cambiarTipo('ASUNTO_RECURRENTE');
    fixture.detectChanges();
    expect(ultimaConsulta()).toEqual(jasmine.objectContaining({ tipo: 'ASUNTO_RECURRENTE', pagina: 1 }));
  });

  it('pagina en el servidor con «pagina» y «porPagina»', () => {
    crear(respuesta({ total: 42, pagina: 1, porPagina: 10 }));
    expect(component.totalPaginas()).toBe(5);
    expect(texto()).toContain('Página 1 de 5');

    const siguiente = (fixture.nativeElement as HTMLElement).querySelector('.pagina-siguiente') as HTMLButtonElement;
    siguiente.click();
    fixture.detectChanges();
    expect(ultimaConsulta().pagina).toBe(2);

    component.cambiarPorPagina(25);
    fixture.detectChanges();
    expect(ultimaConsulta()).toEqual(jasmine.objectContaining({ pagina: 1, porPagina: 25 }));
  });

  it('al cambiar los filtros generales vuelve a la página 1', () => {
    crear();
    component.irAPagina(3);
    fixture.detectChanges();

    fixture.componentRef.setInput('filtros', filtros({ trimestre: 2 }));
    fixture.detectChanges();
    expect(ultimosFiltros().trimestre).toBe(2);
    expect(ultimaConsulta().pagina).toBe(1);
  });

  it('aplica el país y la clave pedidos desde el resumen por país', () => {
    crear();
    fixture.componentRef.setInput('solicitud', {
      pais_id: 2,
      pais: 'Colombia',
      solo: 'TODAS',
      tipo: 'SECCIONES_SIN_REGISTROS',
      consecutivo: 1,
    });
    fixture.detectChanges();

    expect(ultimaConsulta()).toEqual(
      jasmine.objectContaining({ pais_id: 2, tipo: 'SECCIONES_SIN_REGISTROS', pagina: 1 }),
    );
    expect(texto()).toContain('País: Colombia');

    const quitar = (fixture.nativeElement as HTMLElement).querySelector('.filtro-activo .quitar') as HTMLButtonElement;
    quitar.click();
    fixture.detectChanges();
    expect(ultimaConsulta().pais_id).toBeNull();
  });

  it('«Ver detalle» emite la unidad para abrir el detalle existente', () => {
    crear();
    let emitida: UnidadRef | undefined;
    component.verUnidad.subscribe((u) => (emitida = u));

    ((fixture.nativeElement as HTMLElement).querySelector('.ver-detalle') as HTMLButtonElement).click();
    expect(emitida).toEqual({
      tipo: 'CONGREGACION',
      id: 43,
      nombre: 'Bogotá',
      pais_id: 2,
      pais: 'Colombia',
      congregacion_id: null,
      congregacion: null,
    });
  });

  it('muestra un estado vacío claro', () => {
    crear(respuesta({ unidades: [], total: 0 }));
    expect(texto()).toContain('No hay congregaciones con observaciones para los filtros seleccionados.');
  });

  it('muestra el error y permite reintentar', () => {
    servicio.getEstadoCongregaciones.and.returnValue(throwError(() => ({ status: 500, error: { msg: 'Falla' } })));
    fixture = TestBed.createComponent(EstadoCongregacionesComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('filtros', filtros());
    fixture.detectChanges();
    expect(texto()).toContain('Falla');

    servicio.getEstadoCongregaciones.and.returnValue(of(respuesta()));
    ((fixture.nativeElement as HTMLElement).querySelector('.alert button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(texto()).toContain('Bogotá');
  });

  it('un 404 (backend anterior) oculta el contenido y avisa al dashboard', () => {
    servicio.getEstadoCongregaciones.and.returnValue(throwError(() => ({ status: 404 })));
    fixture = TestBed.createComponent(EstadoCongregacionesComponent);
    component = fixture.componentInstance;
    let avisado = false;
    component.noDisponible.subscribe(() => (avisado = true));
    fixture.componentRef.setInput('filtros', filtros());
    fixture.detectChanges();

    expect(avisado).toBeTrue();
    expect(component.disponible()).toBeFalse();
    expect((fixture.nativeElement as HTMLElement).children.length).toBe(0);

    fixture.componentRef.setInput('filtros', filtros({ trimestre: 1 }));
    fixture.detectChanges();
    expect(servicio.getEstadoCongregaciones).toHaveBeenCalledTimes(1);
  });
});
