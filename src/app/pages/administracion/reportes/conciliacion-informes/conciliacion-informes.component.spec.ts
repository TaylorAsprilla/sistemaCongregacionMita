import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import {
  InformeConciliacion,
  ListaConciliacionResponse,
  SugerenciaConciliacion,
} from 'src/app/core/interfaces/conciliacion-informes.interface';
import { CampoService } from 'src/app/services/campo/campo.service';
import { ConciliacionInformesService } from 'src/app/services/conciliacion-informes/conciliacion-informes.service';
import { CongregacionService } from 'src/app/services/congregacion/congregacion.service';
import { PaisService } from 'src/app/services/pais/pais.service';
import { ConciliacionInformesComponent } from './conciliacion-informes.component';

describe('ConciliacionInformesComponent', () => {
  let fixture: ComponentFixture<ConciliacionInformesComponent>;
  let listar: jasmine.Spy;
  let asignar: jasmine.Spy;
  let marcarNoAtribuible: jasmine.Spy;
  let devolverAPendiente: jasmine.Spy;
  let fire: jasmine.Spy;

  const sugerencia = (extra: Partial<SugerenciaConciliacion> = {}): SugerenciaConciliacion => ({
    tipo: 'CONGREGACION',
    id: 43,
    nombre: 'Bogotá',
    pais: 'Colombia',
    motivo: 'RESPONSABLE_AL_CIERRE',
    ocupada: false,
    informeExistenteId: null,
    ...extra,
  });

  const informe = (extra: Partial<InformeConciliacion> = {}): InformeConciliacion => ({
    id: 12,
    periodo: '2026-04-01',
    estado: 'Cerrado',
    fecha_cierre: '2026-07-08T05:05:00.000Z',
    autor: { id: 2182, nombre: 'Nombre <b>Apellido</b>' },
    nombresGuardados: { unidad: 'Bogotá', pais: 'Colombia', congregacion: null, campo: null },
    sugerencias: [sugerencia()],
    ...extra,
  });

  const respuesta = (extra: Partial<ListaConciliacionResponse> = {}): ListaConciliacionResponse => ({
    ok: true,
    estado: 'PENDIENTE',
    total: 1,
    pagina: 1,
    porPagina: 20,
    resumen: { pendientes: 66, noAtribuibles: 3 },
    informes: [informe()],
    ...extra,
  });

  const elemento = (): HTMLElement => fixture.nativeElement;
  const texto = (nodo: Element | null) => (nodo?.textContent ?? '').replace(/\s+/g, ' ').trim();
  const pestanas = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const boton = (selector: string) => elemento().querySelector<HTMLButtonElement>(selector);
  const ultimaPeticion = () => listar.calls.mostRecent().args;

  /** Deja resolver la confirmación (promesa de SweetAlert) y vuelve a pintar. */
  const esperar = async () => {
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const crear = () => {
    fixture = TestBed.createComponent(ConciliacionInformesComponent);
    fixture.detectChanges();
  };

  beforeEach(() => {
    listar = jasmine.createSpy('listar').and.returnValue(of(respuesta()));
    asignar = jasmine.createSpy('asignar').and.returnValue(of({ ok: true }));
    marcarNoAtribuible = jasmine.createSpy('marcarNoAtribuible').and.returnValue(of({ ok: true }));
    devolverAPendiente = jasmine.createSpy('devolverAPendiente').and.returnValue(of({ ok: true }));
    fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);

    TestBed.configureTestingModule({
      imports: [ConciliacionInformesComponent],
      providers: [
        {
          provide: ConciliacionInformesService,
          useValue: { listar, asignar, marcarNoAtribuible, devolverAPendiente },
        },
        {
          provide: PaisService,
          useValue: {
            getPaises: () =>
              of([
                { id: 2, pais: 'Puerto Rico', estado: true },
                { id: 1, pais: 'Colombia', estado: true },
              ]),
          },
        },
        {
          provide: CongregacionService,
          useValue: {
            getCongregaciones: () =>
              of([
                { id: 43, congregacion: 'Bogotá', estado: true, pais_id: 1 },
                { id: 44, congregacion: 'Medellín', estado: true, pais_id: 1 },
                { id: 50, congregacion: 'San Juan', estado: true, pais_id: 2 },
              ]),
          },
        },
        {
          provide: CampoService,
          useValue: {
            getCampos: () =>
              of([
                { id: 7, campo: 'Suba', estado: true, congregacion_id: 43, idObreroEncargado: 1 },
                { id: 8, campo: 'Caguas', estado: true, congregacion_id: 50, idObreroEncargado: 1 },
              ]),
          },
        },
      ],
    });
  });

  describe('pestañas', () => {
    it('carga «Por conciliar» en la página 1 y muestra los contadores del resumen', () => {
      crear();

      expect(ultimaPeticion()).toEqual(['PENDIENTE', 1, 20]);
      const [porConciliar, noAtribuibles] = pestanas();
      expect(texto(porConciliar)).toContain('Por conciliar (66)');
      expect(texto(noAtribuibles)).toContain('No atribuibles (3)');
      expect(porConciliar.getAttribute('aria-selected')).toBe('true');
      expect(noAtribuibles.getAttribute('aria-selected')).toBe('false');
      expect(porConciliar.tabIndex).toBe(0);
      expect(noAtribuibles.tabIndex).toBe(-1);
      expect(elemento().querySelector('[role="tablist"]')).not.toBeNull();
    });

    it('al cambiar de pestaña pide el estado correcto y reinicia la página', () => {
      listar.and.returnValue(of(respuesta({ total: 45 })));
      crear();
      boton('.conciliacion-siguiente').click();
      fixture.detectChanges();
      expect(ultimaPeticion()).toEqual(['PENDIENTE', 2, 20]);

      pestanas()[1].click();
      fixture.detectChanges();

      expect(ultimaPeticion()).toEqual(['NO_ATRIBUIBLE', 1, 20]);
      expect(pestanas()[1].getAttribute('aria-selected')).toBe('true');

      pestanas()[0].click();
      fixture.detectChanges();
      expect(ultimaPeticion()).toEqual(['PENDIENTE', 1, 20]);
    });

    it('las flechas mueven el foco entre pestañas', () => {
      crear();
      const [primera, segunda] = pestanas();
      primera.focus();

      primera.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).toBe(segunda);

      segunda.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      expect(document.activeElement).toBe(primera);
    });
  });

  describe('listado', () => {
    it('muestra periodo, estado, autor, nombres guardados y el motivo en lenguaje claro', () => {
      crear();
      const tarjeta = texto(elemento().querySelector('.conciliacion-informe'));

      expect(tarjeta).toContain('Informe #12');
      expect(tarjeta).toContain('T2 · 2026');
      expect(tarjeta).toContain('Cerrado');
      expect(tarjeta).toContain('Nombre <b>Apellido</b>');
      expect(elemento().querySelector('.conciliacion-informe b')).toBeNull();
      expect(tarjeta).toContain('Unidad: Bogotá');
      expect(tarjeta).toContain('Era responsable al cerrar el informe');
      expect(boton('.conciliacion-asignar').disabled).toBeFalse();
    });

    it('una sugerencia ocupada deshabilita «Asignar» e indica el informe existente', () => {
      listar.and.returnValue(
        of(
          respuesta({
            informes: [
              informe({
                sugerencias: [sugerencia({ ocupada: true, informeExistenteId: 99, motivo: 'NOMBRE_GUARDADO' })],
              }),
            ],
          }),
        ),
      );
      crear();

      expect(boton('.conciliacion-asignar').disabled).toBeTrue();
      const datos = texto(elemento().querySelector('.conciliacion-sugerencia'));
      expect(datos).toContain('Ya tiene un informe en este periodo (#99)');
      expect(datos).toContain('Coincide con el nombre guardado');
    });

    it('muestra el estado vacío de «Por conciliar»', () => {
      listar.and.returnValue(of(respuesta({ total: 0, informes: [], resumen: { pendientes: 0, noAtribuibles: 0 } })));
      crear();

      expect(texto(elemento().querySelector('.conciliacion-vacio'))).toBe(
        'No hay informes por conciliar. El tablero de supervisión ya puede comparar periodos.',
      );
    });

    it('muestra el estado vacío de «No atribuibles»', () => {
      crear();
      listar.and.returnValue(of(respuesta({ estado: 'NO_ATRIBUIBLE', total: 0, informes: [] })));
      pestanas()[1].click();
      fixture.detectChanges();

      expect(texto(elemento().querySelector('.conciliacion-vacio'))).toBe(
        'No hay informes marcados como no atribuibles.',
      );
    });
  });

  describe('acciones', () => {
    it('asignar una sugerencia confirma, llama al endpoint y recarga', async () => {
      crear();
      const llamadasAntes = listar.calls.count();

      boton('.conciliacion-asignar').click();
      await esperar();

      const confirmacion = fire.calls.first().args[0];
      expect(confirmacion.showCancelButton).toBeTrue();
      expect(confirmacion.html).toContain('Informe #12 · T2 · 2026');
      expect(confirmacion.html).toContain('Bogotá (Colombia)');
      expect(confirmacion.html).toContain('Nombre &lt;b&gt;Apellido&lt;/b&gt;');
      expect(asignar).toHaveBeenCalledOnceWith(12, { tipo: 'CONGREGACION', congregacion_id: 43 });
      expect(listar.calls.count()).toBe(llamadasAntes + 1);
    });

    it('si se cancela la confirmación no llama al endpoint', async () => {
      fire.and.resolveTo({ isConfirmed: false } as any);
      crear();

      boton('.conciliacion-asignar').click();
      await esperar();

      expect(asignar).not.toHaveBeenCalled();
    });

    it('«Elegir otra congregación» asigna la unidad elegida en cascada (por defecto Congregación Ciudad)', async () => {
      crear();
      boton('.conciliacion-elegir').click();
      fixture.detectChanges();
      await esperar();

      const tipo = elemento().querySelector<HTMLSelectElement>('.conciliacion-select-tipo');
      expect(tipo.selectedOptions[0].textContent.trim()).toBe('Congregación Ciudad');
      expect(boton('.conciliacion-asignar-manual').disabled).toBeTrue();

      const componente = fixture.componentInstance;
      componente.cambiarPais(1);
      fixture.detectChanges();
      const opciones = Array.from(
        elemento().querySelectorAll<HTMLOptionElement>('.conciliacion-select-congregacion option'),
      ).map((o) => o.textContent.trim());
      expect(opciones).toEqual(['Seleccione una congregación', 'Bogotá', 'Medellín']);

      componente.cambiarCongregacion(44);
      fixture.detectChanges();
      expect(boton('.conciliacion-asignar-manual').disabled).toBeFalse();

      boton('.conciliacion-asignar-manual').click();
      await esperar();

      expect(fire.calls.first().args[0].html).toContain('Medellín (Colombia)');
      expect(asignar).toHaveBeenCalledOnceWith(12, { tipo: 'CONGREGACION', congregacion_id: 44 });
    });

    it('con tipo Campo exige el campo y envía su id', async () => {
      crear();
      const componente = fixture.componentInstance;
      componente.alternarSeleccion(componente.informes()[0]);
      componente.cambiarTipo('CAMPO');
      componente.cambiarPais(1);
      componente.cambiarCongregacion(43);
      fixture.detectChanges();
      expect(boton('.conciliacion-asignar-manual').disabled).toBeTrue();

      componente.cambiarCampo(7);
      fixture.detectChanges();
      boton('.conciliacion-asignar-manual').click();
      await esperar();

      expect(asignar).toHaveBeenCalledOnceWith(12, { tipo: 'CAMPO', congregacion_id: 7 });
    });

    it('marcar no atribuible explica que no se borra, llama al endpoint y recarga', async () => {
      crear();
      const llamadasAntes = listar.calls.count();

      boton('.conciliacion-no-atribuible').click();
      await esperar();

      expect(fire.calls.first().args[0].html).toContain('no se borra');
      expect(fire.calls.first().args[0].html).toContain('no se sumará a ninguna congregación');
      expect(marcarNoAtribuible).toHaveBeenCalledOnceWith(12);
      expect(listar.calls.count()).toBe(llamadasAntes + 1);
    });

    it('en «No atribuibles» devuelve a por conciliar tras confirmar y recarga', async () => {
      crear();
      listar.and.returnValue(of(respuesta({ estado: 'NO_ATRIBUIBLE' })));
      pestanas()[1].click();
      fixture.detectChanges();
      expect(boton('.conciliacion-asignar')).toBeNull();
      const llamadasAntes = listar.calls.count();

      boton('.conciliacion-devolver').click();
      await esperar();

      expect(devolverAPendiente).toHaveBeenCalledOnceWith(12);
      expect(listar.calls.count()).toBe(llamadasAntes + 1);
      expect(ultimaPeticion()).toEqual(['NO_ATRIBUIBLE', 1, 20]);
    });

    it('el 409 muestra el mensaje del servidor como texto', async () => {
      const msg = 'La unidad <b>Bogotá</b> ya tiene el informe #99 en este periodo.';
      asignar.and.returnValue(
        throwError(
          () =>
            new HttpErrorResponse({
              status: 409,
              error: { ok: false, code: 'INFORME_DUPLICADO', informeExistenteId: 99, msg },
            }),
        ),
      );
      crear();

      boton('.conciliacion-asignar').click();
      await esperar();

      const aviso = fire.calls.mostRecent().args[0];
      expect(aviso.text).toBe(msg);
      expect(aviso.html).toBeUndefined();
      expect(aviso.icon).toBe('warning');
    });

    it('otros errores muestran el msg del servidor como texto', async () => {
      marcarNoAtribuible.and.returnValue(
        throwError(
          () => new HttpErrorResponse({ status: 404, error: { ok: false, code: 'NO_ENCONTRADO', msg: 'No existe.' } }),
        ),
      );
      crear();

      boton('.conciliacion-no-atribuible').click();
      await esperar();

      const aviso = fire.calls.mostRecent().args[0];
      expect(aviso.text).toBe('No existe.');
      expect(aviso.icon).toBe('error');
    });
  });
});
