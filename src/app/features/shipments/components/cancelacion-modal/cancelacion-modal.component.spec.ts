import { ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { of, throwError, Subject } from 'rxjs';

import { CancelacionModalComponent } from './cancelacion-modal.component';
import { Envio, EnviosService } from '../../../../core/services/envios.service';

describe('CancelacionModalComponent', () => {
  let component: CancelacionModalComponent;
  let fixture: ComponentFixture<CancelacionModalComponent>;
  let enviosServiceMock: jasmine.SpyObj<EnviosService>;

  const envio: Envio = {
    id: 8,
    codigoSeguimiento: 'RTX-2026-000008',
    rutRemitente: '11111111-1',
    rutDestinatario: '22222222-2',
    direccionOrigen: 'Sucursal Providencia',
    direccionDestino: 'Av. Libertad 500, Viña del Mar',
    pesoKg: 3.0,
    estado: 'ACEPTADO',
    fechaCreacion: '2026-11-21T10:00:00Z',
    fechaActualizacion: '2026-11-21T10:00:00Z',
    preregistro: null
  };

  const confirmar = () => fixture.nativeElement.querySelector('button.confirmar') as HTMLButtonElement;
  const boton = (selector: string) => fixture.nativeElement.querySelector(selector) as HTMLButtonElement;
  const texto = (selector: string) => fixture.nativeElement.querySelector(selector)?.textContent ?? '';

  const seleccionar = (motivo: string) => {
    const select = fixture.nativeElement.querySelector('#motivo-cancelacion') as HTMLSelectElement;
    select.value = motivo;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  };

  const escribirDetalle = (detalle: string) => {
    const textarea = fixture.nativeElement.querySelector('#detalle-cancelacion') as HTMLTextAreaElement;
    textarea.value = detalle;
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };

  beforeEach(async () => {
    enviosServiceMock = jasmine.createSpyObj('EnviosService', ['cancelar']);

    await TestBed.configureTestingModule({
      imports: [CancelacionModalComponent],
      providers: [
        { provide: EnviosService, useValue: enviosServiceMock }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(CancelacionModalComponent);
    component = fixture.componentInstance;
    component.envio = { ...envio };
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.nativeElement.remove();
  });

  it('confirmarDeshabilitadoSinMotivo', () => {
    expect(confirmar().disabled).toBeTrue();
    seleccionar('CLIENTE_DESISTE');
    expect(confirmar().disabled).toBeFalse();
  });

  it('otroExigeDetalle', () => {
    seleccionar('OTRO');
    expect(confirmar().disabled).toBeTrue();
    escribirDetalle('   ');
    expect(confirmar().disabled).toBeTrue();
    escribirDetalle('el cliente llamo');
    expect(confirmar().disabled).toBeFalse();
  });

  it('enviaMotivoYDetalleRecortado', () => {
    enviosServiceMock.cancelar.and.returnValue(of({ ...envio, estado: 'CANCELADO' }));
    seleccionar('OTRO');
    escribirDetalle('  el cliente llamo  ');
    confirmar().click();
    expect(enviosServiceMock.cancelar).toHaveBeenCalledOnceWith(8, { motivo: 'OTRO', detalle: 'el cliente llamo' });
  });

  it('sinDetalleNoEnviaElCampo', () => {
    enviosServiceMock.cancelar.and.returnValue(of({ ...envio, estado: 'CANCELADO' }));
    seleccionar('CLIENTE_DESISTE');
    confirmar().click();
    expect(enviosServiceMock.cancelar).toHaveBeenCalledOnceWith(8, { motivo: 'CLIENTE_DESISTE' });
  });

  it('focoInicialEnVolverYEstiloDestructivo', fakeAsync(() => {
    component.ngAfterViewInit();
    tick();
    expect(document.activeElement).toBe(boton('button.cancelar'));
    expect(confirmar().classList).toContain('peligro');
  }));

  it('escapeCierraSinLlamarAlServicio', () => {
    spyOn(component.cerrar, 'emit');
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.cerrar.emit).toHaveBeenCalled();
    expect(enviosServiceMock.cancelar).not.toHaveBeenCalled();
  });

  it('conflictoMuestraMensajeYAvisaDesactualizado', () => {
    spyOn(component.desactualizado, 'emit');
    enviosServiceMock.cancelar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409, error: { codigo: 'ENVIO_NO_CANCELABLE', mensaje: 'x' } })));
    seleccionar('CLIENTE_DESISTE');
    confirmar().click();
    fixture.detectChanges();
    expect(texto('[role="alert"]')).toContain('ya no se puede cancelar');
    expect(component.desactualizado.emit).toHaveBeenCalled();
  });

  it('efectosSegunEstado', () => {
    expect(texto('.efectos-accion')).toContain('cupo');  // envio de prueba en ACEPTADO
  });

  it('fondoYCerrarNoCierranMientrasGuarda', () => {
    const pendiente = new Subject<Envio>();
    enviosServiceMock.cancelar.and.returnValue(pendiente.asObservable());
    spyOn(component.cerrar, 'emit');
    spyOn(component.cancelado, 'emit');
    seleccionar('CLIENTE_DESISTE');
    confirmar().click();
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.modal-backdrop') as HTMLElement).click();
    component.cerrarModal();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.cerrar.emit).not.toHaveBeenCalled();
    expect(boton('button.cancelar').disabled).toBeTrue();

    pendiente.next({ ...envio, estado: 'CANCELADO' });
    pendiente.complete();
    expect(component.cancelado.emit).toHaveBeenCalled();
    (fixture.nativeElement.querySelector('.modal-backdrop') as HTMLElement).click();
    expect(component.cerrar.emit).toHaveBeenCalledTimes(1);
  });

});
