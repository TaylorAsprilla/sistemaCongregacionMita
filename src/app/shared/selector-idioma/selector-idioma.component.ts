import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, inject } from '@angular/core';
import { NgbDropdown, NgbDropdownItem, NgbDropdownMenu, NgbDropdownToggle } from '@ng-bootstrap/ng-bootstrap';
import { TranslocoPipe } from '@jsverse/transloco';
import { IdiomaService } from 'src/app/core/services/idioma.service';

/**
 * Selector de idioma de la interfaz. Es el mismo componente en la cabecera (usuarios autenticados)
 * y en las pantallas de acceso (usuarios sin sesión).
 */
@Component({
  selector: 'app-selector-idioma',
  templateUrl: './selector-idioma.component.html',
  styleUrls: ['./selector-idioma.component.scss'],
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [NgbDropdown, NgbDropdownToggle, NgbDropdownMenu, NgbDropdownItem, TranslocoPipe, UpperCasePipe],
})
export class SelectorIdiomaComponent {
  private readonly idiomaService = inject(IdiomaService);

  /** `cabecera`: texto claro sobre la barra superior. `clara`: texto oscuro sobre fondo claro. */
  @Input() variante: 'cabecera' | 'clara' = 'clara';

  readonly idiomas = this.idiomaService.idiomas;
  readonly actual = this.idiomaService.idiomaActual;

  cambiar(codigo: string): void {
    this.idiomaService.cambiarIdioma(codigo);
  }
}
