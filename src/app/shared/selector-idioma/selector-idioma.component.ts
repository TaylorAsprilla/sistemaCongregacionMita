import { UpperCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, Input, computed, inject, signal } from '@angular/core';
import { NgbDropdown, NgbDropdownItem, NgbDropdownMenu, NgbDropdownToggle } from '@ng-bootstrap/ng-bootstrap';
import { TranslocoPipe } from '@jsverse/transloco';
import { environment } from 'environment';
import { banderaDeIdioma, banderaLocalDeIdioma } from 'src/app/core/i18n/banderas-idioma';
import { CodigoIdioma } from 'src/app/core/i18n/idiomas';
import { IdiomaService } from 'src/app/core/services/idioma.service';

/**
 * Selector de idioma de la interfaz. Es el mismo componente en la cabecera (usuarios autenticados)
 * y en las pantallas de acceso (usuarios sin sesión).
 *
 * La bandera de cada idioma depende del país del usuario (`core/i18n/banderas-idioma.ts`). Se pide al
 * mismo origen que las banderas del censo (`environment.banderas_url`); si no carga, se usa el SVG local
 * de la bandera general del idioma y, si tampoco, solo el código del idioma.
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

  /** Imágenes que han fallado al cargar (remotas o locales). */
  private readonly fallidas = signal<ReadonlySet<string>>(new Set());

  /** Imagen de la bandera de cada idioma; `null` si no queda ninguna que mostrar (se pinta el código). */
  readonly banderas = computed(() => {
    const pais = this.idiomaService.pais();
    const fallidas = this.fallidas();
    const resultado = {} as Record<CodigoIdioma, string | null>;
    for (const { codigo } of this.idiomas) {
      const candidatas = [
        `${environment.banderas_url}${banderaDeIdioma(codigo, pais).toLowerCase()}.png`,
        banderaLocalDeIdioma(codigo),
      ];
      resultado[codigo] = candidatas.find((src) => !!src && !fallidas.has(src)) ?? null;
    }
    return resultado;
  });

  /** Una imagen no cargó: se descarta y se pasa a la siguiente (SVG local o código del idioma). */
  alFallarBandera(src: string): void {
    this.fallidas.update((fallidas) => new Set(fallidas).add(src));
  }

  cambiar(codigo: string): void {
    this.idiomaService.cambiarIdioma(codigo);
  }
}
