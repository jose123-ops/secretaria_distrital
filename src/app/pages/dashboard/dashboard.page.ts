import { Component, computed, inject, signal } from '@angular/core';
import { IonContent, IonSelect, IonSelectOption, IonSpinner } from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { ChartComponent } from '../../components/chart.component';
import { TablaMensualComponent } from '../../components/tabla-mensual.component';
import { ExportarComponent } from '../../components/exportar.component';
import { reporteDistrito } from '../../core/reportes';
import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { MESES, PALETA, colorFrat, nombreFrat } from '../../core/models';
import { Datos, calcular } from '../../core/stats';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [IonContent, IonSelect, IonSelectOption, IonSpinner, CabeceraComponent, ChartComponent, TablaMensualComponent, ExportarComponent],
  template: `
    <app-cabecera titulo="Resumen general"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="filtros">
          @if (auth.esAdmin()) {
            <ion-select
              label="Fraternidad"
              label-placement="stacked"
              fill="outline"
              interface="popover"
              [value]="frat()"
              (ionChange)="frat.set($event.detail.value)"
            >
              <ion-select-option value="todas">Todas las fraternidades</ion-select-option>
              @for (f of auth.fraternidades(); track f.id) {
                <ion-select-option [value]="f.id">{{ f.nombre }}</ion-select-option>
              }
            </ion-select>
          }
          <ion-select
            label="Año"
            label-placement="stacked"
            fill="outline"
            interface="popover"
            [value]="anio()"
            (ionChange)="anio.set($event.detail.value)"
          >
            @for (a of anios; track a) {
              <ion-select-option [value]="a">{{ a }}</ion-select-option>
            }
          </ion-select>
          <app-exportar [reporte]="reporte()"></app-exportar>
        </div>

        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }
        @if (error()) {
          <div class="tarjeta vacio">{{ error() }}</div>
        }

        @if (resumen(); as r) {
          @if (r.numIglesias === 0) {
            <div class="tarjeta vacio">
              @if (auth.esAdmin()) {
                Aún no hay iglesias registradas. Entra a <strong>Iglesias</strong> para crear los sectores y sus iglesias.
              } @else {
                El Secretario General del distrito aún no ha registrado las iglesias.
              }
            </div>
          } @else {
            <div class="kpis">
              <div class="kpi">
                <span>Miembros actuales</span>
                <strong>{{ r.total }}</strong>
              </div>
              <div class="kpi">
                <span>Entradas {{ anio() }}</span>
                <strong class="pos">+{{ r.entradas }}</strong>
              </div>
              <div class="kpi">
                <span>Salidas {{ anio() }}</span>
                <strong class="neg">−{{ r.salidas }}</strong>
              </div>
              <div class="kpi">
                <span>Balance del año</span>
                <strong [class.pos]="r.neto >= 0" [class.neg]="r.neto < 0">{{ r.neto > 0 ? '+' : '' }}{{ r.neto }}</strong>
              </div>
              <div class="kpi">
                <span>Miembros con Espíritu Santo</span>
                <strong>{{ r.espTotal }}</strong>
              </div>
              <div class="kpi">
                <span>Bautizados Espíritu Santo {{ anio() }}</span>
                <strong>{{ r.bautAnio }}</strong>
              </div>
              <div class="kpi">
                <span>Iglesias</span>
                <strong>{{ r.numIglesias }}</strong>
              </div>
            </div>

            <div class="graficos">
              <div class="tarjeta ancho">
                <h3>Miembros por sector</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoSectores()" [options]="opcionesApilado"></app-chart>
                </div>
              </div>
              <div class="tarjeta">
                <h3>Entradas y salidas por mes ({{ anio() }})</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoMeses()" [options]="opcionesMeses"></app-chart>
                </div>
              </div>
              <div class="tarjeta">
                <h3>{{ fratsSel().length > 1 ? 'Miembros por fraternidad' : 'Distribución por sector' }}</h3>
                <div class="caja-grafico">
                  <app-chart type="doughnut" [data]="graficoDona()" [options]="opcionesDona"></app-chart>
                </div>
              </div>
              <div class="tarjeta ancho">
                <h3>Bautizados con el Espíritu Santo por mes ({{ anio() }}) · Total registrado: {{ r.bautTotal }}</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoBaut()" [options]="opcionesBaut"></app-chart>
                </div>
              </div>
              <div class="tarjeta ancho">
                <h3>Las 10 iglesias con más miembros</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoTop()" [options]="opcionesTop"></app-chart>
                </div>
              </div>
            </div>

            <div class="tarjeta">
              <h3>Registro mensual {{ anio() }}</h3>
              <app-tabla-mensual [resumen]="r" [anio]="anio()"></app-tabla-mensual>
            </div>

            <div class="tarjeta">
              <h3>Resumen por sector</h3>
              <div class="tabla-scroll">
                <table class="tabla">
                  <thead>
                    <tr>
                      <th>Sector</th>
                      <th>Iglesias</th>
                      <th>Miembros</th>
                      <th>Entradas {{ anio() }}</th>
                      <th>Salidas {{ anio() }}</th>
                      <th>Balance</th>
                      <th>Bautizados E. Santo {{ anio() }}</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (s of r.sectores; track s.id) {
                      <tr>
                        <td>{{ s.nombre }}</td>
                        <td>{{ s.iglesias }}</td>
                        <td>{{ s.miembros }}</td>
                        <td>{{ s.entradas }}</td>
                        <td>{{ s.salidas }}</td>
                        <td>{{ s.entradas - s.salidas }}</td>
                        <td>{{ s.bautizados }}</td>
                      </tr>
                    }
                  </tbody>
                </table>
              </div>
            </div>
          }
        }
      </div>
    </ion-content>
  `,
})
export class DashboardPage {
  auth = inject(AuthService);
  private data = inject(DataService);

  datos = signal<Datos | null>(null);
  cargando = signal(true);
  error = signal('');
  frat = signal<string>('todas');
  anio = signal(new Date().getFullYear());
  anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  fratsSel = computed<string[]>(() =>
    this.frat() === 'todas' ? this.auth.fraternidades().map((f) => f.id as string) : [this.frat()]
  );

  resumen = computed(() => {
    const d = this.datos();
    return d ? calcular(d, this.fratsSel(), this.anio()) : null;
  });

  /** Reporte para descargar en Excel o PDF (según los filtros elegidos). */
  reporte = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    const fr = this.fratsSel();
    const quien = fr.length === 1 ? nombreFrat(fr[0]) : 'Todas las fraternidades';
    return reporteDistrito(r, {
      titulo: 'Reporte general del distrito',
      subtitulo: `${quien} · Año ${this.anio()}`,
      anio: this.anio(),
      fraternidades: fr,
      archivo: `reporte-distrito-${fr.length === 1 ? fr[0] : 'todas'}-${this.anio()}`,
    });
  });

  // ---- Gráficos ----
  graficoSectores = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: r.sectores.map((s) => s.nombre),
      datasets: this.fratsSel().map((f) => ({
        label: nombreFrat(f),
        backgroundColor: colorFrat(f),
        data: r.sectores.map((s) => r.porSectorFrat.get(s.id + '|' + f) || 0),
      })),
    };
  });

  graficoMeses = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: MESES,
      datasets: [
        { label: 'Entradas', backgroundColor: '#2E86C1', data: r.entMes },
        { label: 'Salidas', backgroundColor: '#E67E22', data: r.salMes },
      ],
    };
  });

  graficoDona = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    if (this.fratsSel().length > 1) {
      const fs = this.fratsSel();
      return {
        labels: fs.map((f) => nombreFrat(f)),
        datasets: [{ data: fs.map((f) => r.porFrat.get(f) || 0), backgroundColor: fs.map((f) => colorFrat(f)) }],
      };
    }
    return {
      labels: r.sectores.map((s) => s.nombre),
      datasets: [{ data: r.sectores.map((s) => s.miembros), backgroundColor: PALETA }],
    };
  });

  graficoTop = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    const top = r.iglesias
      .slice()
      .sort((a, b) => b.miembros - a.miembros)
      .slice(0, 10);
    return {
      labels: top.map((i) => i.nombre),
      datasets: [{ label: 'Miembros', backgroundColor: '#1B4F72', data: top.map((i) => i.miembros) }],
    };
  });

  graficoBaut = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: MESES,
      datasets: [{ label: 'Bautizados con el Espíritu Santo', backgroundColor: '#7B1FA2', data: r.bautMes }],
    };
  });

  opcionesBaut = {
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { display: false } },
  };

  opcionesApilado = {
    scales: { x: { stacked: true }, y: { stacked: true, beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { position: 'bottom' } },
  };
  opcionesMeses = {
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { position: 'bottom' } },
  };
  opcionesDona = { plugins: { legend: { position: 'bottom' } } };
  opcionesTop = {
    indexAxis: 'y',
    scales: { x: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { display: false } },
  };

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.datos.set(await this.data.cargarTodo());
    } catch (e) {
      console.error(e);
      this.error.set('No se pudieron cargar los datos. Revisa tu conexión o los permisos de Firebase.');
    }
    this.cargando.set(false);
  }
}
