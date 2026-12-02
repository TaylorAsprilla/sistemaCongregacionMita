import { Component, Input, OnChanges } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NgxChartsModule } from '@swimlane/ngx-charts';
import { ActiveSession, ContadoresSesiones } from 'src/app/core/interfaces/active-sessions.interface';

interface ChartData {
  name: string;
  value: number;
}

interface StatCard {
  title: string;
  value: number;
  icon: string;
  color: string;
}

/** Qué parte se muestra: los totales del sistema, el detalle de la página visible o ambos. */
export type VistaEstadisticas = 'todo' | 'totales' | 'pagina';

/**
 * Estadísticas de sesiones.
 *
 * - Los totales (activas, normales, QR y cerradas) salen de los contadores del servidor, que abarcan todo
 *   el sistema.
 * - Las tarjetas y gráficos por dispositivo, país, navegador y tipo de entidad solo se pueden calcular con
 *   la lista recibida, que es una página filtrada: se rotulan como «sesiones mostradas en esta página».
 */
@Component({
  selector: 'app-sessions-statistics',
  standalone: true,
  imports: [CommonModule, NgxChartsModule],
  templateUrl: './sessions-statistics.component.html',
  styleUrls: ['./sessions-statistics.component.scss'],
})
export class SessionsStatisticsComponent implements OnChanges {
  /** Sesiones de la página visible. */
  @Input() sessions: ActiveSession[] = [];
  /** Contadores de todo el sistema que envía el servidor. */
  @Input() contadores: ContadoresSesiones | null = null;
  @Input() vista: VistaEstadisticas = 'todo';

  // Datos para gráficos (solo de la página visible)
  deviceChartData: ChartData[] = [];
  countryChartData: ChartData[] = [];
  browserChartData: ChartData[] = [];
  entityChartData: ChartData[] = [];

  /** Totales de todo el sistema (contadores del servidor). */
  totalesCards: StatCard[] = [];
  /** Datos calculados con las sesiones de la página visible. */
  statsCards: StatCard[] = [];

  // Configuración de gráficos
  // Sin tamaño fijo: ngx-charts toma el ancho y alto de `.chart-container` y se ajusta al redimensionar
  view: [number, number] | undefined = undefined;
  showLegend = true;
  showLabels = true;
  isDoughnut = true;
  legendPosition: any = 'below';

  // Esquema de colores
  colorScheme: any = {
    domain: ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#43e97b', '#fa709a'],
  };

  get mostrarTotales(): boolean {
    return this.vista !== 'pagina' && this.totalesCards.length > 0;
  }

  get mostrarPagina(): boolean {
    return this.vista !== 'totales';
  }

  get lista(): ActiveSession[] {
    return this.sessions ?? [];
  }

  ngOnChanges(): void {
    this.calcularTotales();
    this.calculateStatistics();
    this.generateChartData();
  }

  /**
   * Totales de todo el sistema: solo con los contadores del servidor. Los que el servidor no envía
   * (un servidor antiguo no informa normales ni QR) no se muestran; nunca se deducen de la página.
   */
  private calcularTotales(): void {
    const c = this.contadores;
    const posibles: (StatCard & { value: number | undefined })[] = [
      { title: 'Sesiones activas ahora', value: c?.currentlyActiveSessions, icon: 'fa-circle', color: '#16a34a' },
      { title: 'Sesiones normales activas', value: c?.activeNormalSessions, icon: 'fa-user', color: '#667eea' },
      { title: 'Sesiones QR activas', value: c?.activeQrSessions, icon: 'fa-qrcode', color: '#8b5cf6' },
      {
        title: 'Cerradas en las últimas 48 horas',
        value: c?.inactiveSessions,
        icon: 'fa-history',
        color: '#64748b',
      },
    ];
    this.totalesCards = posibles.filter((tarjeta) => typeof tarjeta.value === 'number');
  }

  /**
   * Calcula los datos de la página visible
   */
  private calculateStatistics(): void {
    const sesiones = this.lista;
    const unicos = (tipo: 'usuario' | 'congregacion'): number =>
      new Set(sesiones.filter((s) => s.entidad?.tipo === tipo).map((s) => s.entidad.id)).size;
    const porDispositivo = (tipo: string): number => sesiones.filter((s) => s.device?.tipoDispositivo === tipo).length;
    const paises = new Set(
      sesiones.map((s) => s.sessionLocation?.pais).filter((pais) => !!pais && pais !== 'N/A'),
    ).size;

    this.statsCards = [
      { title: 'Personas', value: unicos('usuario'), icon: 'fa-user', color: '#667eea' },
      { title: 'Congregaciones', value: unicos('congregacion'), icon: 'fa-home', color: '#06b6d4' },
      { title: 'Escritorio', value: porDispositivo('desktop'), icon: 'fa-desktop', color: '#3b82f6' },
      { title: 'Móviles', value: porDispositivo('mobile'), icon: 'fa-mobile-alt', color: '#8b5cf6' },
      { title: 'Tabletas', value: porDispositivo('tablet'), icon: 'fa-tablet-alt', color: '#ec4899' },
      { title: 'Países', value: paises, icon: 'fa-globe', color: '#f59e0b' },
    ];
  }

  /**
   * Genera datos para los gráficos (con las sesiones de la página visible)
   */
  private generateChartData(): void {
    const sesiones = this.lista;

    // Personas y congregaciones distintas
    const personas = new Set(sesiones.filter((s) => s.entidad?.tipo === 'usuario').map((s) => s.entidad.id)).size;
    const congregaciones = new Set(
      sesiones.filter((s) => s.entidad?.tipo === 'congregacion').map((s) => s.entidad.id),
    ).size;

    this.entityChartData = [];
    if (personas > 0) {
      this.entityChartData.push({ name: 'Personas', value: personas });
    }
    if (congregaciones > 0) {
      this.entityChartData.push({ name: 'Congregaciones', value: congregaciones });
    }

    const contar = (clave: (session: ActiveSession) => string | undefined): [string, number][] => {
      const conteo: Record<string, number> = {};
      sesiones.forEach((session) => {
        const nombre = clave(session);
        if (nombre && nombre !== 'N/A') {
          conteo[nombre] = (conteo[nombre] || 0) + 1;
        }
      });
      return Object.entries(conteo);
    };
    const principales = (entradas: [string, number][]): ChartData[] =>
      entradas
        .sort(([, a], [, b]) => b - a)
        .slice(0, 5)
        .map(([name, value]) => ({ name, value }));

    this.deviceChartData = contar((s) => this.getDeviceTypeLabel(s.device?.tipoDispositivo)).map(([name, value]) => ({
      name,
      value,
    }));
    this.countryChartData = principales(contar((s) => s.sessionLocation?.pais));
    this.browserChartData = principales(contar((s) => s.device?.navegador));
  }

  /**
   * Obtiene la etiqueta legible del tipo de dispositivo
   */
  private getDeviceTypeLabel(type: string | undefined): string | undefined {
    const labels: Record<string, string> = {
      desktop: 'Escritorio',
      mobile: 'Móvil',
      tablet: 'Tableta',
    };
    return type ? labels[type] || type : undefined;
  }
}
