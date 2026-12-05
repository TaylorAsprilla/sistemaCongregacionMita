import { ChangeDetectionStrategy, Component } from '@angular/core';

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
 * Nieve decorativa. No intercepta clics (pointer-events: none) y se desactiva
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
  readonly activa = esTemporadaNavidena();
  readonly copos: Copo[] = this.activa ? this.generarCopos(40) : [];

  private generarCopos(cantidad: number): Copo[] {
    return Array.from({ length: cantidad }, () => ({
      izquierda: Math.random() * 100,
      tamano: 4 + Math.random() * 8,
      duracion: 8 + Math.random() * 10,
      retraso: -Math.random() * 18,
      deriva: -30 + Math.random() * 60,
      opacidad: 0.5 + Math.random() * 0.5,
    }));
  }
}
