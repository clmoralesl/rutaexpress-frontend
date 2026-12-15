import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SesionService } from '../core/auth/sesion.service';
import { AccesoDenegadoComponent } from './acceso-denegado.component';

describe('AccesoDenegadoComponent', () => {
  function renderizar(roles: string[]): string {
    TestBed.configureTestingModule({
      imports: [AccesoDenegadoComponent],
      providers: [provideRouter([]), { provide: SesionService, useValue: { roles: signal(roles) } }]
    });
    const fixture = TestBed.createComponent(AccesoDenegadoComponent);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).textContent ?? '';
  }

  it('indica solicitar acceso a un usuario sin roles', () => {
    expect(renderizar([])).toContain('Solicita acceso al administrador');
  });

  it('mantiene el mensaje original para un usuario con rol', () => {
    const texto = renderizar(['CLIENTE']);
    expect(texto).toContain('No tienes los permisos necesarios');
    expect(texto).not.toContain('Solicita acceso');
  });
});
