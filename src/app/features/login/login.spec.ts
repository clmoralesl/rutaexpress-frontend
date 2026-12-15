import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { signal, WritableSignal } from '@angular/core';
import { MsalBroadcastService } from '@azure/msal-angular';
import { InteractionStatus } from '@azure/msal-browser';
import { BehaviorSubject } from 'rxjs';
import { Login } from './login';
import { AuthService } from '../../core/auth/auth.service';
import { SesionService } from '../../core/auth/sesion.service';

describe('Login', () => {
  let fixture: ComponentFixture<Login>;
  let mockRouter: any;
  let mockAuthService: any;
  let inProgressSubject: BehaviorSubject<InteractionStatus>;
  let mockAutenticado: WritableSignal<boolean>;
  let paramRetorno: string | null = null;
  let paramSesionCerrada: string | null = null;

  beforeEach(() => {
    inProgressSubject = new BehaviorSubject<InteractionStatus>(InteractionStatus.Startup);
    mockAutenticado = signal(false);
    paramRetorno = null;
    paramSesionCerrada = null;

    mockRouter = {
      navigate: jasmine.createSpy('navigate'),
      navigateByUrl: jasmine.createSpy('navigateByUrl')
    };

    mockAuthService = {
      iniciarSesion: jasmine.createSpy('iniciarSesion')
    };

    TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        {
          provide: SesionService,
          useValue: {
            autenticado: mockAutenticado
          }
        },
        { provide: Router, useValue: mockRouter },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: {
                get: (key: string) =>
                  key === 'returnUrl' ? paramRetorno : key === 'sesionCerrada' ? paramSesionCerrada : null
              }
            }
          }
        },
        { provide: AuthService, useValue: mockAuthService },
        {
          provide: MsalBroadcastService,
          useValue: {
            inProgress$: inProgressSubject.asObservable()
          }
        }
      ]
    });
  });

  it('debe redirigir directamente al dashboard si la sesión ya se encuentra activa', () => {
    mockAutenticado.set(true);
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    expect(mockAuthService.iniciarSesion).not.toHaveBeenCalled();
  });

  it('debe redirigir a returnUrl si la sesion ya esta activa y existe returnUrl', () => {
    mockAutenticado.set(true);
    paramRetorno = '/envios';
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    expect(mockRouter.navigateByUrl).toHaveBeenCalledWith('/envios');
  });

  it('debe solicitar el inicio de sesión cuando el estado de interacción MSAL sea None', () => {
    mockAutenticado.set(false);
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    expect(mockAuthService.iniciarSesion).not.toHaveBeenCalled();

    inProgressSubject.next(InteractionStatus.None);

    expect(mockAuthService.iniciarSesion).toHaveBeenCalledTimes(1);
    expect(mockRouter.navigateByUrl).not.toHaveBeenCalled();
  });

  it('tras cerrar sesion muestra el aviso y solo vuelve a Microsoft si el usuario lo pide', () => {
    paramSesionCerrada = 'true';
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();
    inProgressSubject.next(InteractionStatus.None);

    expect(mockAuthService.iniciarSesion).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('Tu sesión se cerró correctamente.');
    expect(fixture.nativeElement.textContent).not.toContain('Redirigiendo');

    fixture.nativeElement.querySelector('.btn-acceso').click();
    expect(mockAuthService.iniciarSesion).toHaveBeenCalledTimes(1);
  });

  it('debe permitir iniciar sesión manualmente mediante el botón de acceso', () => {
    mockAutenticado.set(false);
    fixture = TestBed.createComponent(Login);
    fixture.detectChanges();

    const boton = fixture.nativeElement.querySelector('.btn-acceso');
    expect(boton).toBeTruthy();

    boton.click();
    expect(mockAuthService.iniciarSesion).toHaveBeenCalled();
  });
});
