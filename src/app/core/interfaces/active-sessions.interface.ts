/** Filtro por tipo de sesión que acepta el servidor. */
export type TipoSesion = 'NORMAL' | 'QR';

/** Filtro por estado: abiertas en este momento o cerradas en las últimas 48 horas. */
export type EstadoSesiones = 'ACTIVAS' | 'CERRADAS';

export interface FiltrosSesiones {
  tipo?: TipoSesion;
  estado?: EstadoSesiones;
}

/** Contadores reales de todo el sistema (no dependen de la página ni de los filtros). */
export interface ContadoresSesiones {
  /** Sesiones abiertas y sin vencer en este momento. */
  currentlyActiveSessions: number;
  /** Un servidor antiguo no los envía. */
  activeNormalSessions?: number;
  activeQrSessions?: number;
  /** Sesiones cerradas en las últimas 48 horas. */
  inactiveSessions: number;
  /** Abiertas más cerradas recientes. */
  totalSessions: number;
}

/**
 * Respuesta de `GET /login/active-sessions`.
 *
 * Quien no pertenece a la administración de multimedia recibe solo los contadores (`sessions: []`).
 * `totalFiltrado`, `filtros`, `limit` y `offset` son opcionales: un servidor antiguo no los envía.
 */
export interface ActiveSessionsResponse extends ContadoresSesiones {
  ok: boolean;
  sessions: ActiveSession[];
  /** Total de sesiones que cumplen los filtros: es la base de la paginación. */
  totalFiltrado?: number;
  filtros?: FiltrosSesiones;
  limit?: number;
  offset?: number;
}

/** Respuesta de `POST /login/close-session`. */
export interface CerrarSesionResponse {
  ok: boolean;
  msg?: string;
  code?: string;
}

/**
 * Interfaz para una sesión activa individual
 */
export interface ActiveSession {
  sessionId: string;
  /** Un servidor antiguo puede no enviarlo. */
  sessionType?: TipoSesion;
  isActive: boolean;
  isCurrentlyActive: boolean;
  isExpired: boolean;
  invalidationReason: string | null;
  entidad: ActiveSessionEntidad;
  sessionLocation: ActiveSessionLocation;
  device: ActiveSessionDevice;
  network: ActiveSessionNetwork;
  timestamps: ActiveSessionTimestamps;
}

/**
 * Tipo de entidad que puede iniciar sesión (Usuario o Congregación)
 */
export type ActiveSessionEntidad = ActiveSessionUsuario | ActiveSessionCongregacion;

/**
 * Información del usuario en la sesión activa
 */
export interface ActiveSessionUsuario {
  tipo: 'usuario';
  id: number;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  segundoApellido: string;
  nombreCompleto: string;
  login: string;
  email: string;
  congregacion: {
    pais: string;
    nombre: string;
    campo: string;
  };
}

/**
 * Información de congregación como entidad de sesión
 */
export interface ActiveSessionCongregacion {
  tipo: 'congregacion';
  id: number;
  nombre: string;
  login: string;
  email: string;
  pais: string;
}

/**
 * Ubicación geográfica de la sesión
 */
export interface ActiveSessionLocation {
  pais: string;
  ciudad: string;
  region: string;
}

/**
 * Información del dispositivo
 */
export interface ActiveSessionDevice {
  navegador: string;
  so: string;
  dispositivo: string;
  tipoDispositivo: 'desktop' | 'mobile' | 'tablet';
}

/**
 * Información de red
 */
export interface ActiveSessionNetwork {
  ip: string;
  isp: string;
}

/**
 * Marcas de tiempo de la sesión
 */
export interface ActiveSessionTimestamps {
  createdAt: string;
  lastActivityAt: string;
  expiresAt: string;
  invalidatedAt: string | null;
}
