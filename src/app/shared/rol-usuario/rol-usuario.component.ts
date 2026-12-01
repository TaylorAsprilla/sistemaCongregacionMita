import { Component, Input, inject } from '@angular/core';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PermisoModel } from 'src/app/core/models/permisos.model';
import { ROLES } from 'src/app/routes/menu-items';

// `rol` es el nombre del permiso en la base de datos (no se traduce); `clave` es la etiqueta visible.
const ROLES_PRIORIZADOS = [
  { rol: ROLES.ADMINISTRADOR, clave: 'comun.rol.administrador' },
  { rol: ROLES.ADMINISTRADOR_PAIS, clave: 'comun.rol.administrador-pais' },
  { rol: ROLES.SUPERVISOR, clave: 'comun.rol.supervisor' },
  { rol: ROLES.SUPERVISOR_LOCAL, clave: 'comun.rol.supervisor-local' },
  { rol: ROLES.OBRERO_PAIS, clave: 'comun.rol.obrero-pais' },
  { rol: ROLES.OBRERO_CIUDAD, clave: 'comun.rol.obrero-ciudad' },
  { rol: ROLES.OBRERO_CAMPO, clave: 'comun.rol.obrero-campo' },
  { rol: ROLES.ASISTENTE_OOTS, clave: 'comun.rol.asistente-oots' },
  { rol: ROLES.APROBADOR_MULTIMEDIA, clave: 'comun.rol.aprobador-multimedia' },
  { rol: ROLES.ADMINISTRADOR_MULTIMEDIA, clave: 'comun.rol.administrador-multimedia' },
  { rol: ROLES.COMITE_RECTOR, clave: 'comun.rol.comite-rector' },
  { rol: ROLES.AYUDANTE, clave: 'comun.rol.ayudante' },
  { rol: ROLES.MULTIMEDIA, clave: 'comun.rol.multimedia' },
  { rol: ROLES.USUARIO, clave: 'comun.rol.usuario' },
  { rol: ROLES.PRUEBA_INFORMES, clave: 'comun.rol.prueba-informes' },
];

const normalizarRol = (rol: string): string =>
  rol.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toUpperCase();

@Component({
  selector: 'app-rol-usuario',
  standalone: true,
  imports: [TranslocoPipe],
  template: `
    @if (claveRolPrincipal; as clave) {
      <span class="rol-usuario" [attr.aria-label]="'comun.rol.principal' | transloco: { rol: (clave | transloco) }">
        <i class="fa fa-id-badge" aria-hidden="true"></i>
        {{ clave | transloco }}
      </span>
    }
  `,
  styles: `
    :host {
      display: block;
    }
    .rol-usuario {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      max-width: 100%;
      margin: 0.15rem 0 0.65rem;
      padding: 0.3rem 0.65rem;
      border: 1px solid #c5d9ed;
      border-radius: 1rem;
      background: #edf4fc;
      color: #245580;
      font-size: 0.75rem;
      font-weight: 400;
      line-height: 1.4;
      text-align: left;
      overflow-wrap: anywhere;
    }
  `,
})
export class RolUsuarioComponent {
  @Input() permisos: readonly Pick<PermisoModel, 'permiso'>[] | null | undefined;

  private readonly transloco = inject(TranslocoService);

  /** Clave de traducción de la etiqueta del rol de mayor prioridad. */
  get claveRolPrincipal(): string | undefined {
    const roles = new Set(this.permisos?.map(({ permiso }) => normalizarRol(permiso)));
    return ROLES_PRIORIZADOS.find(({ rol }) => roles.has(normalizarRol(rol)))?.clave;
  }

  /** Etiqueta visible del rol principal en el idioma activo. */
  get rolPrincipal(): string | undefined {
    const clave = this.claveRolPrincipal;
    return clave ? this.transloco.translate(clave) : undefined;
  }
}
