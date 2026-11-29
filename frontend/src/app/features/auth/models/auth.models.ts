export interface InicioSolicitud {
  usuario: string;
  claveAcceso: string;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
}

export interface Perfil {
  id: number;
  nombre: string;
  descripcion: string;
}

export interface LoginResponse {
  sesion?: TokenResponse;
  requiere_seleccion_rol: boolean;
  token_seleccion?: string;
  perfiles?: Perfil[];
  /** La cuenta tiene verificación en dos pasos: falta ingresar el código. */
  requiere_mfa?: boolean;
  token_mfa?: string;
}

export interface SeleccionarRolSolicitud {
  tokenSeleccion: string;
  idRol: number;
}

export interface VerificarMfaSolicitud {
  tokenMfa: string;
  codigo: string;
  recuperacion: boolean;
}
