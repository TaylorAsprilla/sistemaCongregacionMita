import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Translation, TranslocoLoader } from '@jsverse/transloco';
import { Observable, forkJoin } from 'rxjs';
import { finalize, map, shareReplay } from 'rxjs/operators';
import { SKIP_LOADING } from '../interceptors/loading/loading.interceptor';
import { MODULOS_INICIALES } from './idiomas';
import { VERSION_TRADUCCIONES } from './version-traducciones';

/**
 * Carga las traducciones desde `assets/i18n/{idioma}/{modulo}.json`.
 *
 * - Idioma raíz (`es`): carga los módulos iniciales (`comun`, `menu`) y los expone como `comun.*` y `menu.*`.
 * - Scope (`auth/es`): carga `assets/i18n/es/auth.json`; Transloco lo expone como `auth.*`.
 *
 * Las peticiones no muestran el spinner global ni llevan el token de sesión.
 */
@Injectable({ providedIn: 'root' })
export class TranslocoHttpLoader implements TranslocoLoader {
  private readonly http = inject(HttpClient);
  /** Peticiones en curso: Transloco pide dos veces el mismo scope cuando coincide con el idioma de respaldo. */
  private readonly enCurso = new Map<string, Observable<Translation>>();

  getTranslation(ruta: string): Observable<Translation> {
    const partes = ruta.split('/');
    if (partes.length > 1) {
      const idioma = partes.pop();
      return this.cargarArchivo(idioma, partes.join('/'));
    }
    return forkJoin(MODULOS_INICIALES.map((modulo) => this.cargarArchivo(ruta, modulo))).pipe(
      map((archivos) =>
        archivos.reduce<Translation>((todo, archivo, i) => ({ ...todo, [MODULOS_INICIALES[i]]: archivo }), {}),
      ),
    );
  }

  private cargarArchivo(idioma: string, modulo: string): Observable<Translation> {
    const url = `assets/i18n/${idioma}/${modulo}.json?v=${VERSION_TRADUCCIONES}`;
    let peticion = this.enCurso.get(url);
    if (!peticion) {
      peticion = this.http.get<Translation>(url, { context: new HttpContext().set(SKIP_LOADING, true) }).pipe(
        finalize(() => this.enCurso.delete(url)),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
      this.enCurso.set(url, peticion);
    }
    return peticion;
  }
}
