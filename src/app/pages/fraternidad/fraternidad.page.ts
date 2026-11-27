import { Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { IonBadge, IonContent, IonItem, IonLabel, IonList, IonSelect, IonSelectOption, IonSpinner } from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { ChartComponent } from '../../components/chart.component';
import { TablaMensualComponent } from '../../components/tabla-mensual.component';
import { ExportarComponent } from '../../components/exportar.component';
import { reporteDistrito } from '../../core/reportes';
import { DataService } from '../../core/data.service';
import { Fraternidad, MESES, colorFrat, nombreFrat } from '../../core/models';
import { Datos, calcular } from '../../core/stats';

@Component({
  selector: 'app-fraternidad',
  standalone: true,
  imports: [
    IonContent,
    IonList,
    IonItem,
    IonLabel,
    IonBadge,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    RouterLink,
    CabeceraComponent,
    ChartComponent,
    TablaMensualComponent,
    ExportarComponent,
  ],
  template: `
    <app-cabecera [titulo]="nombre()"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="filtros">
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
            <div class="tarjeta vacio">Aún no hay iglesias registradas en el distrito.</div>
          } @else {
            <div class="kpis">
              <div class="kpi">
                <span>Miembros de {{ nombre() }}</span>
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
            </div>

            <div class="graficos">
              <div class="tarjeta">
                <h3>Miembros por sector</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoSectores()" [options]="opcionesBarras"></app-chart>
                </div>
              </div>
              <div class="tarjeta">
                <h3>Entradas y salidas por mes ({{ anio() }})</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoMeses()" [options]="opcionesMeses"></app-chart>
                </div>
              </div>
              <div class="tarjeta ancho">
                <h3>Bautizados con el Espíritu Santo por mes ({{ anio() }}) · Total registrado: {{ r.bautTotal }}</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoBaut()" [options]="opcionesBarras"></app-chart>
                </div>
              </div>
            </div>

            <div class="tarjeta">
              <h3>Registro mensual {{ anio() }} · {{ nombre() }}</h3>
              <app-tabla-mensual [resumen]="r" [anio]="anio()"></app-tabla-mensual>
            </div>

            <h3 style="color:#1b4f72;margin:8px 0 12px">Iglesias por sector</h3>
            @for (s of r.sectores; track s.id) {
              <div class="tarjeta">
                <div class="sector-cab">
                  <h3>{{ s.nombre }}</h3>
                  <small>{{ s.miembros }} miembros · +{{ s.entradas }} / −{{ s.salidas }} en {{ anio() }}</small>
                </div>
                @if (iglesiasDe(s.id).length === 0) {
                  <p class="vacio" style="padding:12px">Este sector aún no tiene iglesias.</p>
                } @else {
                  <ion-list lines="full">
                    @for (i of iglesiasDe(s.id); track i.id) {
                      <ion-item button detail [routerLink]="['/iglesia', i.id]" [queryParams]="{ frat: frat() }">
                        <ion-label>
                          <h2>{{ i.nombre }}</h2>
                          <p>Entradas: {{ i.entradas }} · Salidas: {{ i.salidas }} · Bautizados E. Santo: {{ i.bautizados }}</p>
                        </ion-label>
                        <ion-badge slot="end" color="primary">{{ i.miembros }}</ion-badge>
                      </ion-item>
                    }
                  </ion-list>
                }
              </div>
            }
          }
        }
      </div>
    </ion-content>
  `,
})
export class FraternidadPage {
  private route = inject(ActivatedRoute);
  private data = inject(DataService);

  frat = signal<Fraternidad>(this.route.snapshot.paramMap.get('frat') as Fraternidad);
  nombre = computed(() => nombreFrat(this.frat()));
  datos = signal<Datos | null>(null);
  cargando = signal(true);
  error = signal('');
  anio = signal(new Date().getFullYear());
  anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  resumen = computed(() => {
    const d = this.datos();
    return d ? calcular(d, [this.frat()], this.anio()) : null;
  });

  /** Reporte para descargar en Excel o PDF. */
  reporte = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return reporteDistrito(r, {
      titulo: 'Reporte de ' + this.nombre(),
      subtitulo: `Distrito · Año ${this.anio()}`,
      anio: this.anio(),
      fraternidades: [this.frat()],
      archivo: `reporte-${this.frat()}-${this.anio()}`,
    });
  });

  graficoSectores = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: r.sectores.map((s) => s.nombre),
      datasets: [{ label: 'Miembros', backgroundColor: colorFrat(this.frat()), data: r.sectores.map((s) => s.miembros) }],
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

  graficoBaut = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: MESES,
      datasets: [{ label: 'Bautizados con el Espíritu Santo', backgroundColor: '#7B1FA2', data: r.bautMes }],
    };
  });

  opcionesBarras = {
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { display: false } },
  };
  opcionesMeses = {
    scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    plugins: { legend: { position: 'bottom' } },
  };

  iglesiasDe(sectorId: string) {
    return this.resumen()?.iglesias.filter((i) => i.sectorId === sectorId) ?? [];
  }

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      this.datos.set(await this.data.cargarTodo(this.frat()));
    } catch (e) {
      console.error(e);
      this.error.set('No se pudieron cargar los datos.');
    }
    this.cargando.set(false);
  }
}
