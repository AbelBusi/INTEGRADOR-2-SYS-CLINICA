import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { AuthService } from './auth.service';

export interface MfaEstado {
  habilitado: boolean;
  fechaHabilitacion: string | null;
  codigosRecuperacionDisponibles: number;
}

export interface MfaConfiguracion {
  secretoManual: string;
  uriOtpauth: string;
  qrDataUri: string;
}

export interface MfaActivacion {
  codigosRecuperacion: string[];
}

export interface MfaConfirmacion {
  claveAcceso: string;
  codigo: string;
}

@Injectable({
  providedIn: 'root',
})
export class MfaService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);

  private readonly baseUrl = `${environment.apiUrl}/mfa`;

  estado(): Observable<MfaEstado> {
    return this.http.get<MfaEstado>(`${this.baseUrl}/estado`, { headers: this.headers() });
  }

  iniciarConfiguracion(): Observable<MfaConfiguracion> {
    return this.http.post<MfaConfiguracion>(
      `${this.baseUrl}/configuracion`,
      {},
      {
        headers: this.headers(),
      },
    );
  }

  activar(codigo: string): Observable<MfaActivacion> {
    return this.http.post<MfaActivacion>(
      `${this.baseUrl}/activar`,
      { codigo },
      {
        headers: this.headers(),
      },
    );
  }

  desactivar(dto: MfaConfirmacion): Observable<{ mensaje: string }> {
    return this.http.post<{ mensaje: string }>(`${this.baseUrl}/desactivar`, dto, {
      headers: this.headers(),
    });
  }

  regenerarCodigos(dto: MfaConfirmacion): Observable<MfaActivacion> {
    return this.http.post<MfaActivacion>(`${this.baseUrl}/codigos-recuperacion`, dto, {
      headers: this.headers(),
    });
  }

  /** Mismo criterio que CambioClaveService: el token de la sesión viaja en el header. */
  private headers(): HttpHeaders {
    return new HttpHeaders().set('Authorization', `Bearer ${this.authService.getAccessToken()}`);
  }
}
