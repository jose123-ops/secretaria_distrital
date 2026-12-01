import { Bautismo, MESES, Movimiento, colorFrat, nombreFrat } from './models';
import { Resumen } from './stats';
import { fechaCorta } from './utils';

export type Celda = string | number;

export interface ReporteSeccion {
  titulo: string;
  columnas: string[];
  filas: Celda[][];
}

export interface ReporteGrafico {
  titulo: string;
  tipo: 'bar' | 'line' | 'doughnut';
  etiquetas: string[];
  series: { nombre: string; datos: number[]; color: string | string[] }[];
  apilado?: boolean;
  horizontal?: boolean;
  leyenda?: boolean;
}

export interface Reporte {
  titulo: string;
  subtitulo: string;
  resumen: [string, Celda][];
  secciones: ReporteSeccion[];
  graficos?: ReporteGrafico[];
  archivo: string; // nombre del archivo, sin extensión
}

const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** "Iglesia Betel #2" -> "iglesia-betel-2" (para nombres de archivo) */
export function slug(texto: string): string {
  return (
    texto
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'reporte'
  );
}

/** Fila "Total" que suma las columnas numéricas desde la columna `desde`. */
function filaTotal(etiqueta: string, filas: Celda[][], desde = 1): Celda[] {
  const n = filas[0]?.length ?? 0;
  const t: Celda[] = [etiqueta];
  for (let c = 1; c < n; c++) {
    t.push(c >= desde ? filas.reduce((s, f) => s + (Number(f[c]) || 0), 0) : '');
  }
  return t;
}

function graficoEntSal(r: Resumen, anio: number): ReporteGrafico {
  return {
    titulo: 'Entradas y salidas por mes (' + anio + ')',
    tipo: 'bar',
    leyenda: true,
    etiquetas: MESES,
    series: [
      { nombre: 'Entradas', datos: r.entMes, color: '#2E86C1' },
      { nombre: 'Salidas', datos: r.salMes, color: '#E67E22' },
    ],
  };
}

function graficoBautizados(r: Resumen, anio: number): ReporteGrafico {
  return {
    titulo: 'Bautizados con el Espíritu Santo por mes (' + anio + ')',
    tipo: 'bar',
    etiquetas: MESES,
    series: [{ nombre: 'Bautizados', datos: r.bautMes, color: '#7B1FA2' }],
  };
}

function tablaMensual(r: Resumen, anio: number): ReporteSeccion {
  const filas: Celda[][] = [['Al iniciar ' + anio, '', '', '', r.inicioAnio, r.espInicioAnio, '']];
  MESES_LARGO.forEach((mes, i) => {
    filas.push([mes, r.entMes[i], r.salMes[i], r.entMes[i] - r.salMes[i], r.cierreMes[i], r.espCierreMes[i], r.bautMes[i]]);
  });
  filas.push(['Total ' + anio, r.entradas, r.salidas, r.neto, r.cierreMes[11], r.espCierreMes[11], r.bautAnio]);
  return {
    titulo: 'Registro mensual ' + anio,
    columnas: ['Mes', 'Entradas', 'Salidas', 'Balance', 'Miembros al cierre', 'Con Espíritu Santo al cierre', 'Bautizados Espíritu Santo'],
    filas,
  };
}

/** Reporte del distrito completo o de una fraternidad. */
export function reporteDistrito(
  r: Resumen,
  o: { titulo: string; subtitulo: string; anio: number; fraternidades: string[]; archivo: string }
): Reporte {
  const secciones: ReporteSeccion[] = [];

  if (o.fraternidades.length > 1) {
    const filas: Celda[][] = o.fraternidades.map((f) => [nombreFrat(f), r.porFrat.get(f) || 0]);
    filas.push(filaTotal('Total', filas));
    secciones.push({ titulo: 'Miembros por fraternidad', columnas: ['Fraternidad', 'Miembros'], filas });
  }

  const porSector: Celda[][] = r.sectores.map((s) => [s.nombre, s.iglesias, s.miembros, s.entradas, s.salidas, s.entradas - s.salidas, s.bautizados]);
  porSector.push(filaTotal('Total', porSector));
  secciones.push({
    titulo: 'Resumen por sector',
    columnas: ['Sector', 'Iglesias', 'Miembros', 'Entradas ' + o.anio, 'Salidas ' + o.anio, 'Balance', 'Bautizados Esp. Santo'],
    filas: porSector,
  });

  secciones.push(tablaMensual(r, o.anio));

  const orden = new Map<string, number>(r.sectores.map((s, i) => [s.id, i]));
  const porIglesia: Celda[][] = r.iglesias
    .slice()
    .sort((a, b) => (orden.get(a.sectorId) ?? 99) - (orden.get(b.sectorId) ?? 99) || a.nombre.localeCompare(b.nombre))
    .map((i) => [i.sectorNombre, i.nombre, i.miembros, i.entradas, i.salidas, i.entradas - i.salidas, i.bautizados]);
  if (porIglesia.length) porIglesia.push(filaTotal('Total', porIglesia, 2));
  secciones.push({
    titulo: 'Detalle por iglesia',
    columnas: ['Sector', 'Iglesia', 'Miembros', 'Entradas ' + o.anio, 'Salidas ' + o.anio, 'Balance', 'Bautizados Esp. Santo'],
    filas: porIglesia,
  });

  const graficos: ReporteGrafico[] = [
    {
      titulo: 'Miembros por sector',
      tipo: 'bar',
      apilado: true,
      leyenda: o.fraternidades.length > 1,
      etiquetas: r.sectores.map((s) => s.nombre),
      series: o.fraternidades.map((f) => ({
        nombre: nombreFrat(f),
        color: colorFrat(f),
        datos: r.sectores.map((s) => r.porSectorFrat.get(s.id + '|' + f) || 0),
      })),
    },
    graficoEntSal(r, o.anio),
    graficoBautizados(r, o.anio),
  ];
  if (o.fraternidades.length > 1) {
    graficos.push({
      titulo: 'Miembros por fraternidad',
      tipo: 'doughnut',
      leyenda: true,
      etiquetas: o.fraternidades.map((f) => nombreFrat(f)),
      series: [{ nombre: 'Miembros', datos: o.fraternidades.map((f) => r.porFrat.get(f) || 0), color: o.fraternidades.map((f) => colorFrat(f)) }],
    });
  }
  const top = r.iglesias.slice().sort((a, b) => b.miembros - a.miembros).slice(0, 10);
  if (top.length) {
    graficos.push({
      titulo: 'Las 10 iglesias con más miembros',
      tipo: 'bar',
      horizontal: true,
      etiquetas: top.map((i) => i.nombre),
      series: [{ nombre: 'Miembros', datos: top.map((i) => i.miembros), color: '#1B4F72' }],
    });
  }

  return {
    titulo: o.titulo,
    subtitulo: o.subtitulo,
    archivo: o.archivo,
    resumen: [
      ['Miembros actuales', r.total],
      ['Entradas ' + o.anio, r.entradas],
      ['Salidas ' + o.anio, r.salidas],
      ['Balance del año', r.neto],
      ['Miembros con el Espíritu Santo (actual)', r.espTotal],
      ['Bautizados con el Espíritu Santo ' + o.anio, r.bautAnio],
      ['Bautizados registrados (total histórico)', r.bautTotal],
      ['Iglesias', r.numIglesias],
    ],
    secciones,
    graficos,
  };
}

/** Reporte de una iglesia en una fraternidad y un año. */
export function reporteIglesia(o: {
  iglesia: string;
  sector: string;
  fraternidad: string;
  anio: number;
  resumen: Resumen; // calculado para esa iglesia, fraternidad y año
  actual: number;
  base: number;
  movs: Movimiento[]; // solo los del año
  bauts: Bautismo[]; // solo los del año
  archivo: string;
}): Reporte {
  const movs = o.movs.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));
  const bauts = o.bauts.slice().sort((a, b) => a.fecha.localeCompare(b.fecha));

  return {
    titulo: 'Reporte de iglesia: ' + o.iglesia,
    subtitulo: `${o.sector} · ${o.fraternidad} · Año ${o.anio}`,
    archivo: o.archivo,
    resumen: [
      ['Miembros actuales', o.actual],
      ['Miembros con el Espíritu Santo (actual)', o.resumen.espTotal],
      ['Miembros base', o.base],
      ['Entradas ' + o.anio, o.resumen.entradas],
      ['Salidas ' + o.anio, o.resumen.salidas],
      ['Bautizados con el Espíritu Santo ' + o.anio, o.resumen.bautAnio],
    ],
    graficos: [
      graficoEntSal(o.resumen, o.anio),
      {
        titulo: 'Miembros al cierre de cada mes (' + o.anio + ')',
        tipo: 'line',
        etiquetas: MESES,
        series: [{ nombre: 'Miembros', datos: o.resumen.cierreMes, color: '#1B4F72' }],
      },
      graficoBautizados(o.resumen, o.anio),
    ],
    secciones: [
      tablaMensual(o.resumen, o.anio),
      {
        titulo: 'Entradas y salidas del año',
        columnas: ['Fecha', 'Tipo', 'Cantidad', 'Motivo', 'Nota'],
        filas: movs.map((m) => [fechaCorta(m.fecha), m.tipo === 'entrada' ? 'Entrada' : 'Salida', Number(m.cantidad) || 1, m.motivo, m.nota || '']),
      },
      {
        titulo: 'Bautizados con el Espíritu Santo',
        columnas: ['Fecha', 'Cantidad', 'Nota'],
        filas: bauts.map((b) => [fechaCorta(b.fecha), Number(b.cantidad) || 0, b.nota || '']),
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Exportar (las librerías se cargan solo cuando se usa el botón)
// ---------------------------------------------------------------------------

const hoy = () => new Date().toLocaleDateString('es-NI', { day: '2-digit', month: 'long', year: 'numeric' });

function nombreHoja(titulo: string, usados: Set<string>): string {
  let base = titulo.replace(/[\[\]:*?\/\\]/g, ' ').trim().slice(0, 28) || 'Hoja';
  let nombre = base;
  let n = 2;
  while (usados.has(nombre)) nombre = base.slice(0, 26) + ' ' + n++;
  usados.add(nombre);
  return nombre;
}

export async function exportarExcel(rep: Reporte) {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const usados = new Set<string>(['Resumen']);

  const hojaResumen = XLSX.utils.aoa_to_sheet([
    [rep.titulo],
    [rep.subtitulo],
    ['Generado el ' + hoy()],
    [],
    ['Indicador', 'Valor'],
    ...rep.resumen.map((x) => [x[0], x[1]]),
  ]);
  hojaResumen['!cols'] = [{ wch: 44 }, { wch: 14 }];
  XLSX.utils.book_append_sheet(wb, hojaResumen, 'Resumen');

  for (const s of rep.secciones) {
    const hoja = XLSX.utils.aoa_to_sheet([[s.titulo], [], s.columnas, ...s.filas]);
    hoja['!cols'] = s.columnas.map((c, i) => {
      let ancho = c.length;
      for (const f of s.filas) ancho = Math.max(ancho, String(f[i] ?? '').length);
      return { wch: Math.min(Math.max(ancho + 2, 10), 50) };
    });
    XLSX.utils.book_append_sheet(wb, hoja, nombreHoja(s.titulo, usados));
  }

  XLSX.writeFile(wb, rep.archivo + '.xlsx');
}

/** Tamaño (en píxeles) con el que se dibuja cada gráfico para el PDF. */
export function medidasGrafico(g: ReporteGrafico) {
  if (g.tipo === 'doughnut') return { w: 560, h: 380 };
  if (g.horizontal) return { w: 1000, h: 460 };
  return { w: 1000, h: 380 };
}

/** Dibuja el gráfico fuera de pantalla con Chart.js y lo devuelve como imagen PNG. */
export async function imagenGrafico(g: ReporteGrafico): Promise<string> {
  const { Chart, registerables } = await import('chart.js');
  Chart.register(...registerables);

  const { w, h } = medidasGrafico(g);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;

  const fondoBlanco = {
    id: 'fondoBlanco',
    beforeDraw: (c: any) => {
      const x = c.ctx;
      x.save();
      x.globalCompositeOperation = 'destination-over';
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, c.width, c.height);
      x.restore();
    },
  };

  const datasets = g.series.map((s) => {
    if (g.tipo === 'line') {
      return { label: s.nombre, data: s.datos, borderColor: s.color, backgroundColor: s.color, tension: 0.25, pointRadius: 3 };
    }
    return { label: s.nombre, data: s.datos, backgroundColor: s.color };
  });

  const opciones: any = {
    responsive: false,
    animation: false,
    devicePixelRatio: 1,
    indexAxis: g.horizontal ? 'y' : 'x',
    plugins: { legend: { display: !!g.leyenda || g.series.length > 1, position: 'bottom' } },
  };
  if (g.tipo !== 'doughnut') {
    opciones.scales = g.horizontal
      ? { x: { beginAtZero: true, ticks: { precision: 0 } } }
      : { x: { stacked: !!g.apilado }, y: { stacked: !!g.apilado, beginAtZero: true, ticks: { precision: 0 } } };
  }

  const chart = new Chart(canvas, {
    type: g.tipo as any,
    data: { labels: g.etiquetas, datasets: datasets as any },
    options: opciones,
    plugins: [fondoBlanco],
  });
  const url = canvas.toDataURL('image/png');
  chart.destroy();
  return url;
}

export async function exportarPdf(rep: Reporte) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;

  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const ancho = doc.internal.pageSize.getWidth();
  const alto = doc.internal.pageSize.getHeight();
  const margen = 40;
  const AZUL: [number, number, number] = [27, 79, 114];

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...AZUL);
  doc.text(rep.titulo, margen, 52, { maxWidth: ancho - margen * 2 });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(90, 102, 114);
  doc.text(rep.subtitulo, margen, 70);
  doc.text('Generado el ' + hoy(), margen, 84);

  autoTable(doc, {
    startY: 98,
    head: [['Indicador', 'Valor']],
    body: rep.resumen.map((x) => [x[0], String(x[1])]),
    theme: 'grid',
    headStyles: { fillColor: AZUL },
    styles: { fontSize: 9, cellPadding: 4 },
    columnStyles: { 1: { halign: 'right' } },
    margin: { left: margen, right: margen },
    tableWidth: 330,
  });
  let y = (doc as any).lastAutoTable.finalY + 26;

  // Gráficos
  if (rep.graficos?.length) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...AZUL);
    doc.text('Gráficos', margen, y);
    y += 10;
    for (const g of rep.graficos) {
      const m = medidasGrafico(g);
      const anchoImg = ((ancho - margen * 2) * m.w) / 1000;
      const altoImg = (anchoImg * m.h) / m.w;
      if (y + altoImg + 34 > alto - 40) {
        doc.addPage();
        y = 50;
      }
      const img = await imagenGrafico(g);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(...AZUL);
      doc.text(g.titulo, margen, y + 12);
      doc.addImage(img, 'PNG', margen, y + 18, anchoImg, altoImg, undefined, 'FAST');
      y += altoImg + 36;
    }
    y += 6;
  }

  for (const s of rep.secciones) {
    if (y > alto - 120) {
      doc.addPage();
      y = 50;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...AZUL);
    doc.text(s.titulo, margen, y);

    if (s.filas.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(9);
      doc.setTextColor(90, 102, 114);
      doc.text('Sin registros.', margen, y + 16);
      y += 40;
      continue;
    }

    const estilos: Record<number, { halign: 'right' }> = {};
    s.columnas.forEach((_, i) => {
      if (s.filas.some((f) => typeof f[i] === 'number')) estilos[i] = { halign: 'right' };
    });

    autoTable(doc, {
      startY: y + 8,
      head: [s.columnas],
      body: s.filas.map((f) => f.map((c) => String(c ?? ''))),
      theme: 'striped',
      headStyles: { fillColor: AZUL, halign: 'center' },
      styles: { fontSize: 8.5, cellPadding: 4 },
      columnStyles: estilos,
      margin: { left: margen, right: margen },
      didParseCell: (d: any) => {
        if (d.section === 'body' && String(d.row.raw?.[0] ?? '').startsWith('Total')) d.cell.styles.fontStyle = 'bold';
      },
    });
    y = (doc as any).lastAutoTable.finalY + 28;
  }

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 130, 140);
    doc.text('Sistema del Distrito', margen, alto - 20);
    doc.text(`Página ${i} de ${paginas}`, ancho - margen, alto - 20, { align: 'right' });
  }

  doc.save(rep.archivo + '.pdf');
}
