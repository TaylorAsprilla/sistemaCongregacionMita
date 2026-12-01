import { ROLES } from 'src/app/routes/menu-items';
import { permisosDeSesion, tienePermiso } from './permisos.utils';

describe('utilidades de permisos', () => {
  describe('tienePermiso', () => {
    it('acepta cuando el usuario tiene alguno de los roles requeridos', () => {
      expect(tienePermiso([ROLES.SUPERVISOR, ROLES.OBRERO_PAIS], [ROLES.ADMINISTRADOR, ROLES.OBRERO_PAIS])).toBeTrue();
    });

    it('rechaza cuando no coincide ningún rol', () => {
      expect(tienePermiso([ROLES.AYUDANTE], [ROLES.ADMINISTRADOR, ROLES.ASISTENTE_OOTS])).toBeFalse();
    });

    it('normaliza mayúsculas y espacios en ambos lados', () => {
      expect(tienePermiso(['  administrador '], [ROLES.ADMINISTRADOR])).toBeTrue();
      expect(tienePermiso([ROLES.ADMINISTRADOR], [' Administrador  '])).toBeTrue();
      expect(tienePermiso(['obrero país'], [ROLES.OBRERO_PAIS])).toBeTrue();
    });

    it('no confunde roles que comparten prefijo', () => {
      expect(tienePermiso([ROLES.ADMINISTRADOR_PAIS], [ROLES.ADMINISTRADOR])).toBeFalse();
      expect(tienePermiso([ROLES.ADMINISTRADOR], [ROLES.ADMINISTRADOR_MULTIMEDIA])).toBeFalse();
    });

    it('rechaza listas vacías, nulas o indefinidas sin lanzar', () => {
      expect(tienePermiso([], [ROLES.ADMINISTRADOR])).toBeFalse();
      expect(tienePermiso([ROLES.ADMINISTRADOR], [])).toBeFalse();
      expect(tienePermiso(null, [ROLES.ADMINISTRADOR])).toBeFalse();
      expect(tienePermiso([ROLES.ADMINISTRADOR], undefined)).toBeFalse();
      expect(tienePermiso([null, undefined], [ROLES.ADMINISTRADOR])).toBeFalse();
    });
  });

  describe('permisosDeSesion', () => {
    it('devuelve los permisos del usuario', () => {
      const usuario = { usuarioPermiso: [{ permiso: ROLES.SUPERVISOR }, { permiso: ROLES.AYUDANTE }] };
      expect(permisosDeSesion(usuario, null)).toEqual([ROLES.SUPERVISOR, ROLES.AYUDANTE]);
    });

    it('no otorga permisos sin sesión en memoria', () => {
      expect(permisosDeSesion(null, null)).toEqual([]);
      expect(permisosDeSesion(undefined, undefined)).toEqual([]);
    });

    it('otorga solo MULTIMEDIA a las sesiones de congregación o QR', () => {
      expect(permisosDeSesion(null, { id: 1 })).toEqual([ROLES.MULTIMEDIA]);
    });

    it('un usuario con lista de permisos vacía no recibe MULTIMEDIA', () => {
      expect(permisosDeSesion({ usuarioPermiso: [] }, null)).toEqual([]);
    });
  });
});
