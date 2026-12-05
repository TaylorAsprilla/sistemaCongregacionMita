import { Injectable, NgZone, inject, signal } from '@angular/core';

/** Rectángulo, en píxeles de la ventana, donde no debe caer nieve. */
export interface ZonaSinNieve {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/**
 * Permite que un elemento (p. ej. el escenario de la transmisión en vivo) quede libre de nieve:
 * la nieve cae en el resto de la página pero se recorta sobre su rectángulo.
 * La posición se recalcula con scroll y cambio de tamaño, agrupada en un solo cuadro de animación.
 */
@Injectable({ providedIn: 'root' })
export class NieveNavidadService {
  private readonly ngZone = inject(NgZone);
  private readonly _zona = signal<ZonaSinNieve | null>(null);
  readonly zona = this._zona.asReadonly();

  private elemento: HTMLElement | null = null;
  private observador: ResizeObserver | null = null;
  private cuadro = 0;

  /** Recorta la nieve sobre `elemento` hasta que se llame a `liberarZona()`. */
  excluirZona(elemento: HTMLElement): void {
    this.liberarZona();
    this.elemento = elemento;
    this.ngZone.runOutsideAngular(() => {
      // `capture` para oír también el scroll de contenedores internos (la página se desplaza dentro de .page-wrapper).
      window.addEventListener('scroll', this.programar, { capture: true, passive: true });
      window.addEventListener('resize', this.programar, { passive: true });
      if (typeof ResizeObserver !== 'undefined') {
        this.observador = new ResizeObserver(this.programar);
        this.observador.observe(elemento);
      }
    });
    this.medir();
  }

  liberarZona(): void {
    window.removeEventListener('scroll', this.programar, true);
    window.removeEventListener('resize', this.programar);
    this.observador?.disconnect();
    this.observador = null;
    cancelAnimationFrame(this.cuadro);
    this.cuadro = 0;
    this.elemento = null;
    this._zona.set(null);
  }

  private programar = (): void => {
    if (this.cuadro) return;
    this.cuadro = requestAnimationFrame(() => {
      this.cuadro = 0;
      this.medir();
    });
  };

  private medir(): void {
    if (!this.elemento) return;
    const r = this.elemento.getBoundingClientRect();
    const x = Math.max(0, r.left);
    const y = Math.max(0, r.top);
    const x2 = Math.min(window.innerWidth, r.right);
    const y2 = Math.min(window.innerHeight, r.bottom);
    const nueva: ZonaSinNieve | null =
      x2 > x && y2 > y ? { x: Math.round(x), y: Math.round(y), ancho: Math.round(x2 - x), alto: Math.round(y2 - y) } : null;
    const actual = this._zona();
    const igual =
      actual === nueva ||
      (!!actual && !!nueva && actual.x === nueva.x && actual.y === nueva.y && actual.ancho === nueva.ancho && actual.alto === nueva.alto);
    // Solo se vuelve a la zona de Angular cuando cambia algo, para no disparar detección de cambios en cada scroll.
    if (!igual) this.ngZone.run(() => this._zona.set(nueva));
  }
}
