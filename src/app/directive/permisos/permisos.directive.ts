import { Directive, Input, OnInit, TemplateRef, ViewContainerRef, inject } from '@angular/core';
import { MultimediaCongregacionModel } from 'src/app/core/models/acceso-multimedia.model';
import { UsuarioModel } from 'src/app/core/models/usuario.model';
import { permisosDeSesion, tienePermiso } from 'src/app/core/utils/permisos.utils';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';

@Directive({
  selector: '[appPermisos]',
  standalone: true,
})
export class PermisosDirective implements OnInit {
  private templateRef = inject<TemplateRef<any>>(TemplateRef);
  private viewContainer = inject(ViewContainerRef);
  private usuarioServices = inject(UsuarioService);

  private permisos = [];
  private usuario: UsuarioModel;
  private multimediaCongregacion: MultimediaCongregacionModel;

  ngOnInit(): void {
    this.usuario = this.usuarioServices.usuario;
    this.multimediaCongregacion = this.usuarioServices.multimediaCongregacion;

    this.actualizarVista();
  }

  @Input()
  set appPermisos(val: Array<string>) {
    this.permisos = val;

    this.actualizarVista();
  }

  private actualizarVista(): void {
    const tienePermiso = this.validarPermisos();

    this.viewContainer.clear();
    if (tienePermiso) {
      this.viewContainer.createEmbeddedView(this.templateRef);
    }
  }

  private validarPermisos(): boolean {
    // Regla compartida con RolesGuard (ver core/utils/permisos.utils.ts).
    return tienePermiso(permisosDeSesion(this.usuario, this.multimediaCongregacion), this.permisos);
  }
}
