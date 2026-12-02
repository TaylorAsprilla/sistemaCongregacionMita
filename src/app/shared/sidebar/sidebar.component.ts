import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { UsuarioModel } from 'src/app/core/models/usuario.model';
import { ROUTES, ROLES, RUTAS } from 'src/app/routes/menu-items';
import { NgbModal } from '@ng-bootstrap/ng-bootstrap';
import { MultimediaCongregacionModel } from 'src/app/core/models/acceso-multimedia.model';
import { GENERO } from 'src/app/core/enums/genero.enum';
import { configuracion } from 'src/environments/config/configuration';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { NgClass } from '@angular/common';
import { NumeroMitaPipe } from 'src/app/pipes/numeroMita/numero-mita.pipe';
import { PermisosDirective } from '../../directive/permisos/permisos.directive';
import { NgScrollbarModule } from 'ngx-scrollbar';
import { InformeService } from 'src/app/services/informe/informe.service';
import { obtenerFechasPeriodoInforme } from 'src/app/core/utils/periodo-informe';
import { RouteInfo } from 'src/app/core/interfaces/route-info.interfase';
import { RolUsuarioComponent } from '../rol-usuario/rol-usuario.component';
import { AvatarUsuarioComponent } from '../avatar-usuario/avatar-usuario.component';
import { FotoPerfilDialogoService } from 'src/app/core/services/foto-perfil-dialogo.service';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
declare var $: any;

@Component({
  selector: 'app-sidebar',
  templateUrl: './sidebar.component.html',
  styleUrls: ['./sidebar.component.scss'],
  standalone: true,
  imports: [
    RouterLink,
    PermisosDirective,
    NgClass,
    RouterLinkActive,
    NgScrollbarModule,
    RolUsuarioComponent,
    NumeroMitaPipe,
    AvatarUsuarioComponent,
    TranslocoPipe,
  ],
})
export class SidebarComponent implements OnInit {
  private destroyRef = inject(DestroyRef);
  private usuarioService = inject(UsuarioService);
  private informeService = inject(InformeService);
  private modalService = inject(NgbModal);
  private fotoDialogo = inject(FotoPerfilDialogoService);
  private transloco = inject(TranslocoService);

  /** Abre el selector de fotografía sin navegar al perfil. */
  cambiarFoto(): void {
    this.fotoDialogo.abrirSelector();
  }

  menuItems: any[] = [];
  usuario: UsuarioModel | undefined;
  multimediaCongregacion: MultimediaCongregacionModel | undefined;

  primerNombre: string | undefined = '';
  segundoNombre: string | undefined = '';
  primerApellido: string | undefined = '';
  segundoApellido: string | undefined = '';
  email: string | undefined = '';
  numeroCelular: string = '';
  nombre: string = '';

  fotoPerfil: string = '';

  /** Identificador estable (`id`) del menú y del submenú abiertos; el `title` es solo la clave de traducción. */
  showMenu = '';
  showSubMenu = '';
  sidebarnavItems: RouteInfo[] = [];

  get Rutas() {
    return RUTAS;
  }

  get tieneInformeActivo(): boolean {
    return this.informeService.tieneInformeActivo;
  }

  contarSubmenuVisible(submenu: RouteInfo[] = []): number {
    return submenu.filter((item) => !item.requiresActiveReport || this.tieneInformeActivo).length;
  }

  // this is for the open close
  addExpandClass(element: any) {
    if (element === this.showMenu) {
      this.showMenu = '0';
    } else {
      this.showMenu = element;
    }
  }

  addActiveClass(element: any) {
    if (element === this.showSubMenu) {
      this.showSubMenu = '0';
    } else {
      this.showSubMenu = element;
    }
  }

  /**
   * Opciones que solo despliegan un submenú (sin ruta, por tanto sin `href`): Enter y Espacio equivalen
   * a un clic para que también se puedan usar con el teclado.
   */
  activarConTeclado(evento: Event, id: string, submenu = false): void {
    evento.preventDefault();
    if (submenu) {
      this.addActiveClass(id);
    } else {
      this.addExpandClass(id);
    }
  }

  // End open close
  ngOnInit() {
    this.ordenarMenu();
    // El submenú se ordena por el texto visible: se reordena cuando cambian el idioma o sus traducciones.
    this.transloco
      .selectTranslation()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.ordenarMenu());

    this.usuario = this.usuarioService.usuario;
    this.multimediaCongregacion = this.usuarioService.multimediaCongregacion;

    if (this.usuario) {
      this.cargarInformeActivoParaMenu();

      const { primerNombre, segundoNombre, primerApellido, segundoApellido, email, numeroCelular, genero } =
        this.usuario;

      this.primerNombre = primerNombre;
      this.segundoNombre = segundoNombre;
      this.primerApellido = primerApellido;
      this.segundoApellido = segundoApellido;

      this.nombre = `${primerNombre} ${segundoNombre} ${primerApellido} ${segundoApellido}`;
      this.email = email;
      this.numeroCelular = numeroCelular;

      this.fotoPerfil =
        genero?.genero === GENERO.MASCULINO ? configuracion.avatarMasculino : configuracion.avatarFemenino;
    } else if (this.usuarioService.nombreQR) {
      this.fotoPerfil = configuracion.logoMultimedia;
      this.nombre = this.usuarioService.nombreQR;
    } else if (this.multimediaCongregacion) {
      const { congregacion, email } = this.multimediaCongregacion;

      this.fotoPerfil = configuracion.logoMultimedia;

      this.nombre = congregacion;
      this.email = email;
    }
  }

  /** Copia el menú con cada submenú ordenado alfabéticamente por su título traducido. */
  private ordenarMenu(): void {
    const titulo = (item: RouteInfo) => String(this.transloco.translate(item.title)).toUpperCase();

    this.sidebarnavItems = ROUTES.map((item) =>
      item.submenu.length > 0
        ? { ...item, submenu: [...item.submenu].sort((a, b) => (titulo(a) > titulo(b) ? 1 : -1)) }
        : item,
    );
  }

  private cargarInformeActivoParaMenu(): void {
    const rolesConInforme = [
      ROLES.ADMINISTRADOR,
      ROLES.PRUEBA_INFORMES,
      ROLES.OBRERO_PAIS,
      ROLES.OBRERO_CIUDAD,
      ROLES.OBRERO_CAMPO,
    ];
    const tieneAccesoAInformes = this.usuario?.usuarioPermiso?.some(({ permiso }) =>
      rolesConInforme.some((rol) => rol === permiso),
    );

    if (!tieneAccesoAInformes) {
      return;
    }

    const { min, max } = obtenerFechasPeriodoInforme();
    this.informeService
      .cargarResumenInforme(this.usuarioService.usuarioId, min, max)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        error: (error) => console.error('Error al verificar el informe activo para el menú:', error),
      });
  }

  logout() {
    this.usuarioService.logout();
  }
}
