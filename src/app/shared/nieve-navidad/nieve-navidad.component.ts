import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NieveNavidadService } from './nieve-navidad.service';

type Capa = 'lejana' | 'media' | 'cercana';

interface Copo {
  capa: Capa;
  /** Cristal con forma de copo (solo en la capa cercana); el resto son copos suaves y redondos. */
  cristal: boolean;
  izquierda: number;
  tamano: number;
  opacidad: number;
  duracionCaida: number;
  retrasoCaida: number;
  duracionVaiven: number;
  retrasoVaiven: number;
  amplitud: number;
  giro: number;
}

/** Temporada navideña: del 1 de diciembre al 6 de enero. */
export function esTemporadaNavidena(fecha: Date = new Date()): boolean {
  const mes = fecha.getMonth();
  const dia = fecha.getDate();
  return mes === 11 || (mes === 0 && dia <= 6);
}

const entre = (min: number, max: number): number => min + Math.random() * (max - min);

/** Cantidad y rango de cada capa. Lo lejano es pequeño, lento y tenue; lo cercano, grande, rápido y suave. */
const CAPAS: { capa: Capa; cantidad: number; tamano: [number, number]; opacidad: [number, number]; caida: [number, number] }[] = [
  { capa: 'lejana', cantidad: 16, tamano: [2, 3.5], opacidad: [0.45, 0.7], caida: [20, 30] },
  { capa: 'media', cantidad: 12, tamano: [4, 6.5], opacidad: [0.65, 0.9], caida: [13, 19] },
  { capa: 'cercana', cantidad: 7, tamano: [11, 17], opacidad: [0.7, 0.95], caida: [8, 12] },
];

/**
 * Nieve decorativa con profundidad: tres capas, vaivén al caer y algunos cristales que giran.
 * No intercepta clics, se recorta sobre la transmisión en vivo y se oculta con "reducir movimiento".
 * Solo se animan `transform` (GPU); no hay filtros ni sombras animadas.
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
  private readonly zonaSinNieve = inject(NieveNavidadService).zona;
  readonly copos: Copo[] = this.activa ? this.generarCopos() : [];

  /** Recorta el rectángulo de la transmisión en vivo (agujero en el recorte de toda la ventana). */
  readonly recorte = computed(() => {
    const z = this.zonaSinNieve();
    if (!z) return null;
    const x2 = z.x + z.ancho;
    const y2 = z.y + z.alto;
    return `polygon(0 0, 0 100%, ${z.x}px 100%, ${z.x}px ${z.y}px, ${x2}px ${z.y}px, ${x2}px ${y2}px, ${z.x}px ${y2}px, ${z.x}px 100%, 100% 100%, 100% 0)`;
  });

  private generarCopos(): Copo[] {
    const copos: Copo[] = [];
    for (const c of CAPAS) {
      for (let i = 0; i < c.cantidad; i++) {
        const caida = entre(...c.caida);
        copos.push({
          capa: c.capa,
          cristal: c.capa === 'cercana' && i % 2 === 0,
          izquierda: entre(-2, 100),
          tamano: entre(...c.tamano),
          opacidad: entre(...c.opacidad),
          duracionCaida: caida,
          retrasoCaida: -entre(0, caida),
          duracionVaiven: entre(3.5, 7),
          retrasoVaiven: -entre(0, 7),
          // Lo cercano se mueve más de lado que lo lejano.
          amplitud: c.capa === 'cercana' ? entre(24, 48) : c.capa === 'media' ? entre(12, 26) : entre(5, 12),
          giro: Math.random() < 0.5 ? -1 : 1,
        });
      }
    }
    return copos;
  }
}
