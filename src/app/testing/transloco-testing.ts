import { TranslocoTestingModule, TranslocoTestingOptions } from '@jsverse/transloco';
import authEn from 'src/assets/i18n/en/auth.json';
import comunEn from 'src/assets/i18n/en/comun.json';
import menuEn from 'src/assets/i18n/en/menu.json';
import authEs from 'src/assets/i18n/es/auth.json';
import comunEs from 'src/assets/i18n/es/comun.json';
import menuEs from 'src/assets/i18n/es/menu.json';
import authFr from 'src/assets/i18n/fr/auth.json';
import comunFr from 'src/assets/i18n/fr/comun.json';
import menuFr from 'src/assets/i18n/fr/menu.json';
import authIt from 'src/assets/i18n/it/auth.json';
import comunIt from 'src/assets/i18n/it/comun.json';
import menuIt from 'src/assets/i18n/it/menu.json';

/** Traducciones reales de la aplicación, con la misma forma que produce el loader HTTP. */
export const TRADUCCIONES_PRUEBA = {
  es: { comun: comunEs, menu: menuEs, auth: authEs },
  en: { comun: comunEn, menu: menuEn, auth: authEn },
  fr: { comun: comunFr, menu: menuFr, auth: authFr },
  it: { comun: comunIt, menu: menuIt, auth: authIt },
  // Scope `auth` de las rutas de autenticación.
  'auth/es': authEs,
  'auth/en': authEn,
  'auth/fr': authFr,
  'auth/it': authIt,
};

/**
 * Transloco para pruebas: español activo, los cuatro idiomas precargados de forma síncrona y la misma
 * configuración de respaldo que la aplicación. Uso: `imports: [proveerTranslocoPruebas()]`.
 */
export function proveerTranslocoPruebas(opciones: TranslocoTestingOptions = {}) {
  return TranslocoTestingModule.forRoot({
    langs: TRADUCCIONES_PRUEBA,
    preloadLangs: true,
    ...opciones,
    translocoConfig: {
      availableLangs: ['es', 'en', 'fr', 'it'],
      defaultLang: 'es',
      fallbackLang: 'es',
      reRenderOnLangChange: true,
      ...opciones.translocoConfig,
      missingHandler: { useFallbackTranslation: true, ...opciones.translocoConfig?.missingHandler },
    },
  });
}
