import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LineaTiempoEnvioComponent } from './linea-tiempo-envio.component';
import { HitoLineaTiempo } from './hitos-linea-tiempo';

describe('LineaTiempoEnvioComponent', () => {
  let component: LineaTiempoEnvioComponent;
  let fixture: ComponentFixture<LineaTiempoEnvioComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LineaTiempoEnvioComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(LineaTiempoEnvioComponent);
    component = fixture.componentInstance;
  });

  it('publicoOcultaResponsableAunqueVengaInformado', () => {
    const hito: HitoLineaTiempo = {
      clave: '1',
      tipo: 'ESTADO',
      estado: 'CANCELADO',
      titulo: 'Cancelado',
      fecha: null,
      descripcion: null,
      responsable: { email: 'op@rutaexpress.cl', rol: 'OPERADOR' },
      motivoCancelacion: 'Otro motivo'
    };
    fixture.componentRef.setInput('hitos', [hito]);
    fixture.componentRef.setInput('modo', 'publico');
    fixture.detectChanges();
    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Cancelado');
    expect(texto).not.toContain('op@rutaexpress.cl');
    expect(texto).not.toContain('OPERADOR');
    expect(texto).not.toContain('Otro motivo');

    fixture.componentRef.setInput('modo', 'trazabilidad');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('op@rutaexpress.cl');
    expect(fixture.nativeElement.textContent).toContain('Otro motivo');
  });

  it('muestraTextoVacioCuandoNoHayHitos', () => {
    fixture.componentRef.setInput('hitos', []);
    fixture.componentRef.setInput('modo', 'publico');
    fixture.componentRef.setInput('textoVacio', 'No hay movimientos.');
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('No hay movimientos.');
  });
});
