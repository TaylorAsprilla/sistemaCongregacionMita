import { NgbModal, NgbDropdown, NgbDropdownToggle, NgbDropdownMenu } from '@ng-bootstrap/ng-bootstrap';
import { Component, ElementRef, EventEmitter, Input, OnInit, Output, ViewChild, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { UsuarioModel } from 'src/app/core/models/usuario.model';
import { ROLES, RUTAS } from 'src/app/routes/menu-items';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { MultimediaCongregacionModel } from 'src/app/core/models/acceso-multimedia.model';
import { GENERO } from 'src/app/core/enums/genero.enum';
import { FormsModule } from '@angular/forms';
import { configuracion } from 'src/environments/config/configuration';
import { PermisosDirective } from 'src/app/directive/permisos/permisos.directive';
import { RolUsuarioComponent } from '../rol-usuario/rol-usuario.component';
import { NumeroMitaPipe } from 'src/app/pipes/numeroMita/numero-mita.pipe';
import { AvatarUsuarioComponent } from '../avatar-usuario/avatar-usuario.component';
import { FotoPerfilDialogoService } from 'src/app/core/services/foto-perfil-dialogo.service';
import { NotificacionesCampanaComponent } from '../notificaciones-campana/notificaciones-campana.component';
import { SelectorIdiomaComponent } from '../selector-idioma/selector-idioma.component';
import { TranslocoPipe } from '@jsverse/transloco';
import { GuirnaldaNavidadComponent } from '../guirnalda-navidad/guirnalda-navidad.component';

declare var $: any;

@Component({
  selector: 'app-header',
  templateUrl: './header.component.html',
  styleUrls: ['./header.component.scss'],
  standalone: true,
  imports: [
    FormsModule,
    NgbDropdown,
    NgbDropdownToggle,
    NgbDropdownMenu,
    RouterLink,
    PermisosDirective,
    RolUsuarioComponent,
    NumeroMitaPipe,
    AvatarUsuarioComponent,
    NotificacionesCampanaComponent,
    SelectorIdiomaComponent,
    GuirnaldaNavidadComponent,
    TranslocoPipe,
  ],
})
export class HeaderComponent implements OnInit {
  private usuarioService = inject(UsuarioService);
  private router = inject(Router);
  private modalService = inject(NgbModal);
  private fotoDialogo = inject(FotoPerfilDialogoService);

  @Output() toggleSidebar = new EventEmitter<void>();
  /** Estado del menú lateral, para `aria-expanded` del botón que lo abre. */
  @Input() menuLateralAbierto = false;

  @ViewChild('botonMenuLateral') private botonMenuLateral?: ElementRef<HTMLButtonElement>;

  usuario: UsuarioModel | undefined;
  multimediaCongregacion: MultimediaCongregacionModel | undefined;

  primerNombre: string = '';
  segundoNombre: string = '';
  primerApellido: string = '';
  segundoApellido: string = '';
  nombre: string = '';
  email: string | undefined = '';
  numeroCelular: string = '';

  isQrLogin: boolean = false;

  fotoPerfil: string = '';

  get Rutas() {
    return RUTAS;
  }

  get Roles() {
    return ROLES;
  }

  ngOnInit(): void {
    this.usuario = this.usuarioService.usuario;
    this.multimediaCongregacion = this.usuarioService.multimediaCongregacion;
    this.isQrLogin = this.usuarioService.isQRLogin;

    if (this.usuario) {
      const { primerNombre, segundoNombre, primerApellido, segundoApellido, email, numeroCelular, genero } =
        this.usuario;

      this.nombre = `${primerNombre} ${segundoNombre} ${primerApellido} ${segundoApellido}`;
      this.email = email;
      this.numeroCelular = numeroCelular;

      this.fotoPerfil =
        genero?.genero === GENERO.MASCULINO ? configuracion.avatarMasculino : configuracion.avatarFemenino;
    } else if (this.usuarioService.nombreQR) {
      this.nombre = this.usuarioService.nombreQR;
      this.fotoPerfil = configuracion.logoMultimedia;
    } else if (this.multimediaCongregacion) {
      const { congregacion, email } = this.multimediaCongregacion;

      this.fotoPerfil = configuracion.logoMultimedia;
      this.nombre = congregacion;
      this.email = email;
    }
  }

  /** Devuelve el foco al botón del menú lateral (al cerrarlo con Escape o tocando fuera). */
  enfocarBotonMenuLateral(): void {
    this.botonMenuLateral?.nativeElement.focus();
  }

  /** Abre el selector de fotografía sin salir de la página actual. */
  cambiarFoto(): void {
    this.fotoDialogo.abrirSelector();
  }

  logout() {
    this.usuarioService.logout();
  }

  redirigirAInicio() {
    this.router.navigateByUrl(`${RUTAS.SISTEMA}/${RUTAS.INICIO}`);
  }
}
