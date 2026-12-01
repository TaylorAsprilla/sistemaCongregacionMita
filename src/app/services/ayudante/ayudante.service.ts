import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environment';
import { map } from 'rxjs/operators';
import { EstadoCenso, UsuariosPorCongregacionRespuesta } from 'src/app/core/interfaces/usuario.interface';
import { normalizarRespuestaCenso, parametroEstadoCenso } from 'src/app/core/utils/censo';

const base_url = environment.base_url;

@Injectable({
  providedIn: 'root',
})
export class AyudanteService {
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

  /**
   * Feligreses registrados por el ayudante. Sin `estado` el servidor devuelve todos (cualquier estado);
   * con ACTIVO o TRANSCENDIO devuelve solo esa sección del censo.
   */
  listarUsuariosPorIdUsuario(idUsuario: number, estado?: EstadoCenso) {
    return this.httpClient
      .get<UsuariosPorCongregacionRespuesta>(
        `${base_url}/ayudante/?idUsuario=${idUsuario}${parametroEstadoCenso(estado, true)}`,
        this.headers
      )
      .pipe(map((respuesta) => normalizarRespuestaCenso(respuesta, estado)));
  }
}
