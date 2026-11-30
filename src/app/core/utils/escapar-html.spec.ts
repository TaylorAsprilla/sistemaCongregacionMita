import { escaparHtml, quitarEtiquetasHtml } from './escapar-html';

describe('escaparHtml', () => {
  it('escapa los caracteres con significado en HTML', () => {
    expect(escaparHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
    );
  });

  it('deja intacto el texto sin caracteres especiales', () => {
    expect(escaparHtml('Congregación Mita – Cayey 1.234')).toBe('Congregación Mita – Cayey 1.234');
  });

  it('convierte nulos e indefinidos en cadena vacía', () => {
    expect(escaparHtml(null)).toBe('');
    expect(escaparHtml(undefined)).toBe('');
  });

  it('acepta valores que no son cadenas', () => {
    expect(escaparHtml(42)).toBe('42');
    expect(escaparHtml(0)).toBe('0');
  });

  it('el resultado no se interpreta como etiquetas al insertarlo en innerHTML', () => {
    const contenedor = document.createElement('div');
    contenedor.innerHTML = `<b>${escaparHtml('<script>alert(1)</script>')}</b>`;
    expect(contenedor.querySelector('script')).toBeNull();
    expect(contenedor.textContent).toBe('<script>alert(1)</script>');
  });
});

describe('quitarEtiquetasHtml', () => {
  it('elimina las etiquetas y normaliza los espacios', () => {
    expect(quitarEtiquetasHtml('El vínculo ha <b>expirado.</b>\n   </p><p> Vuelva a intentarlo</p>')).toBe(
      'El vínculo ha expirado. Vuelva a intentarlo',
    );
  });

  it('devuelve cadena vacía para nulos e indefinidos', () => {
    expect(quitarEtiquetasHtml(null)).toBe('');
    expect(quitarEtiquetasHtml(undefined)).toBe('');
  });

  it('no deja etiquetas ejecutables', () => {
    expect(quitarEtiquetasHtml('Enviado a <img src=x onerror=alert(1)>Ana')).toBe('Enviado a Ana');
  });
});
