import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { EstadoCenso, UsuariosPorCongregacionInterface } from 'src/app/core/interfaces/usuario.interface';
import { CampoService } from 'src/app/services/campo/campo.service';
import { CongregacionService } from 'src/app/services/congregacion/congregacion.service';
import { ExportarExcelService } from 'src/app/services/exportar-excel/exportar-excel.service';
import { PaisService } from 'src/app/services/pais/pais.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { VerCensoComponent } from './ver-censo.component';

describe('VerCensoComponent: activos y feligreses que transcendieron', () => {
  let fixture: ComponentFixture<VerCensoComponent>;
  let componente: VerCensoComponent;
  let activarUsuario: jasmine.Spy;
  let exportToExcel: jasmine.Spy;
  let fire: jasmine.Spy;

  const feligres = (id: number, datos: Partial<UsuariosPorCongregacionInterface> = {}) =>
    ({
      id,
      primerNombre: 'Ana',
      segundoNombre: '',
      primerApellido: `Pérez${id}`,
      segundoApellido: '',
      email: `ana${id}@prueba.test`,
      numeroCelular: '',
      fechaNacimiento: new Date(1980, 0, 1),
      estado: 'ACTIVO',
      ...datos,
    }) as UsuariosPorCongregacionInterface;

  const activos = [feligres(1001), feligres(1002)];
  const transcendidos = [
    feligres(2001, { estado: 'TRANSCENDIO', fechaTranscendio: '2025-03-09T15:00:00.000Z' }),
    feligres(2002, { estado: 'TRANSCENDIO', fechaTranscendio: null, primerNombre: '<b>Luis</b>' }),
  ];

  const mostrar = (entradas: Record<string, unknown>) => {
    Object.entries(entradas).forEach(([nombre, valor]) => fixture.componentRef.setInput(nombre, valor));
    fixture.detectChanges();
  };

  const elemento = (): HTMLElement => fixture.nativeElement;
  const pestanas = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const filas = () => Array.from(elemento().querySelectorAll<HTMLTableRowElement>('tbody tr'));
  const titulos = (fila: HTMLElement) =>
    Array.from(fila.querySelectorAll<HTMLElement>('td:last-child [title]')).map((boton) => boton.title);

  beforeEach(async () => {
    activarUsuario = jasmine.createSpy('activarUsuario').and.returnValue(of({ ok: true, msg: 'El usuario se activó' }));
    exportToExcel = jasmine.createSpy('exportToExcel');
    fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);

    await TestBed.configureTestingModule({
      imports: [VerCensoComponent],
      providers: [
        { provide: UsuarioService, useValue: { activarUsuario } },
        { provide: PaisService, useValue: { getPaises: () => of([]) } },
        { provide: CongregacionService, useValue: { getCongregaciones: () => of([]) } },
        { provide: CampoService, useValue: { getCampos: () => of([]) } },
        { provide: ExportarExcelService, useValue: { exportToExcel } },
        {
          provide: FotoPerfilService,
          useValue: {
            cambio: signal({ id: 0, foto: null, revision: 0 }),
            resolverUrl: () => Promise.resolve(null),
            invalidar: () => undefined,
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(VerCensoComponent);
    componente = fixture.componentInstance;
  });

  describe('pestañas y contadores', () => {
    it('dibuja dos pestañas accesibles con los contadores del resumen', () => {
      mostrar({ usuarios: activos, totalUsuarios: 2, resumen: { activos: 1250, transcendieron: 7 } });

      const lista = elemento().querySelector('[role="tablist"]');
      const [pestanaActivos, pestanaTranscendieron] = pestanas();

      expect(lista).not.toBeNull();
      expect(pestanas().length).toBe(2);
      expect(pestanaActivos.textContent).toContain('Activos');
      // El separador de miles depende de la configuración regional.
      expect(pestanaActivos.querySelector('.censo-pestana-conteo').textContent.replace(/\D/g, '')).toBe('1250');
      expect(pestanaActivos.getAttribute('aria-label')).toBe('Activos actualmente: 1250');
      expect(pestanaActivos.getAttribute('aria-selected')).toBe('true');
      expect(pestanaActivos.getAttribute('tabindex')).toBe('0');
      expect(pestanaTranscendieron.textContent).toContain('Transcendieron');
      expect(pestanaTranscendieron.querySelector('.censo-pestana-conteo').textContent.trim()).toBe('7');
      expect(pestanaTranscendieron.getAttribute('aria-selected')).toBe('false');
      expect(pestanaTranscendieron.getAttribute('tabindex')).toBe('-1');
      expect(elemento().querySelector('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe(pestanaActivos.id);
    });

    it('sin resumen usa el número de la lista cargada y no inventa el de la otra pestaña', () => {
      mostrar({ usuarios: activos, totalUsuarios: 2, resumen: null });

      const [pestanaActivos, pestanaTranscendieron] = pestanas();

      expect(pestanaActivos.querySelector('.censo-pestana-conteo').textContent.trim()).toBe('2');
      expect(pestanaTranscendieron.querySelector('.censo-pestana-conteo')).toBeNull();
      expect(componente.conteoPestana('TRANSCENDIO')).toBeNull();
    });

    it('al cambiar de pestaña emite el estado elegido y reinicia la paginación', () => {
      const emitidos: EstadoCenso[] = [];
      componente.cambioEstado.subscribe((estado) => emitidos.push(estado));
      mostrar({ usuarios: activos, totalUsuarios: 2 });
      componente.pagina = 3;

      pestanas()[1].click();

      expect(emitidos).toEqual(['TRANSCENDIO']);
      expect(componente.pagina).toBe(1);

      mostrar({ estado: 'TRANSCENDIO', usuarios: transcendidos, totalUsuarios: 2 });
      pestanas()[0].click();

      expect(emitidos).toEqual(['TRANSCENDIO', 'ACTIVO']);
    });

    it('pulsar la pestaña ya seleccionada no emite nada', () => {
      const emitir = spyOn(componente.cambioEstado, 'emit');
      mostrar({ usuarios: activos, totalUsuarios: 2 });

      pestanas()[0].click();

      expect(emitir).not.toHaveBeenCalled();
    });

    it('las flechas mueven el foco entre pestañas', () => {
      mostrar({ usuarios: activos, totalUsuarios: 2 });
      const [pestanaActivos, pestanaTranscendieron] = pestanas();
      pestanaActivos.focus();

      pestanaActivos.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      expect(document.activeElement).toBe(pestanaTranscendieron);

      pestanaTranscendieron.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
      expect(document.activeElement).toBe(pestanaActivos);
    });

    it('mientras llega la lista de la otra pestaña no deja a la vista las filas anteriores', () => {
      mostrar({ usuarios: activos, totalUsuarios: 2 });

      pestanas()[1].click();
      mostrar({ estado: 'TRANSCENDIO', cargandoLista: true });

      expect(filas().length).toBe(1);
      expect(filas()[0].textContent).toContain('Cargando feligreses');

      mostrar({ usuarios: transcendidos, cargandoLista: false });

      expect(filas().length).toBe(2);
    });
  });

  describe('pestaña «Activos»', () => {
    it('conserva las acciones de gestión y no ofrece «Reactivar» ni la columna de fecha', () => {
      mostrar({ usuarios: activos, totalUsuarios: 2 });

      const acciones = titulos(filas()[0]);

      expect(acciones).toEqual(
        jasmine.arrayContaining([
          'Más Información',
          'Editar Feligrés',
          'Enviar Email',
          'Transladar Feligrés',
          'Trascendió',
          'Eliminar Feligrés',
        ]),
      );
      expect(elemento().querySelector('.censo-reactivar')).toBeNull();
      expect(elemento().querySelector('thead').textContent).not.toContain('Fecha');
    });
  });

  describe('pestaña «Transcendieron»', () => {
    beforeEach(() => {
      mostrar({
        estado: 'TRANSCENDIO',
        usuarios: transcendidos,
        totalUsuarios: 2,
        resumen: { activos: 40, transcendieron: 2 },
        nombreArchivo: 'Censo General',
      });
    });

    it('solo ofrece ver el detalle y «Reactivar»', () => {
      filas().forEach((fila) => {
        const acciones = titulos(fila);

        expect(acciones.length).toBe(2);
        expect(acciones[0]).toBe('Más Información');
        expect(acciones[1]).toContain('Reactivar');
      });
      const textoAcciones = filas()[0].querySelector('td:last-child').innerHTML;

      ['Editar Feligrés', 'Enviar Email', 'Transladar Feligrés', 'Trascendió', 'Eliminar Feligrés'].forEach((titulo) =>
        expect(textoAcciones).not.toContain(titulo),
      );
    });

    it('el botón «Reactivar» tiene nombre accesible con el feligrés', () => {
      const boton = filas()[0].querySelector<HTMLButtonElement>('.censo-reactivar');

      expect(boton.getAttribute('aria-label')).toBe('Reactivar a Ana Pérez2001');
      expect(boton.textContent).toContain('Reactivar');
    });

    it('muestra la columna «Fecha» y «Sin registro» cuando la fecha es null', () => {
      const fechas = Array.from(elemento().querySelectorAll('.censo-fecha')).map((celda) => celda.textContent.trim());

      expect(elemento().querySelector('thead').textContent).toContain('Fecha');
      expect(fechas[0]).toMatch(/^\d{2}\/03\/2025$/);
      expect(fechas[1]).toBe('Sin registro');
    });

    it('muestra el número Mita con separador de miles y el avatar compartido', () => {
      expect(filas()[0].querySelector('td').textContent.trim()).toBe('2.001');
      expect(filas()[0].querySelector('app-avatar-usuario')).not.toBeNull();
      expect(filas()[0].querySelector('td img')).toBeNull();
    });

    it('con la lista vacía explica que no hay transcendidos', () => {
      mostrar({ usuarios: [], totalUsuarios: 0, resumen: { activos: 40, transcendieron: 0 } });

      expect(filas().length).toBe(1);
      expect(filas()[0].textContent.trim()).toBe('No hay feligreses registrados como transcendidos.');
    });

    it('si el servidor no envía el resumen avisa que está desactualizado y no dice que no hay transcendidos', () => {
      mostrar({ usuarios: [], totalUsuarios: 0, resumen: null });

      expect(filas().length).toBe(1);
      expect(filas()[0].textContent).toContain('El servidor aún no tiene disponible la sección de transcendidos');
      expect(filas()[0].textContent).not.toContain('No hay feligreses registrados');
    });

    it('los filtros de búsqueda siguen funcionando', () => {
      componente.filterText = 'Luis';
      fixture.detectChanges();

      expect(filas().length).toBe(1);
      expect(filas()[0].textContent).toContain('Pérez2002');
    });

    it('exporta la lista con la fecha y un nombre de archivo propio', () => {
      componente.exportarDatosFiltrados();

      const [datos, nombreArchivo] = exportToExcel.calls.mostRecent().args;

      expect(nombreArchivo).toBe('Censo General - transcendidos');
      expect(datos.length).toBe(2);
      expect(datos[0]['Fecha en que transcendió']).toMatch(/^\d{2}\/03\/2025$/);
      expect(datos[1]['Fecha en que transcendió']).toBe('Sin registro');
    });

    it('en la pestaña de activos el Excel conserva el nombre y no lleva la fecha', () => {
      mostrar({ estado: 'ACTIVO', usuarios: activos });
      componente.exportarDatosFiltrados();

      const [datos, nombreArchivo] = exportToExcel.calls.mostRecent().args;

      expect(nombreArchivo).toBe('Censo General');
      expect(Object.keys(datos[0])).not.toContain('Fecha en que transcendió');
    });
  });

  describe('reactivar', () => {
    const esperar = () => new Promise((resolver) => setTimeout(resolver));

    beforeEach(() => mostrar({ estado: 'TRANSCENDIO', usuarios: transcendidos, totalUsuarios: 2 }));

    it('pide confirmación como texto, activa al feligrés y avisa a la página para recargar', async () => {
      const actualizado = spyOn(componente.censoActualizado, 'emit');

      filas()[1].querySelector<HTMLButtonElement>('.censo-reactivar').click();
      await esperar();

      const confirmacion = fire.calls.first().args[0];

      // El nombre trae etiquetas: va en `text`, nunca en `html`.
      expect(confirmacion.html).toBeUndefined();
      expect(confirmacion.text).toBe(
        '¿Desea devolver a <b>Luis</b> Pérez2002 al censo de activos? Use esta opción solo si se marcó como transcendido por error.',
      );
      expect(confirmacion.showCancelButton).toBeTrue();
      expect(activarUsuario).toHaveBeenCalledOnceWith({ id: 2002 });
      expect(actualizado).toHaveBeenCalledTimes(1);
      expect(fire.calls.mostRecent().args[0].icon).toBe('success');
      expect(componente.reactivandoId).toBeNull();
    });

    it('si se cancela la confirmación no llama al servidor', async () => {
      fire.and.resolveTo({ isConfirmed: false } as any);
      const actualizado = spyOn(componente.censoActualizado, 'emit');

      componente.reactivarUsuarioHandler(transcendidos[0]);
      await esperar();

      expect(activarUsuario).not.toHaveBeenCalled();
      expect(actualizado).not.toHaveBeenCalled();
    });

    it('si falla muestra el mensaje del servidor como texto y no recarga', async () => {
      activarUsuario.and.returnValue(
        throwError(() => ({
          status: 403,
          error: { ok: false, code: 'FUERA_DE_AMBITO', msg: '<img src=x onerror=alert(1)>Fuera de su ámbito' },
        })),
      );
      const actualizado = spyOn(componente.censoActualizado, 'emit');

      componente.reactivarUsuarioHandler(transcendidos[0]);
      await esperar();

      const aviso = fire.calls.mostRecent().args[0];

      expect(aviso.icon).toBe('error');
      expect(aviso.html).toBeUndefined();
      expect(aviso.text).toBe('Fuera de su ámbito');
      expect(actualizado).not.toHaveBeenCalled();
      expect(componente.reactivandoId).toBeNull();
    });

    it('si el feligrés ya estaba activo (404) muestra el mensaje y recarga la lista', async () => {
      activarUsuario.and.returnValue(
        throwError(() => ({ status: 404, error: { ok: false, msg: 'El usuario Ana esta activo' } })),
      );
      const actualizado = spyOn(componente.censoActualizado, 'emit');

      componente.reactivarUsuarioHandler(transcendidos[0]);
      await esperar();

      expect(fire.calls.mostRecent().args[0].text).toBe('El usuario Ana esta activo');
      expect(actualizado).toHaveBeenCalledTimes(1);
    });

    it('sin mensaje del servidor muestra uno genérico', async () => {
      activarUsuario.and.returnValue(throwError(() => ({ status: 0 })));

      componente.reactivarUsuarioHandler(transcendidos[0]);
      await esperar();

      expect(fire.calls.mostRecent().args[0].text).toBe('No se pudo reactivar al feligrés. Intente nuevamente.');
    });
  });
});
