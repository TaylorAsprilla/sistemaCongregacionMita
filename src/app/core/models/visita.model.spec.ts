import { VisitaModel, totalizarVisitas } from './visita.model';

describe('totalizarVisitas', () => {
  const visita = (datos: Partial<VisitaModel>): VisitaModel => ({ id: 1, mes: 1, informe_id: 1, ...datos }) as VisitaModel;

  it('separa lo del Obrero encargado y lo de las diaconizas, y suma el general', () => {
    const total = totalizarVisitas([
      visita({
        visitasHogares: 10,
        referidasOots: 2,
        visitaHospital: 3,
        visitaRemota: 4,
        visitasHogaresDiaconizas: 5,
        referidasOotsDiaconizas: 1,
        visitaHospitalDiaconizas: 2,
        visitaRemotaDiaconizas: 6,
      }),
      visita({ visitasHogares: 1, referidasOots: 1, visitaHospital: 1, visitaRemota: 1 }),
    ]);

    expect(total.obrero).toEqual({ hogares: 11, oots: 3, hospital: 4, remota: 5 });
    expect(total.diaconizas).toEqual({ hogares: 5, oots: 1, hospital: 2, remota: 6 });
    expect(total.general).toEqual({ hogares: 16, oots: 4, hospital: 6, remota: 11 });
  });

  it('un registro anterior a la separación cuenta 0 para las diaconizas', () => {
    const total = totalizarVisitas([visita({ visitasHogares: 7, referidasOots: 0, visitaHospital: 0 })]);
    expect(total.diaconizas.hogares).toBe(0);
    expect(total.general.hogares).toBe(7);
  });

  it('sin registros todo vale 0', () => {
    expect(totalizarVisitas([]).general).toEqual({ hogares: 0, oots: 0, hospital: 0, remota: 0 });
  });
});
