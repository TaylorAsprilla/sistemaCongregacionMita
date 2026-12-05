import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { NieveNavidadService } from './nieve-navidad.service';

interface Copo {
  izquierda: number;
  tamano: number;
  duracion: number;
  retraso: number;
  deriva: number;
  opacidad: number;
}

/** Temporada navideña: del 1 de diciembre al 6 de enero. */
export function esTemporadaNavidena(fecha: Date = new Date()): boolean {
  const mes = fecha.getMonth();
  const dia = fecha.getDate();
  return mes === 11 || (mes === 0 && dia <= 6);
}

/**
 * Nieve decorativa, discreta y oculta durante la transmisión en vivo. No intercepta clics (pointer-events: none) y se desactiva
 * con "reducir movimiento" del sistema operativo.
 */
@Component({
  selector: 'app-nieve-navidad',
  standalone: true,
  templateUrl: './nieve-navidad.component.html',
  styleUrls: ['./nieve-navidad.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NieveNavidadComponent {
  readonly suprimida = inject(NieveNavidadService).suprimida;
  readonly activa = esTemporadaNavidena();
  readonly copos: Copo[] = this.activa ? this.generarCopos(24) : [];

  private generarCopos(cantidad: number): Copo[] {
    return Array.from({ length: cantidad }, () => ({
      izquierda: Math.random() * 100,
      tamano: 3 + Math.random() * 5,
      duracion: 8 + Math.random() * 10,
      retraso: -Math.random() * 18,
      deriva: -30 + Math.random() * 60,
      opacidad: 0.4 + Math.random() * 0.4,
    }));
  }
}
