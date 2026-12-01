import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  return auth.perfil() ? true : router.createUrlTree(['/login']);
};

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.perfil()) return router.createUrlTree(['/login']);
  return auth.esAdmin() ? true : router.createUrlTree(['/inicio']);
};

/** Estadísticas de miembros: solo el Secretario General y los secretarios de fraternidad. */
export const estadisticasGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.perfil()) return router.createUrlTree(['/login']);
  return auth.veEstadisticas() ? true : router.createUrlTree(['/tesoreria']);
};

/** Tesorería: todos menos el secretario de fraternidad. */
export const tesoreriaGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.perfil()) return router.createUrlTree(['/login']);
  return auth.veTesoreria() ? true : router.createUrlTree(['/inicio']);
};

/** Un secretario de fraternidad solo puede abrir el módulo de su fraternidad. */
export const fratGuard: CanActivateFn = async (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.ready;
  if (!auth.perfil()) return router.createUrlTree(['/login']);
  const frat = route.paramMap.get('frat');
  if (!auth.veEstadisticas()) return router.createUrlTree(['/tesoreria']);
  return auth.fraternidades().some((f) => f.id === frat) ? true : router.createUrlTree(['/inicio']);
};
