import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AuthService } from '../../features/auth/services/auth.service';
import { environment } from '../../../environments/environment';

// Rutas de /auth que sí necesitan token
const RUTAS_AUTH_PROTEGIDAS = [
  '/auth/roles',
  '/auth/cambiar-clave',
  '/auth/logout',
];

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  if (req.url.includes('miapi.cloud')) {
    return next(req);
  }

  const authService = inject(AuthService);
  const accessToken = authService.getAccessToken();

  let url = req.url;

  if (url.startsWith('/')) {
    const baseUrl = environment.apiUrl.replace(/\/+$/, '');
    url = url.startsWith(`${baseUrl}/`) || url === baseUrl ? url : `${baseUrl}${url}`;
  }

  const esAuthPublica =
    url.includes('/auth/') &&
    !RUTAS_AUTH_PROTEGIDAS.some((ruta) => url.includes(ruta));

  const clonReq = req.clone({
    url,
    ...(accessToken && !esAuthPublica
      ? { setHeaders: { Authorization: `Bearer ${accessToken}` } }
      : {}),
  });

  return next(clonReq);
};
