import { Routes } from '@angular/router';
import { ROLES, RUTAS } from '../menu-items';
import { DivisasResolver } from 'src/app/resolvers/divisas/divisas.resolver';
import { SeccionInformeResolver } from 'src/app/resolvers/seccion-informe/seccion-informe.resolver';
import { NacionalidadResolver } from 'src/app/resolvers/nacionalidad/nacionalidad.resolver';
import { EstadoCivilResolver } from 'src/app/resolvers/estado-civil/estado-civil.resolver';
import { GeneroResolver } from 'src/app/resolvers/genero/genero.resolver';
import { RolCasaResolver } from 'src/app/resolvers/rol-casa/rol-casa.resolver';
import { GradoAcademicoResolver } from 'src/app/resolvers/grado-academico/grado-academico.resolver';
import { CongregacionResolver } from 'src/app/resolvers/congregacion/congregacion.resolver';
import { TipoMiembroResolver } from 'src/app/resolvers/tipo-miembro/tipo-miembro.resolver';
import { MinisterioResolver } from 'src/app/resolvers/ministerio/ministerio.resolver';
import { VoluntariadoResolver } from 'src/app/resolvers/voluntariado/voluntariado.resolver';
import { PaisResolver } from 'src/app/resolvers/pais/pais.resolver';
import { CampoResolver } from 'src/app/resolvers/campo/campo.resolver';
import { RazonSolicitudResolver } from 'src/app/resolvers/razon-solicitud/razon-solicitud.resolver';
import { ObreroResolver } from 'src/app/resolvers/obrero/obrero.resolver';
import { DocumentoResolver } from 'src/app/resolvers/tipo-documento/documento.resolver';
import { TipoEstudioResolver } from 'src/app/resolvers/tipo-estudio/tipo-estudio.resolver';
import { OpcionTransporteResolver } from 'src/app/resolvers/opcion-transporte/opcion-transporte.resolver';
import { ParentescoResolver } from 'src/app/resolvers/parentesco/parentesco.resolver';
import { RolesGuard } from 'src/app/core/guards/roles/roles.guard';
import { UsuarioResolver } from 'src/app/resolvers/getUsuario/get-usuario.resolver';
import { PerfilOptimizadoResolver } from 'src/app/resolvers/perfil-optimizado/perfil-optimizado.resolver';

// Roles tomados de las entradas de `menu-items.ts` (fuente de verdad) que se repiten en varias rutas.
const ROLES_CONFIGURACION = [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS];
const ROLES_CONFIGURACION_INFORMES = [ROLES.ADMINISTRADOR, ROLES.SUPERVISOR, ROLES.SUPERVISOR_LOCAL, ROLES.OBRERO_PAIS];
// Entradas "Generar Informe" y "Ver Informe"; cubren también los editores de sección a los que se llega desde ellas.
const ROLES_INFORME_PROPIO = [
  ROLES.ADMINISTRADOR,
  ROLES.PRUEBA_INFORMES,
  ROLES.OBRERO_PAIS,
  ROLES.OBRERO_CIUDAD,
  ROLES.OBRERO_CONGREGACION,
  ROLES.OBRERO_CAMPO,
];

export const childRoutes: Routes = [
  // Sin RolesGuard a propósito (cualquier sesión autenticada): inicio, cambio de contraseña propia,
  // notificaciones y perfil.
  {
    path: 'inicio',
    title: 'menu.pagina.inicio',
    loadComponent: () => import('src/app/pages/inicio/inicio.component'),
    data: { titulo: 'Censo' },
  },
  {
    path: RUTAS.SESIONES_ACTIVAS,
    title: 'menu.pagina.sesiones-activas',
    loadComponent: () =>
      import('src/app/pages/sesiones-activas/sesiones-activas.component').then((m) => m.SesionesActivasComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Sesiones Activas',
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA],
    },
  },

  // Administración
  {
    path: RUTAS.USUARIOS,
    title: 'menu.pagina.usuarios-registrados',
    loadComponent: () => import('src/app/pages/administracion/usuario/usuarios/usuarios.component'),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Usuarios Registrados',
      role: [ROLES.ADMINISTRADOR, ROLES.SUPERVISOR, ROLES.SUPERVISOR_LOCAL, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.AYUDA,
    title: 'menu.pagina.ayuda',
    loadComponent: () => import('src/app/pages/ayuda/ayuda.component'),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Ayuda',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ADMINISTRADOR_MULTIMEDIA,
        ROLES.COMITE_RECTOR,
        ROLES.ASISTENTE_OOTS,
      ],
    },
  },
  {
    path: `${RUTAS.USUARIOS}/:id`,
    title: 'menu.pagina.registro-de-usuario',
    loadComponent: () => import('src/app/pages/administracion/usuario/registrar-usuario/registrar-usuario.component'),
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
        ROLES.AYUDANTE,
      ],
    },
    resolve: {
      nacionalidad: NacionalidadResolver,
      estadoCivil: EstadoCivilResolver,
      genero: GeneroResolver,
      rolCasa: RolCasaResolver,
      gradoAcademico: GradoAcademicoResolver,
      congregacion: CongregacionResolver,
      tipoMiembro: TipoMiembroResolver,
      ministerio: MinisterioResolver,
      voluntariado: VoluntariadoResolver,
      pais: PaisResolver,
      campo: CampoResolver,
      tipoDocumento: DocumentoResolver,
      usuario: UsuarioResolver,
    },
  },
  {
    path: RUTAS.USUARIOS_AYUDANTE,
    title: 'menu.pagina.censo-de-ayudante',
    loadComponent: () => import('src/app/pages/ayudantes/censo-ayudante/censo-ayudante.component'),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Censo Ayudante',
      role: [ROLES.AYUDANTE],
    },
  },
  {
    path: RUTAS.CENSO,
    title: 'menu.pagina.censo',
    loadComponent: () => import('src/app/pages/obreros/censo-obrero/censo-obrero.component'),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Censo',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
      ],
    },
  },
  {
    path: RUTAS.PERMISOS,
    title: 'menu.pagina.asignar-permisos',
    loadComponent: () => import('src/app/pages/administracion/asignar-permisos/asignar-permisos.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.RESET_PASSWORD_USUARIO,
    title: 'menu.pagina.cambiar-contrasena-de-usuario',
    loadComponent: () =>
      import('src/app/pages/administracion/usuario/cambiar-password-usuario/cambiar-password-usuario.component'),
  },

  {
    path: RUTAS.USUARIOS_SUPERVISOR,
    title: 'menu.pagina.censo-de-supervision',
    loadComponent: () => import('src/app/pages/obreros/censo-supervisor/censo-supervisor.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.SUPERVISOR, ROLES.SUPERVISOR_LOCAL, ROLES.OBRERO_PAIS],
    },
  },

  {
    path: `${RUTAS.CONFIRMAR_REGISTRO}/:id`,
    title: 'menu.pagina.confirmar-registro',
    loadComponent: () =>
      import('src/app/pages/administracion/usuario/confirmacion-de-registro/confirmacion-de-registro.component'),
    // Se llega desde el registro de usuario: mismos roles que `usuarios/:id`.
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
        ROLES.AYUDANTE,
      ],
    },
  },

  {
    loadComponent: () => import('src/app/pages/administracion/reportes/reporte-general/reporte-general.component'),
    canActivate: [RolesGuard],
    path: RUTAS.REPORTE_GENERAL,
    title: 'menu.pagina.reporte-general-del-censo',
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },

  {
    loadComponent: () =>
      import('src/app/pages/administracion/reportes/reporte-congregacion/reporte-congregacion.component'),
    canActivate: [RolesGuard],
    path: RUTAS.REPORTE_CONGREGACION,
    title: 'menu.pagina.reporte-por-congregacion',
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },

  {
    loadComponent: () =>
      import('src/app/pages/administracion/reportes/dashboard-supervision/dashboard-supervision.component').then(
        (m) => m.DashboardSupervisionComponent,
      ),
    canActivate: [RolesGuard],
    path: RUTAS.DASHBOARD_SUPERVISION,
    title: 'menu.pagina.panel-de-supervision',
    data: {
      role: [ROLES.ADMINISTRADOR],
    },
  },
  {
    path: RUTAS.CONCILIACION_INFORMES,
    title: 'menu.pagina.conciliacion-de-informes',
    loadComponent: () =>
      import('src/app/pages/administracion/reportes/conciliacion-informes/conciliacion-informes.component').then(
        (m) => m.ConciliacionInformesComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR],
    },
  },
  {
    path: RUTAS.NOTIFICACIONES,
    title: 'menu.pagina.mis-notificaciones',
    loadComponent: () =>
      import('src/app/pages/notificaciones/notificaciones.component').then((m) => m.NotificacionesComponent),
  },
  {
    path: RUTAS.MINISTERIOS,
    title: 'menu.pagina.ministerios',
    loadComponent: () =>
      import('src/app/pages/administracion/ministerios/ministerios/ministerios.component').then(
        (m) => m.MinisteriosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: `${RUTAS.MINISTERIOS}/:id`,
    title: 'menu.pagina.configurar-ministerio',
    loadComponent: () =>
      import('src/app/pages/administracion/ministerios/crear-ministerio/crear-ministerio.component').then(
        (m) => m.CrearMinisterioComponent,
      ),
    canActivate: [RolesGuard],
    resolve: { ministerio: MinisterioResolver },
    data: { titulo: 'Crear Ministerio', role: ROLES_CONFIGURACION },
  },

  {
    path: RUTAS.PAISES,
    title: 'menu.pagina.paises',
    loadComponent: () =>
      import('src/app/pages/administracion/pais/paises/paises.component').then((m) => m.PaisesComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Paises',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.ASISTENTE_OOTS,
      ],
    },
    resolve: { divisas: DivisasResolver, obrero: ObreroResolver },
  },
  {
    path: `${RUTAS.PAISES}/:id`,
    title: 'menu.pagina.configurar-pais',
    loadComponent: () =>
      import('src/app/pages/administracion/pais/crear-pais/crear-pais.component').then((m) => m.CrearPaisComponent),
    canActivate: [RolesGuard],
    resolve: { divisas: DivisasResolver, obrero: ObreroResolver },
    data: {
      titulo: 'Crear Pais',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.ASISTENTE_OOTS,
      ],
    },
  },
  {
    path: RUTAS.CONGREGACIONES,
    title: 'menu.pagina.congregaciones',
    loadComponent: () =>
      import('src/app/pages/administracion/congregacion/congregaciones/congregaciones.component').then(
        (m) => m.CongregacionesComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Congregaciones',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
      ],
    },
    resolve: { divisas: DivisasResolver, obrero: ObreroResolver, pais: PaisResolver },
  },
  {
    path: `${RUTAS.CONGREGACIONES}/:id`,
    title: 'menu.pagina.configurar-congregacion',
    loadComponent: () =>
      import('src/app/pages/administracion/congregacion/crear-congregacion/crear-congregacion.component').then(
        (m) => m.CrearCongregacionComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Congregaciones',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
      ],
    },
    resolve: { divisas: DivisasResolver, obrero: ObreroResolver, pais: PaisResolver },
  },
  {
    path: RUTAS.CAMPOS,
    title: 'menu.pagina.campos',
    loadComponent: () =>
      import('src/app/pages/administracion/campo/campos/campos.component').then((m) => m.CamposComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Campos',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
      ],
    },
    resolve: { obrero: ObreroResolver, congregacion: CongregacionResolver, pais: PaisResolver },
  },
  {
    path: `${RUTAS.CAMPOS}/:id`,
    title: 'menu.pagina.configurar-campo',
    loadComponent: () =>
      import('src/app/pages/administracion/campo/crear-campo/crear-campo.component').then((m) => m.CrearCampoComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Campos',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
      ],
    },
    resolve: { obrero: ObreroResolver, congregacion: CongregacionResolver, pais: PaisResolver },
  },
  {
    path: RUTAS.MENSAJES_INFORMATIVOS,
    title: 'menu.pagina.mensajes-informativos',
    loadComponent: () =>
      import('src/app/pages/administracion/mensajesInformativos/mensajes-informativos/mensajes-informativos.component').then(
        (m) => m.MensajesInformativosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Mensajes Informativos',
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: `${RUTAS.MENSAJES_INFORMATIVOS}/:id`,
    title: 'menu.pagina.configurar-mensaje-informativo',
    loadComponent: () =>
      import('src/app/pages/administracion/mensajesInformativos/crear-mensaje-informativo/crear-mensaje-informativo.component').then(
        (m) => m.CrearMensajeInformativoComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Mensajes Informativos',
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.TIPO_DE_DOCUMENTO,
    title: 'menu.pagina.tipos-de-documento',
    loadComponent: () =>
      import('src/app/pages/administracion/tipo-de-documento/tipos-de-documentos/tipos-de-documentos.component').then(
        (m) => m.TiposDeDocumentosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
    resolve: { pais: PaisResolver },
  },
  {
    path: `${RUTAS.TIPO_DE_DOCUMENTO}/:id`,
    title: 'menu.pagina.configurar-tipo-de-documento',
    loadComponent: () =>
      import('src/app/pages/administracion/tipo-de-documento/crear-tipo-documento/crear-tipo-documento.component').then(
        (m) => m.CrearTipoDocumentoComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
    resolve: { pais: PaisResolver },
  },
  {
    path: RUTAS.CREAR_TIPO_ACTIVIDAD_ECONOMICA,
    title: 'menu.pagina.tipos-de-actividad-economica',
    loadComponent: () =>
      import('src/app/pages/informes/tipo-actividad-economica/tipo-actividad-economica.component').then(
        (m) => m.TipoActividadEconomicaComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Tipos de Actividad Económica',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
        ROLES.PRUEBA_INFORMES,
      ],
    },
  },
  {
    path: RUTAS.INFORME_ACTIVIDAD_ECONOMICA,
    title: 'menu.pagina.actividades-economicas',
    loadComponent: () =>
      import('src/app/pages/informes/actividad-economica/actividad-economica.component').then(
        (m) => m.ActividadEconomicaComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Actividades Económicas',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.PRUEBA_INFORMES,
      ],
    },
  },

  // Configuracion
  {
    path: RUTAS.OPCION_DE_TRANSPORTE,
    title: 'menu.pagina.opciones-de-transporte',
    loadComponent: () =>
      import('src/app/pages/configuracion/opcion-de-transporte/opcion-de-transporte.component').then(
        (m) => m.OpcionDeTransporteComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR],
    },
  },
  {
    path: RUTAS.GENERO,
    title: 'menu.pagina.generos',
    loadComponent: () => import('src/app/pages/configuracion/genero/genero.component').then((m) => m.GeneroComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.ESTADO_CIVIL,
    title: 'menu.pagina.estados-civiles',
    loadComponent: () =>
      import('src/app/pages/configuracion/estado-civil/estado-civil.component').then((m) => m.EstadoCivilComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.GRADO_ALCANZADO,
    title: 'menu.pagina.grados-academicos',
    loadComponent: () =>
      import('src/app/pages/configuracion/grado-alcanzado/grado-alcanzado.component').then(
        (m) => m.GradoAlcanzadoComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.ROL_EN_CASA,
    title: 'menu.pagina.roles-en-el-hogar',
    loadComponent: () =>
      import('src/app/pages/configuracion/rol-en-casa/rol-en-casa.component').then((m) => m.RolEnCasaComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.CATEGORIA_PROFESION,
    title: 'menu.pagina.categorias-de-profesion',
    loadComponent: () =>
      import('src/app/pages/configuracion/categoria-profesion/categoria-profesion.component').then(
        (m) => m.CategoriaProfesionComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.VOLUNTARIO,
    title: 'menu.pagina.voluntariado',
    loadComponent: () =>
      import('src/app/pages/configuracion/voluntario/voluntario.component').then((m) => m.VoluntarioComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION,
    },
  },
  {
    path: RUTAS.TIPO_DE_ESTUDIO,
    title: 'menu.pagina.tipos-de-estudio',
    loadComponent: () =>
      import('src/app/pages/configuracion/tipo-de-estudio/tipo-de-estudio.component').then(
        (m) => m.TipoDeEstudioComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.RAZON_DE_SOLICITUD,
    title: 'menu.pagina.razones-de-solicitud',
    loadComponent: () =>
      import('src/app/pages/configuracion/razon-de-solicitud/razon-de-solicitud.component').then(
        (m) => m.RazonDeSolicitudComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR],
    },
  },
  {
    path: RUTAS.PARENTESCO,
    title: 'menu.pagina.parentescos',
    loadComponent: () =>
      import('src/app/pages/configuracion/parentesco/parentesco.component').then((m) => m.ParentescoComponent),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR],
    },
  },

  {
    path: RUTAS.GENERAR_QR,
    title: 'menu.pagina.generar-codigo-qr',
    loadComponent: () => import('src/app/pages/accesosQr/qr-code-generator/qr-code-generator.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS, ROLES.COMITE_RECTOR],
    },
  },

  {
    path: RUTAS.LISTAR_ACCESOS_QR,
    title: 'menu.pagina.historial-de-accesos-qr',
    loadComponent: () => import('src/app/pages/accesosQr/listado-accesos-qr/listado-accesos-qr.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS, ROLES.COMITE_RECTOR],
    },
  },

  {
    path: RUTAS.GRUPO_GEMELOS,
    title: 'menu.pagina.grupos-de-gemelos',
    loadComponent: () => import('src/app/pages/administracion/grupoDeGemelos/grupo-gemelos/grupo-gemelos.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },

  {
    path: RUTAS.VER_GRUPO_DE_GEMELOS,
    title: 'menu.pagina.detalle-del-grupo-de-gemelos',
    loadComponent: () =>
      import('src/app/pages/administracion/grupoDeGemelos/ver-grupo-de-gemelos/ver-grupo-de-gemelos.component'),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS],
    },
  },

  // Perfil - OPTIMIZADO: Usa un único resolver con caché en lugar de 13 resolvers individuales
  {
    path: `${RUTAS.PERFIL}/:id`,
    title: 'menu.pagina.perfil-de-usuario',
    loadComponent: () => import('src/app/pages/perfil/perfil.component').then((m) => m.PerfilComponent),
    resolve: {
      perfilData: PerfilOptimizadoResolver,
    },
  },
  // Informes
  {
    path: RUTAS.CREAR_TIPO_ACTIVIDAD,
    title: 'menu.pagina.tipos-de-actividad-eclesiastica',
    loadComponent: () =>
      import('src/app/pages/informes/crear-actividad/crear-actividad.component').then((m) => m.CrearActividadComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION_INFORMES,
    },
    resolve: { seccionInforme: SeccionInformeResolver },
  },
  {
    path: RUTAS.CREAR_CAMPO,
    title: 'menu.pagina.crear-campo',
    loadComponent: () =>
      import('src/app/pages/administracion/campo/crear-campo/crear-campo.component').then((m) => m.CrearCampoComponent),
    // Sin entrada de menú: mismos roles que `campos/:id` (mismo componente).
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ASISTENTE_OOTS,
      ],
    },
  },

  {
    path: RUTAS.CREAR_PAIS,
    title: 'menu.pagina.crear-pais',
    loadComponent: () =>
      import('src/app/pages/administracion/pais/crear-pais/crear-pais.component').then((m) => m.CrearPaisComponent),
    // Sin entrada de menú: mismos roles que `paises/:id` (mismo componente).
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.ASISTENTE_OOTS,
      ],
    },
  },
  {
    path: RUTAS.CREAR_ESTATUS,
    title: 'menu.pagina.estados-de-informe',
    loadComponent: () =>
      import('src/app/pages/informes/crear-status/crear-status.component').then((m) => m.CrearStatusComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_CONFIGURACION_INFORMES,
    },
  },
  {
    path: RUTAS.INFORME_ACTIVIDADES_ECLESIASTICAS,
    title: 'menu.pagina.informe-de-actividades-eclesiasticas',
    loadComponent: () =>
      import('src/app/pages/informes/informe-actividades/informe-actividades.component').then(
        (m) => m.InformeActividadesComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.INFORME_DIEZMOS,
    title: 'menu.pagina.informe-de-diezmos',
    loadComponent: () =>
      import('src/app/pages/informes/informe-diezmos/informe-diezmos.component').then((m) => m.InformeDiezmosComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.INFORME_LOGROS,
    title: 'menu.pagina.informe-de-logros',
    loadComponent: () =>
      import('src/app/pages/informes/informe-logros/informe-logros.component').then((m) => m.InformeLogrosComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.METAS,
    title: 'menu.pagina.informe-de-metas',
    loadComponent: () =>
      import('src/app/pages/informes/informe-metas/informe-metas.component').then((m) => m.InformeMetasComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.INFORME_VISITAS,
    title: 'menu.pagina.informe-de-visitas',
    loadComponent: () =>
      import('src/app/pages/informes/informe-visitas/informe-visitas.component').then((m) => m.InformeVisitasComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.SITUACION_VISITA,
    title: 'menu.pagina.situaciones-de-visita',
    loadComponent: () =>
      import('src/app/pages/informes/informe-situacion-visita/informe-situacion-visita.component').then(
        (m) => m.InformeSituacionVisitaComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.INFORME_ASPECTO_ESPIRITUAL,
    title: 'menu.pagina.informe-del-aspecto-espiritual',
    loadComponent: () =>
      import('src/app/pages/informes/informe-aspecto-espiritual/informe-aspecto-espiritual.component').then(
        (m) => m.InformeAspectoEspiritualComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.ASUNTO_PENDIENTE,
    title: 'menu.pagina.asuntos-pendientes',
    loadComponent: () =>
      import('src/app/pages/informes/informe-asunto-pendiente/informe-asunto-pendiente.component').then(
        (m) => m.InformeAsuntoPendienteComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  // informes pagina principal
  {
    path: RUTAS.INFORME,
    title: 'menu.pagina.informe-de-congregacion',
    loadComponent: () => import('src/app/pages/informes/informe/informe.component').then((m) => m.InformeComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  // Informe de práctica (capacitación): mismo componente que el informe real, en modo práctica.
  {
    path: RUTAS.INFORME_PRACTICA,
    title: 'menu.pagina.informe-de-practica',
    loadComponent: () => import('src/app/pages/informes/informe/informe.component').then((m) => m.InformeComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
      practica: true,
    },
  },
  {
    path: RUTAS.VER_INFORME,
    title: 'menu.pagina.consultar-informe',
    loadComponent: () =>
      import('src/app/pages/informes/ver-informe/ver-informe.component').then((m) => m.VerInformeComponent),
    canActivate: [RolesGuard],
    data: {
      role: ROLES_INFORME_PROPIO,
    },
  },
  {
    path: RUTAS.MIS_INFORMES,
    title: 'menu.pagina.mis-informes-anteriores',
    loadComponent: () =>
      import('src/app/pages/informes/mis-informes/mis-informes.component').then((m) => m.MisInformesComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Mis informes anteriores',
      role: [ROLES.OBRERO_CIUDAD, ROLES.OBRERO_CAMPO],
    },
  },
  {
    path: `${RUTAS.VER_INFORME}/:id`,
    title: 'menu.pagina.detalle-del-informe',
    loadComponent: () =>
      import('src/app/pages/informes/ver-informe/ver-informe.component').then((m) => m.VerInformeComponent),
    // Unión de las entradas que enlazan aquí: informe propio, mis informes, ver informes del país y dashboards.
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.PRUEBA_INFORMES,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CONGREGACION,
        ROLES.OBRERO_CAMPO,
      ],
    },
  },
  {
    path: RUTAS.VER_INFORMES_PAIS,
    title: 'menu.pagina.informes-del-pais',
    loadComponent: () =>
      import('src/app/pages/informes/ver-informes-pais/ver-informes-pais.component').then(
        (m) => m.VerInformesPaisComponent,
      ),
    canActivate: [RolesGuard],
    resolve: {
      congregaciones: CongregacionResolver,
      campos: CampoResolver,
    },
    data: {
      titulo: 'Ver Informes del País',
      supervisionPais: true,
      role: [ROLES.ADMINISTRADOR, ROLES.SUPERVISOR, ROLES.SUPERVISOR_LOCAL, ROLES.OBRERO_PAIS],
    },
  },
  {
    path: `${RUTAS.SOLICITUD_MULTIMEDIA}/:id`,
    title: 'menu.pagina.solicitud-de-acceso-a-servicios-en-linea',
    loadComponent: () =>
      import('src/app/pages/multimedia/solicitudes-multimedia/crear-solicitud-multimedia/crear-solicitud-multimedia.component').then(
        (m) => m.CrearSolicitudMultimediaComponent,
      ),
    // Unión de las dos entradas "Nueva Solicitud" (menús Multimedia y Multimedia LIVE).
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ADMINISTRADOR_MULTIMEDIA,
      ],
    },
    resolve: {
      nacionalidad: NacionalidadResolver,
      congregacion: CongregacionResolver,
      pais: PaisResolver,
      razonSolicitud: RazonSolicitudResolver,
      tipoEstudio: TipoEstudioResolver,
      opcionTransporte: OpcionTransporteResolver,
      parentesco: ParentescoResolver,
    },
  },
  {
    path: RUTAS.SOLICITUDES_MULTIMEDIA,
    title: 'menu.pagina.solicitudes-de-acceso',
    loadComponent: () =>
      import('src/app/pages/multimedia/solicitudes-multimedia/solicitud-multimedia/solicitud-multimedia.component').then(
        (m) => m.SolicitudMultimediaComponent,
      ),
    // Entrada del menú Multimedia más APROBADOR MULTIMEDIA, que llega desde sus notificaciones de solicitudes.
    canActivate: [RolesGuard],
    data: {
      // Listado global: el backend solo lo entrega a la administración de multimedia.
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA],
    },
    resolve: {
      tipoMiembro: TipoMiembroResolver,
      nacionalidad: NacionalidadResolver,
    },
  },
  {
    path: RUTAS.SOLICITUDES_MULTIMEDIA_PENDIENTES,
    title: 'menu.pagina.solicitudes-de-acceso-pendientes',
    loadComponent: () =>
      import('src/app/pages/multimedia/solicitudes-multimedia/solicitudes-pendiente/solicitudes-pendiente.component').then(
        (m) => m.SolicitudesPendienteComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      // Pantalla del aprobador: destino de las notificaciones de solicitudes.
      role: [
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.APROBADOR_MULTIMEDIA,
      ],
    },
    resolve: {
      tipoMiembro: TipoMiembroResolver,
      nacionalidad: NacionalidadResolver,
    },
  },
  {
    path: `${RUTAS.EVENTOS}/:id`,
    title: 'menu.pagina.configurar-evento-multimedia',
    loadComponent: () =>
      import('src/app/pages/multimedia/eventos-multimedia/configurar-eventos/configurar-eventos.component').then(
        (m) => m.ConfigurarEventosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA],
    },
  },
  {
    path: RUTAS.EVENTOS,
    title: 'menu.pagina.eventos-multimedia',
    loadComponent: () =>
      import('src/app/pages/multimedia/eventos-multimedia/eventos/eventos.component').then(
        (m) => m.EventosBibliotecaComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA],
    },
  },
  {
    path: `${RUTAS.CONFIGURAR_SERVICIOS_Y_VIGILIAS}/:id`,
    title: 'menu.pagina.editar-servicio-o-vigilia',
    loadComponent: () =>
      import('src/app/pages/multimedia/eventos-multimedia/configurar-eventos/configurar-eventos.component').then(
        (m) => m.ConfigurarEventosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.CONFIGURAR_SERVICIOS_Y_VIGILIAS,
    title: 'menu.pagina.configurar-servicios-y-vigilias',
    loadComponent: () =>
      import('src/app/pages/multimedia/eventos-multimedia/configurar-eventos/configurar-eventos.component').then(
        (m) => m.ConfigurarEventosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA, ROLES.ASISTENTE_OOTS],
    },
  },
  {
    path: RUTAS.BIBLIOTECA_SERVICIOS,
    title: 'menu.pagina.biblioteca-de-servicios',
    loadComponent: () =>
      import('src/app/pages/multimedia/biblioteca-multimedia/servicios/servicios.component').then(
        (m) => m.ServiciosComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.ASISTENTE_OOTS,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
        ROLES.ADMINISTRADOR_MULTIMEDIA,
        ROLES.MULTIMEDIA,
      ],
    },
  },
  {
    path: RUTAS.AGREGAR_BIBLIOTECA,
    title: 'menu.pagina.agregar-a-la-biblioteca',
    loadComponent: () =>
      import('src/app/pages/multimedia/biblioteca-multimedia/agregar-biblioteca/agregar-biblioteca.component').then(
        (m) => m.AgregarBibliotecaComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Agregar a Biblioteca',
      role: [ROLES.ADMINISTRADOR, ROLES.ADMINISTRADOR_MULTIMEDIA, ROLES.ASISTENTE_OOTS],
    },
  },

  {
    path: RUTAS.EVENTOS_EN_VIVO,
    title: 'menu.pagina.eventos-en-vivo',
    loadComponent: () =>
      import('src/app/pages/multimedia/eventos-multimedia/eventos-en-vivo/eventos-en-vivo.component').then(
        (m) => m.EventosEnVivoComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
      ],
    },
  },
  {
    path: RUTAS.DASHBOARD_OBRERO,
    title: 'menu.pagina.panel-del-obrero',
    loadComponent: () =>
      import('src/app/pages/dashboard-obrero/dashboard-obrero.component').then((m) => m.DashboardObreroComponent),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Dashboard de Obrero',
      role: [
        ROLES.ADMINISTRADOR,
        ROLES.ADMINISTRADOR_PAIS,
        ROLES.SUPERVISOR,
        ROLES.SUPERVISOR_LOCAL,
        ROLES.OBRERO_PAIS,
        ROLES.OBRERO_CIUDAD,
        ROLES.OBRERO_CAMPO,
      ],
    },
  },
  {
    path: RUTAS.DASHBOARD_INFORMES_OBRERO,
    title: 'menu.pagina.panel-de-informes-de-la-congregacion',
    loadComponent: () =>
      import('src/app/pages/administracion/reportes/dashboard-supervision/dashboard-supervision.component').then(
        (m) => m.DashboardSupervisionComponent,
      ),
    canActivate: [RolesGuard],
    data: {
      titulo: 'Dashboard de informes de la congregación',
      supervisionObrero: true,
      role: [ROLES.OBRERO_CIUDAD, ROLES.OBRERO_CAMPO],
    },
  },
];

export default childRoutes;
