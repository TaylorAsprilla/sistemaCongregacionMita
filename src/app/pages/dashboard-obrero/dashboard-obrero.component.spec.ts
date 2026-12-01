import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { DashboardObreroResponse } from 'src/app/core/interfaces/dashboard-obrero.interface';
import { DashboardObreroService } from 'src/app/services/dashboard-obrero/dashboard-obrero.service';
import { PaisService } from 'src/app/services/pais/pais.service';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';
import { DashboardObreroComponent } from './dashboard-obrero.component';

describe('DashboardObreroComponent: feligreses que transcendieron', () => {
  let fixture: ComponentFixture<DashboardObreroComponent>;

  const activo = (id: number) => ({
    id,
    primerNombre: 'Ana',
    primerApellido: `Pérez${id}`,
    email: `ana${id}@prueba.test`,
    esJoven: false,
    estado: 'ACTIVO',
  });

  const montar = async (respuesta: Partial<DashboardObreroResponse>) => {
    await TestBed.configureTestingModule({
      imports: [DashboardObreroComponent],
      providers: [
        provideNoopAnimations(),
        provideRouter([]),
        {
          provide: DashboardObreroService,
          useValue: { validateToken: () => true, getUsuariosCompleto: () => of({ ok: true, ...respuesta }) },
        },
        { provide: UsuarioService, useValue: { usuario: { id: 7, usuarioPermiso: [] }, usuarioId: 7 } },
        { provide: PaisService, useValue: { getPaises: () => of([]) } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardObreroComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const elemento = (): HTMLElement => fixture.nativeElement;
  const tarjetaTranscendieron = () => elemento().querySelector<HTMLElement>('[data-testid="kpi-transcendieron"]');
  const tarjetaActivos = () => elemento().querySelector<HTMLElement>('.kpi-card-main.active-card');

  it('con resumen muestra la tarjeta «Feligreses que transcendieron» junto a la de activos', async () => {
    await montar({ data: [activo(1), activo(2), activo(3)] as any, resumen: { activos: 3, transcendieron: 12 } });

    expect(tarjetaTranscendieron()).not.toBeNull();
    expect(tarjetaTranscendieron().textContent).toContain('Feligreses que transcendieron');
    expect(tarjetaTranscendieron().querySelector('.kpi-value').textContent.trim()).toBe('12');
    expect(tarjetaActivos().nextElementSibling).toBe(tarjetaTranscendieron());
  });

  it('la tarjeta existente aclara que son los activos actualmente y se sigue calculando con la lista', async () => {
    await montar({ data: [activo(1), activo(2), activo(3)] as any, resumen: { activos: 3, transcendieron: 12 } });

    expect(tarjetaActivos().textContent).toContain('Feligreses activos actualmente');
    expect(tarjetaActivos().querySelector('.kpi-value').textContent.trim()).toBe('3');
  });

  it('muestra cero transcendidos cuando el resumen lo indica', async () => {
    await montar({ data: [activo(1)] as any, resumen: { activos: 1, transcendieron: 0 } });

    expect(tarjetaTranscendieron().querySelector('.kpi-value').textContent.trim()).toBe('0');
  });

  it('sin resumen (backend anterior) no muestra la tarjeta y el tablero sigue funcionando', async () => {
    await montar({ data: [activo(1), activo(2)] as any });

    expect(tarjetaTranscendieron()).toBeNull();
    expect(elemento().textContent).not.toContain('Feligreses que transcendieron');
    expect(tarjetaActivos().querySelector('.kpi-value').textContent.trim()).toBe('2');
  });
});
