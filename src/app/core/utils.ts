const dos = (n: number) => String(n).padStart(2, '0');

/** Fecha de hoy en hora local, formato yyyy-mm-dd. */
export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
}

/** yyyy-mm-dd -> dd/mm/yyyy */
export function fechaCorta(iso: string): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}
