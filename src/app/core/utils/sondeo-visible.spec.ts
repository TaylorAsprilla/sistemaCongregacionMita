import { SondeoVisible, iniciarSondeoVisible } from './sondeo-visible';

describe('iniciarSondeoVisible', () => {
  let oculta: jasmine.Spy;
  let tarea: jasmine.Spy;
  let sondeo: SondeoVisible | undefined;

  const cambiarVisibilidad = (estaOculta: boolean) => {
    oculta.and.returnValue(estaOculta);
    document.dispatchEvent(new Event('visibilitychange'));
  };

  beforeEach(() => {
    jasmine.clock().install();
    oculta = spyOnProperty(document, 'hidden', 'get').and.returnValue(false);
    tarea = jasmine.createSpy('tarea');
  });

  afterEach(() => {
    sondeo?.detener();
    sondeo = undefined;
    jasmine.clock().uninstall();
  });

  it('ejecuta la tarea de inmediato y luego en cada intervalo', () => {
    sondeo = iniciarSondeoVisible(tarea, 30_000);
    expect(tarea).toHaveBeenCalledTimes(1);

    jasmine.clock().tick(29_999);
    expect(tarea).toHaveBeenCalledTimes(1);
    jasmine.clock().tick(1);
    expect(tarea).toHaveBeenCalledTimes(2);
    jasmine.clock().tick(30_000);
    expect(tarea).toHaveBeenCalledTimes(3);
  });

  it('con `inmediato: false` espera al primer intervalo', () => {
    sondeo = iniciarSondeoVisible(tarea, 30_000, { inmediato: false });
    expect(tarea).not.toHaveBeenCalled();
    jasmine.clock().tick(30_000);
    expect(tarea).toHaveBeenCalledTimes(1);
  });

  it('se pausa con la pestaña oculta y refresca al volver', () => {
    sondeo = iniciarSondeoVisible(tarea, 30_000, { inmediato: false });

    cambiarVisibilidad(true);
    jasmine.clock().tick(120_000);
    expect(tarea).not.toHaveBeenCalled();

    cambiarVisibilidad(false);
    expect(tarea).toHaveBeenCalledTimes(1);

    // El intervalo vuelve a contar desde el regreso.
    jasmine.clock().tick(29_999);
    expect(tarea).toHaveBeenCalledTimes(1);
    jasmine.clock().tick(1);
    expect(tarea).toHaveBeenCalledTimes(2);
  });

  it('al detenerlo no vuelve a ejecutar la tarea ni escucha la visibilidad', () => {
    sondeo = iniciarSondeoVisible(tarea, 30_000, { inmediato: false });
    sondeo.detener();

    jasmine.clock().tick(90_000);
    cambiarVisibilidad(false);
    expect(tarea).not.toHaveBeenCalled();
  });
});
