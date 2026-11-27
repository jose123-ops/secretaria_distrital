import { Component, Input } from '@angular/core';
import { Resumen } from '../core/stats';

const MESES_LARGO = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

/** Registro mes por mes de un año: entradas, salidas, balance y miembros al cierre de cada mes. */
@Component({
  selector: 'app-tabla-mensual',
  standalone: true,
  template: `
    @if (resumen) {
      <div class="tabla-scroll">
        <table class="tabla">
          <thead>
            <tr>
              <th>Mes</th>
              <th>Entradas</th>
              <th>Salidas</th>
              <th>Balance</th>
              <th>Miembros al cierre</th>
              <th>Con Espíritu Santo al cierre</th>
              <th>Bautizados Espíritu Santo</th>
            </tr>
          </thead>
          <tbody>
            <tr class="fila-inicio">
              <td>Al iniciar {{ anio }}</td>
              <td></td>
              <td></td>
              <td></td>
              <td>{{ resumen.inicioAnio }}</td>
              <td>{{ resumen.espInicioAnio }}</td>
              <td></td>
            </tr>
            @for (f of filas; track f.mes) {
              <tr>
                <td>{{ f.mes }}</td>
                <td>{{ f.ent }}</td>
                <td>{{ f.sal }}</td>
                <td>{{ f.bal > 0 ? '+' : '' }}{{ f.bal }}</td>
                <td>{{ f.cierre }}</td>
                <td>{{ f.esp }}</td>
                <td>{{ f.baut }}</td>
              </tr>
            }
            <tr class="fila-total">
              <td>Total {{ anio }}</td>
              <td>{{ resumen.entradas }}</td>
              <td>{{ resumen.salidas }}</td>
              <td>{{ resumen.neto > 0 ? '+' : '' }}{{ resumen.neto }}</td>
              <td>{{ resumen.cierreMes[11] }}</td>
              <td>{{ resumen.espCierreMes[11] }}</td>
              <td>{{ resumen.bautAnio }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    }
  `,
})
export class TablaMensualComponent {
  @Input() resumen: Resumen | null = null;
  @Input() anio: number = new Date().getFullYear();

  get filas() {
    const r = this.resumen;
    if (!r) return [];
    return MESES_LARGO.map((mes, i) => ({
      mes,
      ent: r.entMes[i],
      sal: r.salMes[i],
      bal: r.entMes[i] - r.salMes[i],
      cierre: r.cierreMes[i],
      esp: r.espCierreMes[i],
      baut: r.bautMes[i],
    }));
  }
}
