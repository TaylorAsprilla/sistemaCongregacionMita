import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from 'environment';
import { BehaviorSubject, of } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';

/**
 * Título de la pestaña: `Página | CMAR LIVE`, con el prefijo `PRUEBAS · ` fuera de producción.
 *
 * El `title` de cada ruta es una clave de traducción (`menu.pagina.*`). Se traduce al navegar y se vuelve
 * a calcular al cambiar de idioma. Las claves son fijas: el título nunca incluye nombres, ids ni tokens.
 */
@Injectable()
export class PageTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly transloco = inject(TranslocoService);
  private readonly clave$ = new BehaviorSubject<string | undefined>(undefined);
  private iniciado = false;

  constructor() {
    super();
    this.clave$
      .pipe(
        switchMap((clave) =>
          // selectTranslate espera a que el idioma esté cargado y vuelve a emitir cuando cambia.
          clave ? this.transloco.selectTranslate<string>(clave).pipe(catchError(() => of(''))) : of(''),
        ),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe((pagina) => {
        if (this.iniciado) {
          this.aplicar(pagina);
        }
      });
  }

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.iniciado = true;
    this.clave$.next(this.buildTitle(snapshot));
  }

  private aplicar(pagina: string): void {
    const prefijo = environment.production ? '' : 'PRUEBAS · ';
    this.title.setTitle(`${prefijo}${pagina ? `${pagina} | ` : ''}CMAR LIVE`);
  }
}
