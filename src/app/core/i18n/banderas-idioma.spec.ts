import {
  BANDERAS_LOCALES,
  BANDERA_GENERAL,
  PAISES_CON_BANDERA_PROPIA,
  banderaDeIdioma,
  banderaLocalDeIdioma,
  paisDeNavegador,
} from './banderas-idioma';
import { CODIGOS_IDIOMA, CodigoIdioma } from './idiomas';

describe('banderas de idioma', () => {
  const idiomas: CodigoIdioma[] = ['es', 'en', 'fr', 'it'];

  describe('tabla país del usuario → bandera de cada idioma', () => {
    // [país del usuario, Español, English, Français, Italiano]
    const tabla: [string | null, string, string, string, string][] = [
      ['CO', 'CO', 'US', 'FR', 'IT'],
      ['DO', 'DO', 'US', 'FR', 'IT'],
      ['MX', 'MX', 'US', 'FR', 'IT'],
      ['PA', 'PA', 'US', 'FR', 'IT'],
      ['CR', 'CR', 'US', 'FR', 'IT'],
      ['SV', 'SV', 'US', 'FR', 'IT'],
      ['VE', 'VE', 'US', 'FR', 'IT'],
      ['EC', 'EC', 'US', 'FR', 'IT'],
      ['CL', 'CL', 'US', 'FR', 'IT'],
      ['PR', 'PR', 'US', 'FR', 'IT'],
      ['ES', 'ES', 'US', 'FR', 'IT'],
      ['US', 'ES', 'US', 'FR', 'IT'],
      ['CA', 'ES', 'CA', 'CA', 'IT'],
      ['IT', 'ES', 'US', 'FR', 'IT'],
      // No reconocido o sin país.
      ['DE', 'ES', 'US', 'FR', 'IT'],
      ['GB', 'ES', 'US', 'FR', 'IT'],
      ['', 'ES', 'US', 'FR', 'IT'],
      [null, 'ES', 'US', 'FR', 'IT'],
    ];

    tabla.forEach(([pais, ...esperadas]) => {
      it(`${pais || 'sin país'} → ${esperadas.join(', ')}`, () => {
        expect(idiomas.map((idioma) => banderaDeIdioma(idioma, pais))).toEqual(esperadas);
      });
    });

    it('sin país definido (undefined) usa las banderas generales', () => {
      expect(idiomas.map((idioma) => banderaDeIdioma(idioma, undefined))).toEqual(['ES', 'US', 'FR', 'IT']);
    });

    it('acepta el código del país en minúsculas', () => {
      expect(banderaDeIdioma('es', 'co')).toBe('CO');
      expect(banderaDeIdioma('fr', ' ca ')).toBe('CA');
    });
  });

  describe('ejemplos del dueño', () => {
    it('en Colombia el español lleva la bandera de Colombia', () => {
      expect(banderaDeIdioma('es', 'CO')).toBe('CO');
    });

    it('en Estados Unidos el inglés lleva la de Estados Unidos y el español la de España', () => {
      expect(banderaDeIdioma('en', 'US')).toBe('US');
      expect(banderaDeIdioma('es', 'US')).toBe('ES');
    });
  });

  describe('datos', () => {
    it('cada idioma disponible tiene bandera general, lista de países y SVG local de respaldo', () => {
      CODIGOS_IDIOMA.forEach((idioma) => {
        expect(BANDERA_GENERAL[idioma]).toMatch(/^[A-Z]{2}$/);
        expect(PAISES_CON_BANDERA_PROPIA[idioma].every((pais) => /^[A-Z]{2}$/.test(pais))).toBeTrue();
        expect(banderaLocalDeIdioma(idioma)).toBe(`assets/i18n/banderas/${BANDERA_GENERAL[idioma].toLowerCase()}.svg`);
      });
      expect(Object.keys(BANDERAS_LOCALES).sort()).toEqual(['ES', 'FR', 'IT', 'US']);
    });
  });

  describe('país a partir de los idiomas del navegador', () => {
    const casos: [string[] | null | undefined, string | null][] = [
      [['es-CO'], 'CO'],
      [['en-US'], 'US'],
      [['fr-CA'], 'CA'],
      [['es', 'en-US'], 'US'],
      [['es-419', 'es-MX'], 'MX'],
      [['zh-Hant-TW'], 'TW'],
      [['pt_BR'], 'BR'],
      [['es-pr'], 'PR'],
      [['es', 'en'], null],
      [[], null],
      [null, null],
      [undefined, null],
    ];

    casos.forEach(([lenguajes, esperado]) => {
      it(`[${(lenguajes ?? []).join(', ')}] → ${esperado ?? 'desconocido'}`, () => {
        expect(paisDeNavegador(lenguajes)).toBe(esperado);
      });
    });
  });
});
