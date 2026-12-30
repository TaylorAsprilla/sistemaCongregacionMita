import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { InformeService } from 'src/app/services/informe/informe.service';
import { VisitaService } from 'src/app/services/visita/visita.service';

import { InformeVisitasComponent } from './informe-visitas.component';

describe('InformeVisitasComponent', () => {
  let component: InformeVisitasComponent;
  let fixture: ComponentFixture<InformeVisitasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InformeVisitasComponent],
      providers: [
        {
          provide: InformeService,
          useValue: {
            informeActivoId: 1,
            obtenerContextoActivo: () => of({ id: 1, tipo_congregacion: 'CONGREGACION', nombre_unidad: 'Prueba' }),
          },
        },
        { provide: VisitaService, useValue: { getVisitasByInforme: () => of([]) } },
      ],
    }).compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(InformeVisitasComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('los contadores de diaconizas son opcionales y empiezan en 0', () => {
    const f = component.visitaForm;
    ['visitasHogaresDiaconizas', 'referidasOotsDiaconizas', 'visitaHospitalDiaconizas', 'visitaRemotaDiaconizas'].forEach(
      (campo) => expect(f.get(campo)?.value).toBe(0),
    );
    f.patchValue({ mes: 1, visitasHogares: 2, referidasOots: 0, visitaHospital: 0 });
    expect(f.valid).toBeTrue();
  });

  it('no admite contadores negativos de diaconizas', () => {
    component.visitaForm.patchValue({ visitasHogaresDiaconizas: -1 });
    expect(component.visitaForm.get('visitasHogaresDiaconizas')?.invalid).toBeTrue();
  });

  it('al editar carga los contadores de diaconizas (0 si el registro es anterior)', () => {
    component.editarVisita({ id: 9, mes: 2, visitasHogares: 3, referidasOots: 1, visitaHospital: 0, informe_id: 1 } as any);
    expect(component.visitaForm.get('visitasHogaresDiaconizas')?.value).toBe(0);
    component.editarVisita({ id: 9, mes: 2, visitasHogares: 3, referidasOots: 1, visitaHospital: 0, informe_id: 1, visitasHogaresDiaconizas: 4 } as any);
    expect(component.visitaForm.get('visitasHogaresDiaconizas')?.value).toBe(4);
  });

  it('el total del mes suma Obrero y diaconizas', () => {
    expect(component.totalMes({ visitasHogares: 3, visitasHogaresDiaconizas: 2 } as any, 'hogares')).toBe(5);
  });
});
