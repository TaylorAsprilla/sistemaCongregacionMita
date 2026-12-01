import { ChangeDetectionStrategy, Component, computed, effect, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  AGRUPACION_POR_DEFECTO,
  AgrupacionPeriodo,
  FiltrosDashboard,
  FiltrosDisponibles,
  ModoComparacion,
  agrupacionesDisponibles,
  ajustarComparacion,
  comparacionesDisponibles,
  semestreDeTrimestre,
} from 'src/app/core/interfaces/dashboard-supervision.interface';
import { paisesAsignados, semestresDisponibles, trimestreDeSemestre } from '../../filtros-supervision.estado';

@Component({
  selector: 'app-filtros-supervision',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './filtros-supervision.component.html',
  styleUrls: ['./filtros-supervision.component.scss'],
})
export class FiltrosSupervisionComponent {
  disponibles = input.required<FiltrosDisponibles>();
  filtros = input.required<FiltrosDashboard>();
  cargando = input(false);
  paisFijo = input(false);
  unidadObrero = input(false);
  aplicar = output<FiltrosDashboard>();
  /** Pide volver a los valores por defecto y olvidar los filtros guardados. */
  restablecer = output<void>();

  anio = signal<number>(0);
  trimestre = signal<number>(1);
  agrupacion = signal<AgrupacionPeriodo>(AGRUPACION_POR_DEFECTO);
  paisId = signal<number | null>(null);
  congregacionId = signal<number | null>(null);
  campoId = signal<number | null>(null);
  comparacion = signal<ModoComparacion>('TRIMESTRE_ANTERIOR');

  readonly agrupaciones = computed(() => agrupacionesDisponibles(this.disponibles()));
  readonly comparaciones = computed(() => comparacionesDisponibles(this.disponibles(), this.agrupacion()));
  readonly semestres = computed(() => semestresDisponibles(this.disponibles()));
  readonly semestre = computed(() => semestreDeTrimestre(this.trimestre()));

  /** Países entre los que puede elegir un obrero País con varios países asignados. */
  readonly paisesSeleccionables = computed(() => (this.paisFijo() ? paisesAsignados(this.disponibles()) : []));
  readonly variosPaises = computed(() => this.paisesSeleccionables().length > 1);
  readonly nombrePaisFijo = computed(() => {
    const d = this.disponibles();
    const id = this.paisId();
    return (
      [...d.paises, ...paisesAsignados(d)].find((p) => p.id === id)?.nombre ?? d.paises[0]?.nombre ?? 'País asignado'
    );
  });

  congregaciones = computed(() => {
    const pais = this.paisId();
    return this.disponibles().congregaciones.filter((c) => pais === null || c.pais_id === pais);
  });

  campos = computed(() => {
    const congregacion = this.congregacionId();
    if (congregacion === null) {
      const ids = new Set(this.congregaciones().map((c) => c.id));
      return this.paisId() === null
        ? this.disponibles().campos
        : this.disponibles().campos.filter((c) => c.congregacion_id !== null && ids.has(c.congregacion_id!));
    }
    return this.disponibles().campos.filter((c) => c.congregacion_id === congregacion);
  });

  constructor() {
    effect(() => {
      const f = this.filtros();
      const agrupacion = f.agrupacion ?? AGRUPACION_POR_DEFECTO;
      this.anio.set(f.anio);
      this.trimestre.set(f.trimestre);
      this.agrupacion.set(agrupacion);
      this.paisId.set(f.pais_id);
      this.congregacionId.set(f.congregacion_id);
      this.campoId.set(f.campo_id);
      this.comparacion.set(ajustarComparacion(this.disponibles(), agrupacion, f.comparacion));
    });
  }

  /** Cambia la agrupación y deja una comparación válida para ella (la equivalente si existe). */
  cambiarAgrupacion(valor: AgrupacionPeriodo): void {
    this.agrupacion.set(valor);
    this.comparacion.set(ajustarComparacion(this.disponibles(), valor, this.comparacion()));
  }

  cambiarSemestre(semestre: number): void {
    const trimestre = trimestreDeSemestre(this.disponibles(), semestre);
    if (trimestre !== null) this.trimestre.set(trimestre);
  }

  cambiarPais(valor: number | null): void {
    if (this.paisFijo() && !this.variosPaises()) return;
    if (this.variosPaises() && !this.paisesSeleccionables().some((p) => p.id === valor)) return;
    this.paisId.set(valor);
    this.congregacionId.set(null);
    this.campoId.set(null);
  }

  cambiarCongregacion(valor: number | null): void {
    this.congregacionId.set(valor);
    this.campoId.set(null);
  }

  cambiarCampo(valor: number | null): void {
    this.campoId.set(valor);
    this.congregacionId.set(null);
  }

  enviar(): void {
    const agrupacion = this.agrupacion();
    let trimestre = Number(this.trimestre());
    // En semestre se envía el primer trimestre disponible del semestre elegido.
    if (agrupacion === 'SEMESTRE') {
      trimestre = trimestreDeSemestre(this.disponibles(), semestreDeTrimestre(trimestre)) ?? trimestre;
    }
    this.aplicar.emit({
      anio: Number(this.anio()),
      trimestre,
      agrupacion,
      pais_id: this.paisId(),
      congregacion_id: this.congregacionId(),
      campo_id: this.campoId(),
      comparacion: ajustarComparacion(this.disponibles(), agrupacion, this.comparacion()),
    });
  }

  pedirRestablecer(): void {
    this.restablecer.emit();
  }
}
