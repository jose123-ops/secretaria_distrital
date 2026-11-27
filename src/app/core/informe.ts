import { DISTRITO_NOMBRE, IGLESIA_NOMBRE } from './config';
import { categoriaDe, nombreFrat } from './models';
import { Datos } from './stats';

export const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export type EstiloFila = 'seccion' | 'subseccion' | 'dato' | 'datoRojo' | 'subtotal' | 'subtotalRojo' | 'resultado' | 'total';

export interface FilaInforme {
  texto: string;
  estilo: EstiloFila;
  valores: (number | null)[];
}

export interface Informe {
  encabezado: string;
  subtitulo: string;
  titulo: string;
  columnas: string[];
  filas: FilaInforme[];
  archivo: string;
}

/** Los negativos se muestran como -(8), igual que en el formato oficial. */
export const fmtNum = (n: number | null): string => (n === null ? '' : n < 0 ? `-(${Math.abs(n)})` : String(n));

export function textoPeriodo(anio: number, ini: number, fin: number): string {
  const n = fin - ini + 1;
  if (n === 12) return `Año ${anio}`;
  if (n === 1) return `Mes de ${MESES_LARGO[ini - 1]} ${anio}`;
  const tipo = n === 2 ? 'Bimestre' : n === 3 ? 'Trimestre' : n === 6 ? 'Semestre' : 'Período';
  return `${tipo} ${MESES_LARGO[ini - 1]} - ${MESES_LARGO[fin - 1]} ${anio}`;
}

interface Acum {
  inicio: number;
  porCat: Record<string, number>;
  inicioEsp: number;
  aumEsp: number;
  disEsp: number;
}

/** Suma, para una fraternidad, los miembros al inicio del período y los movimientos del período por categoría. */
function acumular(d: Datos, f: string, idxIni: number, idxFin: number, validas: Set<string>): Acum {
  const a: Acum = { inicio: 0, porCat: {}, inicioEsp: 0, aumEsp: 0, disEsp: 0 };

  for (const b of d.bases) {
    if (b.fraternidad === f && validas.has(b.iglesiaId)) {
      a.inicio += Number(b.cantidad) || 0;
      a.inicioEsp += Number(b.espiritu) || 0;
    }
  }

  for (const m of d.movs) {
    if (m.fraternidad !== f || !validas.has(m.iglesiaId)) continue;
    const idx = m.anio * 12 + ((m.mes || 1) - 1);
    const n = Number(m.cantidad) || 1;
    const e = Number(m.conEspiritu) || 0;
    const signo = m.tipo === 'entrada' ? 1 : -1;
    if (idx < idxIni) {
      a.inicio += signo * n;
      a.inicioEsp += signo * e;
    } else if (idx <= idxFin) {
      const c = categoriaDe(m);
      a.porCat[c] = (a.porCat[c] || 0) + n;
      if (signo > 0) a.aumEsp += e;
      else a.disEsp += e;
    }
  }

  for (const b of d.bautismos ?? []) {
    if (b.fraternidad !== f || !validas.has(b.iglesiaId)) continue;
    const idx = b.anio * 12 + ((b.mes || 1) - 1);
    const n = Number(b.cantidad) || 0;
    if (idx < idxIni) a.inicioEsp += n;
    else if (idx <= idxFin) a.aumEsp += n;
  }

  return a;
}

const CREC = ['bautizado_agua', 'restaurado', 'extranjero', 'otros_mov_in'];
const PERD = ['perd_adulterio', 'perd_fornicacion', 'perd_inasistencia', 'perd_fallecimiento', 'perd_otras', 'perd_pais', 'perd_mov'];
const INT_IN = ['int_mismo_in', 'int_otro_in', 'int_frat_in', 'int_otros_in', 'int_ajuste_in'];
const INT_OUT = ['int_mismo_out', 'int_otro_out', 'int_frat_out', 'int_ajuste_out'];

/**
 * Arma el Informe Estadístico Consolidado: una columna por fraternidad (más el total) para los meses elegidos.
 * @param ini mes inicial (1-12)
 * @param fin mes final (1-12)
 */
export function construirInforme(d: Datos, frats: string[], anio: number, ini: number, fin: number): Informe {
  const validas = new Set(d.iglesias.map((i) => i.id));
  const idxIni = anio * 12 + (ini - 1);
  const idxFin = anio * 12 + (fin - 1);
  const acum = frats.map((f) => acumular(d, f, idxIni, idxFin, validas));
  const conTotal = acum.length > 1;

  const suma = (ids: string[], a: Acum) => ids.reduce((t, id) => t + (a.porCat[id] || 0), 0);
  const cat = (id: string) => (a: Acum) => a.porCat[id] || 0;
  const catNeg = (id: string) => (a: Acum) => -(a.porCat[id] || 0);
  const regular = (a: Acum) => suma(CREC, a) - suma(PERD, a);
  const interno = (a: Acum) => suma(INT_IN, a) - suma(INT_OUT, a);

  const fila = (texto: string, estilo: EstiloFila, fn?: (a: Acum) => number): FilaInforme => {
    if (!fn) return { texto, estilo, valores: Array(acum.length + (conTotal ? 1 : 0)).fill(null) };
    const v: (number | null)[] = acum.map(fn);
    if (conTotal) v.push((v as number[]).reduce((t, x) => t + x, 0));
    return { texto, estilo, valores: v };
  };

  const mesIni = MESES_LARGO[ini - 1].toUpperCase();
  const mesFin = MESES_LARGO[fin - 1].toUpperCase();

  const filas: FilaInforme[] = [
    fila('INICIAN EL PERÍODO - BAUTIZ. EN AGUA EN ' + mesIni, 'total', (a) => a.inicio),

    fila('MOVIMIENTOS REGULARES', 'seccion'),
    fila('CRECIMIENTOS DE MEMBRESÍA', 'subseccion'),
    fila('Bautizados en Agua', 'dato', cat('bautizado_agua')),
    fila('Restaurados', 'dato', cat('restaurado')),
    fila('Recibidos del Extranjero', 'dato', cat('extranjero')),
    fila('Recibidos de otros movimientos', 'dato', cat('otros_mov_in')),
    fila('Total Crecimientos', 'subtotal', (a) => suma(CREC, a)),

    fila('PÉRDIDAS DE MEMBRESÍA', 'subseccion'),
    fila('Adulterio', 'datoRojo', catNeg('perd_adulterio')),
    fila('Fornicación', 'datoRojo', catNeg('perd_fornicacion')),
    fila('Inasistencia', 'datoRojo', catNeg('perd_inasistencia')),
    fila('Fallecimientos', 'datoRojo', catNeg('perd_fallecimiento')),
    fila('Otras Causas', 'datoRojo', catNeg('perd_otras')),
    fila('Trasladados a otro país', 'datoRojo', catNeg('perd_pais')),
    fila('Se van a otros Movimientos', 'datoRojo', catNeg('perd_mov')),
    fila('Sub Total – Pérdidas', 'subtotalRojo', (a) => -suma(PERD, a)),
    fila('CRECIMIENTO POR MOV. REGULARES', 'resultado', regular),

    fila('MOVIMIENTOS INTERNOS', 'seccion'),
    fila('AUMENTOS:', 'subseccion'),
    fila('Recibidos de Igles. del mismo distrito', 'dato', cat('int_mismo_in')),
    fila('Recibidos de otro distrito', 'dato', cat('int_otro_in')),
    fila('Recibidos de otra fraternidad', 'dato', cat('int_frat_in')),
    fila('Otros', 'dato', cat('int_otros_in')),
    fila('Ajustes de Membresías', 'dato', cat('int_ajuste_in')),
    fila('Sub total Aumentos', 'subtotal', (a) => suma(INT_IN, a)),

    fila('DISMINUCIONES:', 'subseccion'),
    fila('Traslados a otras Ig. Mismo distrito', 'dato', catNeg('int_mismo_out')),
    fila('Traslados a otras Ig. Otro distrito', 'dato', catNeg('int_otro_out')),
    fila('Traslados a otra Fraternidad', 'dato', catNeg('int_frat_out')),
    fila('Ajustes de Membresías', 'dato', catNeg('int_ajuste_out')),
    fila('Sub Total Disminuciones', 'subtotal', (a) => -suma(INT_OUT, a)),
    fila('CRECIMIENTO POR MOV. INTERNOS', 'resultado', interno),

    fila('CRECIMIENTO NETO ACUMULADO', 'resultado', (a) => regular(a) + interno(a)),
    fila('FINALIZAN EL PERÍODO - BAUTIZ. EN AGUA EN ' + mesFin, 'total', (a) => a.inicio + regular(a) + interno(a)),

    fila('INICIAN EL PERÍODO - BAUT. CON E.SANTO', 'total', (a) => a.inicioEsp),
    fila('Aumentos - Bautizados E.S', 'dato', (a) => a.aumEsp),
    fila('Disminución - Bautizados con E.S', 'dato', (a) => -a.disEsp),
    fila('FINALIZAN PERÍODO - BAUT. CON E.SANTO', 'total', (a) => a.inicioEsp + a.aumEsp - a.disEsp),
  ];

  return {
    encabezado: IGLESIA_NOMBRE,
    subtitulo: `${DISTRITO_NOMBRE} — Informe Estadístico Consolidado`,
    titulo: `Tabla Consolidada de Membresía (${textoPeriodo(anio, ini, fin)})`,
    columnas: [...frats.map((f) => nombreFrat(f)), ...(conTotal ? ['Total'] : [])],
    filas,
    archivo: `informe-consolidado-${anio}-${String(ini).padStart(2, '0')}-${String(fin).padStart(2, '0')}`,
  };
}

// ---------------------------------------------------------------------------
// Exportar
// ---------------------------------------------------------------------------

export async function exportarInformeExcel(inf: Informe) {
  const XLSX = await import('xlsx');
  const aoa: (string | number)[][] = [
    [inf.encabezado],
    [inf.subtitulo],
    [inf.titulo],
    [],
    ['', ...inf.columnas],
    ...inf.filas.map((f) => [f.texto, ...f.valores.map((v) => (v === null ? '' : v))]),
  ];
  const hoja = XLSX.utils.aoa_to_sheet(aoa);
  hoja['!cols'] = [{ wch: 52 }, ...inf.columnas.map(() => ({ wch: 14 }))];
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Informe consolidado');
  XLSX.writeFile(libro, inf.archivo + '.xlsx');
}

const ESTILOS: Record<EstiloFila, { color: [number, number, number]; negrita: boolean; fondo?: [number, number, number] }> = {
  seccion: { color: [31, 78, 140], negrita: true, fondo: [238, 243, 248] },
  subseccion: { color: [31, 78, 140], negrita: true },
  dato: { color: [0, 0, 0], negrita: false },
  datoRojo: { color: [192, 0, 0], negrita: false },
  subtotal: { color: [31, 56, 100], negrita: true },
  subtotalRojo: { color: [192, 0, 0], negrita: true },
  resultado: { color: [132, 60, 12], negrita: true },
  total: { color: [31, 56, 100], negrita: true, fondo: [221, 230, 240] },
};

export async function exportarInformePdf(inf: Informe) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const horizontal = inf.columnas.length > 4;
  const doc = new jsPDF({ unit: 'pt', format: 'a4', orientation: horizontal ? 'landscape' : 'portrait' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 36;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(31, 56, 100);
  doc.text(inf.encabezado, ancho / 2, 44, { align: 'center' });
  doc.setFontSize(12);
  doc.setTextColor(31, 78, 140);
  doc.text(inf.subtitulo, ancho / 2, 62, { align: 'center' });
  doc.setTextColor(0, 0, 0);
  doc.text(inf.titulo, ancho / 2, 84, { align: 'center' });

  autoTable(doc, {
    startY: 98,
    head: [['', ...inf.columnas]],
    body: inf.filas.map((f) => [f.texto, ...f.valores.map((v) => fmtNum(v))]),
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: { top: 2.5, bottom: 2.5, left: 4, right: 4 },
      halign: 'center',
      lineColor: [200, 205, 212],
      lineWidth: 0.4,
      textColor: [0, 0, 0],
    },
    headStyles: { fillColor: [31, 56, 100], textColor: [255, 255, 255], halign: 'center' },
    columnStyles: { 0: { halign: 'left', cellWidth: horizontal ? 260 : 230 } },
    margin: { left: margen, right: margen },
    didParseCell: (d: any) => {
      if (d.section !== 'body') return;
      const f = inf.filas[d.row.index];
      if (!f) return;
      const e = ESTILOS[f.estilo];
      d.cell.styles.textColor = e.color;
      d.cell.styles.fontStyle = e.negrita ? 'bold' : 'normal';
      if (e.fondo) d.cell.styles.fillColor = e.fondo;
      if (d.column.index === 0 && (f.estilo === 'dato' || f.estilo === 'datoRojo')) {
        d.cell.styles.cellPadding = { top: 2.5, bottom: 2.5, left: 16, right: 4 };
      }
    },
  });

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text(`Página ${i} de ${paginas}`, ancho - margen, alto - 20, { align: 'right' });
  }

  doc.save(inf.archivo + '.pdf');
}
