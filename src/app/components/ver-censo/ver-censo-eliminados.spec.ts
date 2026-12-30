import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import Swal from 'sweetalert2';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { UsuariosPorCongregacionInterface } from 'src/app/core/interfaces/usuario.interface';
import { CampoService } from 'src/app/services/campo/campo.service';
import { CongregacionService } from 'src/app/services/congregacion/congregacion.service';
import { ExportarExcelService } from 'src/app/services/exportar-excel/exportar-excel.service';
import { PaisService } from 'src/app/services/pais/pais.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { VerCensoComponent } from './ver-censo.component';

describe('VerCensoComponent: pestaña de eliminados (solo ADMINISTRADOR)', () => {
  let fixture: ComponentFixture<VerCensoComponent>;
  let componente: VerCensoComponent;
  let activarUsuario: jasmine.Spy;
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

  const eliminados = [
    feligres(3001, {
      estado: 'ELIMINADO',
      fechaEliminacion: '2025-04-02T15:00:00.000Z',
      eliminadoPor: { id: 12345, nombre: 'Luis Gómez', numeroCelular: '+57 300 111 2233' },
    }),
    feligres(3002, { estado: 'ELIMINADO', fechaEliminacion: null }),
  ];

  const mostrar = (entradas: Record<string, unknown>) => {
    Object.entries(entradas).forEach(([nombre, valor]) => fixture.componentRef.setInput(nombre, valor));
    fixture.detectChanges();
  };
  const elemento = (): HTMLElement => fixture.nativeElement;
  const pestanas = () => Array.from(elemento().querySelectorAll<HTMLButtonElement>('[role="tab"]'));
  const filas = () => Array.from(elemento().querySelectorAll<HTMLTableRowElement>('tbody tr'));

  beforeEach(async () => {
    activarUsuario = jasmine.createSpy('activarUsuario').and.returnValue(of({ ok: true }));
    fire = spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: true } as any);

    await TestBed.configureTestingModule({
      imports: [VerCensoComponent],
      providers: [
        { provide: UsuarioService, useValue: { activarUsuario } },
        { provide: PaisService, useValue: { getPaises: () => of([]) } },
        { provide: CongregacionService, useValue: { getCongregaciones: () => of([]) } },
        { provide: CampoService, useValue: { getCampos: () => of([]) } },
        { provide: ExportarExcelService, useValue: { exportToExcel: () => undefined } },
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

  it('sin permiso solo hay dos pestañas: no existe la de eliminados', () => {
    mostrar({ usuarios: [], totalUsuarios: 0, resumen: { activos: 3, transcendieron: 1, eliminados: 9 } });

    expect(pestanas().map((p) => p.textContent.trim())).not.toContain(jasmine.stringMatching(/Eliminados/));
    expect(pestanas().length).toBe(2);
  });

  it('el ADMINISTRADOR ve la pestaña con su contador y al pulsarla emite ELIMINADO', () => {
    const emitidos: string[] = [];
    componente.cambioEstado.subscribe((estado) => emitidos.push(estado));
    mostrar({
      mostrarEliminados: true,
      usuarios: [],
      totalUsuarios: 0,
      resumen: { activos: 3, transcendieron: 1, eliminados: 9 },
    });

    expect(pestanas().length).toBe(3);
    expect(pestanas()[2].textContent).toContain('Eliminados');
    expect(pestanas()[2].querySelector('.censo-pestana-conteo').textContent.trim()).toBe('9');

    pestanas()[2].click();
    expect(emitidos).toEqual(['ELIMINADO']);
  });

  it('en la sección de eliminados muestra la fecha y solo consulta y reactivar', () => {
    mostrar({
      mostrarEliminados: true,
      estado: 'ELIMINADO',
      usuarios: eliminados,
      totalUsuarios: 2,
      resumen: { activos: 3, transcendieron: 1, eliminados: 2 },
    });

    const [primera, segunda] = filas();
    expect(primera.querySelector('.censo-fecha').textContent.trim()).toBe('02/04/2025');
    expect(segunda.querySelector('.censo-fecha').textContent.trim()).toBe('Sin registro');
    const botones = Array.from(primera.querySelectorAll<HTMLElement>('td:last-child [title]')).map((b) => b.title);
    expect(botones).toEqual(['Más Información', 'Reactivar: devolver al censo de activos']);
  });

  it('muestra quién eliminó: nombre, número Mita y celular con enlace para llamar', () => {
    mostrar({ mostrarEliminados: true, estado: 'ELIMINADO', usuarios: eliminados, totalUsuarios: 2 });

    const [primera, segunda] = filas();
    const celdaPrimera = primera.querySelector('.censo-eliminado-por');
    expect(celdaPrimera.textContent).toContain('Luis Gómez');
    expect(celdaPrimera.textContent).toContain('12.345');
    const enlace = celdaPrimera.querySelector<HTMLAnchorElement>('a.eliminado-por__celular');
    expect(enlace.getAttribute('href')).toMatch(/^tel:\+?57300/);
    expect(enlace.textContent).toContain('+57 300 111 2233');
    expect(segunda.querySelector('.censo-eliminado-por').textContent.trim()).toBe('Sin registro');
    expect(elemento().querySelectorAll('thead th').length).toBe(9);
  });

  it('fuera de la pestaña de eliminados no hay columna «Eliminado por»', () => {
    mostrar({ usuarios: [], totalUsuarios: 0 });

    expect(elemento().textContent).not.toContain('Eliminado por');
  });

  it('si no tiene permiso, un estado ELIMINADO no abre la sección', () => {
    mostrar({ estado: 'ELIMINADO', usuarios: eliminados, totalUsuarios: 2 });

    expect(componente.enEliminados).toBeFalse();
    expect(pestanas().length).toBe(2);
  });

  it('reactivar a un eliminado avisa que se eliminó por error y llama a activar', async () => {
    mostrar({ mostrarEliminados: true, estado: 'ELIMINADO', usuarios: eliminados, totalUsuarios: 2 });
    const actualizado = spyOn(componente.censoActualizado, 'emit');

    componente.reactivarUsuarioHandler(eliminados[0]);
    await fire.calls.mostRecent().returnValue;
    await Promise.resolve();

    expect(fire.calls.first().args[0].text).toContain('se eliminó por error');
    expect(activarUsuario).toHaveBeenCalledWith({ id: 3001 });
    expect(actualizado).toHaveBeenCalledTimes(1);
  });

  describe('obreros: eliminados solo de consulta', () => {
    it('muestra la pestaña y la fecha, pero no quién eliminó ni el botón Reactivar', () => {
      mostrar({
        mostrarEliminados: true,
        eliminadosSoloConsulta: true,
        estado: 'ELIMINADO',
        usuarios: eliminados,
        totalUsuarios: 2,
        resumen: { activos: 3, transcendieron: 1, eliminados: 2 },
      });

      expect(pestanas().length).toBe(3);
      expect(filas()[0].querySelector('.censo-fecha').textContent.trim()).toBe('02/04/2025');
      expect(elemento().textContent).not.toContain('Eliminado por');
      expect(elemento().textContent).not.toContain('Luis Gómez');
      expect(elemento().querySelector('.censo-eliminado-por')).toBeNull();
      expect(elemento().querySelectorAll('thead th').length).toBe(8);
      const botones = Array.from(filas()[0].querySelectorAll<HTMLElement>('td:last-child [title]')).map((b) => b.title);
      expect(botones).toEqual(['Más Información']);
    });

    it('la fila vacía ocupa todas las columnas visibles', () => {
      mostrar({ mostrarEliminados: true, eliminadosSoloConsulta: true, estado: 'ELIMINADO', usuarios: [], totalUsuarios: 0 });
      expect(componente.columnasTabla).toBe(8);
    });

    it('los transcendidos siguen mostrando quién los registró y permitiendo reactivar', () => {
      mostrar({
        mostrarEliminados: true,
        eliminadosSoloConsulta: true,
        estado: 'TRANSCENDIO',
        usuarios: [feligres(4001, { estado: 'TRANSCENDIO', fechaTranscendio: '2025-04-02T15:00:00.000Z' })],
        totalUsuarios: 1,
      });
      expect(elemento().textContent).toContain('Transcendió por');
      expect(componente.columnasTabla).toBe(9);
      expect(componente.puedeReactivar(feligres(4001, { estado: 'TRANSCENDIO' }))).toBeTrue();
    });
  });
});
