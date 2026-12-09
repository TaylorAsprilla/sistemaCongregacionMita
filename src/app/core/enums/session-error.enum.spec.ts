import { getSessionErrorMessage, SessionErrorCode } from './session-error.enum';

describe('getSessionErrorMessage', () => {
  it('SESSION_INVALIDATED explica el cierre de sesión y es un código de sesión reconocido', () => {
    // El backend lo devuelve al invalidar una sesión; si falta aquí, el interceptor lo ignora y el
    // cliente sigue consultando con la sesión muerta.
    expect(Object.values(SessionErrorCode)).toContain('SESSION_INVALIDATED' as SessionErrorCode);

    const mensaje = getSessionErrorMessage(SessionErrorCode.SESSION_INVALIDATED);
    expect(mensaje.title).toBe('Sesión cerrada');
    expect(mensaje.message).toContain('Inicia sesión nuevamente');
    expect(mensaje.icon).toBe('info');
  });

  it('los códigos que redirigen sin modal siguen sin mensaje', () => {
    expect(getSessionErrorMessage(SessionErrorCode.SESSION_NOT_FOUND).title).toBe('');
    expect(getSessionErrorMessage(SessionErrorCode.NO_TOKEN).title).toBe('');
  });
});
