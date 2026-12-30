# Sistemacmi

This project was generated with [Angular CLI](https://github.com/angular/angular-cli) version 13.1.4.

## Development server

Run `ng serve` for a dev server. Navigate to `http://localhost:4200/`. The app will automatically reload if you change any of the source files.

## Code scaffolding

Run `ng generate component component-name` to generate a new component. You can also use `ng generate directive|pipe|service|class||interface|enum|module`.

## Build

Run `ng build` to build the project. The build artifacts will be stored in the `dist/` directory.

## Running unit tests

Run `ng test` to execute the unit tests via [Karma](https://karma-runner.github.io).

### Solicitudes por enfermedad

Se deben responder las cuatro preguntas: persona encamada, enfermedad
discapacitante, inmunosupresión e impedimento total para salir de casa.
Al menos una respuesta debe ser Sí; cuatro respuestas No bloquean el envío.
Los datos del encargado se solicitan solo si la persona está encamada.
El backend requiere la migración `013-solicitud-enfermedad.sql` antes del despliegue.

### Centro de notificaciones

Campana en la barra superior (`li[app-notificaciones-campana]`) y pantalla `/sistema/notificaciones` ("Mis notificaciones"). `NotificacionService` sondea el contador cada 60 s con la pestaña visible. El backend requiere la migración `017-notificaciones.sql` antes del despliegue; el detalle de eventos y destinatarios está en `docs/NOTIFICACIONES.md` del backend. Pruebas: `npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.notificaciones.spec.json --include=<specs>`.

### Tour guiado de la fotografía

El tour se muestra una sola vez por usuario. Que ya lo vio se guarda en `usuario.fotoTourVisto`, por lo que el backend requiere la migración `016-usuario-foto-tour-visto.sql` antes del despliegue (sin ella el tour usa solo el respaldo del navegador y se repetiría entre navegadores).

### Formato del número Mita

Las vistas muestran el número Mita con punto como separador de miles (`1.234`),
mediante el pipe `numeroMita`. Los mensajes generados en el frontend usan
`formatearNumeroMita`. Este formato es solo visual: no se aplica a entradas,
búsquedas, enlaces, datos enviados a la API ni correos del backend.

### Títulos de las páginas

Las rutas definen `title` con la clave de traducción del nombre de cada página
(`menu.pagina.*`). `PageTitleStrategy` la traduce, aplica el formato
`Página | CMAR LIVE`, antepone `PRUEBAS · ` cuando `environment.production` es falso
y recalcula el título al cambiar de idioma. El login distingue `Acceso QR` si recibe
un ticket e `Iniciar sesión` en caso contrario. Los títulos no incluyen
nombres de usuarios, identificadores, tickets ni tokens.
Las migas de navegación conservan sus datos visuales y no modifican el título
de la pestaña. Al añadir una página, definir su `title` en la ruta.

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.titles.spec.json --include=src/app/core/services/page-title.strategy.spec.ts
```

### Pruebas enfocadas de informes

Desde este directorio, con Chrome instalado, ejecute:

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.informes.spec.json --include='src/app/pages/informes/informe/informe.component.spec.ts'
```

El `tsconfig.informes.spec.json` delimita la compilación de pruebas del flujo de informes. Para cubrir los cambios relacionados, agregue argumentos `--include` con estos archivos:

- `src/app/services/informe/informe.service.spec.ts`
- `src/app/components/contexto-informe/contexto-informe.component.spec.ts`
- `src/app/pages/informes/informe-metas/informe-metas.component.spec.ts`

## Flujo de informes trimestrales

- Seleccione la Congregación antes de diligenciar sus secciones. Al cambiar de informe se cancela la consulta anterior; una respuesta tardía no puede reemplazar la selección actual.
- Los nueve editores muestran una línea compartida con tipo y nombre de Congregación y trimestre del informe activo. El contexto se conserva en la sesión y se recupera desde el informe si falta tras recargar. Sin selección activa, este componente no consulta otro informe.
- Guardar registros y revisar una sección son acciones distintas. Desde el informe principal, **Marcar revisada** registra la revisión explícita; **Sin novedades** solicita confirmación y deja constancia de que no hay novedades, sin borrar registros existentes.
- Antes del cierre manual se actualiza el resumen y se muestran Congregación, período, responsables y secciones con datos, revisadas, sin novedades y pendientes. Las secciones pendientes generan una advertencia, pero no impiden cerrar un informe incompleto. El cierre conserva el registro histórico y deshabilita su edición.
- **Ver historial de cambios** permite consultar actor, fecha, sección y detalle de los cambios autorizados del informe seleccionado.
- Las metas pendientes se consultan por el ámbito del informe actual, no por su creador. Completar una meta de un informe anterior primero crea su continuación en el informe abierto y luego completa esa continuación; no modifica la meta del informe histórico.

### Informes de práctica (capacitación)

**Crear informe → Informe de práctica** (`/sistema/informe-practica`) reutiliza el componente del informe real en modo práctica, con una franja de aviso. Cada obrero practica sobre su propia Congregación con el informe completo (las nueve secciones) sin tocar datos reales: el informe de práctica es solo suyo, no lo ve el supervisor, no vence ni genera avisos, se puede cerrar para ensayar la entrega y se puede eliminar para empezar de cero. Aparece en **Mis informes anteriores** con la etiqueta **Práctica**.

- **Migración:** requiere `022-informe-prueba.sql` del backend. Aplicarla **antes** de desplegar el backend y este frontend (ver `migrations/README.md` y `docs/INFORMES-PRUEBA.md` del backend).
- Los editores de sección vuelven a la página correcta con `InformeService.rutaPaginaInforme` (real o práctica según el informe activo).
- **ADMINISTRADOR:** botón *Borrar todos los informes de práctica* en la página de práctica, y el interruptor *Incluir informes de práctica* en el Dashboard de Supervisión (no se recuerda entre visitas). También existe la variable `INFORMES_PRUEBA_EN_ESTADISTICAS` del backend, que los incluye para todos; apagarla al terminar la capacitación.

### Visitas por Obrero y diaconizas, totales y censo de eliminados

- **Visitas realizadas:** cada mes registra los cuatro contadores (hogares, OOTS, hospitales, vía remota) por separado para el **Obrero encargado** y para las **diaconizas**. Los registros anteriores cuentan como del Obrero y quedan con 0 en diaconizas. **Migración:** requiere `023-visita-diaconizas.sql` del backend; aplicarla **antes** de desplegar el backend y este frontend. El Dashboard de Supervisión suma ambos contadores.
- **Ver informe y PDF:** fila TOTAL en actividades eclesiásticas (asistencia total y promedio), visitas (Obrero, diaconizas y total general) y actividades económicas, más el cuadro *Resumen del trimestre* al final. Es solo cálculo en el cliente.
- **Censo de los obreros:** además de *Transcendieron*, ven la pestaña *Eliminados* de su propio ámbito (la sesión lo define en el backend). Es solo de consulta: no muestra quién eliminó ni ofrece *Reactivar*; eso sigue siendo exclusivo del ADMINISTRADOR en el censo general. El censo del ayudante no cambia.

## Rol principal del usuario conectado

El menú del encabezado enlaza Perfil y Cambiar contraseña mediante rutas absolutas
bajo `/sistema`, independientemente de la página actual. Mis informes enlaza
`/sistema/mis-informes` y solo se ofrece a obrero de ciudad o de campo, conforme
al guard existente. Configuración no se muestra mientras no exista una pantalla
para esa función. Cerrar sesión conserva el cierre gestionado por UsuarioService.

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.header.spec.json --include=src/app/shared/header/header.component.spec.ts
```

El menú de perfil del encabezado y el panel lateral muestran una única insignia debajo del nombre del usuario. Se selecciona el primer permiso presente en este orden: **ADMINISTRADOR > ADMINISTRADOR PAÍS > ADMINISTRADOR MULTIMEDIA > COMITE RECTOR > SUPERVISOR > SUPERVISOR LOCAL > ASISTENTE OOTS > APROBADOR MULTIMEDIA > OBRERO PAÍS > OBRERO CIUDAD > OBRERO CAMPO > AYUDANTE > MULTIMEDIA > USUARIO > PRUEBA INFORMES**.

La selección ignora diferencias de mayúsculas, acentos y espacios externos. Sin un rol reconocido no se muestra la insignia, incluidas las sesiones QR o multimedia que no tengan un usuario con permisos. Esta prioridad es solo visual: no agrega, quita ni cambia permisos de acceso.

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.perfil.spec.json --include=src\app\shared\rol-usuario\rol-usuario.component.spec.ts
```

## Excel de solicitudes multimedia

El botón **Exportar** utiliza los permisos del usuario conectado:

- Solo el permiso exacto **ADMINISTRADOR** permite exportar el Excel completo de auditoría y ver su advertencia de datos sensibles. Se descarga una fila por cada solicitud del historial de los usuarios filtrados, incluyendo todas las páginas y estados anteriores.
- Los demás permisos, incluidos **OBRERO PAÍS**, **OBRERO CIUDAD**, **ADMINISTRADOR PAÍS** y **ADMINISTRADOR MULTIMEDIA**, descargan el Excel básico: `Numero_mita`, `Nombre`, `Email`, `Celular`, `Congregacion`, `Campo` y `Estado`, más `Razon_solicitud`, `Otra_razon`, `Usuario_registra`, `Fecha_registro`, `Fecha_aprobacion`, `Duracion_aprobada_dias` y `Aprobado_hasta`. Se descarga una fila por usuario filtrado, con los datos de su última solicitud. No incluye quién aprobó (ni su identificador), detalles adicionales de salud ni historial. El motivo y la otra razón son textos registrados en la solicitud y pueden contener información personal.

Ambas exportaciones respetan los filtros actuales e incluyen todas las páginas. El filtro de estado selecciona usuarios por su última solicitud. Si un usuario tiene varios permisos, basta con que uno sea **ADMINISTRADOR** para habilitar la exportación completa. Este cambio limita el contenido del Excel, no los permisos existentes de consulta de solicitudes en pantalla o mediante la API.

El Excel completo incluye identificadores de usuario y solicitud, contacto y domicilio, ubicación congregacional y obreros responsables, motivos y detalles de transporte, salud, cuidador, estudios y base militar, observaciones, motivo de negación, verificación de correo, aceptación de términos, fechas y usuarios que registraron o aprobaron. Los datos personales y congregacionales corresponden a la información actual del usuario, no a una copia histórica al momento de la solicitud.

Los campos sin información quedan vacíos; los booleanos se muestran como **Sí/No**. Las fechas conservan el formato de la API (las marcas de tiempo ISO incluyen zona horaria). `Fecha_aprobacion` registra el instante de la última aprobación o renovación y `Duracion_aprobada_dias` el intervalo entre ese instante y el vencimiento, con hasta seis decimales; no es el tiempo sugerido. `Aprobado_hasta` (o `Fecha_vencimiento_aprobacion` en auditoría) es el vencimiento del acceso. Los históricos sin fecha y duración verificables quedan vacíos: nunca se calculan desde la última actualización. La última actualización no equivale a un historial de cambios. No se exportan contraseñas. El archivo completo contiene información personal y de salud y debe manejarse exclusivamente por personal autorizado para auditoría interna.

Antes de desplegar el backend debe aplicarse la migración `011-solicitud-multimedia-fecha-aprobacion.sql` de ese proyecto. Agrega dos columnas nulas y no modifica ni infiere datos históricos.

Pruebas enfocadas:

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.multimedia.spec.json --include=src\app\components\solicitudes-multimedia\solicitudes-multimedia.component.spec.ts
```

## Fotografía de perfil

El perfil propio permite subir, recortar (1:1, vista circular), cambiar y eliminar la fotografía
(`FotoPerfilEditorComponent`). `AvatarUsuarioComponent` (`<app-avatar-usuario>`) es el único
lugar que dibuja avatares: muestra la foto o las iniciales y se actualiza al instante cuando
`FotoPerfilService.cambio` emite. Las URLs firmadas se piden en lote y se cachean en
`FotoPerfilService`. Requiere el backend con `FOTOS_PERFIL_BUCKET` configurado
(ver `docs/FOTO-PERFIL.md` del backend).

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.foto-perfil.spec.json --include=src/app/core/utils/foto-perfil.spec.ts --include=src/app/core/services/foto-perfil.service.spec.ts --include=src/app/shared/avatar-usuario/avatar-usuario.component.spec.ts --include=src/app/components/foto-perfil-editor/foto-perfil-editor.component.spec.ts --include=src/app/shared/header/header.component.spec.ts
```

## Idiomas de la interfaz

La interfaz está disponible en español (`es`, por defecto y de respaldo), inglés (`en`), francés (`fr`) e
italiano (`it`) con [Transloco](https://jsverse.gitbook.io/transloco). El selector (`<app-selector-idioma>`)
está en la cabecera y en las pantallas de acceso; el cambio es inmediato, sin recargar ni cerrar sesión.
En esta primera entrega están traducidos la cabecera, el menú lateral, los títulos de página, el pie, las
pantallas de autenticación y la página 404. El resto de los módulos sigue en español.

- Textos: `src/assets/i18n/{es,en,fr,it}/{comun,menu,auth}.json`, con las mismas claves en los cuatro idiomas.
  `comun` y `menu` se cargan al inicio; `auth` es el scope de las rutas de autenticación.
- Claves por significado, en minúsculas con guiones y puntos (`comun.boton.cancelar`, `menu.censo`,
  `auth.login.titulo`) y parámetros con nombre (`{{nombre}}`). No concatenar trozos de frases.
- El `title` de cada ruta y de cada entrada de `menu-items.ts` es una clave (`menu.pagina.*`, `menu.*`).
  El menú lateral identifica sus entradas por `id`, no por el texto.
- Una clave que falte en un idioma se muestra en español.
- `IdiomaService` resuelve el idioma en este orden: selección manual (`localStorage['idioma']`, se conserva
  al cerrar sesión), idioma del perfil (`idiomaPreferido` en las respuestas de `POST /login` y
  `GET /login/renew`), idioma del navegador y español. Al cambiarlo con sesión de usuario envía
  `PUT /preferencias/idioma`; si el backend aún no lo admite, el cambio local se mantiene.
- No se traducen los mensajes del servidor, los nombres propios, «CMAR LIVE», «Congregación Mita» ni los
  nombres de permiso. El glosario propuesto está en `docs/GLOSARIO-IDIOMAS.md`.

### Bandera de cada idioma

La bandera que acompaña a cada idioma en el selector depende del país del usuario: **si el idioma se habla
en su país se muestra la bandera de ese país; si no, la bandera general del idioma** (Español → España,
English → Estados Unidos, Français → Francia, Italiano → Italia). Solo cambia la imagen: no interviene en
la detección, la prioridad ni la persistencia del idioma.

| País del usuario | Español | English | Français | Italiano |
| --- | --- | --- | --- | --- |
| Colombia, República Dominicana, México, Panamá, Costa Rica, El Salvador, Venezuela, Ecuador, Chile, Puerto Rico | la del propio país | US | FR | IT |
| España | ES | US | FR | IT |
| Estados Unidos | ES | US | FR | IT |
| Canadá | ES | CA | CA | IT |
| Italia | ES | US | FR | IT |
| No reconocido o sin país | ES | US | FR | IT |

- La tabla está, como datos, solo en `src/app/core/i18n/banderas-idioma.ts`: `BANDERA_GENERAL` (bandera
  general por idioma) y `PAISES_CON_BANDERA_PROPIA` (por idioma, los países donde lleva la bandera del
  propio país). La función pura `banderaDeIdioma(idioma, paisIso)` devuelve el código ISO de la bandera.
- País del usuario (`IdiomaService.pais`, un signal):
  1. Sesión de un usuario: el país de su congregación (`usuarioCongregacionPais[0].pais`, convertido a ISO
     con `obtenerCodigoIsoPais`). `UsuarioService` lo informa con `establecerPaisSesion` al iniciar o
     renovar la sesión y lo borra al cerrarla.
  2. Sesión de congregación o QR: solo se conoce el identificador numérico del país (`pais_id`), no su
     nombre, así que se trata como «sin país» y se pasa al punto 3.
  3. Sin sesión o sin país reconocido: la región de la primera etiqueta de `navigator.languages` que la
     traiga (`es-CO` → `CO`, `fr-CA` → `CA`). Sin región, país desconocido y banderas generales.
  No se usa geolocalización por IP ni la del navegador.
- Imágenes: se piden a `environment.banderas_url` (el mismo origen que las banderas del censo), con tamaño
  fijo y `alt=""` (son decorativas). Si la imagen no carga se muestra el SVG local de la bandera general
  del idioma (`src/assets/i18n/banderas/{es,us,fr,it}.svg`) y, si tampoco, solo el código del idioma.
- Añadir un país: añade su código ISO al idioma (o idiomas) que corresponda en `PAISES_CON_BANDERA_PROPIA`
  y, si es un país nuevo en la plataforma, su nombre y código en `obtenerCodigoIsoPais`
  (`src/app/core/utils/banderas-paises.utils.ts`). Añade la fila al spec `banderas-idioma.spec.ts`. No hace
  falta ningún SVG ni tocar el selector.

Después de editar cualquier archivo de traducción:

```powershell
npm run i18n:version     # recalcula la versión anticaché (los assets no llevan hash)
npm run i18n:verificar   # falla si faltan o sobran claves, si difieren los parámetros o si el código usa una clave inexistente
```

Los specs de componentes con textos traducidos importan `proveerTranslocoPruebas()`
(`src/app/testing/transloco-testing.ts`).

```powershell
npm test -- --watch=false --browsers=ChromeHeadless --ts-config=tsconfig.idiomas.spec.json --include=src/app/core/i18n/banderas-idioma.spec.ts --include=src/app/core/services/idioma.service.spec.ts --include=src/app/shared/selector-idioma/selector-idioma.component.spec.ts --include=src/app/services/usuario/usuario.service.idioma.spec.ts --include=src/app/core/services/page-title.strategy.spec.ts --include=src/app/shared/sidebar/sidebar.component.spec.ts
```

## Running end-to-end tests

Run `ng e2e` to execute the end-to-end tests via a platform of your choice. To use this command, you need to first add a package that implements end-to-end testing capabilities.

## Further help

To get more help on the Angular CLI use `ng help` or go check out the [Angular CLI Overview and Command Reference](https://angular.io/cli) page.
