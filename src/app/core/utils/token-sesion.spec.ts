import { leerSessionIdDelToken } from './token-sesion';

describe('leerSessionIdDelToken', () => {
  const token = (contenido: unknown) =>
    `cabecera.${btoa(JSON.stringify(contenido)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.firma`;

  it('devuelve el sessionId del contenido del token', () => {
    expect(leerSessionIdDelToken(token({ id: 7, sessionId: 'abc-123' }))).toBe('abc-123');
  });

  it('devuelve null si el token falta, está mal formado o no trae sessionId', () => {
    expect(leerSessionIdDelToken('')).toBeNull();
    expect(leerSessionIdDelToken(null)).toBeNull();
    expect(leerSessionIdDelToken('sin-puntos')).toBeNull();
    expect(leerSessionIdDelToken('a.%%%.c')).toBeNull();
    expect(leerSessionIdDelToken(token({ id: 7 }))).toBeNull();
    expect(leerSessionIdDelToken(token({ sessionId: 42 }))).toBeNull();
  });
});
