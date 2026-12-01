import { DISTRITO_NOMBRE, IGLESIA_NOMBRE } from './config';
import { Iglesia, Sector } from './models';
import { ReporteGrafico, imagenGrafico, medidasGrafico } from './reportes';

export const MESES_TES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
export const MESES_TXT = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Saldo con el que arranca un año (si no se escribe, se arrastra el saldo final del año anterior). */
export interface TesConfig {
  id: string;
  fraternidad: string;
  anio: number;
  saldoInicial: number;
}

/** Lo que aporta una iglesia mes por mes: el 20% de la fraternidad o la ofrenda misionera. */
export interface TesAporte {
  id: string;
  fraternidad: string;
  anio: number;
  tipo: 'veinte' | 'om';
  iglesiaId: string;
  meses: number[]; // 12 valores
}

/** Ingreso extra (ofrenda voluntaria, etc.) o egreso. */
export interface TesMov {
  id: string;
  fraternidad: string;
  anio: number;
  mes: number; // 1-12
  tipo: 'ingreso' | 'egreso';
  concepto: string;
  monto: number;
  nota?: string;
}

export interface TesDatos {
  config: TesConfig[];
  aportes: TesAporte[];
  movs: TesMov[];
  iglesias: Iglesia[];
  sectores: Sector[];
}

export interface FilaConcepto {
  concepto: string;
  meses: number[];
  total: number;
}

export interface FilaIglesia {
  id: string;
  nombre: string;
  sectorId: string;
  meses: number[];
  total: number;
}

export interface TesResumen {
  anio: number;
  saldoInicial: number;
  saldoInicialManual: boolean;
  iglesias: FilaIglesia[]; // 20%
  veinteMes: number[];
  veinteTotal: number;
  omIglesias: FilaIglesia[];
  omMes: number[];
  omTotal: number;
  unepaMes: number[];
  misionMes: number[];
  ingresosExtra: FilaConcepto[];
  egresos: FilaConcepto[];
  ingresoMes: number[]; // 20% + extras
  egresoMes: number[];
  saldoMes: number[]; // saldo al cierre de cada mes
  ingresosTotal: number;
  egresosTotal: number;
  saldoFinal: number;
}

const suma = (a: number[]) => a.reduce((t, x) => t + x, 0);
const doce = () => Array<number>(12).fill(0);
const num = (x: any) => Number(x) || 0;

function totalesAnio(d: TesDatos, anio: number) {
  let ing = 0;
  let egr = 0;
  for (const a of d.aportes) if (a.anio === anio && a.tipo === 'veinte') ing += suma((a.meses ?? []).map(num));
  for (const m of d.movs) {
    if (m.anio !== anio) continue;
    if (m.tipo === 'ingreso') ing += num(m.monto);
    else egr += num(m.monto);
  }
  return { ing, egr };
}

function saldoInicialDe(d: TesDatos, anio: number, minAnio: number): { valor: number; manual: boolean } {
  const cfg = d.config.find((c) => c.anio === anio);
  if (cfg) return { valor: num(cfg.saldoInicial), manual: true };
  if (anio <= minAnio) return { valor: 0, manual: false };
  const ant = saldoInicialDe(d, anio - 1, minAnio);
  const t = totalesAnio(d, anio - 1);
  return { valor: ant.valor + t.ing - t.egr, manual: false };
}

function agrupar(movs: TesMov[], tipo: 'ingreso' | 'egreso'): FilaConcepto[] {
  const mapa = new Map<string, FilaConcepto>();
  for (const m of movs) {
    if (m.tipo !== tipo) continue;
    const nombre = (m.concepto || '').trim() || 'Sin concepto';
    const clave = nombre.toLowerCase();
    let f = mapa.get(clave);
    if (!f) {
      f = { concepto: nombre, meses: doce(), total: 0 };
      mapa.set(clave, f);
    }
    const i = Math.min(Math.max(num(m.mes) - 1, 0), 11);
    f.meses[i] += num(m.monto);
    f.total += num(m.monto);
  }
  return [...mapa.values()].sort((a, b) => a.concepto.localeCompare(b.concepto));
}

/** Calcula todo lo que lleva el informe financiero de un año para una fraternidad. */
export function calcularTes(d: TesDatos, anio: number): TesResumen {
  const orden = new Map(d.sectores.map((s) => [s.id, num(s.orden)]));
  const iglesiasOrd = d.iglesias
    .slice()
    .sort((x, y) => (orden.get(x.sectorId) ?? 0) - (orden.get(y.sectorId) ?? 0) || x.nombre.localeCompare(y.nombre));

  const filasDe = (tipo: 'veinte' | 'om'): FilaIglesia[] =>
    iglesiasOrd.map((ig) => {
      const a = d.aportes.find((x) => x.anio === anio && x.tipo === tipo && x.iglesiaId === ig.id);
      const meses = doce().map((_, i) => num(a?.meses?.[i]));
      return { id: ig.id, nombre: ig.nombre, sectorId: ig.sectorId, meses, total: suma(meses) };
    });

  const iglesias = filasDe('veinte');
  const omIglesias = filasDe('om');
  const porMes = (filas: FilaIglesia[]) => doce().map((_, i) => filas.reduce((t, f) => t + f.meses[i], 0));
  const veinteMes = porMes(iglesias);
  const omMes = porMes(omIglesias);

  const delAnio = d.movs.filter((m) => m.anio === anio);
  const ingresosExtra = agrupar(delAnio, 'ingreso');
  const egresos = agrupar(delAnio, 'egreso');

  const ingresoMes = doce().map((_, i) => veinteMes[i] + ingresosExtra.reduce((t, f) => t + f.meses[i], 0));
  const egresoMes = doce().map((_, i) => egresos.reduce((t, f) => t + f.meses[i], 0));

  const todos = [...d.config.map((c) => c.anio), ...d.aportes.map((a) => a.anio), ...d.movs.map((m) => m.anio), anio];
  const minAnio = Math.min(...todos);
  const ini = saldoInicialDe(d, anio, minAnio);

  const saldoMes: number[] = [];
  let acum = ini.valor;
  for (let i = 0; i < 12; i++) {
    acum += ingresoMes[i] - egresoMes[i];
    saldoMes.push(acum);
  }

  const unepaMes = omMes.map((t) => Math.floor(t / 2));
  const misionMes = omMes.map((t, i) => t - unepaMes[i]);

  return {
    anio,
    saldoInicial: ini.valor,
    saldoInicialManual: ini.manual,
    iglesias,
    veinteMes,
    veinteTotal: suma(veinteMes),
    omIglesias,
    omMes,
    omTotal: suma(omMes),
    unepaMes,
    misionMes,
    ingresosExtra,
    egresos,
    ingresoMes,
    egresoMes,
    saldoMes,
    ingresosTotal: suma(ingresoMes),
    egresosTotal: suma(egresoMes),
    saldoFinal: saldoMes[11],
  };
}

export const dinero = (n: number) => n.toLocaleString('es-NI', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export interface TesMeta {
  fraternidad: string; // nombre
  archivo: string;
}

// ---------------------------------------------------------------------------
// Excel (misma estructura que el archivo INFORME FINANCIERO: hojas AÑO, RESUMEN, ESTADISTICAS y OM)
// ---------------------------------------------------------------------------

const col = (i: number) => {
  // 0 -> A, 1 -> B ...
  let s = '';
  let n = i;
  do {
    s = String.fromCharCode(65 + (n % 26)) + s;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return s;
};

type CeldaX = string | number | { t: 'n'; v: number; f: string } | null;
const F = (f: string, v: number): CeldaX => ({ t: 'n', v, f });

export async function exportarTesExcel(r: TesResumen, meta: TesMeta) {
  const XLSX = await import('xlsx');
  const libro = XLSX.utils.book_new();
  const anio = r.anio;
  const fmt = (h: any, filas: number, desdeCol: number, hastaCol: number, desdeFila = 0) => {
    for (let R = desdeFila; R < filas; R++) {
      for (let C = desdeCol; C <= hastaCol; C++) {
        const c = h[col(C) + (R + 1)];
        if (c && c.t === 'n') c.z = '#,##0.00';
      }
    }
  };

  // ---- Hoja del año: ingresos y egresos mes por mes ----
  {
    const aoa: CeldaX[][] = [];
    aoa.push([`AÑO: ${anio}`]);
    aoa.push([`Fraternidad: ${meta.fraternidad}`]);
    aoa.push(['Detalle', ...MESES_TES.map((m) => m.slice(0, 9)), 'TOTAL']);
    const filasIng: { texto: string; meses: number[] }[] = [
      { texto: 'Ingresos del 20%', meses: r.veinteMes },
      ...r.ingresosExtra.map((f) => ({ texto: f.concepto, meses: f.meses })),
    ];
    const iIng = aoa.length; // índice (0) de la primera fila de ingresos
    for (const f of filasIng) {
      const R = aoa.length + 1;
      aoa.push([f.texto, ...f.meses, F(`SUM(B${R}:M${R})`, suma(f.meses))]);
    }
    const fIng = aoa.length; // última fila de ingresos (1-based = aoa.length)
    const filaSub = aoa.length + 1;
    aoa.push([
      'Sub Total',
      ...MESES_TES.map((_, i) => F(`SUM(${col(i + 1)}${iIng + 1}:${col(i + 1)}${fIng})`, r.ingresoMes[i])),
      F(`SUM(B${filaSub}:M${filaSub})`, r.ingresosTotal),
    ]);
    aoa.push(['EGRESOS']);
    const iEgr = aoa.length;
    for (const f of r.egresos) {
      const R = aoa.length + 1;
      aoa.push([f.concepto, ...f.meses, F(`SUM(B${R}:M${R})`, f.total)]);
    }
    const fEgr = aoa.length;
    const filaTot = aoa.length + 1;
    if (r.egresos.length > 0) {
      aoa.push([
        'Total Egresos',
        ...MESES_TES.map((_, i) => F(`SUM(${col(i + 1)}${iEgr + 1}:${col(i + 1)}${fEgr})`, r.egresoMes[i])),
        F(`SUM(B${filaTot}:M${filaTot})`, r.egresosTotal),
      ]);
    } else {
      aoa.push(['Total Egresos', ...r.egresoMes, 0]);
    }
    aoa.push([]);
    aoa.push(['Saldo al cierre del mes', ...r.saldoMes, r.saldoFinal]);
    const h = XLSX.utils.aoa_to_sheet(aoa as any);
    h['!cols'] = [{ wch: 52 }, ...Array(13).fill({ wch: 12 })];
    fmt(h, aoa.length, 1, 13, 3);
    XLSX.utils.book_append_sheet(libro, h, String(anio));
  }

  // ---- RESUMEN ----
  {
    const aoa: CeldaX[][] = [];
    aoa.push([`AÑO: ${anio}`]);
    aoa.push([IGLESIA_NOMBRE]);
    aoa.push([`${DISTRITO_NOMBRE} · Fraternidad ${meta.fraternidad}`]);
    aoa.push([`Saldo hasta el 31-12-${anio - 1}`, null, null, r.saldoInicial]);
    aoa.push([]);
    aoa.push(['Detalle', 'Ingresos', 'Egresos', 'Saldo']);
    const filaIni = aoa.length + 1;
    aoa.push(['Ingresos del 20%', r.veinteTotal]);
    for (const f of r.ingresosExtra) aoa.push([f.concepto, f.total]);
    const filaFinIng = aoa.length;
    const filaTotIng = aoa.length + 1;
    aoa.push([`Total Ingresos ${anio}`, F(`SUM(B${filaIni}:B${filaFinIng})`, r.ingresosTotal)]);
    aoa.push(['EGRESOS']);
    const iE = aoa.length + 1;
    for (const f of r.egresos) aoa.push([f.concepto, null, f.total]);
    const fE = aoa.length;
    const filaTotEgr = aoa.length + 1;
    aoa.push(['Total Egresos', null, r.egresos.length ? F(`SUM(C${iE}:C${fE})`, r.egresosTotal) : 0]);
    aoa.push([`Saldo hasta el 31-12-${anio}`, null, null, F(`D4+B${filaTotIng}-C${filaTotEgr}`, r.saldoFinal)]);
    aoa.push([]);
    aoa.push([`RESUMEN AÑO: ${anio}`]);
    aoa.push([]);
    aoa.push([`Saldo hasta el 31-12-${anio - 1}`, null, null, r.saldoInicial]);
    aoa.push([`INGRESOS AÑO: ${anio}`]);
    aoa.push(['20% Fraternidades locales', r.veinteTotal]);
    for (const f of r.ingresosExtra) aoa.push([f.concepto, f.total]);
    aoa.push(['Total ingresos', r.ingresosTotal]);
    aoa.push([`Egresos ${anio}`, null, r.egresosTotal]);
    aoa.push([`Saldo hasta el 31-12-${anio}`, null, null, r.saldoFinal]);
    const h = XLSX.utils.aoa_to_sheet(aoa as any);
    h['!cols'] = [{ wch: 62 }, { wch: 14 }, { wch: 14 }, { wch: 14 }];
    fmt(h, aoa.length, 1, 3, 3);
    XLSX.utils.book_append_sheet(libro, h, `RESUMEN ${anio}`);
  }

  // ---- 20% por iglesia (ESTADISTICAS) y ofrenda misionera (OM) ----
  const hojaIglesias = (titulo: string, filas: FilaIglesia[], totMes: number[], total: number) => {
    const aoa: CeldaX[][] = [];
    aoa.push([titulo]);
    aoa.push(['No', 'IGLESIAS O CAMPOS', ...MESES_TES, 'TOTAL']);
    filas.forEach((f, i) => {
      const R = aoa.length + 1;
      aoa.push([i + 1, f.nombre, ...f.meses, F(`SUM(C${R}:N${R})`, f.total)]);
    });
    const R0 = 3;
    const R1 = aoa.length;
    const RT = aoa.length + 1;
    aoa.push([
      null,
      'Total',
      ...MESES_TES.map((_, i) => (filas.length ? F(`SUM(${col(i + 2)}${R0}:${col(i + 2)}${R1})`, totMes[i]) : 0)),
      filas.length ? F(`SUM(O${R0}:O${R1})`, total) : 0,
    ]);
    return { aoa, RT };
  };

  {
    const { aoa } = hojaIglesias(`20% FRATERNIDAD DE ${meta.fraternidad.toUpperCase()} LOCALES   -   PERIODO ${anio}`, r.iglesias, r.veinteMes, r.veinteTotal);
    const h = XLSX.utils.aoa_to_sheet(aoa as any);
    h['!cols'] = [{ wch: 5 }, { wch: 30 }, ...Array(13).fill({ wch: 12 })];
    fmt(h, aoa.length, 2, 14, 2);
    XLSX.utils.book_append_sheet(libro, h, `ESTADISTICAS ${anio}`);
  }

  {
    const { aoa, RT } = hojaIglesias(
      `OFRENDA MISIONERA DE FRATERNIDAD DE ${meta.fraternidad.toUpperCase()} LOCALES   -   PERIODO ${anio}`,
      r.omIglesias,
      r.omMes,
      r.omTotal
    );
    aoa.push([]);
    aoa.push(['ENTREGA DE OFRENDA MISIONERA']);
    const filaTot = aoa.length + 1;
    aoa.push([
      null,
      'TOTALES',
      ...MESES_TES.map((_, i) => F(`SUM(${col(i + 2)}${filaTot + 1}:${col(i + 2)}${filaTot + 2})`, r.omMes[i])),
      F(`SUM(C${filaTot}:N${filaTot})`, r.omTotal),
    ]);
    aoa.push([null, 'UNEPA', ...r.unepaMes, F(`SUM(C${filaTot + 1}:N${filaTot + 1})`, suma(r.unepaMes))]);
    aoa.push([null, 'MISION', ...r.misionMes, F(`SUM(C${filaTot + 2}:N${filaTot + 2})`, suma(r.misionMes))]);
    aoa.push([
      null,
      'SALDO',
      ...MESES_TES.map((_, i) => F(`${col(i + 2)}${RT}-${col(i + 2)}${filaTot}`, 0)),
      F(`O${RT}-O${filaTot}`, 0),
    ]);
    const h = XLSX.utils.aoa_to_sheet(aoa as any);
    h['!cols'] = [{ wch: 5 }, { wch: 30 }, ...Array(13).fill({ wch: 12 })];
    fmt(h, aoa.length, 2, 14, 2);
    XLSX.utils.book_append_sheet(libro, h, `OM-${anio}`);
  }

  XLSX.writeFile(libro, meta.archivo + '.xlsx');
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

export async function exportarTesPdf(r: TesResumen, meta: TesMeta) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'landscape' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 30;
  const azul: [number, number, number] = [31, 56, 100];

  const encabezado = (subtitulo: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(...azul);
    doc.text(IGLESIA_NOMBRE, ancho / 2, 34, { align: 'center' });
    doc.setFontSize(11);
    doc.setTextColor(31, 78, 140);
    doc.text(`${DISTRITO_NOMBRE} — Fraternidad ${meta.fraternidad}`, ancho / 2, 50, { align: 'center' });
    doc.setTextColor(0, 0, 0);
    doc.text(subtitulo, ancho / 2, 68, { align: 'center' });
  };

  const estiloBase = {
    theme: 'grid' as const,
    styles: { fontSize: 7.5, cellPadding: 2.5, halign: 'right' as const, lineColor: [200, 205, 212] as [number, number, number], lineWidth: 0.4 },
    headStyles: { fillColor: azul, textColor: [255, 255, 255] as [number, number, number], halign: 'center' as const },
    margin: { left: margen, right: margen },
  };
  const m2 = (n: number) => dinero(n);

  // ---- Página 1: resumen y gráfico ----
  encabezado(`Informe Financiero ${r.anio}`);

  const resumenFilas: (string | number)[][] = [
    [`Saldo hasta el 31-12-${r.anio - 1}`, '', '', m2(r.saldoInicial)],
    ['Ingresos del 20%', m2(r.veinteTotal), '', ''],
    ...r.ingresosExtra.map((f) => [f.concepto, m2(f.total), '', '']),
    [`Total Ingresos ${r.anio}`, m2(r.ingresosTotal), '', ''],
    ...r.egresos.map((f) => [f.concepto, '', m2(f.total), '']),
    ['Total Egresos', '', m2(r.egresosTotal), ''],
    [`Saldo hasta el 31-12-${r.anio}`, '', '', m2(r.saldoFinal)],
  ];
  const idxTotIng = 2 + r.ingresosExtra.length;
  const idxTotEgr = idxTotIng + 1 + r.egresos.length;
  const idxSaldo = resumenFilas.length - 1;

  autoTable(doc, {
    ...estiloBase,
    startY: 82,
    head: [['Detalle', 'Ingresos', 'Egresos', 'Saldo']],
    body: resumenFilas,
    columnStyles: { 0: { halign: 'left', cellWidth: 330 } },
    tableWidth: 'wrap',
    didParseCell: (d: any) => {
      if (d.section !== 'body') return;
      const i = d.row.index;
      if (i === 0 || i === idxTotIng || i === idxTotEgr || i === idxSaldo) {
        d.cell.styles.fontStyle = 'bold';
        d.cell.styles.fillColor = i === idxSaldo ? [221, 230, 240] : [238, 243, 248];
      }
    },
  });

  // gráfico a la derecha del resumen (si cabe) o debajo
  const grafico: ReporteGrafico = {
    titulo: 'Ingresos y egresos por mes',
    tipo: 'bar',
    leyenda: true,
    etiquetas: MESES_TES.map((m) => m.slice(0, 3)),
    series: [
      { nombre: 'Ingresos', datos: r.ingresoMes, color: '#2E86C1' },
      { nombre: 'Egresos', datos: r.egresoMes, color: '#E67E22' },
    ],
  };
  try {
    const img = await imagenGrafico(grafico);
    const med = medidasGrafico(grafico);
    const finY = (doc as any).lastAutoTable?.finalY ?? 82;
    const w = 330;
    const h = (w * med.h) / med.w;
    const x = ancho - margen - w;
    if (finY + h + 20 < alto - 30) {
      doc.setFontSize(9);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...azul);
      doc.text(grafico.titulo, x, 82);
      doc.addImage(img, 'PNG', x, 88, w, h);
    }
  } catch (e) {
    console.warn('No se pudo dibujar el gráfico', e);
  }

  // ---- Detalle mes por mes ----
  doc.addPage();
  encabezado(`Ingresos y egresos mes por mes — ${r.anio}`);
  const filaMes = (texto: string, meses: number[]) => [texto, ...meses.map((x) => (x ? m2(x) : '')), m2(suma(meses))];
  const cuerpo: (string | number)[][] = [
    filaMes('Ingresos del 20%', r.veinteMes),
    ...r.ingresosExtra.map((f) => filaMes(f.concepto, f.meses)),
    filaMes('Sub Total', r.ingresoMes),
    ['EGRESOS', ...Array(13).fill('')],
    ...r.egresos.map((f) => filaMes(f.concepto, f.meses)),
    filaMes('Total Egresos', r.egresoMes),
    ['Saldo al cierre del mes', ...r.saldoMes.map(m2), m2(r.saldoFinal)],
  ];
  const iSub = 1 + r.ingresosExtra.length;
  const iEgrTit = iSub + 1;
  const iTotE = iEgrTit + 1 + r.egresos.length;
  const iSal = iTotE + 1;
  autoTable(doc, {
    ...estiloBase,
    startY: 82,
    head: [['Detalle', ...MESES_TES.map((m) => m.slice(0, 4)), 'TOTAL']],
    body: cuerpo,
    styles: { ...estiloBase.styles, fontSize: 6.5, cellPadding: 2 },
    columnStyles: { 0: { halign: 'left', cellWidth: 150 } },
    didParseCell: (d: any) => {
      if (d.section !== 'body') return;
      const i = d.row.index;
      if (i === iSub || i === iTotE || i === iEgrTit || i === iSal) {
        d.cell.styles.fontStyle = 'bold';
        d.cell.styles.fillColor = i === iSal ? [221, 230, 240] : [238, 243, 248];
      }
    },
  });

  // ---- 20% por iglesia ----
  const tablaIglesias = (titulo: string, filas: FilaIglesia[], totMes: number[], total: number) => {
    doc.addPage();
    encabezado(titulo);
    autoTable(doc, {
      ...estiloBase,
      startY: 82,
      head: [['No', 'Iglesia o campo', ...MESES_TES.map((m) => m.slice(0, 3)), 'TOTAL']],
      body: [
        ...filas.map((f, i) => [i + 1, f.nombre, ...f.meses.map((x) => (x ? m2(x) : '')), m2(f.total)]),
        ['', 'Total', ...totMes.map(m2), m2(total)],
      ],
      styles: { ...estiloBase.styles, fontSize: 6.5, cellPadding: 1.8 },
      columnStyles: { 0: { halign: 'center', cellWidth: 20 }, 1: { halign: 'left', cellWidth: 110 } },
      didParseCell: (d: any) => {
        if (d.section === 'body' && d.row.index === filas.length) {
          d.cell.styles.fontStyle = 'bold';
          d.cell.styles.fillColor = [221, 230, 240];
        }
      },
    });
  };
  tablaIglesias(`20% de las fraternidades locales — ${r.anio}`, r.iglesias, r.veinteMes, r.veinteTotal);
  tablaIglesias(`Ofrenda misionera de las fraternidades locales — ${r.anio}`, r.omIglesias, r.omMes, r.omTotal);

  // ---- Entrega de la ofrenda misionera ----
  const finY = (doc as any).lastAutoTable?.finalY ?? 82;
  let y = finY + 24;
  if (y > alto - 120) {
    doc.addPage();
    encabezado(`Ofrenda misionera — ${r.anio}`);
    y = 90;
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...azul);
  doc.text('ENTREGA DE OFRENDA MISIONERA', margen, y);
  autoTable(doc, {
    ...estiloBase,
    startY: y + 6,
    head: [['', ...MESES_TES.map((m) => m.slice(0, 3)), 'TOTAL']],
    body: [
      ['TOTALES', ...r.omMes.map(m2), m2(r.omTotal)],
      ['UNEPA', ...r.unepaMes.map(m2), m2(suma(r.unepaMes))],
      ['MISION', ...r.misionMes.map(m2), m2(suma(r.misionMes))],
      ['SALDO', ...Array(12).fill(m2(0)), m2(0)],
    ],
    styles: { ...estiloBase.styles, fontSize: 6.5, cellPadding: 2 },
    columnStyles: { 0: { halign: 'left', cellWidth: 60, fontStyle: 'bold' } },
  });

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text(`Página ${i} de ${paginas}`, ancho - margen, alto - 14, { align: 'right' });
  }

  doc.save(meta.archivo + '.pdf');
}
