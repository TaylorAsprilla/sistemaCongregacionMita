import { Type, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { VerCensoComponent } from 'src/app/components/ver-censo/ver-censo.component';
import { ListaCenso } from 'src/app/core/interfaces/usuario.interface';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { AyudanteService } from 'src/app/services/ayudante/ayudante.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { UsuariosPorCongregacionService } from 'src/app/services/usuarios-por-congregacion/usuarios-por-congregacion.service';
import UsuariosComponent from './administracion/usuario/usuarios/usuarios.component';
import CensoAyudanteComponent from './ayudantes/censo-ayudante/censo-ayudante.component';
import CensoObreroComponent from './obreros/censo-obrero/censo-obrero.component';
import CensoSupervisorComponent from './obreros/censo-supervisor/censo-supervisor.component';

/**
 * Las cuatro pantallas de censo comparten `app-ver-censo`: cada una solo pide la lista con el estado de
 * la pestaña elegida y entrega el resumen (activos y transcendidos) al componente.
 */
describe('Pantallas de censo: pestañas de activos y transcendidos', () => {
  const listaActivos: ListaCenso = {
    totalUsuarios: 1,
    usuarios: [{ id: 11, primerNombre: 'Ana', primerApellido: 'Pérez', estado: 'ACTIVO' } as any],
    estado: 'ACTIVO',
    resumen: { activos: 1, transcendieron: 2 },
  };
  const listaTranscendidos: ListaCenso = {
    totalUsuarios: 2,
    usuarios: [
      { id: 21, primerNombre: 'Luis', primerApellido: 'Ríos', estado: 'TRANSCENDIO', fechaTranscendio: null } as any,
      { id: 22, primerNombre: 'Eva', primerApellido: 'Mora', estado: 'TRANSCENDIO', fechaTranscendio: null } as any,
    ],
    estado: 'TRANSCENDIO',
    resumen: { activos: 1, transcendieron: 2 },
  };
  const responder = (...args: unknown[]) =>
    of(args[args.length - 1] === 'TRANSCENDIO' ? listaTranscendidos : listaActivos);

  let listarUsuarios: jasmine.Spy;
  let listarPorPais: jasmine.Spy;
  let listarPorCongregacion: jasmine.Spy;
  let listarAyudante: jasmine.Spy;

  beforeEach(() => {
    listarUsuarios = jasmine.createSpy('listarUsuarios').and.callFake(responder);
    listarPorPais = jasmine.createSpy('listarUsuariosPorPais').and.callFake(responder);
    listarPorCongregacion = jasmine.createSpy('listarUsuariosPorCongregacion').and.callFake(responder);
    listarAyudante = jasmine.createSpy('listarUsuariosPorIdUsuario').and.callFake(responder);
    spyOn(Swal, 'fire').and.resolveTo({ isConfirmed: false } as any);

    TestBed.configureTestingModule({
      providers: [
        {
          provide: UsuarioService,
          useValue: {
            usuarioId: 7,
            usuarioNombre: 'Usuario de prueba',
            nombreCongregacion: 'Congregación de prueba',
            nombreCongregacionPais: 'País de prueba',
            isAdministradorPais: false,
            usuario: { id: 7, usuarioPermiso: [] },
            listarUsuarios,
          },
        },
        {
          provide: UsuariosPorCongregacionService,
          useValue: { listarUsuariosPorPais: listarPorPais, listarUsuariosPorCongregacion: listarPorCongregacion },
        },
        { provide: AyudanteService, useValue: { listarUsuariosPorIdUsuario: listarAyudante } },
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

  const pantallas: {
    nombre: string;
    componente: Type<any>;
    espia: () => jasmine.Spy;
    argumentosActivos: unknown[];
    argumentosTranscendidos: unknown[];
  }[] = [
    {
      nombre: 'censo general',
      componente: UsuariosComponent,
      espia: () => listarUsuarios,
      argumentosActivos: [0, 'ACTIVO'],
      argumentosTranscendidos: [0, 'TRANSCENDIO'],
    },
    {
      nombre: 'censo del obrero',
      componente: CensoObreroComponent,
      espia: () => listarPorCongregacion,
      argumentosActivos: [7, 'ACTIVO'],
      argumentosTranscendidos: [7, 'TRANSCENDIO'],
    },
    {
      nombre: 'censo del supervisor',
      componente: CensoSupervisorComponent,
      espia: () => listarPorPais,
      argumentosActivos: [7, 'ACTIVO'],
      argumentosTranscendidos: [7, 'TRANSCENDIO'],
    },
    {
      nombre: 'censo del ayudante',
      componente: CensoAyudanteComponent,
      espia: () => listarAyudante,
      argumentosActivos: [7, 'ACTIVO'],
      argumentosTranscendidos: [7, 'TRANSCENDIO'],
    },
  ];

  pantallas.forEach(({ nombre, componente, espia, argumentosActivos, argumentosTranscendidos }) => {
    describe(nombre, () => {
      let fixture: ComponentFixture<any>;
      const verCenso = (): VerCensoComponent =>
        fixture.debugElement.query(By.directive(VerCensoComponent)).componentInstance;

      beforeEach(() => {
        fixture = TestBed.createComponent(componente);
        fixture.detectChanges();
      });

      it('carga primero los activos y entrega el resumen al censo', () => {
        expect(espia()).toHaveBeenCalledOnceWith(...argumentosActivos);
        expect(verCenso().estado).toBe('ACTIVO');
        expect(verCenso().resumen).toEqual({ activos: 1, transcendieron: 2 });
        expect(verCenso().usuarios).toEqual(listaActivos.usuarios);
      });

      it('al elegir «Transcendieron» vuelve a pedir la lista con ese estado', () => {
        verCenso().seleccionarEstado('TRANSCENDIO');
        fixture.detectChanges();

        expect(espia().calls.mostRecent().args).toEqual(argumentosTranscendidos);
        expect(verCenso().estado).toBe('TRANSCENDIO');
        expect(verCenso().usuarios).toEqual(listaTranscendidos.usuarios);
        expect(fixture.nativeElement.querySelectorAll('.censo-reactivar').length).toBe(2);
      });

      it('al reactivar a un feligrés recarga la pestaña visible y los contadores', () => {
        verCenso().seleccionarEstado('TRANSCENDIO');
        fixture.detectChanges();
        espia().and.returnValue(
          of({ ...listaTranscendidos, usuarios: [], totalUsuarios: 0, resumen: { activos: 2, transcendieron: 1 } }),
        );

        verCenso().censoActualizado.emit();
        fixture.detectChanges();

        expect(espia().calls.mostRecent().args).toEqual(argumentosTranscendidos);
        expect(verCenso().resumen).toEqual({ activos: 2, transcendieron: 1 });
        expect(fixture.nativeElement.querySelector('.censo-vacio').textContent.trim()).toBe(
          'No hay feligreses registrados como transcendidos.',
        );
      });

      it('si falla la carga no deja a la vista la lista de la otra sección', () => {
        espia().and.returnValue(throwError(() => ({ status: 500 })));

        verCenso().seleccionarEstado('TRANSCENDIO');
        fixture.detectChanges();

        expect(fixture.componentInstance.cargando).toBeFalse();
        expect(verCenso().usuarios).toEqual([]);
        expect(fixture.nativeElement.querySelectorAll('.censo-reactivar').length).toBe(0);
      });
    });
  });

  it('el administrador de país consulta su censo por país con el estado elegido', () => {
    (TestBed.inject(UsuarioService) as any).isAdministradorPais = true;
    const fixture = TestBed.createComponent(CensoObreroComponent);
    fixture.detectChanges();

    fixture.componentInstance.cambiarEstado('TRANSCENDIO');

    expect(listarPorPais.calls.allArgs()).toEqual([
      [7, 'ACTIVO'],
      [7, 'TRANSCENDIO'],
    ]);
    expect(listarPorCongregacion).not.toHaveBeenCalled();
  });
});
