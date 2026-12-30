import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { InformeService } from 'src/app/services/informe/informe.service';
import { GenerarInformeHomeComponent } from './generar-informe-home.component';

describe('GenerarInformeHomeComponent', () => {
  const crear = (respuesta: any) => {
    const getMisResponsabilidades = jasmine.createSpy('getMisResponsabilidades').and.returnValue(respuesta);
    TestBed.configureTestingModule({
      imports: [GenerarInformeHomeComponent],
      providers: [provideRouter([]), { provide: InformeService, useValue: { getMisResponsabilidades } }],
    });
    const fixture = TestBed.createComponent(GenerarInformeHomeComponent);
    fixture.detectChanges();
    return { fixture, getMisResponsabilidades, html: () => fixture.nativeElement as HTMLElement };
  };

  it('se muestra cuando hay una unidad sin informe y enlaza a la página de informes', () => {
    const { html, getMisResponsabilidades } = crear(
      of({ ambitos: [{ nombre_unidad: 'Cali', informe: null }, { nombre_unidad: 'Bogotá', informe: { id: 1 } }], legados: [] }),
    );
    expect(html().textContent).toContain('Generar informe');
    expect(html().textContent).toContain('Cali');
    expect(html().textContent).not.toContain('Bogotá');
    expect(html().querySelector('a')?.getAttribute('href')).toBe('/sistema/informe');
    expect(getMisResponsabilidades.calls.mostRecent().args.slice(1)).toEqual([false, true]);
  });

  it('no se muestra si todas las unidades ya tienen informe', () => {
    const { html } = crear(of({ ambitos: [{ nombre_unidad: 'Cali', informe: { id: 1 } }], legados: [] }));
    expect(html().textContent?.trim()).toBe('');
  });

  it('no se muestra si el usuario no tiene unidades o la consulta falla', () => {
    expect(crear(of({ ambitos: [], legados: [] })).html().textContent?.trim()).toBe('');
    TestBed.resetTestingModule();
    expect(crear(throwError(() => new Error('x'))).html().textContent?.trim()).toBe('');
  });
});
