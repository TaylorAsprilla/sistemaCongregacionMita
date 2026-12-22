import { EstadoCivilModel } from '../models/estado-civil.model';
import { GeneroModel } from '../models/genero.model';
import { GradoAcademicoModel } from '../models/grado-academico.model';
import { MinisterioModel } from '../models/ministerio.model';
import { NacionalidadModel } from '../models/nacionalidad.model';
import { PermisoModel } from '../models/permisos.model';
import { RolCasaModel } from '../models/rol-casa.model';
import { TipoMiembroModel } from '../models/tipo.miembro.model';
import { UsuarioModel } from '../models/usuario.model';
import { CongregacionInterface, UsuarioCongregacionModel } from '../models/usuarioCongregacion.model';
import { VoluntariadoModel } from '../models/voluntariado.model';

export interface ListarUsuario {
  totalUsuarios: number;
  usuarios: UsuarioModel[];
}

export interface UsuarioInterface {
  ok: boolean;
  usuario: UsuarioModel;
  usuarioCongregacion: UsuarioCongregacionModel;
}

export interface ResponsabilidadObrero {
  id: number;
  nombre: string;
  tipo: 'PAIS' | 'CIUDAD' | 'CAMPO';
  rol: 'PRINCIPAL' | 'SEGUNDO';
  activo: boolean;
}

export interface ResponsabilidadesObreroResponse {
  ok: boolean;
  responsabilidades: ResponsabilidadObrero[];
}

export interface UsuarioCongregacionCiudadInterface {
  id: number;
  congregacion: string;
  estado: boolean;
  pais_id: number;
  idObreroEncargado: number;
  createdAt: string;
  updatedAt: string;
}

export interface UsuarioCongregacionCampoInterface {
  id: number;
  campo: string;
  estado: boolean;
  congregacion_id: number;
  idObreroEncargado: number;
  createdAt: string;
  updatedAt: string;
}

export interface UsuarioCongregacionPaisInterface {
  id: number;
  pais: string;
  estado: boolean;
  idDivisa: number;
  idObreroEncargado: number;
}

export interface ActualizarUsuarioInterface {
  primerNombre: string;
  primerApellido: string;
  email: string;
  numeroCelular: string;
  fechaNacimiento: Date;
  esJoven: boolean;
  estado: boolean;
  direccion: string;
  ciudadDireccion: string;
  paisDireccion: string;
  genero_id: number;
  estadoCivil_id: number;
  tipoMiembro_id: number;
  segundoNombre?: string;
  segundoApellido?: string;
  apodo?: string;
  especializacionEmpleo?: string;
  telefonoCasa?: string;
  login?: string;
  password?: string;
  foto?: string;
  rolCasa_id?: number;
  nacionalidad_id?: number;
  gradoAcademico_id?: number;
  tipoEmpleo_id?: number;
  genero?: GeneroModel;
  estadoCivil?: EstadoCivilModel;
  rolCasa?: RolCasaModel;
  nacionalidad?: NacionalidadModel;
  gradoAcademico?: GradoAcademicoModel;
  tipoMiembro?: TipoMiembroModel;
  departamentoDireccion?: string;
  codigoPostalDireccion?: string;
  direccionPostal?: string;
  ciudadPostal?: string;
  departamentoPostal?: string;
  codigoPostal?: string;
  paisPostal?: string;
  usuarioCongregacion?: CongregacionInterface;
  usuarioMinisterio?: MinisterioModel[];
  usuarioVoluntariado?: VoluntariadoModel[];
  usuarioPermiso?: PermisoModel[];
  tipoDocumento_id?: number;
  numeroDocumento?: string;
  anoConocimiento?: string;
  usuarioCongregacionCongregacion?: UsuarioCongregacionCiudadInterface;
  usuarioCongregacionCampo?: UsuarioCongregacionCampoInterface;
  usuarioCongregacionPais?: UsuarioCongregacionPaisInterface;
}

export interface UsuariosPorCongregacionInterface {
  readonly id: number;
  primerNombre: string;
  primerApellido: string;
  segundoNombre?: string;
  segundoApellido?: string;
  apodo?: string;
  fechaNacimiento: Date;
  estadoCivil?: EstadoCivilModel;
  email: string;
  numeroCelular: string;
  pais: string;
  direccion: string;
  ciudadDireccion: string;
  departamentoDireccion: string;
  codigoPostalDireccion: string;
  paisDireccion: string;
  usuarioCongregacionPais?: usuarioCongregacionPaisInterface[];
  usuarioCongregacionCongregacion?: usuarioCongregacionCongregacionInterface[];
  usuarioCongregacionCampo?: usuarioCongregacionCampoInterface[];
  campo: string;
  esJoven: boolean;
  /** El servidor envía el estado como texto ('ACTIVO', 'TRANSCENDIO', ...); se conserva boolean por compatibilidad. */
  estado: boolean | string;
  /** Solo en la sección de transcendidos: fecha ISO en que se registró, o null si no hay registro. */
  fechaTranscendio?: string | null;
  /** Solo en transcendidos: quién registró que el feligrés transcendió, o null si no hay registro. */
  transcendidoPor?: { id: number; nombre: string | null; numeroCelular: string | null } | null;
  /** Fecha en que se registró la eliminación (solo en la sección de eliminados, para el ADMINISTRADOR). */
  fechaEliminacion?: string | null;
  /** Quién eliminó al feligrés (solo en la sección de eliminados, para el ADMINISTRADOR); null si no hay registro. */
  eliminadoPor?: { id: number; nombre: string | null; numeroCelular: string | null } | null;
}

/** Secciones del censo: feligreses activos actualmente y feligreses que transcendieron. */
export type EstadoCenso = 'ACTIVO' | 'TRANSCENDIO' | 'ELIMINADO';

/** Estadística del censo dentro del ámbito de quien consulta. Un transcendido nunca cuenta como activo. */
export interface ResumenCenso {
  activos: number;
  transcendieron: number;
  /** Solo lo envía el servidor al ADMINISTRADOR; para el resto no existe. */
  eliminados?: number;
}

export interface usuarioCongregacionPaisInterface {
  pais: string;
}
export interface usuarioCongregacionCongregacionInterface {
  congregacion: string;
}
export interface usuarioCongregacionCampoInterface {
  campo: string;
}
export interface UsuariosPorCongregacionRespuesta {
  totalUsuarios: number;
  usuarios: UsuariosPorCongregacionInterface[];
  /** Opcionales: un backend anterior no los envía. */
  estado?: EstadoCenso;
  resumen?: ResumenCenso;
}

/** Lista del censo ya normalizada para las pantallas. */
export interface ListaCenso {
  totalUsuarios: number;
  usuarios: UsuariosPorCongregacionInterface[];
  estado: EstadoCenso;
  resumen: ResumenCenso | null;
}

export interface CambioPaginaEvent {
  valor: number;
  numeroPagina: number;
}

export interface NumeroMitaResponse {
  ok: boolean;
  usuario: NumeroMita;
}
export interface NumeroMita {
  id: number;
  primerNombre: string;
  segundoNombre: string;
  primerApellido: string;
  segundoApellido: string;
  email: string;
}

export interface DatosQrLogin {
  qrCode: string;
  desafio_id: string;
  codigo: string;
  esGuarda: boolean;
  esCuidadora: boolean;
  enTurnoGuarda: boolean;
  puesto: string | null;
}

export interface CodigoQrRespuesta {
  ok: boolean;
  desafio_id: string;
  msg: string;
}

export interface LoginQrRespuesta {
  ok: boolean;
  token: string;
  nombre: string;
  congregacion: { id: number; congregacion: string };
  sessionInfo: { sessionId: string; sessionType: 'QR'; isLoginCodeQr: boolean; expiresAt: string };
}
