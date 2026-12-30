export class VisitaModel {
  constructor(
    public id: number,
    public mes: number,
    public visitasHogares: number,
    public referidasOots: number,
    public visitaHospital: number,
    public informe_id: number,
    public visitaRemota?: number,
    public observaciones?: string,
    public estado?: boolean,
    // Las columnas de arriba son las del Obrero encargado; estas, las de las diaconizas.
    public visitasHogaresDiaconizas?: number,
    public referidasOotsDiaconizas?: number,
    public visitaHospitalDiaconizas?: number,
    public visitaRemotaDiaconizas?: number,
  ) {}
}

/** Contadores de visitas de un registro mensual, separados por quién las realizó. */
export interface TotalesVisitas {
  hogares: number;
  oots: number;
  hospital: number;
  remota: number;
}

const num = (valor: unknown): number => Number(valor) || 0;

/** Contadores del Obrero encargado en un registro. */
export const visitasDelObrero = (v: VisitaModel): TotalesVisitas => ({
  hogares: num(v.visitasHogares),
  oots: num(v.referidasOots),
  hospital: num(v.visitaHospital),
  remota: num(v.visitaRemota),
});

/** Contadores de las diaconizas en un registro (0 si el registro es anterior a la separación). */
export const visitasDeDiaconizas = (v: VisitaModel): TotalesVisitas => ({
  hogares: num(v.visitasHogaresDiaconizas),
  oots: num(v.referidasOotsDiaconizas),
  hospital: num(v.visitaHospitalDiaconizas),
  remota: num(v.visitaRemotaDiaconizas),
});

export const sumarTotalesVisitas = (a: TotalesVisitas, b: TotalesVisitas): TotalesVisitas => ({
  hogares: a.hogares + b.hogares,
  oots: a.oots + b.oots,
  hospital: a.hospital + b.hospital,
  remota: a.remota + b.remota,
});

const SIN_VISITAS: TotalesVisitas = { hogares: 0, oots: 0, hospital: 0, remota: 0 };

/** Suma de todos los registros: del Obrero, de las diaconizas y el total general. */
export function totalizarVisitas(visitas: VisitaModel[]): {
  obrero: TotalesVisitas;
  diaconizas: TotalesVisitas;
  general: TotalesVisitas;
} {
  const obrero = visitas.reduce((t, v) => sumarTotalesVisitas(t, visitasDelObrero(v)), SIN_VISITAS);
  const diaconizas = visitas.reduce((t, v) => sumarTotalesVisitas(t, visitasDeDiaconizas(v)), SIN_VISITAS);
  return { obrero, diaconizas, general: sumarTotalesVisitas(obrero, diaconizas) };
}
