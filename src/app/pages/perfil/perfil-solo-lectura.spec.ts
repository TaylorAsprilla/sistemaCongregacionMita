import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { FormBuilder } from '@angular/forms';
import { provideRouter } from '@angular/router';
import { FotoPerfilService } from 'src/app/core/services/foto-perfil.service';
import { IdiomaService } from 'src/app/core/services/idioma.service';
import { NotificacionService } from 'src/app/core/services/notificacion.service';
import { SessionMonitorService } from 'src/app/core/services/session-monitor.service';
import { InformacionUsuarioComponent } from 'src/app/components/informacion-usuario/informacion-usuario.component';
import { UsuarioService } from 'src/app/services/usuario/usuario.service';

describe('Perfil de solo lectura para quien solo tiene permisos de multimedia', () => {
  describe('UsuarioService.soloPermisosMultimedia', () => {
    let service: UsuarioService;

    beforeEach(() => {
      sessionStorage.clear();
      TestBed.configureTestingModule({
        providers: [
          provideHttpClient(),
          provideHttpClientTesting(),
          provideRouter([]),
          { provide: SessionMonitorService, useValue: { startMonitoring: () => undefined } },
          { provide: NotificacionService, useValue: { reiniciar: () => undefined } },
          { provide: FotoPerfilService, useValue: { limpiarCache: () => undefined } },
          { provide: IdiomaService, useValue: { sincronizarConPerfil: () => undefined } },
        ],
      });
      service = TestBed.inject(UsuarioService);
    });

    const conPermisos = (...permisos: string[]) => {
      service.usuario = { usuarioPermiso: permisos.map((permiso) => ({ permiso })) } as any;
    };

    it('es verdadero solo si todos los permisos son de multimedia', () => {
      conPermisos('MULTIMEDIA');
      expect(service.soloPermisosMultimedia).toBeTrue();
      conPermisos('MULTIMEDIA', 'APROBADOR MULTIMEDIA');
      expect(service.soloPermisosMultimedia).toBeTrue();
    });

    it('es falso con cualquier otro permiso o sin permisos', () => {
      conPermisos('MULTIMEDIA', 'OBRERO CIUDAD');
      expect(service.soloPermisosMultimedia).toBeFalse();
      conPermisos('ADMINISTRADOR');
      expect(service.soloPermisosMultimedia).toBeFalse();
      conPermisos();
      expect(service.soloPermisosMultimedia).toBeFalse();
    });
  });

  describe('InformacionUsuarioComponent en modo soloLectura', () => {
    it('deshabilita los formularios y no emite el guardado', () => {
      TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
      const componente = TestBed.runInInjectionContext(() => new InformacionUsuarioComponent());
      const fb = TestBed.inject(FormBuilder);
      componente.soloLectura = true;
      componente.registroUnoForm = fb.group({ primerNombre: ['Ana'] });
      componente.registroDosForm = fb.group({ direccion: ['Calle 1'] });
      componente.registroTresForm = fb.group({ ocupacion: ['X'] });
      componente.registroCuatroForm = fb.group({ campo_id: [1] });
      const emitir = spyOn(componente.operacion, 'emit');

      (componente as any).bloquearSiSoloLectura();
      componente.step = 4;
      componente.guardarUsuario();

      expect(componente.registroUnoForm.disabled).toBeTrue();
      expect(componente.registroCuatroForm.disabled).toBeTrue();
      expect(emitir).not.toHaveBeenCalled();
    });
  });
});
