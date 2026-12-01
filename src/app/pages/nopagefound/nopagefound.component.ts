import { Component } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { RUTAS } from 'src/app/routes/menu-items';

@Component({
  selector: 'app-nopagefound',
  templateUrl: './nopagefound.component.html',
  styleUrls: ['./nopagefound.component.css'],
  standalone: true,
  imports: [TranslocoPipe],
})
export class NopagefoundComponent {
  fecha = new Date();

  year = new Date().getFullYear();

  get Rutas() {
    return RUTAS;
  }
}
