/** Control de un sondeo iniciado con `iniciarSondeoVisible`. */
export interface SondeoVisible {
  /** Detiene el temporizador y deja de escuchar los cambios de visibilidad. */
  detener(): void;
}

/**
 * Ejecuta `tarea` cada `intervaloMs` solo mientras la pestaña del navegador está visible.
 *
 * - La primera ejecución es inmediata (salvo `inmediato: false`).
 * - Con la pestaña oculta (`document.hidden`) no se ejecuta nada.
 * - Al volver a la pestaña se ejecuta una vez y el intervalo vuelve a contar desde ese momento.
 *
 * Quien lo inicia debe llamar a `detener()` al destruirse.
 */
export function iniciarSondeoVisible(
  tarea: () => void,
  intervaloMs: number,
  opciones: { inmediato?: boolean } = {},
): SondeoVisible {
  let temporizador: ReturnType<typeof setInterval> | undefined;

  const programar = (): void => {
    if (temporizador) clearInterval(temporizador);
    temporizador = setInterval(() => {
      if (!document.hidden) tarea();
    }, intervaloMs);
  };

  const alCambiarVisibilidad = (): void => {
    if (document.hidden) return;
    tarea();
    programar();
  };

  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  programar();
  if (opciones.inmediato !== false) tarea();

  return {
    detener: (): void => {
      if (temporizador) clearInterval(temporizador);
      temporizador = undefined;
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    },
  };
}
