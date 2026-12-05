import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { esTemporadaNavidena } from '../nieve-navidad/nieve-navidad.component';

/**
 * Guirnalda de pino con luces cálidas en el borde superior de la ventana. Solo en temporada
 * navideña, sin interceptar clics y con las luces fijas si el sistema pide "reducir movimiento".
 * El dibujo vive en el SCSS (SVG repetible) para que no pese en el DOM ni en JavaScript.
 */
@Component({
  selector: 'app-guirnalda-navidad',
  standalone: true,
  templateUrl: './guirnalda-navidad.component.html',
  styleUrls: ['./guirnalda-navidad.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuirnaldaNavidadComponent {
  readonly activa = esTemporadaNavidena();
  /** Si es true, cuelga del borde inferior de su contenedor (el header) en vez de fijarse arriba. */
  readonly anclada = input(false);
}
