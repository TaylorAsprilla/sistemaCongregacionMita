export type CodigoIdioma = 'es' | 'en' | 'fr' | 'it';

export interface IdiomaDisponible {
  codigo: CodigoIdioma;
  /** Nombre del idioma en su propia lengua (no se traduce). */
  nombre: string;
}

export const IDIOMA_POR_DEFECTO: CodigoIdioma = 'es';

export const IDIOMAS: readonly IdiomaDisponible[] = [
  { codigo: 'es', nombre: 'Español' },
  { codigo: 'en', nombre: 'English' },
  { codigo: 'fr', nombre: 'Français' },
  { codigo: 'it', nombre: 'Italiano' },
];
// La bandera de cada idioma depende del país del usuario: ver `banderas-idioma.ts`.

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
