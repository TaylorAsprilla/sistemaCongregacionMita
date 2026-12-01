import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from 'environment';
import { Observable } from 'rxjs';
import {
  AsignacionConciliacion,
  AsignarConciliacionResponse,
  CambioEstadoConciliacionResponse,
  EstadoConciliacion,
  ListaConciliacionResponse,
} from 'src/app/core/interfaces/conciliacion-informes.interface';

const url_api = `${environment.base_url}/conciliacion-informes`;

/** Cliente de `/api/conciliacion-informes` (solo ADMINISTRADOR). */
@Injectable({ providedIn: 'root' })
export class ConciliacionInformesService {
  private http = inject(HttpClient);

  private get opciones() {
    return { headers: { 'x-token': localStorage.getItem('token') || '' } };
  }

  listar(estado: EstadoConciliacion, pagina: number, porPagina: number): Observable<ListaConciliacionResponse> {
    const params = new HttpParams()
      .set('estado', estado)
      .set('pagina', String(pagina))
      .set('porPagina', String(porPagina));
    return this.http.get<ListaConciliacionResponse>(url_api, { ...this.opciones, params });
  }

  asignar(id: number, asignacion: AsignacionConciliacion): Observable<AsignarConciliacionResponse> {
    const cuerpo: AsignacionConciliacion = { tipo: asignacion.tipo, congregacion_id: asignacion.congregacion_id };
    return this.http.put<AsignarConciliacionResponse>(`${url_api}/${id}`, cuerpo, this.opciones);
  }

  marcarNoAtribuible(id: number): Observable<CambioEstadoConciliacionResponse> {
    return this.http.put<CambioEstadoConciliacionResponse>(`${url_api}/${id}/no-atribuible`, {}, this.opciones);
  }

  devolverAPendiente(id: number): Observable<CambioEstadoConciliacionResponse> {
    return this.http.put<CambioEstadoConciliacionResponse>(`${url_api}/${id}/pendiente`, {}, this.opciones);
  }
}
