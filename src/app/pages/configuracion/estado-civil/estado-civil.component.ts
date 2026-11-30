import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { Subscription } from 'rxjs';
import { delay } from 'rxjs/operators';
import { EstadoCivilModel } from 'src/app/core/models/estado-civil.model';
import { EstadoCivilService } from 'src/app/services/estado-civil/estado-civil.service';
import Swal from 'sweetalert2';

import { CargandoInformacionComponent } from '../../../components/cargando-informacion/cargando-informacion.component';
import { escaparHtml } from 'src/app/core/utils/escapar-html';

@Component({
  selector: 'app-estado-civil',
  templateUrl: './estado-civil.component.html',
  styleUrls: ['./estado-civil.component.scss'],
  standalone: true,
  imports: [CargandoInformacionComponent],
})
export class EstadoCivilComponent implements OnInit, OnDestroy {
  private estadoCivilService = inject(EstadoCivilService);

  public cargando: boolean = true;
  public estadosCiviles: EstadoCivilModel[] = [];

  public estadoCivilSubscription: Subscription;

  ngOnInit(): void {
    this.cargarEstadosCiviles();
  }

  ngOnDestroy(): void {
    this.estadoCivilSubscription?.unsubscribe();
  }

  cargarEstadosCiviles() {
    this.cargando = true;
    this.estadoCivilSubscription = this.estadoCivilService
      .getEstadoCiviles()
      .pipe(delay(100))
      .subscribe((estadoCivil: EstadoCivilModel[]) => {
        this.estadosCiviles = estadoCivil;
        this.cargando = false;
      });
  }

  buscarEstadoCivil(id: number): string {
    return this.estadosCiviles.find((estadoCivil: EstadoCivilModel) => estadoCivil.id === id).estadoCivil;
  }

  async actualizarestadoCivil(id: number) {
    let nombreEstadoCivil = this.buscarEstadoCivil(id);
    const { value: estadoCivilNombre } = await Swal.fire({
      title: 'Actualizar Estado Civil',
      input: 'text',
      inputLabel: 'Estado Civil',
      showCancelButton: true,
      inputValue: nombreEstadoCivil,
    });
    if (estadoCivilNombre) {
      const data = {
        estadoCivil: estadoCivilNombre,
        id: id,
        estado: true,
      };
      this.estadoCivilService.actualizarEstadoCivil(data).subscribe((estadoCivilActivo: EstadoCivilModel) => {
        Swal.fire(
          'Actualizado!',
          `El estado civil <b> ${escaparHtml(estadoCivilNombre)}</b> se actualizó correctamente`,
          'success',
        );
        this.cargarEstadosCiviles();
      });
    }
  }

  borrarEstadoCivil(estadoCivil: EstadoCivilModel) {
    Swal.fire({
      title: '¿Borrar Estado Civil?',
      text: `Esta seguro de borrar ${estadoCivil.estadoCivil}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, borrar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.estadoCivilService.eliminarEstadoCivil(estadoCivil).subscribe(() => {
          Swal.fire(
            '¡Deshabilitado!',
            `El estado civil ${escaparHtml(estadoCivil.estadoCivil)} fue deshabilitado correctamente`,
            'success'
          );

          this.cargarEstadosCiviles();
        });
      }
    });
  }

  activarEstadoCivil(estadoCivil: EstadoCivilModel) {
    Swal.fire({
      title: 'Activar Estado Civil',
      text: `Esta seguro de activar el estado civil ${estadoCivil.estadoCivil}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, activar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.estadoCivilService.activarEstadoCivil(estadoCivil).subscribe(
          (estadoCivilActivo: EstadoCivilModel) => {
            Swal.fire(
              '¡Activado!',
              `El estado civil ${escaparHtml(estadoCivil.estadoCivil)} fue activado correctamente`,
              'success',
            );

            this.cargarEstadosCiviles();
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

  async crearEstadoCivil() {
    const { value: estadoCivil } = await Swal.fire({
      title: 'Nuevo Estado Civil',
      input: 'text',
      inputLabel: 'Estado Civil',

      showCancelButton: true,
    });

    if (estadoCivil) {
      this.estadoCivilService.crearEstadoCivil(estadoCivil).subscribe((estadoCivilActivo: EstadoCivilModel) => {
        Swal.fire(
          'Creado!',
          `El Estado Civil ${escaparHtml(estadoCivil.tipoTransporte)} fue creado correctamente`,
          'success',
        );

        this.cargarEstadosCiviles();
      });
    }
  }
}
