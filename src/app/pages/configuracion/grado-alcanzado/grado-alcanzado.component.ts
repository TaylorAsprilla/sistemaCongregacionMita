import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { delay } from 'rxjs/operators';
import { GradoAcademicoModel } from 'src/app/core/models/grado-academico.model';
import { GradoAcademicoService } from 'src/app/services/grado-academico/grado-academico.service';
import Swal from 'sweetalert2';

import { CargandoInformacionComponent } from '../../../components/cargando-informacion/cargando-informacion.component';
import { escaparHtml } from 'src/app/core/utils/escapar-html';

@Component({
  selector: 'app-grado-alcanzado',
  templateUrl: './grado-alcanzado.component.html',
  styleUrls: ['./grado-alcanzado.component.scss'],
  standalone: true,
  imports: [CargandoInformacionComponent],
})
export class GradoAlcanzadoComponent implements OnInit, OnDestroy {
  private gradoAcademicoService = inject(GradoAcademicoService);

  public cargando: boolean = true;
  public gradosAcademicos: GradoAcademicoModel[] = [];

  public gradoAcademicoSubscription: Subscription;

  ngOnInit(): void {
    this.cargarGradosAcademicos();
  }

  ngOnDestroy(): void {
    this.gradoAcademicoSubscription?.unsubscribe();
  }

  cargarGradosAcademicos() {
    this.cargando = true;
    this.gradoAcademicoSubscription = this.gradoAcademicoService
      .getGradosAcademicos()
      .pipe(delay(100))
      .subscribe((gradoAcademico: GradoAcademicoModel[]) => {
        this.gradosAcademicos = gradoAcademico;
        this.cargando = false;
      });
  }

  buscarGradoAcademico(id: number): string {
    return this.gradosAcademicos.find((gradoAcademico: GradoAcademicoModel) => gradoAcademico.id === id).gradoAcademico;
  }

  async actualizarGradoAcademico(id: number) {
    let opcion = await this.buscarGradoAcademico(id);

    const { value: gradoAcademicoNombre } = await Swal.fire({
      title: 'Actualizar Grado Académico',
      input: 'text',
      inputLabel: 'Grado Académico',
      showCancelButton: true,
      inputPlaceholder: opcion,
      inputValue: opcion,
    });

    if (gradoAcademicoNombre) {
      const data = {
        gradoAcademico: gradoAcademicoNombre,
        id: id,
        estado: true,
      };
      this.gradoAcademicoService
        .actualizarGradoAcademico(data)
        .subscribe((gradoAcademicoActivo: GradoAcademicoModel) => {
          Swal.fire(
            'Actualizado!',
            `El grado académico ${escaparHtml(gradoAcademicoNombre)} se actualizó correctamente`,
            'success',
          );

          this.cargarGradosAcademicos();
        });
    }
  }

  borrarGradoAcademico(gradoAcademico: GradoAcademicoModel) {
    Swal.fire({
      title: '¿Borrar Grado Académico?',
      text: `Esta seguro de borrar ${gradoAcademico.gradoAcademico}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, borrar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.gradoAcademicoService.eliminarGradoAcademico(gradoAcademico).subscribe(() => {
          Swal.fire(
            '¡Deshabilitado!',
            `El género ${escaparHtml(gradoAcademico.gradoAcademico)} fue deshabilitado correctamente`,
            'success'
          );

          this.cargarGradosAcademicos();
        });
      }
    });
  }

  activarGradoAcademico(gradoAcademico: GradoAcademicoModel) {
    Swal.fire({
      title: 'Activar Grado Académico',
      text: `Esta seguro de activar el género ${gradoAcademico.gradoAcademico}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, activar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.gradoAcademicoService.activarGradoAcademico(gradoAcademico).subscribe(
          (gradoAcademicoActivo: GradoAcademicoModel) => {
            Swal.fire(
              '¡Activado!',
              `El género ${escaparHtml(gradoAcademico.gradoAcademico)} fue activado correctamente`,
              'success',
            );

            this.cargarGradosAcademicos();
          },
          (error) => {
            let errores = error.error;

            Swal.fire({
              title: 'Error al actualizar voluntariado',
              icon: 'error',
              text: errores?.msg ?? 'Ocurrió un error. Por favor, intente nuevamente.',
            });
          }
        );
      }
    });
  }

  async crearGradoAcademico() {
    const { value: gradoAcademico } = await Swal.fire({
      title: 'Nueva Grado Académico',
      input: 'text',
      inputLabel: 'Grado Académico',

      showCancelButton: true,
    });

    if (gradoAcademico) {
      this.gradoAcademicoService
        .crearGradoAcademico(gradoAcademico)
        .subscribe((gradoAcademicoActivo: GradoAcademicoModel) => {
          Swal.fire(
            'Creado!',
            `El Grado Académico ${escaparHtml(gradoAcademico.tipoTransporte)} fue creado correctamente`,
            'success'
          );

          this.cargarGradosAcademicos();
        });
    }
  }
}
