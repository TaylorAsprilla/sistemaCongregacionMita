import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { RUTAS } from 'src/app/routes/menu-items';
import { InformeService } from 'src/app/services/informe/informe.service';
import { obtenerFechasPeriodoInforme, obtenerPeriodoInforme } from 'src/app/core/utils/periodo-informe';

/**
 * Casilla del home que avisa a los obreros que aún no han generado el informe del trimestre.
 * Solo se muestra si alguna de sus Congregaciones a cargo no tiene informe del periodo vigente;
 * lleva a la página de informes, donde se confirma y se genera. Es un aviso: el backend valida todo.
 */
@Component({
  selector: 'app-generar-informe-home',
  standalone: true,
  imports: [RouterLink],
  host: { class: 'col-12 col-md-6 col-lg-4 col-xl-3' },
  template: `
    @if (unidadesSinInforme.length > 0) {
      <div class="card border-warning">
          <div class="card-body">
            <a [routerLink]="ruta" class="d-flex align-items-center text-decoration-none">
              <i class="fa fa-book fa-2x text-warning mr-3" aria-hidden="true"></i>
              <div class="flex-grow-1">
                <h5 class="mt-0 mb-1">Generar informe</h5>
                <p class="text-muted mb-1 font-13">
                  Aún no ha generado el informe del {{ trimestreTexto }} trimestre de {{ anio }}.
                </p>
                <small class="text-warning">
                  <b>{{ unidadesSinInforme.join(', ') }}</b>
                </small>
              </div>
            </a>
        </div>
      </div>
    }
  `,
})
export class GenerarInformeHomeComponent implements OnInit {
  private informeService = inject(InformeService);
  private destroyRef = inject(DestroyRef);

  readonly ruta = `/${RUTAS.SISTEMA}/${RUTAS.INFORME}`;
  unidadesSinInforme: string[] = [];
  trimestreTexto = '';
  anio = 0;

  ngOnInit(): void {
    const { trimestre, anio } = obtenerPeriodoInforme();
    this.trimestreTexto = ['1er', '2do', '3er', '4to'][trimestre - 1] ?? '';
    this.anio = anio;

    this.informeService
      .getMisResponsabilidades(obtenerFechasPeriodoInforme().min, false, true)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (respuesta) => {
          this.unidadesSinInforme = (respuesta?.ambitos ?? [])
            .filter((ambito) => !ambito.informe)
            .map((ambito) => ambito.nombre_unidad);
        },
        // Si falla, el home sigue igual: simplemente no se muestra el aviso.
        error: () => {
          this.unidadesSinInforme = [];
        },
      });
  }
}
