import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { SesionService } from '../../core/auth/sesion.service';

import { Dashboard } from './dashboard';

describe('Dashboard', () => {
  let fixture: ComponentFixture<Dashboard>;
  let elemento: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Dashboard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: SesionService,
          useValue: {
            nombreUsuario: signal('Ana Soto'),
            rolActivo: signal('CLIENTE'),
            tieneRol: (...roles: string[]) => roles.includes('CLIENTE')
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();
    elemento = fixture.nativeElement;
  });

  it('muestra el panel principal', () => {
    expect(elemento.querySelector('h2')?.textContent).toContain('Dashboard');
    expect(elemento.textContent).toContain('Bienvenido, Ana Soto');
  });

  it('no expone controles de depuracion (issue #65)', () => {
    const texto = elemento.textContent ?? '';

    expect(texto).not.toContain('Probar');
    expect(texto).not.toContain('mis-envios');
    expect(texto).not.toContain('Interceptor');
    expect(elemento.querySelector('pre')).toBeNull();
  });

  it('no consume el endpoint de prueba del BFF (issue #65)', () => {
    elemento.querySelectorAll('button').forEach(boton => boton.click());

    TestBed.inject(HttpTestingController)
      .expectNone(peticion => peticion.url.includes('/api/cliente/mis-envios'));
    expect(elemento.querySelector('button')).toBeNull();
  });
});
