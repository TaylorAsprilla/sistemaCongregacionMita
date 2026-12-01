import { ROLES } from 'src/app/routes/menu-items';

// Sidebar route metadata
export interface RouteInfo {
  path: string;
  /** Identificador estable de la entrada (no se traduce ni se muestra). */
  id: string;
  /** Clave de traducción del texto visible (`menu.*`). */
  title: string;
  icon?: string;
  class?: string;
  extralink?: boolean;
  requiresActiveReport?: boolean;
  role?: ROLES[];
  submenu?: RouteInfo[];
}
