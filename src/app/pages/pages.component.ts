import {
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
  inject,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { RUTAS } from '../routes/menu-items';
import { MultimediaCongregacionModel } from '../core/models/acceso-multimedia.model';
import { UsuarioService } from '../services/usuario/usuario.service';
import { SpinnerComponent } from '../components/spinner/spinner.component';
import { NgClass } from '@angular/common';
import { HeaderComponent } from '../shared/header/header.component';
import { SidebarComponent } from '../shared/sidebar/sidebar.component';
import { BredcrumbsComponent } from '../shared/bredcrumbs/bredcrumbs.component';
import { FooterComponent } from '../shared/footer/footer.component';
import { FotoPerfilDialogoComponent } from '../shared/foto-perfil-dialogo/foto-perfil-dialogo.component';
import { FotoPerfilAvisoService } from '../core/services/foto-perfil-aviso.service';

/** Por debajo de este ancho (tablet y celular) el menú lateral arranca colapsado. */
export const ANCHO_MENU_COLAPSADO = 1170;
/** Por debajo de este ancho el menú abierto se superpone al contenido como panel deslizable. */
export const ANCHO_MENU_SUPERPUESTO = 1024;
/** Espera tras el último `resize` antes de recalcular el diseño. */
const ESPERA_REDIMENSION_MS = 150;
/** Elementos que pueden recibir el foco dentro del menú lateral. */
const ENFOCABLES = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

@Component({
  selector: 'app-pages',
  templateUrl: './pages.component.html',
  styleUrls: ['./pages.component.scss'],
  standalone: true,
  imports: [
    SpinnerComponent,
    NgClass,
    HeaderComponent,
    SidebarComponent,
    BredcrumbsComponent,
    RouterOutlet,
    FooterComponent,
    FotoPerfilDialogoComponent,
  ],
})
export class PagesComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  private usuarioService = inject(UsuarioService);
  private avisoFoto = inject(FotoPerfilAvisoService);
  private destroyRef = inject(DestroyRef);

  @ViewChild(HeaderComponent) private cabecera?: HeaderComponent;
  @ViewChild('menuLateral') private menuLateral?: ElementRef<HTMLElement>;

  /** Solo los usuarios con cuenta propia administran su fotografía (no QR ni multimedia). */
  get esUsuario(): boolean {
    return !!this.usuarioService.usuario && !this.usuarioService.isQRLogin;
  }

  color = 'blue';
  showSettings = false;
  showMinisidebar = false;
  showDarktheme = false;
  showRtl = false;

  multimediaCongregacion: MultimediaCongregacionModel | undefined = undefined;

  public innerWidth: any;

  /** Último rango aplicado (`true` = por debajo de `ANCHO_MENU_COLAPSADO`). */
  private rangoColapsado: boolean | undefined;
  private temporizadorRedimension: ReturnType<typeof setTimeout> | undefined;

  /** En celular y tablet el menú abierto flota sobre el contenido, con fondo oscuro. */
  get menuSuperpuestoAbierto(): boolean {
    return !this.showMinisidebar && this.esPantallaSuperpuesta();
  }

  ngOnInit(): void {
    if (this.router.url === '/') {
      this.router.navigate([RUTAS.INICIO]);
    }
    this.handleLayout();

    this.multimediaCongregacion = this.usuarioService.multimediaCongregacion;

    if (this.multimediaCongregacion) {
      this.showMinisidebar = !this.showMinisidebar;
    }

    if (this.usuarioService.isQRLogin) {
      this.showMinisidebar = !this.showMinisidebar;
    }

    // En celular y tablet el panel nunca arranca abierto encima del contenido.
    if (this.esPantallaSuperpuesta()) {
      this.showMinisidebar = true;
    }

    // Al elegir una opción del menú en celular o tablet, el panel se cierra.
    this.router.events
      .pipe(
        filter((evento) => evento instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        if (this.menuSuperpuestoAbierto) {
          this.showMinisidebar = true;
        }
      });

    // Invitación de bienvenida (una sola vez); se espera un momento para no chocar con otros avisos al ingresar.
    if (this.esUsuario) {
      setTimeout(() => this.avisoFoto.mostrarSiCorresponde(), 2000);
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.temporizadorRedimension);
  }

  /** Recalcula el diseño cuando el ancho deja de cambiar (evita trabajo en cada evento). */
  @HostListener('window:resize')
  onResize(): void {
    clearTimeout(this.temporizadorRedimension);
    this.temporizadorRedimension = setTimeout(() => this.handleLayout(), ESPERA_REDIMENSION_MS);
  }

  /** Escape cierra el panel superpuesto y devuelve el foco al botón que lo abrió. */
  @HostListener('document:keydown.escape')
  alPulsarEscape(): void {
    if (this.menuSuperpuestoAbierto) {
      this.cerrarMenuLateral();
    }
  }

  toggleSidebar() {
    this.showMinisidebar = !this.showMinisidebar;

    if (this.menuSuperpuestoAbierto) {
      // Se espera a que el panel sea visible para mover el foco a la primera opción del menú.
      setTimeout(() => this.enfocarMenuLateral());
    }
  }

  private enfocarMenuLateral(): void {
    const panel = this.menuLateral?.nativeElement;
    const destino =
      panel?.querySelector<HTMLElement>('#sidebarnav')?.querySelector<HTMLElement>(ENFOCABLES) ??
      panel?.querySelector<HTMLElement>(ENFOCABLES);
    destino?.focus();
  }

  /** Cierra el panel superpuesto (fondo, Escape) y devuelve el foco al botón de la cabecera. */
  cerrarMenuLateral(): void {
    this.showMinisidebar = true;
    this.cabecera?.enfocarBotonMenuLateral();
  }

  /**
   * Colapsa el menú por debajo de `ANCHO_MENU_COLAPSADO`. Solo actúa al cruzar ese umbral: los `resize`
   * dentro del mismo rango (barra de direcciones o teclado del celular) respetan lo que eligió el usuario.
   */
  handleLayout() {
    this.innerWidth = window.innerWidth;
    const colapsado = this.innerWidth < ANCHO_MENU_COLAPSADO;
    if (colapsado === this.rangoColapsado) {
      return;
    }
    this.rangoColapsado = colapsado;
    this.showMinisidebar = colapsado;
  }

  private esPantallaSuperpuesta(): boolean {
    return window.innerWidth < ANCHO_MENU_SUPERPUESTO;
  }
}
