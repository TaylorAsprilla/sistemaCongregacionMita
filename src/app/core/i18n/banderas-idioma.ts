import { CodigoIdioma } from './idiomas';

/**
 * Bandera que acompaña a cada idioma en el selector.
 *
 * Regla: si el idioma se habla en el país del usuario, se muestra la bandera de ese país; si no, la
 * bandera general del idioma. Toda la tabla está en estos datos: añadir un país es añadir su código ISO
 * al idioma que corresponda en `PAISES_CON_BANDERA_PROPIA`.
 */

/** Bandera general de cada idioma (código ISO 3166-1 alfa-2 en mayúsculas). */
export const BANDERA_GENERAL: Readonly<Record<CodigoIdioma, string>> = {
  es: 'ES',
  en: 'US',
  fr: 'FR',
  it: 'IT',
};

/** Por idioma, países en los que ese idioma se muestra con la bandera del propio país. */
export const PAISES_CON_BANDERA_PROPIA: Readonly<Record<CodigoIdioma, readonly string[]>> = {
  es: ['CO', 'DO', 'MX', 'PA', 'CR', 'SV', 'VE', 'EC', 'CL', 'PR', 'ES'],
  en: ['US', 'CA'],
  fr: ['FR', 'CA'],
  it: ['IT'],
};

/**
 * SVG locales de respaldo, por código ISO. Solo existen para las banderas generales; se usan cuando la
 * imagen remota no carga.
 */
export const BANDERAS_LOCALES: Readonly<Record<string, string>> = {
  ES: 'assets/i18n/banderas/es.svg',
  US: 'assets/i18n/banderas/us.svg',
  FR: 'assets/i18n/banderas/fr.svg',
  IT: 'assets/i18n/banderas/it.svg',
};

/** Código ISO de la bandera de un idioma para un usuario del país indicado (`null`: país desconocido). */
export function banderaDeIdioma(idioma: CodigoIdioma, paisIso: string | null | undefined): string {
  const pais = (paisIso ?? '').trim().toUpperCase();
  return PAISES_CON_BANDERA_PROPIA[idioma]?.includes(pais) ? pais : BANDERA_GENERAL[idioma];
}

/** SVG local de respaldo de un idioma (el de su bandera general), o `null` si no existe. */
export function banderaLocalDeIdioma(idioma: CodigoIdioma): string | null {
  return BANDERAS_LOCALES[BANDERA_GENERAL[idioma]] ?? null;
}

/**
 * País (ISO en mayúsculas) de la primera etiqueta de idioma del navegador que traiga una región de dos
 * letras: `es-CO` → `CO`, `fr-CA` → `CA`, `zh-Hant-TW` → `TW`. Las etiquetas sin región (`es`) o con
 * región numérica (`es-419`) se saltan. Devuelve `null` si ninguna la trae.
 */
export function paisDeNavegador(lenguajes: readonly string[] | null | undefined): string | null {
  for (const lenguaje of lenguajes ?? []) {
    if (typeof lenguaje !== 'string') {
      continue;
    }
    const region = lenguaje
      .trim()
      .split(/[-_]/)
      .slice(1)
      .find((subetiqueta) => /^[a-z]{2}$/i.test(subetiqueta));
    if (region) {
      return region.toUpperCase();
    }
  }
  return null;
}
