import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { delay } from 'rxjs/operators';
import { GeneroModel } from 'src/app/core/models/genero.model';
import { GeneroService } from 'src/app/services/genero/genero.service';
import Swal from 'sweetalert2';

import { CargandoInformacionComponent } from '../../../components/cargando-informacion/cargando-informacion.component';
import { escaparHtml } from 'src/app/core/utils/escapar-html';

@Component({
  selector: 'app-genero',
  templateUrl: './genero.component.html',
  styleUrls: ['./genero.component.scss'],
  standalone: true,
  imports: [CargandoInformacionComponent],
})
export class GeneroComponent implements OnInit, OnDestroy {
  private generoService = inject(GeneroService);

  public cargando: boolean = true;
  public generos: GeneroModel[] = [];

  public generoSubscription: Subscription;

  ngOnInit(): void {
    this.cargarGeneros();
  }

  ngOnDestroy(): void {
    this.generoSubscription?.unsubscribe();
  }

  cargarGeneros() {
    this.cargando = true;
    this.generoSubscription = this.generoService
      .getGeneros()
      .pipe(delay(100))
      .subscribe((genero: GeneroModel[]) => {
        this.generos = genero;
        this.cargando = false;
      });
  }

  buscarGenero(id: number) {
    return this.generos.find((genero: GeneroModel) => genero.id === id).genero;
  }

  async actualizarGenero(id: number) {
    let nombreGenero = this.buscarGenero(id);
    const { value: generoNombre } = await Swal.fire({
      title: 'Actualizar Género',
      input: 'text',
      inputLabel: 'Género',
      showCancelButton: true,
      inputValue: nombreGenero,
    });

    if (generoNombre) {
      const data = {
        genero: generoNombre,
        id: id,
        estado: true,
      };
      this.generoService.actualizarGenero(data).subscribe(
        (generoActivo: GeneroModel) => {
          Swal.fire(
            'Actualizado!',
            `El género <b>${escaparHtml(generoNombre)}</b> se actualizó correctamente`,
            'success',
          );

          this.cargarGeneros();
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
  }

  borrarGenero(genero: GeneroModel) {
    Swal.fire({
      title: '¿Borrar Género?',
      text: `Esta seguro de borrar ${genero.genero}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, borrar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.generoService.eliminarGenero(genero).subscribe(() => {
          Swal.fire(
            '¡Deshabilitado!',
            `El género ${escaparHtml(genero.genero)} fue deshabilitado correctamente`,
            'success',
          );

          this.cargarGeneros();
        });
      }
    });
  }

  activarGenero(genero: GeneroModel) {
    Swal.fire({
      title: 'Activar Género',
      text: `Esta seguro de activar el género ${genero.genero}`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#3085d6',
      cancelButtonColor: '#d33',
      confirmButtonText: 'Sí, activar',
      cancelButtonText: 'Cancelar',
    }).then((result) => {
      if (result.isConfirmed) {
        this.generoService.activarGenero(genero).subscribe((generoActivo: GeneroModel) => {
          Swal.fire('¡Activado!', `El género ${escaparHtml(genero.genero)} fue activado correctamente`, 'success');

          this.cargarGeneros();
        });
      }
    });
  }

  async crearGenero() {
    const { value: genero } = await Swal.fire({
      title: 'Nueva Género',
      input: 'text',
      inputLabel: 'Género',

      showCancelButton: true,
    });

    if (genero) {
      this.generoService.crearGenero(genero).subscribe((generoActivo: GeneroModel) => {
        Swal.fire('Creado!', `El Género ${escaparHtml(genero.tipoTransporte)} fue creado correctamente`, 'success');

        this.cargarGeneros();
      });
      Swal.fire(`${escaparHtml(genero)} Creado!`);
    }
  }
}
