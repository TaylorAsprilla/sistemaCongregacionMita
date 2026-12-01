import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router } from '@angular/router';
import { ROLES, RUTAS } from 'src/app/routes/menu-items';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';

import { RolesGuard } from './roles.guard';

describe('RolesGuard', () => {
  let guard: RolesGuard;
  let router: { navigateByUrl: jasmine.Spy };
  let usuarioService: { usuario: any; multimediaCongregacion: any };

  const ruta = (role?: string[]) => ({ data: role ? { role } : {} }) as unknown as ActivatedRouteSnapshot;

  beforeEach(() => {
    router = { navigateByUrl: jasmine.createSpy('navigateByUrl') };
    usuarioService = { usuario: null, multimediaCongregacion: null };

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: router },
        { provide: UsuarioService, useValue: usuarioService },
      ],
    });
    guard = TestBed.inject(RolesGuard);
  });

  it('should be created', () => {
    expect(guard).toBeTruthy();
  });

  it('permite el acceso cuando el usuario tiene uno de los roles de la ruta', () => {
    usuarioService.usuario = { usuarioPermiso: [{ permiso: ROLES.SUPERVISOR }] };

    expect(guard.canActivate(ruta([ROLES.ADMINISTRADOR, ROLES.SUPERVISOR]), null)).toBeTrue();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('normaliza el permiso del usuario igual que la directiva', () => {
    usuarioService.usuario = { usuarioPermiso: [{ permiso: ' administrador ' }] };

    expect(guard.canActivate(ruta([ROLES.ADMINISTRADOR]), null)).toBeTrue();
  });

  it('redirige al inicio cuando el usuario no tiene el rol', () => {
    usuarioService.usuario = { usuarioPermiso: [{ permiso: ROLES.AYUDANTE }] };

    expect(guard.canActivate(ruta([ROLES.ADMINISTRADOR]), null)).toBeFalse();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith(`${RUTAS.SISTEMA}/${RUTAS.INICIO}`);
  });

  it('redirige sin lanzar en sesiones de congregación o QR (sin usuario)', () => {
    usuarioService.multimediaCongregacion = { id: 7 };

    expect(() => guard.canActivate(ruta([ROLES.ADMINISTRADOR]), null)).not.toThrow();
    expect(router.navigateByUrl).toHaveBeenCalledOnceWith(`${RUTAS.SISTEMA}/${RUTAS.INICIO}`);
  });

  it('las sesiones de congregación o QR conservan el acceso a rutas con rol MULTIMEDIA', () => {
    usuarioService.multimediaCongregacion = { id: 7 };

    expect(guard.canActivate(ruta([ROLES.ADMINISTRADOR, ROLES.MULTIMEDIA]), null)).toBeTrue();
  });

  it('redirige sin lanzar cuando no hay sesión en memoria o la ruta no define roles', () => {
    expect(guard.canActivate(ruta([ROLES.MULTIMEDIA]), null)).toBeFalse();

    usuarioService.usuario = { usuarioPermiso: [{ permiso: ROLES.ADMINISTRADOR }] };
    expect(guard.canActivate(ruta(), null)).toBeFalse();
    expect(router.navigateByUrl).toHaveBeenCalledTimes(2);
  });
});
