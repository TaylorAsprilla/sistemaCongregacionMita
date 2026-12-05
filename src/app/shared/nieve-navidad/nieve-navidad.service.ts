import { Injectable, computed, signal } from '@angular/core';

/**
 * Controla si la nieve decorativa se muestra. Los componentes con transmisión en vivo
 * la suprimen mientras estén en pantalla para no distraer ni tapar el video.
 */
@Injectable({ providedIn: 'root' })
export class NieveNavidadService {
  private readonly supresores = signal(0);
  readonly suprimida = computed(() => this.supresores() > 0);

  suprimir(): void {
    this.supresores.update((n) => n + 1);
  }

  restaurar(): void {
    this.supresores.update((n) => Math.max(0, n - 1));
  }
}
