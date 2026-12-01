import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  EstadoCongregacionesPais,
  EstadoCongregacionesTotales,
  FiltroEstadoCongregaciones,
  etiquetaObservacion,
} from 'src/app/core/interfaces/dashboard-supervision.interface';

export interface TarjetaEstadoPais {
  clave: string;
  pais_id: number | null;
  /** Nombre del país; `null` en la tarjeta de totales. */
  pais: string | null;
  titulo: string;
  congregaciones: number;
  conAtencion: number;
  conFavorables: number;
  tipos: { clave: string; etiqueta: string; cantidad: number }[];
}

/**
 * Resumen por país del estado de las congregaciones. Describe cuántas congregaciones tienen puntos de
 * atención o aspectos favorables; no clasifica ni ordena países por cantidad (orden alfabético).
 */
@Component({
  selector: 'app-resumen-estado-paises',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './resumen-estado-paises.component.html',
  styleUrls: ['./resumen-estado-paises.component.scss'],
})
export class ResumenEstadoPaisesComponent {
  paises = input<EstadoCongregacionesPais[]>([]);
  totales = input<EstadoCongregacionesTotales | null>(null);
  filtrar = output<FiltroEstadoCongregaciones>();

  /** Hay más de un país en el alcance: se muestra una tarjeta por país y una línea de totales. */
  readonly variosPaises = computed(() => (this.paises() ?? []).length > 1);

  readonly tarjetas = computed<TarjetaEstadoPais[]>(() => {
    const paises = [...(this.paises() ?? [])].sort((a, b) =>
      (a.pais ?? '').localeCompare(b.pais ?? '', 'es', { sensitivity: 'base' }),
    );
    if (paises.length) {
      return paises.map((p) => this.tarjeta(`pais-${p.pais_id ?? p.pais}`, p.pais_id, p.pais, p.pais, p));
    }
    const t = this.totales();
    return t && t.congregaciones ? [this.tarjeta('totales', null, null, 'Total del alcance', t)] : [];
  });

  private tarjeta(
    clave: string,
    pais_id: number | null,
    pais: string | null,
    titulo: string,
    datos: Omit<EstadoCongregacionesTotales, 'favorablesPorTipo'>,
  ): TarjetaEstadoPais {
    const tipos = Object.entries(datos.atencionPorTipo ?? {})
      .filter(([, cantidad]) => Number(cantidad) > 0)
      .map(([tipo, cantidad]) => ({ clave: tipo, etiqueta: etiquetaObservacion(tipo), cantidad: Number(cantidad) }))
      .sort((a, b) => b.cantidad - a.cantidad || a.etiqueta.localeCompare(b.etiqueta, 'es'));
    return {
      clave,
      pais_id,
      pais,
      titulo,
      congregaciones: datos.congregaciones ?? 0,
      conAtencion: datos.conAtencion ?? 0,
      conFavorables: datos.conFavorables ?? 0,
      tipos,
    };
  }

  verAtencion(t: TarjetaEstadoPais): void {
    this.filtrar.emit({ pais_id: t.pais_id, pais: t.pais, solo: 'ATENCION', tipo: '' });
  }

  verFavorables(t: TarjetaEstadoPais): void {
    this.filtrar.emit({ pais_id: t.pais_id, pais: t.pais, solo: 'FAVORABLE', tipo: '' });
  }

  verTipo(t: TarjetaEstadoPais, tipo: string): void {
    this.filtrar.emit({ pais_id: t.pais_id, pais: t.pais, solo: 'TODAS', tipo });
  }
}
