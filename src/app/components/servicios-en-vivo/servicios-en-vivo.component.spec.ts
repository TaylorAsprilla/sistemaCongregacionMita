import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ServiciosEnVivoComponent } from './servicios-en-vivo.component';

describe('ServiciosEnVivoComponent', () => {
  let component: ServiciosEnVivoComponent;
  let fixture: ComponentFixture<ServiciosEnVivoComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
    imports: [ServiciosEnVivoComponent]
})
    .compileComponents();

    fixture = TestBed.createComponent(ServiciosEnVivoComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  // Regresión NG0910: Angular no admite enlazar `allow` del iframe, debe ser un atributo fijo.
  it('pinta el reproductor de cada plataforma sin error y con sus permisos', () => {
    const esperado: Record<string, string> = {
      youtube: 'autoplay; fullscreen; picture-in-picture; encrypted-media',
      vimeo: 'autoplay; fullscreen; picture-in-picture; encrypted-media; web-share',
      antmedia: 'autoplay; fullscreen',
    };
    const enlaces: Record<string, string> = {
      youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      vimeo: 'https://vimeo.com/123456789',
      antmedia: 'https://multimediastream2.net:5443/live/play.html?id=multimedia',
    };

    for (const plataforma of Object.keys(esperado)) {
      component.cargandoEvento = false;
      component.errorEvento = null;
      component.eventoActual = {
        titulo: 'Servicio',
        descripcion: 'Descripción',
        linkTransmision: enlaces[plataforma],
        plataforma: plataforma as 'youtube' | 'vimeo' | 'antmedia',
        tipoEvento_id: 1,
      };
      component.procesarEvento(component.eventoActual);
      fixture.detectChanges();

      const iframe = (fixture.nativeElement as HTMLElement).querySelector('iframe.escenario__video');
      expect(iframe).withContext(plataforma).not.toBeNull();
      expect(iframe.getAttribute('allow')).withContext(plataforma).toBe(esperado[plataforma]);
    }
  });
});
