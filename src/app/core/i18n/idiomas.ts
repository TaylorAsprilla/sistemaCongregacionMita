export type CodigoIdioma = 'es' | 'en' | 'fr' | 'it';

export interface IdiomaDisponible {
  codigo: CodigoIdioma;
  /** Nombre del idioma en su propia lengua (no se traduce). */
  nombre: string;
  /** Ruta del SVG local de la bandera. */
  bandera: string;
}

export const IDIOMA_POR_DEFECTO: CodigoIdioma = 'es';

export const IDIOMAS: readonly IdiomaDisponible[] = [
  { codigo: 'es', nombre: 'Español', bandera: 'assets/i18n/banderas/es.svg' },
  { codigo: 'en', nombre: 'English', bandera: 'assets/i18n/banderas/gb.svg' },
  { codigo: 'fr', nombre: 'Français', bandera: 'assets/i18n/banderas/fr.svg' },
  { codigo: 'it', nombre: 'Italiano', bandera: 'assets/i18n/banderas/it.svg' },
];

export const CODIGOS_IDIOMA: readonly CodigoIdioma[] = IDIOMAS.map(({ codigo }) => codigo);

/** Archivos de traducción que se cargan al inicio para cada idioma. */
export const MODULOS_INICIALES = ['comun', 'menu'] as const;

/** Devuelve el idioma soportado que corresponde a una etiqueta (`fr-CA` → `fr`) o `null` si no hay ninguno. */
export function normalizarIdioma(valor: unknown): CodigoIdioma | null {
  if (typeof valor !== 'string') {
    return null;
  }
  const primario = valor.trim().toLowerCase().split(/[-_]/)[0];
  return CODIGOS_IDIOMA.find((codigo) => codigo === primario) ?? null;
}
