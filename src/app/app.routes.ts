import { Routes } from '@angular/router';
import { adminGuard, authGuard, estadisticasGuard, fratGuard, tesoreriaGuard } from './core/guards';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'inicio' },
  {
    path: 'login',
    loadComponent: () => import('./pages/login/login.page').then((m) => m.LoginPage),
  },
  {
    path: 'inicio',
    canActivate: [estadisticasGuard],
    loadComponent: () => import('./pages/dashboard/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: 'comparativo',
    canActivate: [estadisticasGuard],
    loadComponent: () => import('./pages/comparativo/comparativo.page').then((m) => m.ComparativoPage),
  },
  {
    path: 'tesoreria',
    canActivate: [tesoreriaGuard],
    loadComponent: () => import('./pages/tesoreria/tesoreria.page').then((m) => m.TesoreriaPage),
  },
  {
    path: 'informe',
    canActivate: [estadisticasGuard],
    loadComponent: () => import('./pages/informe/informe.page').then((m) => m.InformePage),
  },
  {
    path: 'fraternidad/:frat',
    canActivate: [fratGuard],
    loadComponent: () => import('./pages/fraternidad/fraternidad.page').then((m) => m.FraternidadPage),
  },
  {
    path: 'iglesia/:id',
    canActivate: [estadisticasGuard],
    loadComponent: () => import('./pages/iglesia/iglesia.page').then((m) => m.IglesiaPage),
  },
  {
    path: 'admin/iglesias',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin-iglesias/admin-iglesias.page').then((m) => m.AdminIglesiasPage),
  },
  {
    path: 'admin/usuarios',
    canActivate: [adminGuard],
    loadComponent: () => import('./pages/admin-usuarios/admin-usuarios.page').then((m) => m.AdminUsuariosPage),
  },
  { path: '**', redirectTo: 'inicio' },
];
