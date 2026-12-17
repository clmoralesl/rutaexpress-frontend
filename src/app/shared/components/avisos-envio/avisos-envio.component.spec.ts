import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AperturaEnvioService } from '../../../core/services/apertura-envio.service';
import { AvisosEnvioService } from '../../../core/services/avisos-envio.service';
import { AvisosEnvioComponent } from './avisos-envio.component';

@Component({ standalone: true, template: '' })
class PantallaVacia {}

describe('AvisosEnvioComponent', () => {
  let fixture: ComponentFixture<AvisosEnvioComponent>;
  let router: Router;
  let solicitudes: number;
  const aviso = { eventoId: 'e1', envioId: 1, codigoSeguimiento: 'RTX-2026-000001', estado: 'EN_RUTA' };
  const avisos = { visibles: signal([aviso]), restantes: signal(2), cerrar: jasmine.createSpy('cerrar') };

  beforeEach(() => {
    avisos.cerrar.calls.reset();
    solicitudes = 0;
    TestBed.configureTestingModule({
      imports: [AvisosEnvioComponent],
      providers: [
        provideRouter([{ path: '**', component: PantallaVacia }]),
        { provide: AvisosEnvioService, useValue: avisos }
      ]
    });
    router = TestBed.inject(Router);
    TestBed.inject(AperturaEnvioService).solicitudes$.subscribe(() => solicitudes++);
    fixture = TestBed.createComponent(AvisosEnvioComponent);
    fixture.detectChanges();
  });

  const boton = (clase: string): HTMLButtonElement => fixture.nativeElement.querySelector(clase);

  it('muestra el estado legible, el codigo y cuantos quedan', () => {
    const texto = fixture.nativeElement.textContent;
    expect(texto).toContain('En ruta');
    expect(texto).toContain('RTX-2026-000001');
    expect(texto).toContain('y 2 más');
  });

  it('la X cierra el aviso sin navegar', () => {
    const navegar = spyOn(router, 'navigate');
    boton('.cerrar').click();
    expect(avisos.cerrar).toHaveBeenCalledOnceWith('e1');
    expect(navegar).not.toHaveBeenCalled();
  });

  it('el clic cierra el aviso y abre el envio desde otra ruta', async () => {
    await router.navigateByUrl('/cotizar');
    await fixture.componentInstance.abrir(aviso);
    expect(router.url).toBe('/envios?detalle=RTX-2026-000001');
    expect(avisos.cerrar).toHaveBeenCalledOnceWith('e1');
    expect(solicitudes).toBe(0);
  });

  it('si ya esta en /envios, incluso con el mismo detalle, solicita abrirlo', async () => {
    await router.navigateByUrl('/envios?detalle=RTX-2026-000001');
    await fixture.componentInstance.abrir(aviso);
    expect(solicitudes).toBe(1);
  });
});
