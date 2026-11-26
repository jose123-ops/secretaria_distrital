export type Fraternidad = 'varones' | 'dorcas' | 'jovenes' | 'adolescentes' | 'ninos' | 'unepa';

export interface InfoFrat {
  id: Fraternidad;
  nombre: string;
  icono: string;
  color: string;
}

export const FRATERNIDADES: InfoFrat[] = [
  { id: 'varones', nombre: 'Varones', icono: 'man-outline', color: '#1B4F72' },
  { id: 'dorcas', nombre: 'Dorcas', icono: 'woman-outline', color: '#C2185B' },
  { id: 'jovenes', nombre: 'Jóvenes', icono: 'flame-outline', color: '#E67E22' },
  { id: 'adolescentes', nombre: 'Adolescentes', icono: 'rocket-outline', color: '#7B1FA2' },
  { id: 'ninos', nombre: 'Niños', icono: 'happy-outline', color: '#2E9E5B' },
  { id: 'unepa', nombre: 'UNEPA', icono: 'ribbon-outline', color: '#00838F' },
];

export const infoFrat = (id: string) => FRATERNIDADES.find((f) => f.id === id);
export const nombreFrat = (id: string) => infoFrat(id)?.nombre ?? id;
export const colorFrat = (id: string) => infoFrat(id)?.color ?? '#888888';

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export const PALETA = ['#1B4F72', '#E67E22', '#2E9E5B', '#7B1FA2', '#C2185B', '#00838F', '#8D6E63', '#546E7A'];

export const MOTIVOS_ENTRADA = [
    'bautizado',
  'Recibido de otra iglesia del mismo nombre',
  'Recibido de otro distrito',
  'Reconciliado',
  'Recibido de otra fraternidad',
  'Otro',
];

export const MOTIVOS_SALIDA = [
    'Traslado a otra iglesia del mismo distrito',
  'Traslado a otra iglesia del otro distrito',
  'Excumulgacion',
  'Fallecimiento',
  'Otro',
];

export interface Perfil {
  uid: string;
  nombre: string;
  email: string;
  rol: 'admin' | 'secretario';
  fraternidad: Fraternidad | null;
  activo: boolean;
}

export interface Sector {
  id: string;
  nombre: string;
  orden: number;
}

export interface Iglesia {
  id: string;
  nombre: string;
  sectorId: string;
}

/** Cantidad de miembros con la que arranca una iglesia en una fraternidad. */
export interface Base {
  id: string;
  iglesiaId: string;
  fraternidad: Fraternidad;
  cantidad: number;
}

/** Miembros bautizados con el Espíritu Santo (solo cantidades, sin nombres). */
export interface Bautismo {
  id: string;
  iglesiaId: string;
  fraternidad: Fraternidad;
  cantidad: number;
  fecha: string; // yyyy-mm-dd
  anio: number;
  mes: number;
  nota?: string;
  creadoPor?: string;
}

export interface Movimiento {
  id: string;
  iglesiaId: string;
  fraternidad: Fraternidad;
  tipo: 'entrada' | 'salida';
  cantidad: number; // cuántos miembros entraron o salieron (sin nombres)
  motivo: string;
  fecha: string; // yyyy-mm-dd
  anio: number;
  mes: number;
  nota?: string;
  creadoPor?: string;
}
