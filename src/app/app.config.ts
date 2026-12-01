import { HashLocationStrategy, LocationStrategy, registerLocaleData } from '@angular/common';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, LOCALE_ID, inject, provideAppInitializer } from '@angular/core';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideRouter, TitleStrategy } from '@angular/router';
import { provideTransloco, provideTranslocoMissingHandler } from '@jsverse/transloco';
import { environment } from 'environment';
import { PageTitleStrategy } from './core/services/page-title.strategy';
import localeEs from '@angular/common/locales/es';
import { routes } from './app.routes';
import { ClavesFaltantesHandler } from './core/i18n/claves-faltantes.handler';
import { CODIGOS_IDIOMA, IDIOMA_POR_DEFECTO } from './core/i18n/idiomas';
import { TranslocoHttpLoader } from './core/i18n/transloco-http.loader';
import { loadingInterceptor } from './core/interceptors/loading/loading.interceptor';
import { sessionInterceptor } from './core/interceptors/session/session.interceptor';
import { IdiomaService } from './core/services/idioma.service';

registerLocaleData(localeEs, 'es');

export const appConfig: ApplicationConfig = {
  providers: [
    {
      provide: LocationStrategy,
      useClass: HashLocationStrategy,
    },
    { provide: LOCALE_ID, useValue: 'es' },

    // ORDEN IMPORTANTE: sessionInterceptor debe ir ANTES de loadingInterceptor
    // para que los errores de sesión se manejen antes de ocultar el loading
    provideHttpClient(withFetch(), withInterceptors([sessionInterceptor, loadingInterceptor])),

    // Idiomas de la interfaz: español por defecto y como respaldo de las claves que falten.
    provideTransloco({
      config: {
        availableLangs: [...CODIGOS_IDIOMA],
        defaultLang: IDIOMA_POR_DEFECTO,
        fallbackLang: IDIOMA_POR_DEFECTO,
        reRenderOnLangChange: true,
        prodMode: environment.production,
        missingHandler: {
          useFallbackTranslation: true,
          logMissingKey: !environment.production,
        },
      },
      loader: TranslocoHttpLoader,
    }),
    provideTranslocoMissingHandler(ClavesFaltantesHandler),
    // Resuelve el idioma inicial y carga `comun` y `menu` antes de pintar la primera pantalla.
    provideAppInitializer(() => inject(IdiomaService).inicializar()),

    provideRouter(routes),
    { provide: TitleStrategy, useClass: PageTitleStrategy },
    provideAnimations(),
  ],
};
