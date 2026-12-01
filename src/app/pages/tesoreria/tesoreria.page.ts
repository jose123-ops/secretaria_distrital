import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonInput,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { ChartComponent } from '../../components/chart.component';
import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { Fraternidad, colorFrat, nombreFrat } from '../../core/models';
import { slug } from '../../core/reportes';
import { MESES_TXT, TesDatos, TesMov, calcularTes, dinero, exportarTesExcel, exportarTesPdf } from '../../core/tesoreria';
import { UiService } from '../../core/ui.service';

type Vista = 'resumen' | 'movs' | 'veinte' | 'om';

@Component({
  selector: 'app-tesoreria',
  standalone: true,
  imports: [
    FormsModule,
    IonButton,
    IonButtons,
    IonChip,
    IonContent,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonModal,
    IonSegment,
    IonSegmentButton,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToolbar,
    CabeceraComponent,
    ChartComponent,
  ],
  template: `
    <app-cabecera titulo="Tesorería"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="filtros">
          @if (auth.fraternidades().length > 1) {
            <ion-select label="Fraternidad" label-placement="stacked" fill="outline" interface="popover" [value]="frat()" (ionChange)="cambiarFrat($event.detail.value)">
              @for (f of auth.fraternidades(); track f.id) {
                <ion-select-option [value]="f.id">{{ f.nombre }}</ion-select-option>
              }
            </ion-select>
          }
          <ion-select label="Año" label-placement="stacked" fill="outline" interface="popover" [value]="anio()" (ionChange)="anio.set($event.detail.value); prepararCaptura()">
            @for (a of anios; track a) {
              <ion-select-option [value]="a">{{ a }}</ion-select-option>
            }
          </ion-select>
          <div class="botones-exportar">
            <ion-button fill="outline" [disabled]="!resumen() || ocupado() !== ''" (click)="excel()">
              @if (ocupado() === 'excel') {
                <ion-spinner name="dots" slot="start"></ion-spinner>
              } @else {
                <ion-icon slot="start" name="download-outline"></ion-icon>
              }
              Excel
            </ion-button>
            <ion-button fill="outline" [disabled]="!resumen() || ocupado() !== ''" (click)="pdf()">
              @if (ocupado() === 'pdf') {
                <ion-spinner name="dots" slot="start"></ion-spinner>
              } @else {
                <ion-icon slot="start" name="document-text-outline"></ion-icon>
              }
              PDF
            </ion-button>
          </div>
        </div>

        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }
        @if (error()) {
          <div class="tarjeta vacio">{{ error() }}</div>
        }

        @if (resumen(); as r) {
          <div class="tes-hero" [style.background]="fondoHero()">
            <div class="tes-hero-principal">
              <span>Saldo al cierre de {{ anio() }} · {{ nombreFrat(frat()) }}</span>
              <strong>{{ dinero(r.saldoFinal) }}</strong>
            </div>
            <div class="tes-hero-datos">
              <div>
                <span>Saldo inicial</span>
                <b>{{ dinero(r.saldoInicial) }}</b>
                <a (click)="editarSaldo()">cambiar</a>
              </div>
              <div>
                <span>Ingresos</span>
                <b>{{ dinero(r.ingresosTotal) }}</b>
              </div>
              <div>
                <span>Egresos</span>
                <b>{{ dinero(r.egresosTotal) }}</b>
              </div>
              <div>
                <span>Ofrenda misionera</span>
                <b>{{ dinero(r.omTotal) }}</b>
              </div>
            </div>
          </div>

          <ion-segment [value]="vista()" (ionChange)="cambiarVista($event.detail.value)" [scrollable]="true" style="margin-bottom:16px">
            <ion-segment-button value="resumen"><ion-label>Resumen</ion-label></ion-segment-button>
            <ion-segment-button value="movs"><ion-label>Ingresos y egresos</ion-label></ion-segment-button>
            <ion-segment-button value="veinte"><ion-label>20% por iglesia</ion-label></ion-segment-button>
            <ion-segment-button value="om"><ion-label>Ofrenda misionera</ion-label></ion-segment-button>
          </ion-segment>

          <!-- ================= RESUMEN ================= -->
          @if (vista() === 'resumen') {
            <div class="graficos">
              <div class="tarjeta">
                <h3>Ingresos y egresos por mes</h3>
                <div class="caja-grafico">
                  <app-chart type="bar" [data]="graficoMeses()" [options]="opcionesMeses"></app-chart>
                </div>
              </div>
              <div class="tarjeta">
                <h3>Saldo al cierre de cada mes</h3>
                <div class="caja-grafico">
                  <app-chart type="line" [data]="graficoSaldo()" [options]="opcionesSaldo"></app-chart>
                </div>
              </div>
              @if (r.egresos.length > 0) {
                <div class="tarjeta ancho">
                  <h3>En qué se gastó ({{ anio() }})</h3>
                  <div class="caja-grafico" [style.height.px]="alturaEgresos()">
                    <app-chart type="bar" [data]="graficoEgresos()" [options]="opcionesEgresos"></app-chart>
                  </div>
                </div>
              }
            </div>

            <div class="tarjeta">
              <h3>Resumen del año {{ anio() }}</h3>
              <div class="tabla-scroll">
                <table class="tabla">
                  <thead>
                    <tr>
                      <th>Detalle</th>
                      <th>Ingresos</th>
                      <th>Egresos</th>
                      <th>Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr class="fila-inicio">
                      <td>Saldo hasta el 31-12-{{ anio() - 1 }} @if (!r.saldoInicialManual) { <small>(arrastrado del año anterior)</small> }</td>
                      <td></td>
                      <td></td>
                      <td>{{ dinero(r.saldoInicial) }}</td>
                    </tr>
                    <tr>
                      <td>Ingresos del 20%</td>
                      <td>{{ dinero(r.veinteTotal) }}</td>
                      <td></td>
                      <td></td>
                    </tr>
                    @for (f of r.ingresosExtra; track f.concepto) {
                      <tr>
                        <td>{{ f.concepto }}</td>
                        <td>{{ dinero(f.total) }}</td>
                        <td></td>
                        <td></td>
                      </tr>
                    }
                    <tr class="fila-total">
                      <td>Total ingresos {{ anio() }}</td>
                      <td>{{ dinero(r.ingresosTotal) }}</td>
                      <td></td>
                      <td></td>
                    </tr>
                    @for (f of r.egresos; track f.concepto) {
                      <tr>
                        <td>{{ f.concepto }}</td>
                        <td></td>
                        <td>{{ dinero(f.total) }}</td>
                        <td></td>
                      </tr>
                    }
                    <tr class="fila-total">
                      <td>Total egresos</td>
                      <td></td>
                      <td>{{ dinero(r.egresosTotal) }}</td>
                      <td></td>
                    </tr>
                    <tr class="fila-total">
                      <td>Saldo hasta el 31-12-{{ anio() }}</td>
                      <td></td>
                      <td></td>
                      <td>{{ dinero(r.saldoFinal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          }

          <!-- ================= INGRESOS Y EGRESOS ================= -->
          @if (vista() === 'movs') {
            <div class="acciones">
              <ion-button (click)="abrirMov('egreso')" color="warning">
                <ion-icon slot="start" name="arrow-down-circle-outline"></ion-icon>
                Registrar egreso
              </ion-button>
              <ion-button (click)="abrirMov('ingreso')">
                <ion-icon slot="start" name="arrow-up-circle-outline"></ion-icon>
                Registrar otro ingreso
              </ion-button>
            </div>

            <div class="tarjeta">
              <h3>Ingresos y egresos mes por mes · {{ anio() }}</h3>
              <div class="tabla-scroll">
                <table class="tabla tes-grid">
                  <thead>
                    <tr>
                      <th>Detalle</th>
                      @for (m of mesesCorto; track m) {
                        <th>{{ m }}</th>
                      }
                      <th>TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Ingresos del 20%</td>
                      @for (v of r.veinteMes; track $index) {
                        <td>{{ cel(v) }}</td>
                      }
                      <td>{{ dinero(r.veinteTotal) }}</td>
                    </tr>
                    @for (f of r.ingresosExtra; track f.concepto) {
                      <tr>
                        <td>{{ f.concepto }}</td>
                        @for (v of f.meses; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(f.total) }}</td>
                      </tr>
                    }
                    <tr class="fila-total">
                      <td>Sub total ingresos</td>
                      @for (v of r.ingresoMes; track $index) {
                        <td>{{ cel(v) }}</td>
                      }
                      <td>{{ dinero(r.ingresosTotal) }}</td>
                    </tr>
                    <tr class="fila-inicio">
                      <td>EGRESOS</td>
                      <td [attr.colspan]="13"></td>
                    </tr>
                    @for (f of r.egresos; track f.concepto) {
                      <tr>
                        <td>{{ f.concepto }}</td>
                        @for (v of f.meses; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(f.total) }}</td>
                      </tr>
                    }
                    <tr class="fila-total">
                      <td>Total egresos</td>
                      @for (v of r.egresoMes; track $index) {
                        <td>{{ cel(v) }}</td>
                      }
                      <td>{{ dinero(r.egresosTotal) }}</td>
                    </tr>
                    <tr class="fila-total">
                      <td>Saldo al cierre del mes</td>
                      @for (v of r.saldoMes; track $index) {
                        <td>{{ dinero(v) }}</td>
                      }
                      <td>{{ dinero(r.saldoFinal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            <div class="tarjeta">
              <h3>Movimientos registrados en {{ anio() }}</h3>
              @if (listaMovs().length === 0) {
                <p class="vacio" style="padding:12px">Aún no hay egresos ni otros ingresos registrados en {{ anio() }}.</p>
              } @else {
                <ion-list lines="full">
                  @for (m of listaMovs(); track m.id) {
                    <ion-item>
                      <ion-icon
                        slot="start"
                        [name]="m.tipo === 'ingreso' ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'"
                        [class]="m.tipo === 'ingreso' ? 'entrada-ico' : 'salida-ico'"
                      ></ion-icon>
                      <ion-label class="ion-text-wrap">
                        <h2>{{ m.concepto }}</h2>
                        <p>{{ m.tipo === 'ingreso' ? 'Ingreso' : 'Egreso' }} · {{ mesesTxt[m.mes - 1] }} @if (m.nota) { · {{ m.nota }} }</p>
                      </ion-label>
                      <strong slot="end" [class]="m.tipo === 'ingreso' ? 'pos' : 'neg'">{{ m.tipo === 'ingreso' ? '+' : '−' }}{{ dinero(m.monto) }}</strong>
                      <ion-button slot="end" fill="clear" color="danger" (click)="eliminarMov(m)" aria-label="Eliminar movimiento">
                        <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                      </ion-button>
                    </ion-item>
                  }
                </ion-list>
              }
            </div>
          }

          <!-- ================= 20% y OFRENDA MISIONERA ================= -->
          @if (vista() === 'veinte' || vista() === 'om') {
            <div class="tarjeta">
              <h3>{{ vista() === 'om' ? 'Captura de la ofrenda misionera' : 'Captura del 20% de las fraternidades locales' }}</h3>
              <p style="margin:0 0 12px;color:#5b6672">Elige el mes y escribe lo que entregó cada iglesia. Lo que dejes en blanco o en 0 cuenta como cero.</p>
              <div class="filtros" style="margin-bottom:8px">
                <ion-select label="Mes" label-placement="stacked" fill="outline" interface="popover" [value]="mesCaptura()" (ionChange)="mesCaptura.set($event.detail.value); prepararCaptura()">
                  @for (m of mesesTxt; track $index) {
                    <ion-select-option [value]="$index + 1">{{ m }}</ion-select-option>
                  }
                </ion-select>
              </div>

              @if (filasVista().length === 0) {
                <p class="vacio" style="padding:12px">Aún no hay iglesias registradas en el distrito.</p>
              } @else {
                <div class="captura">
                  @for (f of filasVista(); track f.id) {
                    <div class="captura-fila">
                      <span>{{ f.nombre }}</span>
                      <ion-input type="number" inputmode="decimal" min="0" fill="outline" placeholder="0" [(ngModel)]="captura[f.id]"></ion-input>
                    </div>
                  }
                </div>
                <div class="captura-pie">
                  <strong>Total del mes: {{ dinero(totalCaptura()) }}</strong>
                  <ion-button (click)="guardarCaptura()" [disabled]="guardando()">Guardar {{ mesesTxt[mesCaptura() - 1] }}</ion-button>
                </div>
              }
            </div>

            <div class="tarjeta">
              <h3>{{ vista() === 'om' ? 'Ofrenda misionera' : '20% por iglesia' }} · {{ anio() }}</h3>
              <div class="tabla-scroll">
                <table class="tabla tes-grid">
                  <thead>
                    <tr>
                      <th>No</th>
                      <th>Iglesia o campo</th>
                      @for (m of mesesCorto; track m) {
                        <th>{{ m }}</th>
                      }
                      <th>TOTAL</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (f of filasVista(); track f.id; let i = $index) {
                      <tr>
                        <td>{{ i + 1 }}</td>
                        <td>{{ f.nombre }}</td>
                        @for (v of f.meses; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(f.total) }}</td>
                      </tr>
                    }
                    <tr class="fila-total">
                      <td></td>
                      <td>Total</td>
                      @for (v of totalesVista(); track $index) {
                        <td>{{ cel(v) }}</td>
                      }
                      <td>{{ dinero(vista() === 'om' ? r.omTotal : r.veinteTotal) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            @if (vista() === 'om') {
              <div class="tarjeta">
                <h3>Entrega de la ofrenda misionera</h3>
                <p style="margin:0 0 12px;color:#5b6672">Se reparte por mitades entre UNEPA y Misión. Si el total es impar, la unidad sobrante va a Misión.</p>
                <div class="tabla-scroll">
                  <table class="tabla tes-grid">
                    <thead>
                      <tr>
                        <th></th>
                        @for (m of mesesCorto; track m) {
                          <th>{{ m }}</th>
                        }
                        <th>TOTAL</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr class="fila-total">
                        <td>TOTALES</td>
                        @for (v of r.omMes; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(r.omTotal) }}</td>
                      </tr>
                      <tr>
                        <td>UNEPA</td>
                        @for (v of r.unepaMes; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(sumar(r.unepaMes)) }}</td>
                      </tr>
                      <tr>
                        <td>MISION</td>
                        @for (v of r.misionMes; track $index) {
                          <td>{{ cel(v) }}</td>
                        }
                        <td>{{ dinero(sumar(r.misionMes)) }}</td>
                      </tr>
                      <tr class="fila-inicio">
                        <td>SALDO</td>
                        @for (v of r.omMes; track $index) {
                          <td>0.00</td>
                        }
                        <td>0.00</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            }
          }
        }
      </div>

      <!-- ============ Modal: egreso u otro ingreso ============ -->
      <ion-modal [isOpen]="modalMov() !== null" (didDismiss)="modalMov.set(null)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>{{ modalMov() === 'egreso' ? 'Registrar egreso' : 'Registrar otro ingreso' }}</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="modalMov.set(null)">Cerrar</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <p style="margin-top:0;color:#5b6672">{{ nombreFrat(frat()) }} · {{ anio() }}</p>
            <ion-input label="Concepto" label-placement="stacked" fill="outline" [(ngModel)]="form.concepto" style="margin-bottom:8px"></ion-input>
            @if (conceptos().length > 0) {
              <div style="margin-bottom:12px">
                @for (c of conceptos(); track c) {
                  <ion-chip (click)="form.concepto = c">{{ c }}</ion-chip>
                }
              </div>
            }
            <ion-select label="Mes" label-placement="stacked" fill="outline" interface="popover" [(ngModel)]="form.mes" style="margin-bottom:14px">
              @for (m of mesesTxt; track $index) {
                <ion-select-option [value]="$index + 1">{{ m }}</ion-select-option>
              }
            </ion-select>
            <ion-input label="Monto" label-placement="stacked" fill="outline" type="number" inputmode="decimal" min="0" [(ngModel)]="form.monto" style="margin-bottom:8px"></ion-input>
            @if (modalMov() === 'egreso') {
              <ion-button size="small" fill="clear" (click)="sugerir15()">Calcular el 15% del 20% de ese mes</ion-button>
            }
            <ion-input label="Nota (opcional)" label-placement="stacked" fill="outline" [(ngModel)]="form.nota" style="margin:8px 0 18px"></ion-input>
            <ion-button expand="block" (click)="guardarMov()" [disabled]="guardando()">Guardar</ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class TesoreriaPage {
  auth = inject(AuthService);
  private data = inject(DataService);
  private ui = inject(UiService);

  nombreFrat = nombreFrat;
  dinero = dinero;
  mesesTxt = MESES_TXT;
  mesesCorto = MESES_TXT.map((m) => m.slice(0, 3));
  anios = Array.from({ length: 8 }, (_, i) => new Date().getFullYear() + 1 - i);

  frat = signal<Fraternidad>(this.auth.fraternidades()[0]?.id ?? 'varones');
  anio = signal(new Date().getFullYear());
  vista = signal<Vista>('resumen');
  datos = signal<TesDatos | null>(null);
  cargando = signal(true);
  error = signal('');
  guardando = signal(false);
  ocupado = signal<'' | 'excel' | 'pdf'>('');

  mesCaptura = signal(new Date().getMonth() + 1);
  captura: Record<string, any> = {};

  modalMov = signal<'ingreso' | 'egreso' | null>(null);
  form: { concepto: string; mes: number; monto: any; nota: string } = { concepto: '', mes: new Date().getMonth() + 1, monto: '', nota: '' };

  resumen = computed(() => {
    const d = this.datos();
    return d ? calcularTes(d, this.anio()) : null;
  });

  filasVista = computed(() => {
    const r = this.resumen();
    if (!r) return [];
    return this.vista() === 'om' ? r.omIglesias : r.iglesias;
  });
  totalesVista = computed(() => {
    const r = this.resumen();
    if (!r) return [];
    return this.vista() === 'om' ? r.omMes : r.veinteMes;
  });

  listaMovs = computed<TesMov[]>(() =>
    (this.datos()?.movs ?? [])
      .filter((m) => m.anio === this.anio())
      .sort((a, b) => a.mes - b.mes || a.concepto.localeCompare(b.concepto))
  );

  conceptos = computed(() => {
    const r = this.resumen();
    if (!r) return [];
    const base = this.modalMov() === 'ingreso' ? r.ingresosExtra : r.egresos;
    const lista = base.map((f) => f.concepto);
    if (this.modalMov() === 'ingreso' && !lista.some((c) => c.toLowerCase() === 'ofrenda voluntaria recibida')) {
      lista.unshift('Ofrenda voluntaria recibida');
    }
    // conceptos usados en otros años
    const otros = (this.datos()?.movs ?? [])
      .filter((m) => m.tipo === this.modalMov())
      .map((m) => (m.concepto || '').trim())
      .filter((c) => !!c);
    for (const c of otros) if (!lista.some((x) => x.toLowerCase() === c.toLowerCase())) lista.push(c);
    return lista.slice(0, 14);
  });

  fondoHero = computed(() => `linear-gradient(135deg, ${colorFrat(this.frat())}, #12283b)`);

  // ---- Gráficos ----
  graficoMeses = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: this.mesesCorto,
      datasets: [
        { label: 'Ingresos', backgroundColor: '#2E86C1', data: r.ingresoMes },
        { label: 'Egresos', backgroundColor: '#E67E22', data: r.egresoMes },
      ],
    };
  });
  graficoSaldo = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    return {
      labels: this.mesesCorto,
      datasets: [{ label: 'Saldo', borderColor: '#2E9E5B', backgroundColor: '#2E9E5B', tension: 0.25, data: r.saldoMes }],
    };
  });
  graficoEgresos = computed(() => {
    const r = this.resumen();
    if (!r) return null;
    const top = r.egresos.slice().sort((a, b) => b.total - a.total).slice(0, 10);
    return { labels: top.map((f) => f.concepto), datasets: [{ label: 'Egresos', backgroundColor: '#E67E22', data: top.map((f) => f.total) }] };
  });
  alturaEgresos = computed(() => Math.max(180, Math.min(this.resumen()?.egresos.length ?? 0, 10) * 34 + 40));

  opcionesMeses = { scales: { y: { beginAtZero: true } }, plugins: { legend: { position: 'bottom' } } };
  opcionesSaldo = { scales: { y: { beginAtZero: true } }, plugins: { legend: { display: false } } };
  opcionesEgresos = { indexAxis: 'y', scales: { x: { beginAtZero: true } }, plugins: { legend: { display: false } } };

  cel = (n: number) => (n ? dinero(n) : '');
  sumar = (a: number[]) => a.reduce((t, x) => t + x, 0);

  ionViewWillEnter() {
    this.cargar();
  }

  cambiarFrat(f: Fraternidad) {
    this.frat.set(f);
    this.cargar();
  }

  cambiarVista(v: any) {
    this.vista.set(v);
    this.prepararCaptura();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set('');
    try {
      const f = this.frat();
      const [iglesias, sectores, config, aportes, movs] = await Promise.all([
        this.data.iglesias(),
        this.data.sectores(),
        this.data.tesConfig(f),
        this.data.tesAportes(f),
        this.data.tesMovs(f),
      ]);
      this.datos.set({ iglesias, sectores, config, aportes, movs });
      this.prepararCaptura();
    } catch (e) {
      console.error(e);
      this.error.set('No se pudo cargar la tesorería. ¿Publicaste las reglas nuevas de Firestore (firestore.rules)?');
    }
    this.cargando.set(false);
  }

  /** Llena la captura con lo ya guardado del mes elegido. */
  prepararCaptura() {
    const mes = this.mesCaptura();
    this.captura = {};
    for (const f of this.filasVista()) this.captura[f.id] = f.meses[mes - 1] || '';
  }

  totalCaptura() {
    return Object.values(this.captura).reduce((t: number, v: any) => t + (Number(v) || 0), 0);
  }

  async guardarCaptura() {
    const tipo = this.vista() === 'om' ? 'om' : 'veinte';
    const mes = this.mesCaptura();
    const filas = this.filasVista();
    if (filas.some((f) => (Number(this.captura[f.id]) || 0) < 0)) {
      this.ui.toast('No se permiten montos negativos', 'warning');
      return;
    }
    const cambios = filas
      .filter((f) => (Number(this.captura[f.id]) || 0) !== f.meses[mes - 1])
      .map((f) => ({ iglesiaId: f.id, meses: f.meses.map((x, i) => (i === mes - 1 ? Number(this.captura[f.id]) || 0 : x)) }));
    if (cambios.length === 0) {
      this.ui.toast('No hay cambios que guardar', 'warning');
      return;
    }
    this.guardando.set(true);
    try {
      await this.data.guardarAportesMes(this.frat(), this.anio(), tipo, mes, cambios);
      await this.cargar();
      this.ui.toast(`${MESES_TXT[mes - 1]} guardado`, 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar', 'danger');
    }
    this.guardando.set(false);
  }

  async editarSaldo() {
    const r = this.resumen();
    if (!r) return;
    const v = await this.ui.entrada(`Saldo inicial ${this.anio()}`, {
      tipo: 'number',
      valor: String(r.saldoInicial),
      mensaje: `Saldo hasta el 31-12-${this.anio() - 1}. Si no lo cambias, se arrastra el saldo final del año anterior.`,
    });
    if (v === null) return;
    const n = Number(v);
    if (!Number.isFinite(n)) {
      this.ui.toast('Escribe un número válido', 'warning');
      return;
    }
    try {
      await this.data.guardarSaldoInicial(this.frat(), this.anio(), n);
      await this.cargar();
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar', 'danger');
    }
  }

  abrirMov(tipo: 'ingreso' | 'egreso') {
    this.form = {
      concepto: tipo === 'ingreso' ? 'Ofrenda voluntaria recibida' : '',
      mes: new Date().getMonth() + 1,
      monto: '',
      nota: '',
    };
    this.modalMov.set(tipo);
  }

  sugerir15() {
    const r = this.resumen();
    if (!r) return;
    const base = r.veinteMes[this.form.mes - 1] || 0;
    if (!base) {
      this.ui.toast('Ese mes aún no tiene 20% registrado', 'warning');
      return;
    }
    this.form.monto = Math.round(base * 0.15);
    if (!this.form.concepto.trim()) this.form.concepto = '15% a Fraternidad Nacional de ' + nombreFrat(this.frat());
  }

  async guardarMov() {
    const tipo = this.modalMov();
    if (!tipo) return;
    const monto = Number(this.form.monto);
    if (!this.form.concepto.trim() || !(monto > 0)) {
      this.ui.toast('Escribe el concepto y un monto mayor que cero', 'warning');
      return;
    }
    this.guardando.set(true);
    try {
      await this.data.agregarTesMov({
        fraternidad: this.frat(),
        anio: this.anio(),
        mes: Number(this.form.mes),
        tipo,
        concepto: this.form.concepto.trim(),
        monto,
        nota: (this.form.nota || '').trim(),
      });
      this.modalMov.set(null);
      await this.cargar();
      this.ui.toast(tipo === 'egreso' ? 'Egreso registrado' : 'Ingreso registrado', 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar', 'danger');
    }
    this.guardando.set(false);
  }

  async eliminarMov(m: TesMov) {
    const ok = await this.ui.confirmar('Eliminar registro', `¿Eliminar "${m.concepto}" de ${MESES_TXT[m.mes - 1]} por ${dinero(m.monto)}?`);
    if (!ok) return;
    try {
      await this.data.eliminarTesMov(m.id);
      await this.cargar();
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo eliminar', 'danger');
    }
  }

  private meta() {
    const nombre = nombreFrat(this.frat());
    return { fraternidad: nombre, archivo: `informe-financiero-${slug(nombre)}-${this.anio()}` };
  }

  async excel() {
    const r = this.resumen();
    if (!r) return;
    this.ocupado.set('excel');
    try {
      await exportarTesExcel(r, this.meta());
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el Excel', 'danger');
    }
    this.ocupado.set('');
  }

  async pdf() {
    const r = this.resumen();
    if (!r) return;
    this.ocupado.set('pdf');
    try {
      await exportarTesPdf(r, this.meta());
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el PDF', 'danger');
    }
    this.ocupado.set('');
  }
}
