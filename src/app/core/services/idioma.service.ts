import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpContext } from '@angular/common/http';
import { Injectable, Injector, computed, inject, signal } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from 'environment';
import { Observable, of } from 'rxjs';
import { catchError, map, take } from 'rxjs/operators';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { obtenerCodigoIsoPais } from '../utils/banderas-paises.utils';
import { paisDeNavegador } from '../i18n/banderas-idioma';
import { CodigoIdioma, IDIOMAS, IDIOMA_POR_DEFECTO, IdiomaDisponible, normalizarIdioma } from '../i18n/idiomas';
import { SKIP_LOADING } from '../interceptors/loading/loading.interceptor';

/** Clave de `localStorage` con la selección manual del idioma. Sobrevive al cierre de sesión. */
export const CLAVE_IDIOMA = 'idioma';

/**
 * Idioma de la interfaz.
 *
 * Prioridad: selección manual (`localStorage`) > idioma del perfil (backend) > idioma del navegador > español.
 * Solo la selección manual se guarda en `localStorage`; el idioma del perfil se aplica en cada inicio o
 * renovación de sesión sin persistirlo, para no arrastrarlo a otra cuenta que use el mismo navegador.
 */
@Injectable({ providedIn: 'root' })
export class IdiomaService {
  private readonly transloco = inject(TranslocoService);
  private readonly documento = inject(DOCUMENT);
  // Inyección diferida: UsuarioService usa este servicio al iniciar o renovar la sesión.
  private readonly injector = inject(Injector);

  readonly idiomas: readonly IdiomaDisponible[] = IDIOMAS;

  private readonly _idioma = signal<CodigoIdioma>(
    normalizarIdioma(this.transloco.getActiveLang()) ?? IDIOMA_POR_DEFECTO,
  );
  /** Código del idioma activo. */
  readonly idioma = this._idioma.asReadonly();
  /** Datos del idioma activo (código y nombre). */
  readonly idiomaActual = computed(() => this.idiomas.find(({ codigo }) => codigo === this._idioma()));

  /** País (ISO) de la congregación del usuario con sesión; `null` sin sesión o si no se reconoce. */
  private readonly _paisSesion = signal<string | null>(null);
  /**
   * País (ISO en mayúsculas) con el que se elige la bandera de cada idioma: el de la sesión y, si no lo
   * hay, la región del navegador. `null` si no se conoce. No interviene en la elección del idioma.
   */
  readonly pais = computed(() => this._paisSesion() ?? paisDeNavegador(this.lenguajesNavegador()));

  /** Última subida al perfil (`usuarioId:idioma`), para no repetirla en cada renovación del token. */
  private ultimaSubida: string | null = null;

  /**
   * Primer idioma soportado de la lista del navegador, comparando el subtag primario
   * (`fr-CA` → `fr`). Devuelve `null` si ninguno está soportado.
   */
  static detectarIdiomaNavegador(lenguajes: readonly string[] | null | undefined): CodigoIdioma | null {
    for (const lenguaje of lenguajes ?? []) {
      const idioma = normalizarIdioma(lenguaje);
      if (idioma) {
        return idioma;
      }
    }
    return null;
  }

  /** Selección manual guardada, o `null` si no hay ninguna (o `localStorage` no está disponible). */
  get seleccionManual(): CodigoIdioma | null {
    try {
      return normalizarIdioma(localStorage.getItem(CLAVE_IDIOMA));
    } catch {
      return null;
    }
  }

  /** Resuelve el idioma según la prioridad manual > perfil > navegador > español. */
  resolverIdioma(idiomaPerfil?: string | null): CodigoIdioma {
    return (
      this.seleccionManual ??
      normalizarIdioma(idiomaPerfil) ??
      IdiomaService.detectarIdiomaNavegador(this.lenguajesNavegador()) ??
      IDIOMA_POR_DEFECTO
    );
  }

  /**
   * Activa el idioma inicial y espera a que sus traducciones estén cargadas. Se ejecuta al arrancar la
   * aplicación; nunca falla (si la carga falla, la aplicación arranca igualmente).
   */
  inicializar(): Observable<void> {
    this.activar(this.resolverIdioma());
    return this.transloco.load(this._idioma()).pipe(
      take(1),
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  /**
   * Cambio manual de idioma: se aplica de inmediato, se guarda en el navegador y, si hay sesión de un
   * usuario normal, se envía al perfil sin bloquear la interfaz.
   */
  cambiarIdioma(codigo: string): void {
    const idioma = normalizarIdioma(codigo);
    if (!idioma) {
      return;
    }
    this.activar(idioma);
    this.guardarSeleccion(idioma);

    const usuarioService = this.injector.get(UsuarioService);
    if (usuarioService.usuario && !usuarioService.multimediaCongregacion) {
      this.subirAlPerfil(idioma, usuarioService.usuario.id);
    }
  }

  /**
   * Sincroniza con la preferencia del perfil al iniciar o renovar la sesión de un usuario normal.
   * Con selección manual local, la local manda y se sube al perfil si difiere; sin ella, se aplica la
   * preferencia del servidor (si existe).
   */
  sincronizarConPerfil(idiomaPerfil: string | null | undefined, usuarioId: number): void {
    const perfil = normalizarIdioma(idiomaPerfil);
    const manual = this.seleccionManual;

    if (manual) {
      this.activar(manual);
      if (manual !== perfil) {
        this.subirAlPerfil(manual, usuarioId);
      }
    } else if (perfil) {
      this.activar(perfil);
    }
  }

  /**
   * Fija el país de la sesión a partir del nombre del país de la congregación del usuario. Con `null`
   * (cierre de sesión, sesión de congregación o QR) o un nombre no reconocido se vuelve al del navegador.
   */
  establecerPaisSesion(nombrePais: string | null | undefined): void {
    this._paisSesion.set(obtenerCodigoIsoPais(nombrePais ?? '') || null);
  }

  private activar(idioma: CodigoIdioma): void {
    this._idioma.set(idioma);
    if (this.transloco.getActiveLang() !== idioma) {
      this.transloco.setActiveLang(idioma);
    }
    this.documento.documentElement.lang = idioma;
  }

  private guardarSeleccion(idioma: CodigoIdioma): void {
    try {
      localStorage.setItem(CLAVE_IDIOMA, idioma);
    } catch {
      // Sin almacenamiento (modo privado, cuota…): el cambio sigue aplicado en esta sesión.
    }
  }

  private lenguajesNavegador(): readonly string[] {
    const navegador = this.documento.defaultView?.navigator;
    if (navegador?.languages?.length) {
      return navegador.languages;
    }
    return navegador?.language ? [navegador.language] : [];
  }

  /** Envía la preferencia al backend. Es opcional: si falla, el cambio local se mantiene y no se avisa. */
  private subirAlPerfil(idioma: CodigoIdioma, usuarioId: number): void {
    const usuarioService = this.injector.get(UsuarioService);
    const token = usuarioService.token;
    if (usuarioService.isQRLogin || !token || !usuarioId) {
      return;
    }

    const marca = `${usuarioId}:${idioma}`;
    if (this.ultimaSubida === marca) {
      return;
    }
    this.ultimaSubida = marca;

    this.injector
      .get(HttpClient)
      .put(
        `${environment.base_url}/preferencias/idioma`,
        { idioma },
        { headers: { 'x-token': token }, context: new HttpContext().set(SKIP_LOADING, true) },
      )
      .pipe(catchError(() => of(null)))
      .subscribe();
  }
}
