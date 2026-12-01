import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { EntregaPeriodo } from 'src/app/core/interfaces/dashboard-supervision.interface';

type ClaveSegmento = 'entregados' | 'enElaboracion' | 'pendientes';

interface Segmento {
  clave: ClaveSegmento;
  etiqueta: string;
  clase: string;
}

interface FilaHistorial {
  clave: string;
  etiqueta: string;
  /** Falso cuando el trimestre no tiene cobertura (conteos en null): se muestra «Sin información». */
  conDatos: boolean;
  esperadas: number;
  segmentos: { segmento: Segmento; valor: number; ancho: number }[];
  entregados: number;
  manual: number | null;
  automatico: number | null;
  descripcion: string;
}

const SEGMENTOS: Segmento[] = [
  { clave: 'entregados', etiqueta: 'Entregado', clase: 'seg-entregado' },
  { clave: 'enElaboracion', etiqueta: 'En elaboración', clase: 'seg-elaboracion' },
  { clave: 'pendientes', etiqueta: 'Pendiente', clase: 'seg-pendiente' },
];

const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Historial compacto de la entrega del informe por trimestre: barras apiladas de entregados,
 * en elaboración y pendientes, en el orden cronológico que envía el backend.
 * Los trimestres sin cobertura (conteos en null) se muestran como «Sin información», nunca como cero.
 * No ordena ni compara congregaciones entre sí.
 */
@Component({
  selector: 'app-historial-entrega',
  standalone: true,
  imports: [DecimalPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul class="leyenda list-unstyled d-flex flex-wrap gap-3 mb-3 small">
      @for (s of segmentos; track s.clave) {
        <li><span class="muestra {{ s.clase }}" aria-hidden="true"></span>{{ s.etiqueta }}</li>
      }
    </ul>

    <ul class="list-unstyled mb-0 lista">
      @for (f of filas(); track f.clave) {
        <li class="fila">
          <div class="d-flex flex-wrap justify-content-between align-items-baseline gap-1 mb-1">
            <span class="periodo">{{ f.etiqueta }}</span>
            @if (f.conDatos) {
              <span class="resumen">
                <strong>{{ f.entregados | number }}</strong> de {{ f.esperadas | number }} entregados
              </span>
            }
          </div>
          @if (f.conDatos) {
            <div class="progress-stacked barra" role="img" [attr.aria-label]="f.descripcion">
              @for (s of f.segmentos; track s.segmento.clave) {
                @if (s.valor) {
                  <div class="progress" [style.width.%]="s.ancho" [attr.title]="s.segmento.etiqueta + ': ' + s.valor">
                    <div class="progress-bar {{ s.segmento.clase }}">{{ s.valor }}</div>
                  </div>
                }
              }
            </div>
            @if (f.manual !== null && f.automatico !== null) {
              <small class="detalle d-block mt-1">
                Por el obrero: {{ f.manual | number }} · Cerrados automáticamente: {{ f.automatico | number }}
              </small>
            }
          } @else {
            <div class="sin-informacion" role="note">Sin información</div>
          }
        </li>
      }
    </ul>
  `,
  styles: [
    `
      :host {
        display: block;
        min-width: 0;
      }
      .seg-entregado {
        background-color: #2e7d32;
        color: #fff;
      }
      .seg-elaboracion {
        background-color: #1976d2;
        color: #fff;
      }
      .seg-pendiente {
        background-color: #f9a825;
        color: #263238;
      }
      .leyenda li {
        display: inline-flex;
        align-items: center;
        gap: 0.4rem;
        color: #263238;
      }
      .muestra {
        display: inline-block;
        width: 0.9rem;
        height: 0.9rem;
        border-radius: 0.2rem;
      }
      .fila + .fila {
        margin-top: 0.75rem;
      }
      .periodo {
        font-weight: 500;
        color: #263238;
      }
      .resumen {
        font-size: 0.85rem;
        color: #4b5563;
      }
      .resumen strong {
        color: #102a43;
      }
      .barra {
        height: 1.25rem;
        border-radius: 0.4rem;
        background-color: #eef1f4;
      }
      .barra .progress-bar {
        font-size: 0.72rem;
        font-weight: 600;
        overflow: hidden;
      }
      .detalle {
        color: #6b7280;
        font-size: 0.75rem;
      }
      .sin-informacion {
        padding: 0.15rem 0.6rem;
        border: 1px dashed #cbd5e1;
        border-radius: 0.4rem;
        color: #6b7280;
        font-size: 0.78rem;
        font-style: italic;
      }
    `,
  ],
})
export class HistorialEntregaComponent {
  periodos = input<EntregaPeriodo[]>([]);

  readonly segmentos = SEGMENTOS;

  readonly filas = computed<FilaHistorial[]>(() =>
    (this.periodos() ?? []).map((p, indice) => {
      const conDatos = SEGMENTOS.every((s) => esNumero(p[s.clave]));
      const valores = SEGMENTOS.map((s) => (conDatos ? (p[s.clave] as number) : 0));
      const suma = valores.reduce((a, b) => a + b, 0);
      const esperadas = esNumero(p.esperadas) && p.esperadas > 0 ? p.esperadas : suma;
      const etiqueta = p.etiqueta || p.periodo || `Periodo ${indice + 1}`;
      return {
        clave: `${p.periodo ?? ''}|${indice}`,
        etiqueta,
        conDatos,
        esperadas,
        segmentos: SEGMENTOS.map((segmento, i) => ({
          segmento,
          valor: valores[i],
          ancho: esperadas > 0 ? (valores[i] / esperadas) * 100 : 0,
        })),
        entregados: valores[0],
        manual: conDatos && esNumero(p.entregadosManualmente) ? p.entregadosManualmente : null,
        automatico: conDatos && esNumero(p.cerradosAutomaticamente) ? p.cerradosAutomaticamente : null,
        descripcion: conDatos
          ? `${etiqueta}: ${SEGMENTOS.map((s, i) => `${s.etiqueta}: ${valores[i]}`).join(', ')}`
          : `${etiqueta}: sin información`,
      };
    }),
  );
}
