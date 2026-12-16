import Swal from 'sweetalert2';
import { HttpClient } from '@angular/common/http';
import { Injectable, Injector, NgZone, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import {
  DatosQrLogin,
  CodigoQrRespuesta,
  EstadoCenso,
  LoginQrRespuesta,
  ListarUsuario,
  NumeroMitaResponse,
  ResponsabilidadesObreroResponse,
  UsuarioInterface,
  UsuariosPorCongregacionRespuesta,
} from 'src/app/core/interfaces/usuario.interface';
import { LoginForm } from 'src/app/core/interfaces/login-form.interface';
import { RegisterFormInterface } from 'src/app/core/interfaces/register-form.interface';
import { UsuarioModel } from 'src/app/core/models/usuario.model';
import { environment } from 'environment';
import { MultimediaCongregacionModel } from 'src/app/core/models/acceso-multimedia.model';
import { configuracion } from 'src/environments/config/configuration';
import { CongregacionTransferirFeligresInterface } from 'src/app/core/interfaces/congregacion.interface';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { ROLES } from 'src/app/routes/menu-items';
import { NotificacionService } from 'src/app/core/services/notificacion.service';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { IdiomaService } from 'src/app/core/services/idioma.service';
import { normalizarRespuestaCenso, parametroEstadoCenso } from 'src/app/core/utils/censo';

const base_url = environment.base_url;
@Injectable({
  providedIn: 'root',
})
export class UsuarioService {
  private httpClient = inject(HttpClient);
  private router = inject(Router);
  private sessionMonitor = inject(SessionMonitorService);
  private ngZone = inject(NgZone);
  // Inyección diferida: NotificacionService, FotoPerfilService e IdiomaService dependen de este servicio.
  private injector = inject(Injector);

  public usuario: UsuarioModel;
  public idUsuario: number;
  public multimediaCongregacion: MultimediaCongregacionModel;
  public nombreQR: string;

  private inactiveTimeout: ReturnType<typeof setTimeout> | null = null;
  private ultimaReprogramacion = 0;
  /** La actividad del usuario reprograma el temporizador como mucho una vez en este intervalo. */
  private readonly INTERVALO_REPROGRAMACION_MS = 5000;
  private readonly INACTIVE_TIMEOUT_MS: number = configuracion.inactividad.INACTIVE_TIMEOUT_MS;
  private readonly timerModal: number = configuracion.inactividad.TIMER_MODEL;

  constructor() {
    this.resetInactiveTimer();

    // Fuera de la zona de Angular: mover el ratón o teclear no debe disparar detección de cambios.
    this.ngZone.runOutsideAngular(() => {
      const registrarActividad = () => this.registrarActividad();
      window.addEventListener('mousemove', registrarActividad, { passive: true });
      window.addEventListener('keypress', registrarActividad, { passive: true });
    });
  }

  get token(): string {
    return localStorage.getItem('token') || '';
  }

  get usuarioId(): number {
    return this.usuario?.id || this.multimediaCongregacion?.id;
  }

  get usuarioLogin() {
    return this.usuario?.login || this.multimediaCongregacion?.email;
  }

  get usuarioNombre(): string {
    return `${this.usuario.primerNombre} ${this.usuario.segundoNombre} ${this.usuario.primerApellido} ${this.usuario.segundoApellido}`;
  }

  get usuarioIdCongregacionPais(): number {
    return this.usuario.usuarioCongregacion.pais_id;
  }

  get usuarioIdCongregacion(): number {
    return this.usuario.usuarioCongregacion.congregacion_id;
  }

  get nombreCongregacionPais(): string {
    return this.usuario?.usuarioCongregacionPais[0].pais;
  }

  get nombreCongregacion(): string {
    return `${this.usuario?.usuarioCongregacionCongregacion[0].congregacion}, ${this.usuario?.usuarioCongregacionPais[0].pais} `;
  }

  get role() {
    return (this.usuario?.usuarioPermiso ?? []).map((permiso) => {
      return permiso.permiso;
    });
  }

  /**
   * Verifica si el usuario tiene el rol ADMINISTRADOR_PAIS
   * @returns true si el usuario tiene el rol ADMINISTRADOR_PAIS, false en caso contrario
   */
  get isAdministradorPais(): boolean {
    return this.role.includes(ROLES.ADMINISTRADOR_PAIS);
  }

  /**
   * ¿Todos sus permisos son de multimedia? Entonces ve su perfil pero no puede cambiarlo. Es solo
   * presentación: el backend rechaza el guardado (403 PERFIL_SOLO_LECTURA).
   */
  get soloPermisosMultimedia(): boolean {
    const permisos = this.role ?? [];
    const multimedia: string[] = [ROLES.MULTIMEDIA, ROLES.ADMINISTRADOR_MULTIMEDIA, ROLES.APROBADOR_MULTIMEDIA];
    return permisos.length > 0 && permisos.every((permiso) => multimedia.includes(permiso));
  }

  get isQRLogin() {
    return sessionStorage.getItem('isQRLogin') === 'isQRLogin';
  }

  get headers() {
    return {
      headers: {
        'x-token': this.token,
      },
    };
  }

  /** Actividad del usuario (ratón o teclado): reprograma el temporizador con limitación de frecuencia. */
  private registrarActividad(): void {
    if (Date.now() - this.ultimaReprogramacion < this.INTERVALO_REPROGRAMACION_MS) {
      return;
    }
    this.resetInactiveTimer();
  }

  resetInactiveTimer(): void {
    this.ultimaReprogramacion = Date.now();

    if (this.inactiveTimeout !== null) {
      clearTimeout(this.inactiveTimeout);
    }

    // Un único temporizador pendiente, creado fuera de la zona; el aviso sí se muestra dentro de ella.
    this.ngZone.runOutsideAngular(() => {
      this.inactiveTimeout = setTimeout(() => {
        this.inactiveTimeout = null;
        this.ngZone.run(() => this.showSessionExpirationAlert());
      }, this.INACTIVE_TIMEOUT_MS);
    });
  }

  showSessionExpirationAlert(): void {
    if (this.token != '') {
      let timerInterval: any;
      Swal.fire({
        title: '¡Atención!',
        html: 'Su sesión se cerrará automáticamente debido a inactividad en <b></b>',
        icon: 'warning',
        timer: this.timerModal,
        timerProgressBar: true,
        showCancelButton: true,
        cancelButtonText: 'Continuar en la sesión',
        showConfirmButton: false,
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
          const popup = Swal.getPopup();
          const timer = popup ? popup.querySelector('b') : null;
          if (timer) {
            timerInterval = setInterval(() => {
              const timeLeft = Swal.getTimerLeft();
              if (timeLeft !== null && timeLeft !== undefined) {
                const minutes = Math.floor(timeLeft / 60000);
                const seconds = Math.floor((timeLeft % 60000) / 1000);
                timer.textContent = `${minutes}m ${seconds}s`;
              }
            }, 100);
          }
        },
        willClose: () => {
          clearInterval(timerInterval);
        },
      }).then((result) => {
        if (result.dismiss === Swal.DismissReason.timer) {
          this.logout();
        }
      });
    }
  }

  logout() {
    // Detener el monitoreo de sesión antes de cerrar
    this.sessionMonitor.stopMonitoring();

    // Intentar cerrar sesión en el servidor si hay token
    if (this.token) {
      this.httpClient
        .post(`${base_url}/login/logout`, {}, this.headers)
        .pipe(
          catchError((error) => {
            // Si falla la petición al servidor, igual continuar con logout local
            console.warn('⚠️ Error al cerrar sesión en servidor:', error);
            return of(null);
          }),
        )
        .subscribe({
          next: () => {
            this.performLocalLogout();
          },
          error: () => {
            // Por si el catchError no captura todo
            this.performLocalLogout();
          },
        });
    } else {
      this.performLocalLogout();
    }
  }

  /**
   * Realiza el logout local limpiando localStorage, sessionStorage y redirigiendo
   */
  private performLocalLogout(): void {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('menu');
    localStorage.removeItem('permissions');
    sessionStorage.removeItem('isQRLogin');
    sessionStorage.clear();
    // El estado en memoria se limpia al terminar la navegación para no dejar sin datos a la pantalla saliente.
    this.router.navigateByUrl('/login').finally(() => this.limpiarEstadoSesion());
  }

  /**
   * Limpia el estado en memoria de la sesión (usuario, congregación, datos QR, notificaciones y caché de
   * fotografías). Lo usan todos los caminos de cierre de sesión. No toca localStorage ni sessionStorage.
   */
  limpiarEstadoSesion(): void {
    this.usuario = null;
    this.multimediaCongregacion = null;
    this.nombreQR = '';
    this.idUsuario = null;
    this.actualizarPaisIdioma(null);

    this.injector.get(NotificacionService).reiniciar();
    this.injector.get(FotoPerfilService).limpiarCache();
  }

  /**
   * Sincroniza el idioma de la interfaz con la preferencia del perfil (`idiomaPreferido`, opcional en la
   * respuesta de login y renew). Solo para usuarios normales; nunca interrumpe el inicio de sesión.
   * La selección guardada en `localStorage['idioma']` no se borra al cerrar sesión.
   */
  private sincronizarIdioma(idiomaPreferido: string | null | undefined, usuarioId: number): void {
    try {
      this.injector.get(IdiomaService).sincronizarConPerfil(idiomaPreferido ?? null, usuarioId);
    } catch (error) {
      console.warn('No se pudo sincronizar el idioma de la interfaz', error);
    }
  }

  /**
   * Informa al selector de idioma del país de la congregación del usuario (solo decide qué bandera se
   * muestra). Con `null` (sin sesión, sesión de congregación o QR) se usa la región del navegador.
   */
  private actualizarPaisIdioma(nombrePais: string | null | undefined): void {
    try {
      this.injector.get(IdiomaService).establecerPaisSesion(nombrePais ?? null);
    } catch {
      // La bandera es decorativa: nunca interrumpe el inicio ni el cierre de sesión.
    }
  }

  /**
   * Verifica si la sesión actual sigue siendo válida en el servidor.
   * Útil para detectar si la sesión fue invalidada por inicio en otro dispositivo.
   *
   * @returns Observable<boolean> - true si la sesión es válida, false si no
   */
  checkSession(): Observable<boolean> {
    if (!this.token) {
      return of(false);
    }

    return this.httpClient.get(`${base_url}/login/check-session`, this.headers).pipe(
      map((response: any) => {
        return response?.ok === true || response?.success === true;
      }),
      catchError((error) => {
        // Si hay error 401, la sesión no es válida
        if (error.status === 401) {
          return of(false);
        }
        // Para otros errores, asumir que la sesión es válida
        // (puede ser un problema de red temporal)
        return of(true);
      }),
    );
  }

  validarToken(): Observable<boolean> {
    return this.httpClient
      .get(`${base_url}/login/renew`, {
        headers: {
          'x-token': this.token,
        },
      })
      .pipe(
        map((respuesta: any) => {
          if (!!respuesta.congregacion && !sessionStorage.getItem('nombre')) {
            const { id, congregacion, email, pais_id, idObreroEncargado } = respuesta.congregacion;
            this.usuario = null;

            this.multimediaCongregacion = new MultimediaCongregacionModel(
              id,
              congregacion,
              email,
              pais_id,
              idObreroEncargado,
            );

            localStorage.setItem('token', respuesta.token);
            this.actualizarPaisIdioma(null);
            return true;
          } else if (!!this.isQRLogin) {
            const { id, congregacion, email, pais_id, idObreroEncargado } = respuesta.congregacion;

            const nombre = sessionStorage.getItem('nombre') || '';
            this.nombreQR = nombre;
            // Una sesión QR nunca tiene usuario: no conservar el de una sesión anterior.
            this.usuario = null;

            this.multimediaCongregacion = new MultimediaCongregacionModel(
              id,
              congregacion,
              email,
              pais_id,
              idObreroEncargado,
            );

            localStorage.setItem('token', localStorage.getItem('token'));
            this.actualizarPaisIdioma(null);
            return true;
          } else {
            const {
              id,
              primerNombre,
              primerApellido,
              numeroCelular,
              fechaNacimiento,
              estado,
              tipoMiembro,
              nacionalidad,
              rolCasa,
              esJoven,
              genero,
              password,
              numeroDocumento,
              segundoNombre,
              segundoApellido,
              apodo,
              email,
              login,
              foto,
              telefonoCasa,
              direccion,
              ciudadDireccion,
              departamentoDireccion,
              codigoPostalDireccion,
              paisDireccion,
              direccionPostal,
              ciudadPostal,
              departamentoPostal,
              codigoPostal,
              paisPostal,
              anoConocimiento,
              ocupacion,
              especializacionEmpleo,
              categoriaProfesion,
              estadoCivil,
              gradoAcademico,
              tipoDocumento,
              usuarioCongregacion,
              usuarioMinisterio,
              usuarioVoluntariado,
              usuarioPermiso,
              usuarioCongregacionPais,
              usuarioCongregacionCongregacion,
              usuarioCongregacionCampo,
            } = respuesta.usuario;

            this.usuario = new UsuarioModel(
              id,
              primerNombre,
              primerApellido,
              numeroCelular,
              fechaNacimiento,
              estado,
              tipoMiembro,
              nacionalidad,
              rolCasa,
              esJoven,
              genero,
              '',
              numeroDocumento,
              segundoNombre,
              segundoApellido,
              apodo,
              email,
              login,
              foto,
              telefonoCasa,
              direccion,
              ciudadDireccion,
              departamentoDireccion,
              codigoPostalDireccion,
              paisDireccion,
              direccionPostal,
              ciudadPostal,
              departamentoPostal,
              codigoPostal,
              paisPostal,
              anoConocimiento,
              ocupacion,
              especializacionEmpleo,
              categoriaProfesion,
              estadoCivil,
              gradoAcademico,
              tipoDocumento,
              usuarioCongregacion,
              usuarioMinisterio,
              usuarioVoluntariado,
              usuarioPermiso,
              usuarioCongregacionPais,
              usuarioCongregacionCongregacion,
              usuarioCongregacionCampo,
            );

            localStorage.setItem('token', respuesta.token);
            this.sincronizarIdioma(respuesta.idiomaPreferido, id);
            this.actualizarPaisIdioma(usuarioCongregacionPais?.[0]?.pais);

            return true;
          }
        }),

        tap((isValid) => {
          // Si el token es válido, iniciar el monitoreo de sesión
          if (isValid) {
            this.sessionMonitor.startMonitoring();
          }
        }),

        catchError((error) => {
          return of(false);
        }),
      );
  }

  crearUsuario(formData: RegisterFormInterface) {
    return this.httpClient.post(`${base_url}/usuarios`, formData, this.headers).pipe(
      tap((resp: any) => {
        resp;
      }),
    );
  }

  login(formData: LoginForm) {
    return this.httpClient.post(`${base_url}/login`, formData).pipe(
      tap((resp: any) => {
        // Un login con usuario y contraseña nunca es una sesión QR: si la pestaña conservaba la marca de un
        // acceso QR anterior, la cabecera ocultaría "Cambiar contraseña" y se trataría la sesión como QR.
        sessionStorage.removeItem('isQRLogin');
        sessionStorage.removeItem('nombre');

        if (!!resp.congregacion) {
          sessionStorage.setItem('congregacion', resp.congregacion.congregacion);
          sessionStorage.setItem('email', resp.congregacion.email);
          localStorage.setItem('token', resp.token);
          this.idUsuario = resp.congregacion.id;
        } else {
          sessionStorage.setItem('primerNombre', resp.usuario.primerNombre);
          sessionStorage.setItem('segundoNombre', resp.usuario.segundoNombre);
          sessionStorage.setItem('primerApellido', resp.usuario.primerApellido);
          sessionStorage.setItem('segundoApellido', resp.usuario.segundoApellido);
          localStorage.setItem('token', resp.token);
          this.idUsuario = resp.usuario.id;
          this.sincronizarIdioma(resp.idiomaPreferido, resp.usuario.id);
          this.actualizarPaisIdioma(resp.usuario.usuarioCongregacionPais?.[0]?.pais);
        }

        // Iniciar monitoreo automático de sesión
        this.sessionMonitor.startMonitoring();
      }),
    );
  }

  loginPorQr(datos: DatosQrLogin) {
    return this.httpClient.post<LoginQrRespuesta>(`${base_url}/accesoqr/loginQr`, datos).pipe(
      tap((resp) => {
        localStorage.setItem('token', resp.token);
        sessionStorage.setItem('isQRLogin', 'isQRLogin');
        sessionStorage.setItem('nombre', resp.nombre);
        sessionStorage.setItem('congregacion', resp.congregacion.congregacion);
        this.idUsuario = resp.congregacion.id;
        this.nombreQR = resp.nombre;

        // Iniciar monitoreo automático de sesión
        this.sessionMonitor.startMonitoring();
      }),
    );
  }

  solicitarCodigoQr(qrCode: string, numeroMita: string) {
    return this.httpClient.post<CodigoQrRespuesta>(`${base_url}/accesoqr/solicitarCodigo`, { qrCode, numeroMita });
  }

  forgotPassword(login: string) {
    return this.httpClient.put(`${base_url}/login/forgotpassword`, login, this.headers);
  }

  cambiarPassword(password: string, token: string) {
    return this.httpClient.put(
      `${base_url}/login/cambiarpassword`,
      { nuevoPassword: password },
      {
        headers: {
          'x-reset': token,
        },
      },
    );
  }

  cambiarPasswordUsuario(login: string, passwordAntiguo: string, passwordNuevo: string) {
    return this.httpClient.put(
      `${base_url}/login/cambiarpasswordusuario`,
      { passwordAntiguo, passwordNuevo, login },
      this.headers,
    );
  }

  resetPassword(login: string, password: string) {
    return this.httpClient.put(
      `${base_url}/login/resetpassword`,
      { login: login, passwordNuevo: password },
      this.headers,
    );
  }

  crearAcceso(idUsuario: number, login: string, password: string) {
    return this.httpClient.put(`${base_url}/login/crearlogin`, { idUsuario, login, password }, this.headers);
  }

  /** Censo general. Con `estado` TRANSCENDIO devuelve la sección de feligreses que transcendieron. */
  listarUsuarios(desde: number = 0, estado?: EstadoCenso) {
    return this.httpClient
      .get<UsuariosPorCongregacionRespuesta>(
        `${base_url}/usuarios?desde=${desde}${parametroEstadoCenso(estado)}`,
        this.headers,
      )
      .pipe(map((usuariosRespuesta) => normalizarRespuestaCenso(usuariosRespuesta, estado)));
  }

  listarTodosLosUsuarios() {
    return this.httpClient.get<ListarUsuario>(`${base_url}/usuarios`, this.headers);
  }

  getResponsabilidadesObrero(id: number) {
    return this.httpClient.get<ResponsabilidadesObreroResponse>(
      `${base_url}/usuarios/${id}/responsabilidades-obrero`, this.headers,
    );
  }

  getUsuario(id: number) {
    return this.httpClient.get<UsuarioInterface>(`${base_url}/usuarios/${id}`, this.headers).pipe(
      map((usuario) => {
        return usuario;
      }),
    );
  }

  buscarNumerosMitas(numerosMitas: number[], fechaNacimiento: Date): Observable<any> {
    const body = {
      numerosMitas,
      fechaNacimiento,
    };

    return this.httpClient.post(`${base_url}/usuarios/buscar-numeros-mitas`, body, this.headers);
  }

  buscarPorNumeroMita(numeroMita: number): Observable<NumeroMitaResponse> {
    return this.httpClient.get<NumeroMitaResponse>(
      `${base_url}/usuarios/buscarnumeromita?numeroMita=${numeroMita}`,
      this.headers,
    );
  }

  eliminarUsuario(idUsuario: number) {
    return this.httpClient.delete(`${base_url}/usuarios/${idUsuario}`, this.headers);
  }

  actualizarUsuario(usuario: RegisterFormInterface, id: number) {
    return this.httpClient.put(`${base_url}/usuarios/${id}`, usuario, this.headers);
  }

  transferirUsuario(transferencia: CongregacionTransferirFeligresInterface, id: number) {
    return this.httpClient.put(`${base_url}/usuarios/transferir/${id}`, transferencia, this.headers);
  }

  transcenderUsuario(id: number) {
    return this.httpClient.put(`${base_url}/usuarios/transcender/${id}`, {}, this.headers);
  }

  actualizarPermisos(id: number, usuarioPermiso: number[]) {
    return this.httpClient.put(`${base_url}/usuarios/actualizarpermisos/${id}`, { usuarioPermiso }, this.headers);
  }

  /** Devuelve a ACTIVO a un feligrés eliminado o marcado como transcendido. Solo se usa su `id`. */
  activarUsuario(usuario: Pick<UsuarioModel, 'id'>) {
    return this.httpClient.put(`${base_url}/usuarios/activar/${usuario.id}`, usuario, this.headers);
  }
}
