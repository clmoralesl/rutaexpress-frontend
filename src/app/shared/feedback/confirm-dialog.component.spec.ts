import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ConfirmDialogComponent } from './confirm-dialog.component';

describe('ConfirmDialogComponent', () => {
  let fixture: ComponentFixture<ConfirmDialogComponent>;
  const el = () => fixture.nativeElement as HTMLElement;
  const boton = (clase: string) => el().querySelector(`button.${clase}`) as HTMLButtonElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [ConfirmDialogComponent] }).compileComponents();
    fixture = TestBed.createComponent(ConfirmDialogComponent);
  });

  function abrir(entradas: Record<string, unknown> = {}): void {
    for (const [k, v] of Object.entries(entradas)) fixture.componentRef.setInput(k, v);
    fixture.componentRef.setInput('visible', true);
    fixture.detectChanges();
  }

  it('valoresPorDefectoSeConservan', () => {
    // Contrato de compatibilidad con el cierre de sesion de la barra
    abrir();
    expect(boton('cancelar').textContent?.trim()).toBe('Cancelar');
    expect(boton('confirmar').textContent?.trim()).toBe('Confirmar');
    expect(boton('confirmar').classList).toContain('primary');
    expect(el().querySelector('.efectos')).toBeNull();
  });

  it('muestraEfectosYTextosPersonalizados', () => {
    abrir({ efectos: ['Uno.', 'Dos.'], textoConfirmar: 'Sí, recibir', textoCancelar: 'Volver' });
    expect(el().querySelectorAll('.efectos li').length).toBe(2);
    expect(boton('confirmar').textContent?.trim()).toBe('Sí, recibir');
    expect(boton('cancelar').textContent?.trim()).toBe('Volver');
  });

  it('destructivoUsaEstiloPeligroYEnfocaVolver', () => {
    abrir({ destructivo: true, textoCancelar: 'Volver' });
    expect(boton('confirmar').classList).toContain('peligro');
    expect(boton('confirmar').classList).not.toContain('primary');
    expect(document.activeElement).toBe(boton('cancelar'));
  });

  it('noDestructivoEnfocaConfirmar', () => {
    abrir();
    expect(document.activeElement).toBe(boton('confirmar'));
  });

  it('escapeEmiteCanceladoSoloSiEstaVisible', () => {
    const emitido = jasmine.createSpy('cancelled');
    fixture.componentInstance.cancelled.subscribe(emitido);
    fixture.detectChanges();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(emitido).not.toHaveBeenCalled();
    abrir();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(emitido).toHaveBeenCalledTimes(1);
  });
});
