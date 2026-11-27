import { Base, Bautismo, Iglesia, Movimiento, Sector } from './models';

export interface Datos {
  sectores: Sector[];
  iglesias: Iglesia[];
  bases: Base[];
  movs: Movimiento[];
  bautismos?: Bautismo[];
}

const suma = (arr: any[], campo: string) => arr.reduce((t, x) => t + (x[campo] || 0), 0);

/**
 * Calcula todo lo que muestran el dashboard y los módulos.
 *  - Miembros actuales = miembros base + entradas (de siempre) - salidas (de siempre)
 *  - Entradas / salidas del año = solo los movimientos con fecha en ese año
 */
export function calcular(d: Datos, frats: string[], anio: number) {
  const set = new Set<string>(frats);
  const sectorDe = new Map<string, string>();
  d.iglesias.forEach((i) => sectorDe.set(i.id, i.sectorId));

  // Miembros por iglesia + fraternidad
  const miembros = new Map<string, number>();
  const sumar = (k: string, n: number) => miembros.set(k, (miembros.get(k) || 0) + n);
  for (const b of d.bases) {
    if (set.has(b.fraternidad) && sectorDe.has(b.iglesiaId)) sumar(b.iglesiaId + '|' + b.fraternidad, Number(b.cantidad) || 0);
  }
  for (const m of d.movs) {
    if (set.has(m.fraternidad) && sectorDe.has(m.iglesiaId)) sumar(m.iglesiaId + '|' + m.fraternidad, (m.tipo === 'entrada' ? 1 : -1) * (Number(m.cantidad) || 1));
  }

  const porIglesiaM = new Map<string, number>();
  const porSectorFrat = new Map<string, number>();
  const porFrat = new Map<string, number>();
  let total = 0;
  miembros.forEach((v, k) => {
    const [iid, f] = k.split('|');
    total += v;
    porIglesiaM.set(iid, (porIglesiaM.get(iid) || 0) + v);
    const sk = sectorDe.get(iid) + '|' + f;
    porSectorFrat.set(sk, (porSectorFrat.get(sk) || 0) + v);
    porFrat.set(f, (porFrat.get(f) || 0) + v);
  });

  // Entradas y salidas del año
  const entMes: number[] = Array(12).fill(0);
  const salMes: number[] = Array(12).fill(0);
  const entIgl = new Map<string, number>();
  const salIgl = new Map<string, number>();
  let entradas = 0;
  let salidas = 0;
  for (const m of d.movs) {
    if (m.anio !== anio || !set.has(m.fraternidad) || !sectorDe.has(m.iglesiaId)) continue;
    const idx = Math.min(Math.max((m.mes || 1) - 1, 0), 11);
    const n = Number(m.cantidad) || 1;
    if (m.tipo === 'entrada') {
      entradas += n;
      entMes[idx] += n;
      entIgl.set(m.iglesiaId, (entIgl.get(m.iglesiaId) || 0) + n);
    } else {
      salidas += n;
      salMes[idx] += n;
      salIgl.set(m.iglesiaId, (salIgl.get(m.iglesiaId) || 0) + n);
    }
  }

  // Bautizados con el Espíritu Santo
  const bautMes: number[] = Array(12).fill(0);
  const bautIgl = new Map<string, number>();
  let bautAnio = 0;
  let bautTotal = 0;
  for (const b of d.bautismos ?? []) {
    if (!set.has(b.fraternidad) || !sectorDe.has(b.iglesiaId)) continue;
    const n = Number(b.cantidad) || 0;
    bautTotal += n;
    if (b.anio !== anio) continue;
    bautAnio += n;
    bautMes[Math.min(Math.max((b.mes || 1) - 1, 0), 11)] += n;
    bautIgl.set(b.iglesiaId, (bautIgl.get(b.iglesiaId) || 0) + n);
  }

  // Miembros al iniciar el año y al cierre de cada mes
  let inicioAnio = 0;
  for (const b of d.bases) {
    if (set.has(b.fraternidad) && sectorDe.has(b.iglesiaId)) inicioAnio += Number(b.cantidad) || 0;
  }
  for (const m of d.movs) {
    if (m.anio < anio && set.has(m.fraternidad) && sectorDe.has(m.iglesiaId)) {
      inicioAnio += (m.tipo === 'entrada' ? 1 : -1) * (Number(m.cantidad) || 1);
    }
  }
  const cierreMes: number[] = [];
  let acumulado = inicioAnio;
  for (let i = 0; i < 12; i++) {
    acumulado += entMes[i] - salMes[i];
    cierreMes.push(acumulado);
  }

  // Miembros con el Espíritu Santo (existencia): base + entradas con E.S. - salidas con E.S. + bautizados nuevos
  const mesIdx = (mes: number) => Math.min(Math.max((mes || 1) - 1, 0), 11);
  const espIgl = new Map<string, number>();
  const addEsp = (iid: string, n: number) => espIgl.set(iid, (espIgl.get(iid) || 0) + n);
  let espTotal = 0;
  let espInicioAnio = 0;
  const espAumMes: number[] = Array(12).fill(0);
  const espDisMes: number[] = Array(12).fill(0);
  for (const b of d.bases) {
    if (set.has(b.fraternidad) && sectorDe.has(b.iglesiaId)) {
      const n = Number(b.espiritu) || 0;
      espTotal += n;
      espInicioAnio += n;
      addEsp(b.iglesiaId, n);
    }
  }
  for (const m of d.movs) {
    if (!set.has(m.fraternidad) || !sectorDe.has(m.iglesiaId)) continue;
    const n = Number(m.conEspiritu) || 0;
    if (!n) continue;
    const signo = m.tipo === 'entrada' ? 1 : -1;
    espTotal += signo * n;
    addEsp(m.iglesiaId, signo * n);
    if (m.anio < anio) espInicioAnio += signo * n;
    else if (m.anio === anio) {
      if (signo > 0) espAumMes[mesIdx(m.mes)] += n;
      else espDisMes[mesIdx(m.mes)] += n;
    }
  }
  for (const b of d.bautismos ?? []) {
    if (!set.has(b.fraternidad) || !sectorDe.has(b.iglesiaId)) continue;
    const n = Number(b.cantidad) || 0;
    espTotal += n;
    addEsp(b.iglesiaId, n);
    if (b.anio < anio) espInicioAnio += n;
    else if (b.anio === anio) espAumMes[mesIdx(b.mes)] += n;
  }
  const espCierreMes: number[] = [];
  let espAcum = espInicioAnio;
  for (let i = 0; i < 12; i++) {
    espAcum += espAumMes[i] - espDisMes[i];
    espCierreMes.push(espAcum);
  }

  const iglesias = d.iglesias.map((i) => ({
    id: i.id,
    nombre: i.nombre,
    sectorId: i.sectorId,
    sectorNombre: d.sectores.find((s) => s.id === i.sectorId)?.nombre || '',
    miembros: porIglesiaM.get(i.id) || 0,
    entradas: entIgl.get(i.id) || 0,
    salidas: salIgl.get(i.id) || 0,
    bautizados: bautIgl.get(i.id) || 0,
    espiritu: espIgl.get(i.id) || 0,
  }));

  const sectores = d.sectores.map((s) => {
    const its = iglesias.filter((i) => i.sectorId === s.id);
    return {
      id: s.id,
      nombre: s.nombre,
      iglesias: its.length,
      miembros: suma(its, 'miembros'),
      entradas: suma(its, 'entradas'),
      salidas: suma(its, 'salidas'),
      bautizados: suma(its, 'bautizados'),
      espiritu: suma(its, 'espiritu'),
    };
  });

  return {
    total,
    entradas,
    salidas,
    neto: entradas - salidas,
    numIglesias: d.iglesias.length,
    porSectorFrat,
    porFrat,
    entMes,
    salMes,
    inicioAnio,
    cierreMes,
    bautMes,
    bautAnio,
    bautTotal,
    espTotal,
    espInicioAnio,
    espAumMes,
    espDisMes,
    espCierreMes,
    iglesias,
    sectores,
  };
}

export type Resumen = ReturnType<typeof calcular>;
