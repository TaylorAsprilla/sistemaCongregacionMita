import { Routes } from '@angular/router';
import { provideTranslocoScope } from '@jsverse/transloco';

import LoginComponent from './login/login.component';
import RecuperarCuentaComponent from './recuperar-cuenta/recuperar-cuenta.component';
import CambiarPasswordComponent from './cambiar-password/cambiar-password.component';

// Las pantallas de autenticación cargan sus textos del scope `auth` (assets/i18n/{idioma}/auth.json).
const traduccionesAuth = [provideTranslocoScope('auth')];

const routes: Routes = [
  {
    path: 'login',
    title: (route) => (route.queryParamMap.get('ticket') ? 'menu.pagina.acceso-qr' : 'menu.pagina.iniciar-sesion'),
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
    component: LoginComponent,
    providers: traduccionesAuth,
  },
  {
    path: 'recuperar-cuenta',
    component: RecuperarCuentaComponent,
    title: 'menu.pagina.recuperar-cuenta',
    providers: traduccionesAuth,
  },
  {
    path: 'nueva-contrasena/:token',
    component: CambiarPasswordComponent,
    title: 'menu.pagina.crear-nueva-contrasena',
    providers: traduccionesAuth,
  },
];

export default routes;
