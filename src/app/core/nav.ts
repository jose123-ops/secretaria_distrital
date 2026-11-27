import { FRATERNIDADES, Perfil } from './models';

export interface NavItem {
  texto: string;
  url: string;
  icono: string;
}

export function navItems(p: Perfil | null): NavItem[] {
  if (!p) return [];
  const items: NavItem[] = [{ texto: 'Inicio', url: '/inicio', icono: 'stats-chart-outline' }];
  const frats = p.rol === 'admin' ? FRATERNIDADES : FRATERNIDADES.filter((f) => f.id === p.fraternidad);
  for (const f of frats) {
    items.push({ texto: f.nombre, url: '/fraternidad/' + f.id, icono: f.icono });
  }
  items.push({ texto: 'Informe', url: '/informe', icono: 'document-text-outline' });
  if (p.rol === 'admin') {
    items.push({ texto: 'Iglesias', url: '/admin/iglesias', icono: 'business-outline' });
    items.push({ texto: 'Usuarios', url: '/admin/usuarios', icono: 'people-outline' });
  }
  return items;
}
