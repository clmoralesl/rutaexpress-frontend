import { ComponentFixture, TestBed } from '@angular/core/testing';
import { EmptyStateComponent } from './empty-state.component';

describe('EmptyStateComponent', () => {
  let fixture: ComponentFixture<EmptyStateComponent>;
  const elemento = () => fixture.nativeElement as HTMLElement;

  beforeEach(() => {
    fixture = TestBed.createComponent(EmptyStateComponent);
  });

  it('por defecto es un estado vacio sin reintento', () => {
    fixture.detectChanges();
    expect(elemento().querySelector('section')?.getAttribute('role')).toBe('status');
    expect(elemento().querySelector('.error-state')).toBeNull();
    expect(elemento().querySelector('button')).toBeNull();
  });

  it('en modo error usa role alert y emite reintentar', () => {
    const reintentar = jasmine.createSpy('reintentar');
    fixture.componentInstance.reintentar.subscribe(reintentar);
    fixture.componentRef.setInput('title', 'Sin conexión');
    fixture.componentRef.setInput('error', true);
    fixture.componentRef.setInput('reintentable', true);
    fixture.detectChanges();

    expect(elemento().querySelector('section.error-state')?.getAttribute('role')).toBe('alert');
    expect(elemento().textContent).toContain('Sin conexión');
    elemento().querySelector('button')!.click();
    expect(reintentar).toHaveBeenCalledTimes(1);
  });
});
