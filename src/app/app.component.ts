import { Component } from '@angular/core';

import { RouterOutlet } from '@angular/router';
import { GlobalLoadingComponent } from './shared/global-loading/global-loading.component';
import { NieveNavidadComponent, esTemporadaNavidena } from './shared/nieve-navidad/nieve-navidad.component';
import { GuirnaldaNavidadComponent } from './shared/guirnalda-navidad/guirnalda-navidad.component';

@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  styleUrls: ['./app.component.scss'],
  standalone: true,
  imports: [RouterOutlet, GlobalLoadingComponent, NieveNavidadComponent, GuirnaldaNavidadComponent],
})
export class AppComponent {
  title = 'sistemacmi';

  constructor() {
    // Habilita los estilos de temporada (p. ej. el acceso) solo del 1 de diciembre al 6 de enero.
    if (esTemporadaNavidena()) document.body.classList.add('tema-navidad');
  }
}
