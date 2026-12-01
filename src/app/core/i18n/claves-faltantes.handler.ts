import { Injectable } from '@angular/core';
import { TranslocoMissingHandler } from '@jsverse/transloco';
import { environment } from 'environment';

/**
 * Se invoca cuando una clave no existe ni en el idioma activo ni en el de respaldo (español).
 * Devuelve la clave y la registra en consola solo fuera de producción.
 */
@Injectable()
export class ClavesFaltantesHandler implements TranslocoMissingHandler {
  private readonly avisadas = new Set<string>();

  handle(clave: string): string {
    if (!environment.production && !this.avisadas.has(clave)) {
      this.avisadas.add(clave);
      console.warn(`[i18n] Falta la traducción de la clave '${clave}'`);
    }
    return clave;
  }
}
