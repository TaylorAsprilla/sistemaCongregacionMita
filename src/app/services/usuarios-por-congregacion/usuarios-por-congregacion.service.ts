import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { environment } from 'environment';
import { map } from 'rxjs/operators';
import { EstadoCenso, UsuariosPorCongregacionRespuesta } from 'src/app/core/interfaces/usuario.interface';
import { normalizarRespuestaCenso, parametroEstadoCenso } from 'src/app/core/utils/censo';

const base_url = environment.base_url;

@Injectable({
  providedIn: 'root',
})
export class UsuariosPorCongregacionService {
  private httpClient = inject(HttpClient);

  get token(): string {
    return localStorage.getItem('token') || '';
  }

  get headers() {
    return {
      headers: {
        'x-token': this.token,
      },
    };
  }

  /** Censo del país a cargo. Con `estado` TRANSCENDIO devuelve la sección de feligreses que transcendieron. */
  listarUsuariosPorPais(idUsuario: number, estado?: EstadoCenso) {
    return this.httpClient
      .get<UsuariosPorCongregacionRespuesta>(
        `${base_url}/usuariocongregacion/pais?idUsuario=${idUsuario}${parametroEstadoCenso(estado)}`,
        this.headers
      )
      .pipe(map((respuesta) => normalizarRespuestaCenso(respuesta, estado)));
  }

  /** Censo de la congregación a cargo. Con `estado` TRANSCENDIO devuelve la sección de transcendidos. */
  listarUsuariosPorCongregacion(idUsuario: number, estado?: EstadoCenso) {
    return this.httpClient
      .get<UsuariosPorCongregacionRespuesta>(
        `${base_url}/usuariocongregacion/congregacion?idUsuario=${idUsuario}${parametroEstadoCenso(estado)}`,
        this.headers
      )
      .pipe(map((respuesta) => normalizarRespuestaCenso(respuesta, estado)));
  }

  listarUsuariosPorCampo(desde: number = 0, idCongregacion: number) {
    return this.httpClient
      .get<UsuariosPorCongregacionRespuesta>(
        `${base_url}/usuariocongregacion/campo/?desde=${desde}&idCongregacion=${idCongregacion}`,
        this.headers
      )
      .pipe(
        map((respuesta) => {
          return { totalUsuarios: respuesta.totalUsuarios, usuarios: respuesta.usuarios };
        })
      );
  }
}
