import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';

import { Envio, EnviosService, Region } from '../../../core/services/envios.service';
import { PublicoService, ServicioPublico, SucursalPublica } from '../../../core/services/publico.service';
import {
  HORARIO_NO_INFORMADO,
  SERVICIO_NO_DISPONIBLE,
  SUCURSAL_NO_DISPONIBLE
} from '../../../core/utils/guia-preregistro.util';
import { GuiaPreregistroComponent } from './guia-preregistro.component';

describe('GuiaPreregistroComponent', () => {
  let component: GuiaPreregistroComponent;
  let fixture: ComponentFixture<GuiaPreregistroComponent>;
  let enviosSpy: jasmine.SpyObj<EnviosService>;
  let publicoSpy: jasmine.SpyObj<PublicoService>;

  const sucursalProvidencia: SucursalPublica = {
    id: 3,
    nombre: 'Sucursal Providencia',
    calle: 'Av. Providencia',
    numero: '1234',
    complemento: 'Local 5',
    idComuna: 13123,
    horario: 'Lun-Vie 09:00-18:00'
  };

  const servicioExpress: ServicioPublico = {
    id: 7,
    codigo: 'EXP',
    nombre: 'Express 24 horas',
    descripcion: null,
    tarifaBase: 3000,
    precioPorKg: 500
  };

  const regionMetropolitana: Region = {
    idRegion: 13,
    nombre: 'Metropolitana',
    comunas: [{ idComuna: 13123, nombre: 'Providencia' }]
  };

  const envioCodigo: Envio = {
    id: 1,
    codigoSeguimiento: 'RTX-2026-AB12CD',
    rutRemitente: '11111111-1',
    rutDestinatario: '22222222-2',
    direccionOrigen: 'Av. Providencia 1234',
    direccionDestino: 'Moneda 1150',
    pesoKg: 3.5,
    estado: 'CREADO',
    fechaCreacion: '2026-11-28T10:00:00Z',
    fechaActualizacion: '2026-11-28T10:00:00Z',
    preregistro: {
      sucursalOrigenId: 3,
      servicioId: 7,
      medidasDeclaradas: { largoCm: 20, anchoCm: 15, altoCm: 10 },
      precioEstimado: {
        zona: 'URBANA',
        factorZona: 1.0,
        tarifaBase: 3000,
        precioPorKg: 500,
        pesoFacturableKg: 3.5,
        totalClp: 4750
      },
      pesoVerificadoKg: null,
      medidasVerificadas: null,
      precioFinal: null,
      fechaAceptacion: null
    }
  };

  const otroEnvio: Envio = {
    ...envioCodigo,
    id: 2,
    codigoSeguimiento: 'RTX-2026-OTRO01'
  };

  beforeEach(() => {
    enviosSpy = jasmine.createSpyObj<EnviosService>('EnviosService', ['listar']);
    publicoSpy = jasmine.createSpyObj<PublicoService>('PublicoService', [
      'obtenerSucursales',
      'obtenerServicios',
      'obtenerRegiones'
    ]);

    enviosSpy.listar.and.returnValue(of([envioCodigo]));
    publicoSpy.obtenerSucursales.and.returnValue(of([sucursalProvidencia]));
    publicoSpy.obtenerServicios.and.returnValue(of([servicioExpress]));
    publicoSpy.obtenerRegiones.and.returnValue(of([regionMetropolitana]));
  });

  function crear(codigo: string): void {
    TestBed.configureTestingModule({
      imports: [GuiaPreregistroComponent],
      providers: [
        provideRouter([]),
        { provide: EnviosService, useValue: enviosSpy },
        { provide: PublicoService, useValue: publicoSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ codigo })
            }
          }
        }
      ]
    });

    fixture = TestBed.createComponent(GuiaPreregistroComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent || '';
  }

  function el<T extends HTMLElement = HTMLElement>(sel: string): T | null {
    return fixture.nativeElement.querySelector(sel);
  }

  it('recargaConsultaListadoPorCodigo', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({});
    enviosSpy.listar.and.returnValue(of([otroEnvio, envioCodigo]));
    crear('RTX-2026-AB12CD');
    expect(enviosSpy.listar).toHaveBeenCalledTimes(1);
    expect(texto()).toContain('RTX-2026-AB12CD');
    expect(texto()).toContain('Sucursal Providencia');
  });

  it('estadoConCodigoDistintoSeIgnora', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: { ...envioCodigo, codigoSeguimiento: 'RTX-2026-ZZZZZZ' } });
    enviosSpy.listar.and.returnValue(of([envioCodigo]));
    crear('RTX-2026-AB12CD');
    expect(enviosSpy.listar).toHaveBeenCalledTimes(1);
  });

  it('codigoNoEncontradoMuestraMensajeNeutro', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({});
    enviosSpy.listar.and.returnValue(of([otroEnvio]));
    crear('RTX-2026-AB12CD');
    expect(texto()).toContain('No encontramos este pre-registro');
    expect(el('.comprobante')).toBeNull();
  });

  it('codigoInvalidoNoConsulta', () => {
    crear('<script>');
    expect(enviosSpy.listar).not.toHaveBeenCalled();
    expect(texto()).toContain('No encontramos este pre-registro');
  });

  it('guiaSinPreregistroNoInventaDatos', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: { ...envioCodigo, preregistro: null } });
    crear('RTX-2026-AB12CD');
    expect(texto()).toContain(SUCURSAL_NO_DISPONIBLE);
    expect(texto()).toContain(SERVICIO_NO_DISPONIBLE);
    expect(el('.contenedor-qr')).not.toBeNull();
  });

  it('guiaMuestraHorarioNoInformado', () => {
    publicoSpy.obtenerSucursales.and.returnValue(of([{ ...sucursalProvidencia, horario: null }]));
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: envioCodigo });
    crear('RTX-2026-AB12CD');
    expect(texto()).toContain(HORARIO_NO_INFORMADO);
  });

  it('catalogosFallanNoBloqueanGuia', () => {
    publicoSpy.obtenerSucursales.and.returnValue(throwError(() => new Error('red')));
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: envioCodigo });
    crear('RTX-2026-AB12CD');
    expect(texto()).toContain('RTX-2026-AB12CD');
    expect(texto()).toContain(SUCURSAL_NO_DISPONIBLE);
    expect(el('app-skeleton')).toBeNull();
  });

  it('comprobanteMarcaElementosNoImprimibles', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: envioCodigo });
    crear('RTX-2026-AB12CD');
    const botones = fixture.nativeElement.querySelectorAll('button');
    botones.forEach((b: HTMLElement) => expect(b.closest('.no-imprimir')).withContext(b.textContent!).not.toBeNull());
    expect(el('.comprobante .contenedor-qr')).not.toBeNull();
    expect(el('.comprobante')!.closest('.no-imprimir')).toBeNull();
  });

  it('qrConRolYEtiquetaAccesible', () => {
    spyOnProperty(history, 'state', 'get').and.returnValue({ envio: envioCodigo });
    crear('RTX-2026-AB12CD');
    const qr = el('.contenedor-qr')!;
    expect(qr.getAttribute('role')).toBe('img');
    expect(qr.getAttribute('aria-label')).toContain('RTX-2026-AB12CD');
  });
});
