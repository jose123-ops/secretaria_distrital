import { DISTRITO_NOMBRE, IGLESIA_NOMBRE } from './config';
import { MESES_LARGO } from './informe';
import { Datos } from './stats';

export interface FilaComparativo {
  n: number;
  nombre: string;
  a: number;
  b: number;
  var: number;
}

export interface Comparativo {
  encabezado: string;
  titulo: string;
  colA: string;
  colB: string;
  filas: FilaComparativo[];
  totalA: number;
  totalB: number;
  totalVar: number;
  archivo: string;
}

/** Variación: negativos con signo menos, cero como 0, positivos tal cual. */
export const fmtVar = (n: number) => (n < 0 ? `-${Math.abs(n)}` : String(n));

/** Miembros de una iglesia al cierre del mes indicado (base + entradas - salidas hasta ese mes). */
function miembrosAlCierre(d: Datos, iglesiaId: string, frats: Set<string>, anio: number, mes: number): number {
  const limite = anio * 12 + (mes - 1);
  let t = 0;
  for (const b of d.bases) if (b.iglesiaId === iglesiaId && frats.has(b.fraternidad)) t += Number(b.cantidad) || 0;
  for (const m of d.movs) {
    if (m.iglesiaId !== iglesiaId || !frats.has(m.fraternidad)) continue;
    if (m.anio * 12 + ((m.mes || 1) - 1) <= limite) t += (m.tipo === 'entrada' ? 1 : -1) * (Number(m.cantidad) || 1);
  }
  return t;
}

export function construirComparativo(d: Datos, frats: string[], anioA: number, mesA: number, anioB: number, mesB: number): Comparativo {
  const set = new Set(frats);
  const orden = new Map(d.sectores.map((s) => [s.id, s.orden ?? 0]));
  const iglesias = d.iglesias
    .slice()
    .sort((x, y) => (orden.get(x.sectorId) ?? 0) - (orden.get(y.sectorId) ?? 0) || x.nombre.localeCompare(y.nombre, 'es'));

  const filas: FilaComparativo[] = iglesias.map((i, idx) => {
    const a = miembrosAlCierre(d, i.id, set, anioA, mesA);
    const b = miembrosAlCierre(d, i.id, set, anioB, mesB);
    return { n: idx + 1, nombre: i.nombre, a, b, var: b - a };
  });

  const totalA = filas.reduce((t, f) => t + f.a, 0);
  const totalB = filas.reduce((t, f) => t + f.b, 0);
  const mismoAnio = anioA === anioB;
  const colA = mismoAnio ? MESES_LARGO[mesA - 1] : `${MESES_LARGO[mesA - 1]} ${anioA}`;
  const colB = mismoAnio ? MESES_LARGO[mesB - 1] : `${MESES_LARGO[mesB - 1]} ${anioB}`;

  return {
    encabezado: `${IGLESIA_NOMBRE} · ${DISTRITO_NOMBRE}`,
    titulo: `Comparativo de membresía por congregación: ${colA} vs ${colB}${mismoAnio ? ' ' + anioA : ''}`,
    colA,
    colB,
    filas,
    totalA,
    totalB,
    totalVar: totalB - totalA,
    archivo: `comparativo-${anioA}-${String(mesA).padStart(2, '0')}-${anioB}-${String(mesB).padStart(2, '0')}`,
  };
}

export async function exportarComparativoExcel(c: Comparativo) {
  const XLSX = await import('xlsx');
  const aoa: (string | number)[][] = [
    [c.encabezado],
    [c.titulo],
    [],
    ['#', 'Congregación', c.colA, c.colB, 'Variación'],
    ...c.filas.map((f) => [f.n, f.nombre, f.a, f.b, f.var]),
    ['', 'Total', c.totalA, c.totalB, c.totalVar],
  ];
  const hoja = XLSX.utils.aoa_to_sheet(aoa);
  hoja['!cols'] = [{ wch: 5 }, { wch: 32 }, { wch: 14 }, { wch: 14 }, { wch: 12 }];
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Comparativo');
  XLSX.writeFile(libro, c.archivo + '.xlsx');
}

export async function exportarComparativoPdf(c: Comparativo) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: 'portrait' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(31, 56, 100);
  doc.text(c.encabezado, ancho / 2, 40, { align: 'center' });
  doc.setFontSize(11);
  doc.setTextColor(0, 0, 0);
  doc.text(c.titulo, ancho / 2, 60, { align: 'center', maxWidth: ancho - 72 });

  autoTable(doc, {
    startY: 78,
    head: [['#', 'Congregación', c.colA, c.colB, 'Variación']],
    body: [...c.filas.map((f) => [String(f.n), f.nombre, String(f.a), String(f.b), fmtVar(f.var)]), ['', 'Total', String(c.totalA), String(c.totalB), fmtVar(c.totalVar)]],
    theme: 'plain',
    styles: { fontSize: 9, cellPadding: 3, halign: 'center', lineColor: [46, 117, 182], lineWidth: { bottom: 0.4 } as any },
    headStyles: { fontStyle: 'bold', textColor: [31, 78, 140], halign: 'center' },
    columnStyles: { 1: { halign: 'left', cellWidth: 190 }, 0: { halign: 'left', cellWidth: 30 } },
    margin: { left: 36, right: 36 },
    didParseCell: (d: any) => {
      if (d.section !== 'body') return;
      const esTotal = d.row.index === c.filas.length;
      if (esTotal) d.cell.styles.fontStyle = 'bold';
      if (d.column.index === 4) {
        const v = esTotal ? c.totalVar : c.filas[d.row.index]?.var;
        if (v < 0) d.cell.styles.textColor = [192, 0, 0];
      }
    },
  });

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text(`Página ${i} de ${paginas}`, ancho - 36, alto - 20, { align: 'right' });
  }
  doc.save(c.archivo + '.pdf');
}
