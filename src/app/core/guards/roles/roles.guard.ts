import { Injectable, inject } from '@angular/core';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot } from '@angular/router';

import { permisosDeSesion, tienePermiso } from 'src/app/core/utils/permisos.utils';
import { RUTAS } from 'src/app/routes/menu-items';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';

@Injectable({
  providedIn: 'root',
})
export class RolesGuard {
  private usuarioService = inject(UsuarioService);
  private router = inject(Router);

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    return this.checkUserLogin(route);
  }

  checkUserLogin(route: ActivatedRouteSnapshot): boolean {
    // Misma regla que PermisosDirective: las sesiones de congregación o QR no tienen `usuario`.
    const permisos = permisosDeSesion(this.usuarioService.usuario, this.usuarioService.multimediaCongregacion);
    const autorizado = tienePermiso(permisos, route.data?.['role'] ?? []);

    if (!autorizado) {
      this.router.navigateByUrl(`${RUTAS.SISTEMA}/${RUTAS.INICIO}`);
    }
    return autorizado;
  }
}
