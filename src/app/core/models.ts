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

/**
 * Motivos de entrada y salida. Cada uno corresponde a una fila del Informe Estadístico Consolidado.
 * `alias` reconoce los motivos que se usaban antes, para que los registros viejos sigan contando.
 */
export interface MotivoDef {
  id: string;
  tipo: 'entrada' | 'salida';
  texto: string;
  alias?: string[];
}

export const CATALOGO_MOTIVOS: MotivoDef[] = [
  // Entradas: crecimientos regulares
  { id: 'bautizado_agua', tipo: 'entrada', texto: 'Bautizado en agua', alias: ['Conversión / bautismo'] },
  { id: 'restaurado', tipo: 'entrada', texto: 'Restaurado', alias: ['Reconciliado'] },
  { id: 'extranjero', tipo: 'entrada', texto: 'Recibido del extranjero' },
  { id: 'otros_mov_in', tipo: 'entrada', texto: 'Recibido de otros movimientos' },
  // Entradas: movimientos internos
  { id: 'int_mismo_in', tipo: 'entrada', texto: 'Recibido de iglesia del mismo distrito', alias: ['Traslado de otra iglesia'] },
  { id: 'int_otro_in', tipo: 'entrada', texto: 'Recibido de otro distrito' },
  { id: 'int_frat_in', tipo: 'entrada', texto: 'Recibido de otra fraternidad', alias: ['Paso de otra fraternidad'] },
  { id: 'int_otros_in', tipo: 'entrada', texto: 'Otros aumentos', alias: ['Otro'] },
  { id: 'int_ajuste_in', tipo: 'entrada', texto: 'Ajuste de membresía (aumento)' },
  // Salidas: pérdidas regulares
  { id: 'perd_adulterio', tipo: 'salida', texto: 'Adulterio' },
  { id: 'perd_fornicacion', tipo: 'salida', texto: 'Fornicación' },
  { id: 'perd_inasistencia', tipo: 'salida', texto: 'Inasistencia', alias: ['Se apartó'] },
  { id: 'perd_fallecimiento', tipo: 'salida', texto: 'Fallecimiento' },
  { id: 'perd_otras', tipo: 'salida', texto: 'Otras causas', alias: ['Disciplina', 'Otro'] },
  { id: 'perd_pais', tipo: 'salida', texto: 'Trasladado a otro país' },
  { id: 'perd_mov', tipo: 'salida', texto: 'Se fue a otros movimientos' },
  // Salidas: movimientos internos
  { id: 'int_mismo_out', tipo: 'salida', texto: 'Trasladado a otra iglesia del mismo distrito', alias: ['Traslado a otra iglesia'] },
  { id: 'int_otro_out', tipo: 'salida', texto: 'Trasladado a iglesia de otro distrito' },
  { id: 'int_frat_out', tipo: 'salida', texto: 'Trasladado a otra fraternidad', alias: ['Paso a otra fraternidad'] },
  { id: 'int_ajuste_out', tipo: 'salida', texto: 'Ajuste de membresía (disminución)' },
];

export const MOTIVOS_ENTRADA = CATALOGO_MOTIVOS.filter((m) => m.tipo === 'entrada').map((m) => m.texto);
export const MOTIVOS_SALIDA = CATALOGO_MOTIVOS.filter((m) => m.tipo === 'salida').map((m) => m.texto);

/** Fila del informe consolidado a la que pertenece un movimiento (reconoce también motivos antiguos). */
export function categoriaDe(m: { tipo: 'entrada' | 'salida'; motivo: string }): string {
  const def = CATALOGO_MOTIVOS.find((c) => c.tipo === m.tipo && (c.texto === m.motivo || (c.alias ?? []).includes(m.motivo)));
  return def?.id ?? (m.tipo === 'entrada' ? 'int_otros_in' : 'perd_otras');
}

/** admin = Secretario General · secretario = de una fraternidad · tesorero_general = ve la tesorería de todas · tesorero = de una fraternidad */
export type Rol = 'admin' | 'secretario' | 'tesorero_general' | 'tesorero';

export const ROLES_TEXTO: Record<Rol, string> = {
  admin: 'Secretario General del Distrito (ve todo)',
  secretario: 'Secretario de fraternidad',
  tesorero_general: 'Tesorero General del Distrito (tesorería de todas las fraternidades)',
  tesorero: 'Tesorero de fraternidad',
};

export interface Perfil {
  uid: string;
  nombre: string;
  email: string;
  rol: Rol;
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
  espiritu?: number; // de los miembros base, cuántos tienen el Espíritu Santo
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
  conEspiritu?: number; // de esa cantidad, cuántos tienen el Espíritu Santo
  motivo: string;
  fecha: string; // yyyy-mm-dd
  anio: number;
  mes: number;
  nota?: string;
  creadoPor?: string;
}
