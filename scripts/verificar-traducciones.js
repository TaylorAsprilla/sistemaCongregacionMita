// Verifica los archivos de traducción de src/assets/i18n (sin dependencias).
//
//   npm run i18n:verificar   compara los idiomas archivo por archivo y falla (exit 1) si:
//                              - a un idioma le falta o le sobra un archivo o una clave;
//                              - los parámetros {{x}} de una clave difieren entre idiomas;
//                              - el código usa una clave (comun.*, menu.*, auth.*) que no existe;
//                              - la versión anticaché (version-traducciones.ts) está desactualizada.
//                            Avisa (sin fallar) de valores vacíos y de claves que el código no usa.
//   npm run i18n:version     recalcula la versión anticaché a partir del contenido de los archivos.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIR_I18N = join(RAIZ, 'src', 'assets', 'i18n');
const DIR_APP = join(RAIZ, 'src', 'app');
const ARCHIVO_VERSION = join(DIR_APP, 'core', 'i18n', 'version-traducciones.ts');
const IDIOMA_BASE = 'es';
const IDIOMAS = ['es', 'en', 'fr', 'it'];

const errores = [];
const avisos = [];

/** Aplana { a: { b: 'x' } } en { 'a.b': 'x' }. */
function aplanar(objeto, prefijo = '', resultado = {}) {
  for (const [clave, valor] of Object.entries(objeto)) {
    const ruta = prefijo ? `${prefijo}.${clave}` : clave;
    if (valor !== null && typeof valor === 'object' && !Array.isArray(valor)) {
      aplanar(valor, ruta, resultado);
    } else {
      resultado[ruta] = valor;
    }
  }
  return resultado;
}

function parametros(valor) {
  const encontrados = String(valor).match(/\{\{\s*[\w.-]+\s*\}\}/g) ?? [];
  return [...new Set(encontrados.map((p) => p.replace(/[{}\s]/g, '')))].sort();
}

function archivosJson(idioma) {
  const dir = join(DIR_I18N, idioma);
  return existsSync(dir)
    ? readdirSync(dir)
        .filter((nombre) => nombre.endsWith('.json'))
        .sort()
    : [];
}

function leer(idioma, archivo) {
  const ruta = join(DIR_I18N, idioma, archivo);
  try {
    return aplanar(JSON.parse(readFileSync(ruta, 'utf8')));
  } catch (error) {
    errores.push(`${idioma}/${archivo}: JSON no válido (${error.message})`);
    return null;
  }
}

function archivosFuente(dir, lista = []) {
  for (const nombre of readdirSync(dir)) {
    const ruta = join(dir, nombre);
    if (statSync(ruta).isDirectory()) {
      archivosFuente(ruta, lista);
    } else if (/\.(ts|html)$/.test(nombre) && !nombre.endsWith('.spec.ts')) {
      lista.push(ruta);
    }
  }
  return lista;
}

/** Hash corto del contenido de todos los JSON (con saltos de línea normalizados). */
function calcularVersion() {
  const hash = createHash('sha1');
  for (const idioma of IDIOMAS) {
    for (const archivo of archivosJson(idioma)) {
      hash.update(`${idioma}/${archivo}\n`);
      hash.update(readFileSync(join(DIR_I18N, idioma, archivo), 'utf8').replace(/\r\n/g, '\n'));
    }
  }
  return hash.digest('hex').slice(0, 10);
}

// 1. Mismos archivos, claves y parámetros en los cuatro idiomas.
const archivosBase = archivosJson(IDIOMA_BASE);
if (archivosBase.length === 0) {
  errores.push(`No hay archivos de traducción en ${relative(RAIZ, join(DIR_I18N, IDIOMA_BASE))}`);
}

const clavesBase = new Map(); // 'comun.boton.cancelar' -> valor en español
const resumen = [];

for (const archivo of archivosBase) {
  const modulo = archivo.replace(/\.json$/, '');
  const base = leer(IDIOMA_BASE, archivo);
  if (!base) {
    continue;
  }
  Object.entries(base).forEach(([clave, valor]) => clavesBase.set(`${modulo}.${clave}`, valor));
  resumen.push(`${archivo}: ${Object.keys(base).length} claves`);

  for (const idioma of IDIOMAS) {
    const traduccion = idioma === IDIOMA_BASE ? base : existsSync(join(DIR_I18N, idioma, archivo)) ? leer(idioma, archivo) : null;
    if (!traduccion) {
      if (!existsSync(join(DIR_I18N, idioma, archivo))) {
        errores.push(`${idioma}/${archivo}: falta el archivo`);
      }
      continue;
    }

    for (const clave of Object.keys(base)) {
      if (!(clave in traduccion)) {
        errores.push(`${idioma}/${archivo}: falta la clave '${clave}'`);
        continue;
      }
      const esperado = parametros(base[clave]).join(', ');
      const recibido = parametros(traduccion[clave]).join(', ');
      if (esperado !== recibido) {
        errores.push(`${idioma}/${archivo}: parámetros distintos en '${clave}' (es: [${esperado}] / ${idioma}: [${recibido}])`);
      }
    }
    for (const [clave, valor] of Object.entries(traduccion)) {
      if (!(clave in base)) {
        errores.push(`${idioma}/${archivo}: sobra la clave '${clave}'`);
      }
      if (typeof valor !== 'string') {
        errores.push(`${idioma}/${archivo}: el valor de '${clave}' no es un texto`);
      } else if (valor.trim() === '') {
        avisos.push(`${idioma}/${archivo}: valor vacío en '${clave}'`);
      }
    }
  }
}

for (const idioma of IDIOMAS) {
  for (const archivo of archivosJson(idioma)) {
    if (!archivosBase.includes(archivo)) {
      errores.push(`${idioma}/${archivo}: sobra el archivo (no existe en ${IDIOMA_BASE})`);
    }
  }
}

// 2. Las claves que usa el código (incluidos los `title` de rutas y menú) existen.
const modulos = archivosBase.map((archivo) => archivo.replace(/\.json$/, ''));
const usadas = new Set();
if (modulos.length > 0) {
  const patron = new RegExp(`['"\`]((?:${modulos.join('|')})\\.[a-z0-9-]+(?:\\.[a-z0-9-]+)*)['"\`]`, 'g');
  for (const ruta of archivosFuente(DIR_APP)) {
    const texto = readFileSync(ruta, 'utf8');
    for (const [, clave] of texto.matchAll(patron)) {
      usadas.add(clave);
      if (!clavesBase.has(clave)) {
        errores.push(`${relative(RAIZ, ruta)}: usa la clave inexistente '${clave}'`);
      }
    }
  }
  for (const clave of clavesBase.keys()) {
    if (!usadas.has(clave)) {
      avisos.push(`clave sin uso en el código: '${clave}'`);
    }
  }
}

// 3. Versión anticaché.
const version = calcularVersion();
const fuenteVersion = readFileSync(ARCHIVO_VERSION, 'utf8');
const patronVersion = /VERSION_TRADUCCIONES = '[^']*'/;
if (process.argv.includes('--actualizar-version')) {
  writeFileSync(ARCHIVO_VERSION, fuenteVersion.replace(patronVersion, `VERSION_TRADUCCIONES = '${version}'`));
  console.log(`Versión de traducciones: ${version}`);
} else if (!fuenteVersion.includes(`VERSION_TRADUCCIONES = '${version}'`)) {
  errores.push(`La versión de las traducciones está desactualizada (debe ser '${version}'): ejecute "npm run i18n:version"`);
}

console.log(`Idiomas: ${IDIOMAS.join(', ')}`);
resumen.forEach((linea) => console.log(`  ${linea}`));
console.log(`  claves usadas en el código: ${usadas.size} de ${clavesBase.size}`);
avisos.forEach((aviso) => console.warn(`AVISO: ${aviso}`));

if (errores.length > 0) {
  errores.forEach((error) => console.error(`ERROR: ${error}`));
  console.error(`\nTraducciones con ${errores.length} error(es).`);
  process.exit(1);
}
console.log('\nTraducciones verificadas: los cuatro idiomas tienen las mismas claves y parámetros.');
