import { leerResumenCenso, normalizarRespuestaCenso, parametroEstadoCenso } from './censo';

describe('utilidades del censo', () => {
  const fila = (id: number, estado: string) => ({ id, estado }) as any;

  describe('leerResumenCenso', () => {
    it('devuelve los dos contadores cuando el servidor los envía', () => {
      expect(leerResumenCenso({ activos: 120, transcendieron: 4, otro: 1 })).toEqual({
        activos: 120,
        transcendieron: 4,
      });
    });

    it('devuelve null si falta o viene incompleto (backend anterior)', () => {
      expect(leerResumenCenso(undefined)).toBeNull();
      expect(leerResumenCenso(null)).toBeNull();
      expect(leerResumenCenso({ activos: 3 })).toBeNull();
      expect(leerResumenCenso({ activos: '3', transcendieron: 1 })).toBeNull();
    });
  });

  describe('parametroEstadoCenso', () => {
    it('solo añade el parámetro para la sección de transcendidos', () => {
      expect(parametroEstadoCenso()).toBe('');
      expect(parametroEstadoCenso('ACTIVO')).toBe('');
      expect(parametroEstadoCenso('TRANSCENDIO')).toBe('&estado=TRANSCENDIO');
    });

    it('con `siempre` también pide expresamente los activos (censo del ayudante)', () => {
      expect(parametroEstadoCenso('ACTIVO', true)).toBe('&estado=ACTIVO');
      expect(parametroEstadoCenso('TRANSCENDIO', true)).toBe('&estado=TRANSCENDIO');
      expect(parametroEstadoCenso(undefined, true)).toBe('');
    });
  });

  describe('normalizarRespuestaCenso', () => {
    it('conserva la lista, el total y el resumen del servidor', () => {
      const respuesta = {
        totalUsuarios: 2,
        usuarios: [fila(1, 'ACTIVO'), fila(2, 'ACTIVO')],
        estado: 'ACTIVO' as const,
        resumen: { activos: 2, transcendieron: 5 },
      };

      expect(normalizarRespuestaCenso(respuesta)).toEqual({
        totalUsuarios: 2,
        usuarios: respuesta.usuarios,
        estado: 'ACTIVO',
        resumen: { activos: 2, transcendieron: 5 },
      });
    });

    it('tolera una respuesta sin estado ni resumen', () => {
      const lista = normalizarRespuestaCenso({ totalUsuarios: 1, usuarios: [fila(1, 'ACTIVO')] });

      expect(lista.resumen).toBeNull();
      expect(lista.estado).toBe('ACTIVO');
      expect(lista.totalUsuarios).toBe(1);
    });

    it('tolera una respuesta vacía', () => {
      expect(normalizarRespuestaCenso(undefined, 'TRANSCENDIO')).toEqual({
        totalUsuarios: 0,
        usuarios: [],
        estado: 'TRANSCENDIO',
        resumen: null,
      });
    });

    it('si se pidieron transcendidos nunca devuelve feligreses activos (backend que ignora el parámetro)', () => {
      const lista = normalizarRespuestaCenso(
        { totalUsuarios: 3, usuarios: [fila(1, 'ACTIVO'), fila(2, 'TRANSCENDIO'), fila(3, 'ACTIVO')] },
        'TRANSCENDIO',
      );

      expect(lista.usuarios.map((usuario) => usuario.id)).toEqual([2]);
      expect(lista.totalUsuarios).toBe(1);
      expect(lista.estado).toBe('TRANSCENDIO');
    });
  });

  describe('sección de eliminados (ADMINISTRADOR)', () => {
    it('pide el estado ELIMINADO y conserva el contador solo si el servidor lo envía', () => {
      expect(parametroEstadoCenso('ELIMINADO')).toBe('&estado=ELIMINADO');
      expect(leerResumenCenso({ activos: 5, transcendieron: 1, eliminados: 3 })).toEqual({
        activos: 5,
        transcendieron: 1,
        eliminados: 3,
      });
      expect(leerResumenCenso({ activos: 5, transcendieron: 1 })).toEqual({ activos: 5, transcendieron: 1 });
    });

    it('si se pidieron eliminados solo conserva filas ELIMINADO (un backend anterior devolvería activos)', () => {
      const lista = normalizarRespuestaCenso(
        { totalUsuarios: 2, usuarios: [fila(1, 'ACTIVO'), fila(2, 'ELIMINADO')] },
        'ELIMINADO',
      );
      expect(lista.estado).toBe('ELIMINADO');
      expect(lista.usuarios.map((u) => u.id)).toEqual([2]);
      expect(lista.totalUsuarios).toBe(1);
    });
  });
});
