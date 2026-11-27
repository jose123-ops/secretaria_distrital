import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  IonButton,
  IonButtons,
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
  IonTextarea,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { Base, Bautismo, Fraternidad, Iglesia, MOTIVOS_ENTRADA, MOTIVOS_SALIDA, Movimiento, Sector, nombreFrat } from '../../core/models';
import { UiService } from '../../core/ui.service';
import { fechaCorta, hoyISO } from '../../core/utils';
import { TablaMensualComponent } from '../../components/tabla-mensual.component';
import { calcular } from '../../core/stats';
import { ExportarComponent } from '../../components/exportar.component';
import { reporteIglesia, slug } from '../../core/reportes';

@Component({
  selector: 'app-iglesia',
  standalone: true,
  imports: [
    FormsModule,
    IonContent,
    IonButton,
    IonButtons,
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
    IonTextarea,
    IonTitle,
    IonToggle,
    IonToolbar,
    CabeceraComponent,
    TablaMensualComponent,
    ExportarComponent,
  ],
  template: `
    <app-cabecera [titulo]="iglesia()?.nombre || 'Iglesia'" [atras]="auth.esAdmin() ? '/admin/iglesias' : '/inicio'"></app-cabecera>
    <ion-content>
      <div class="pagina">
        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }
        @if (!cargando() && !iglesia()) {
          <div class="tarjeta vacio">No se encontró esta iglesia.</div>
        }

        @if (iglesia(); as ig) {
          <p style="margin:0 0 12px;color:#5b6672">{{ sector()?.nombre }} · {{ ig.nombre }}</p>

          @if (auth.fraternidades().length > 1) {
            <ion-segment [value]="frat()" (ionChange)="frat.set($event.detail.value)" [scrollable]="true" style="margin-bottom:16px">
              @for (f of auth.fraternidades(); track f.id) {
                <ion-segment-button [value]="f.id">
                  <ion-label>{{ f.nombre }} ({{ totales()[f.id] }})</ion-label>
                </ion-segment-button>
              }
            </ion-segment>
          }

          <div class="kpis">
            <div class="kpi">
              <span>Miembros de {{ nombreFrat(frat()) }}</span>
              <strong>{{ resumen().actual }}</strong>
            </div>
            <div class="kpi">
              <span>Miembros base</span>
              <strong>{{ resumen().base }}</strong>
              <span>({{ resumen().baseEsp }} con Espíritu Santo)</span>
              <ion-button size="small" fill="clear" (click)="editarBase()">
                <ion-icon slot="start" name="create-outline"></ion-icon>
                Cambiar
              </ion-button>
            </div>
            <div class="kpi">
              <span>Entradas</span>
              <strong class="pos">+{{ resumen().ent }}</strong>
            </div>
            <div class="kpi">
              <span>Salidas</span>
              <strong class="neg">−{{ resumen().sal }}</strong>
            </div>
            <div class="kpi">
              <span>Con Espíritu Santo</span>
              <strong>{{ resumen().esp }}</strong>
            </div>
            <div class="kpi">
              <span>Bautizados Espíritu Santo {{ anio() }}</span>
              <strong>{{ resumenMes()?.bautAnio }}</strong>
            </div>
          </div>

          <div class="acciones">
            <ion-button (click)="abrir('entrada')">
              <ion-icon slot="start" name="arrow-up-circle-outline"></ion-icon>
              Registrar entrada
            </ion-button>
            <ion-button color="warning" (click)="abrir('salida')">
              <ion-icon slot="start" name="arrow-down-circle-outline"></ion-icon>
              Registrar salida
            </ion-button>
            <ion-button color="tertiary" (click)="abrirBaut()">
              <ion-icon slot="start" name="add-outline"></ion-icon>
              Registrar bautizados Espíritu Santo
            </ion-button>
          </div>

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

          <div class="tarjeta">
            <h3>Registro mensual {{ anio() }} · {{ nombreFrat(frat()) }}</h3>
            <app-tabla-mensual [resumen]="resumenMes()" [anio]="anio()"></app-tabla-mensual>
          </div>

          <div class="tarjeta">
            <h3>Movimientos de {{ nombreFrat(frat()) }} en {{ anio() }}</h3>
            @if (listaAnio().length === 0) {
              <p class="vacio" style="padding:12px">No hay entradas ni salidas registradas en {{ anio() }}.</p>
            } @else {
              <ion-list lines="full">
                @for (m of listaAnio(); track m.id) {
                  <ion-item>
                    <ion-icon
                      slot="start"
                      [name]="m.tipo === 'entrada' ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'"
                      [class]="m.tipo === 'entrada' ? 'entrada-ico' : 'salida-ico'"
                    ></ion-icon>
                    <ion-label class="ion-text-wrap">
                      <h2>{{ m.tipo === 'entrada' ? '+' : '−' }}{{ m.cantidad || 1 }} {{ (m.cantidad || 1) === 1 ? 'miembro' : 'miembros' }}</h2>
                      <p>{{ m.tipo === 'entrada' ? 'Entrada' : 'Salida' }} · {{ m.motivo }} · {{ fecha(m.fecha) }}</p>
                      @if (m.conEspiritu) {
                        <p>Con Espíritu Santo: {{ m.conEspiritu }}</p>
                      }
                      @if (m.nota) {
                        <p>{{ m.nota }}</p>
                      }
                    </ion-label>
                    <ion-button slot="end" fill="clear" color="danger" (click)="eliminar(m)" aria-label="Eliminar movimiento">
                      <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                    </ion-button>
                  </ion-item>
                }
              </ion-list>
            }
          </div>

          <div class="tarjeta">
            <h3>Bautizados con el Espíritu Santo · {{ nombreFrat(frat()) }} · {{ anio() }}</h3>
            @if (listaBaut().length === 0) {
              <p class="vacio" style="padding:12px">No hay bautizados registrados en {{ anio() }}.</p>
            } @else {
              <ion-list lines="full">
                @for (b of listaBaut(); track b.id) {
                  <ion-item>
                    <ion-label class="ion-text-wrap">
                      <h2>{{ b.cantidad }} {{ b.cantidad === 1 ? 'bautizado' : 'bautizados' }}</h2>
                      <p>{{ fecha(b.fecha) }}</p>
                      @if (b.nota) {
                        <p>{{ b.nota }}</p>
                      }
                    </ion-label>
                    <ion-button slot="end" fill="clear" color="danger" (click)="eliminarBaut(b)" aria-label="Eliminar registro">
                      <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                    </ion-button>
                  </ion-item>
                }
              </ion-list>
            }
          </div>
        }
      </div>

      <ion-modal [isOpen]="modal() !== null" (didDismiss)="modal.set(null)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>{{ modal() === 'entrada' ? 'Registrar entrada' : 'Registrar salida' }}</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="modal.set(null)">Cerrar</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <p style="margin-top:0;color:#5b6672">Fraternidad: {{ nombreFrat(frat()) }}</p>
            <ion-input
              label="Cantidad de miembros"
              label-placement="stacked"
              fill="outline"
              type="number"
              min="1"
              inputmode="numeric"
              [(ngModel)]="form.cantidad"
              style="margin-bottom:14px"
            ></ion-input>
            @if (cantidadUno()) {
              <ion-item lines="none" style="margin-bottom:14px">
                <ion-toggle [checked]="form.conEspiritu === 1" (ionChange)="form.conEspiritu = $event.detail.checked ? 1 : 0">¿Tiene el Espíritu Santo?</ion-toggle>
              </ion-item>
            } @else {
              <ion-input
                [label]="etiquetaEsp()"
                label-placement="stacked"
                fill="outline"
                type="number"
                min="0"
                inputmode="numeric"
                [(ngModel)]="form.conEspiritu"
                style="margin-bottom:14px"
              ></ion-input>
            }
            <ion-input label="Fecha" label-placement="stacked" fill="outline" type="date" [(ngModel)]="form.fecha" style="margin-bottom:14px"></ion-input>
            <ion-select
              label="Motivo"
              label-placement="stacked"
              fill="outline"
              interface="popover"
              [(ngModel)]="form.motivo"
              style="margin-bottom:14px"
            >
              @for (mo of motivos(); track mo) {
                <ion-select-option [value]="mo">{{ mo }}</ion-select-option>
              }
            </ion-select>
            <ion-textarea
              label="Nota (opcional)"
              label-placement="stacked"
              fill="outline"
              [autoGrow]="true"
              [(ngModel)]="form.nota"
              style="margin-bottom:18px"
            ></ion-textarea>
            <ion-button expand="block" (click)="guardar()" [disabled]="guardando()">Guardar</ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>

      <ion-modal [isOpen]="modalBaut()" (didDismiss)="modalBaut.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>Bautizados con el Espíritu Santo</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="modalBaut.set(false)">Cerrar</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <p style="margin-top:0;color:#5b6672">Fraternidad: {{ nombreFrat(frat()) }}</p>
            <ion-input
              label="Cantidad de bautizados"
              label-placement="stacked"
              fill="outline"
              type="number"
              min="1"
              inputmode="numeric"
              [(ngModel)]="formBaut.cantidad"
              style="margin-bottom:14px"
            ></ion-input>
            <ion-input label="Fecha" label-placement="stacked" fill="outline" type="date" [(ngModel)]="formBaut.fecha" style="margin-bottom:14px"></ion-input>
            <ion-textarea
              label="Nota (opcional)"
              label-placement="stacked"
              fill="outline"
              [autoGrow]="true"
              [(ngModel)]="formBaut.nota"
              style="margin-bottom:18px"
            ></ion-textarea>
            <ion-button expand="block" (click)="guardarBaut()" [disabled]="guardando()">Guardar</ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class IglesiaPage {
  auth = inject(AuthService);
  private route = inject(ActivatedRoute);
  private data = inject(DataService);
  private ui = inject(UiService);

  nombreFrat = nombreFrat;
  fecha = fechaCorta;

  id = this.route.snapshot.paramMap.get('id') as string;
  iglesia = signal<Iglesia | null>(null);
  sector = signal<Sector | null>(null);
  bases = signal<Base[]>([]);
  movs = signal<Movimiento[]>([]);
  bauts = signal<Bautismo[]>([]);
  modalBaut = signal(false);
  formBaut: { cantidad: any; fecha: string; nota: string } = { cantidad: 1, fecha: hoyISO(), nota: '' };
  frat = signal<Fraternidad>('varones');
  cargando = signal(true);
  guardando = signal(false);
  anio = signal(new Date().getFullYear());
  anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  modal = signal<'entrada' | 'salida' | null>(null);
  form: { cantidad: any; conEspiritu: any; fecha: string; motivo: string; nota: string } = { cantidad: 1, conEspiritu: 0, fecha: hoyISO(), motivo: '', nota: '' };
  motivos = computed(() => (this.modal() === 'entrada' ? MOTIVOS_ENTRADA : MOTIVOS_SALIDA));

  cantidadUno() {
    return Math.floor(Number(this.form.cantidad)) === 1;
  }

  etiquetaEsp() {
    return this.modal() === 'entrada'
      ? '¿Cuántos de los que entran tienen el Espíritu Santo?'
      : '¿Cuántos de los que salen tienen el Espíritu Santo?';
  }

  constructor() {
    const permitidas = this.auth.fraternidades();
    const pedida = this.route.snapshot.queryParamMap.get('frat');
    const inicial = permitidas.find((f) => f.id === pedida) ?? permitidas[0];
    if (inicial) this.frat.set(inicial.id);
  }

  private calc(f: string) {
    const b0 = this.bases().find((b) => b.fraternidad === f);
    const base = Number(b0?.cantidad ?? 0);
    const baseEsp = Number(b0?.espiritu ?? 0);
    const lista = this.movs()
      .filter((m) => m.fraternidad === f)
      .sort((a, b) => b.fecha.localeCompare(a.fecha));
    const ent = lista.filter((m) => m.tipo === 'entrada').reduce((t, m) => t + (Number(m.cantidad) || 1), 0);
    const sal = lista.filter((m) => m.tipo === 'salida').reduce((t, m) => t + (Number(m.cantidad) || 1), 0);
    const espMovs = lista.reduce((t, m) => t + (m.tipo === 'entrada' ? 1 : -1) * (Number(m.conEspiritu) || 0), 0);
    const espBaut = this.bauts()
      .filter((b) => b.fraternidad === f)
      .reduce((t, b) => t + (Number(b.cantidad) || 0), 0);
    return { base, baseEsp, ent, sal, actual: base + ent - sal, esp: baseEsp + espMovs + espBaut, lista };
  }

  resumen = computed(() => this.calc(this.frat()));

  /** Registro mensual del año elegido para esta iglesia y fraternidad. */
  resumenMes = computed(() => {
    const ig = this.iglesia();
    if (!ig) return null;
    return calcular({ sectores: [], iglesias: [ig], bases: this.bases(), movs: this.movs(), bautismos: this.bauts() }, [this.frat()], this.anio());
  });

  /** Registros de bautizados con el Espíritu Santo del año y la fraternidad elegidos. */
  listaBaut = computed(() =>
    this.bauts()
      .filter((b) => b.fraternidad === this.frat() && b.anio === this.anio())
      .sort((a, b) => b.fecha.localeCompare(a.fecha))
  );

  /** Movimientos del año elegido. */
  listaAnio = computed(() => this.resumen().lista.filter((m) => m.anio === this.anio()));

  /** Reporte de esta iglesia para descargar en Excel o PDF. */
  reporte = computed(() => {
    const ig = this.iglesia();
    const rm = this.resumenMes();
    if (!ig || !rm) return null;
    const r = this.resumen();
    return reporteIglesia({
      iglesia: ig.nombre,
      sector: this.sector()?.nombre ?? '',
      fraternidad: nombreFrat(this.frat()),
      anio: this.anio(),
      resumen: rm,
      actual: r.actual,
      base: r.base,
      movs: this.listaAnio(),
      bauts: this.listaBaut(),
      archivo: `reporte-${slug(ig.nombre)}-${this.frat()}-${this.anio()}`,
    });
  });

  totales = computed(() => {
    const out: Record<string, number> = {};
    for (const f of this.auth.fraternidades()) out[f.id] = this.calc(f.id).actual;
    return out;
  });

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    try {
      const ig = await this.data.iglesia(this.id);
      this.iglesia.set(ig);
      if (ig) this.sector.set(await this.data.sector(ig.sectorId));
      this.bases.set(await this.data.basesIglesia(this.id));
      this.movs.set(await this.data.movimientos(undefined, this.id));
      this.bauts.set(await this.data.bautismos(undefined, this.id).catch(() => [] as Bautismo[]));
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo cargar la información', 'danger');
    }
    this.cargando.set(false);
  }

  async editarBase() {
    const r = this.resumen();
    const v = await this.ui.entrada('Miembros base de ' + nombreFrat(this.frat()), {
      tipo: 'number',
      valor: String(r.base),
      mensaje: 'Cantidad de miembros con la que arranca esta iglesia. Las entradas se suman y las salidas se restan a este número.',
    });
    if (v === null) return;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) {
      this.ui.toast('Escribe un número válido', 'warning');
      return;
    }
    const ve = await this.ui.entrada('Con el Espíritu Santo', {
      tipo: 'number',
      valor: String(r.baseEsp),
      mensaje: `De esos ${Math.round(n)} miembros base, ¿cuántos tienen el Espíritu Santo?`,
    });
    if (ve === null) return;
    const e = Number(ve);
    if (!Number.isFinite(e) || e < 0 || e > n) {
      this.ui.toast('Los que tienen el Espíritu Santo deben estar entre 0 y ' + Math.round(n), 'warning');
      return;
    }
    try {
      await this.data.guardarBase(this.id, this.frat(), Math.round(n), Math.round(e));
      await this.cargar();
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar', 'danger');
    }
  }

  abrir(tipo: 'entrada' | 'salida') {
    this.form = { cantidad: 1, conEspiritu: 0, fecha: hoyISO(), motivo: '', nota: '' };
    this.modal.set(tipo);
  }

  async guardar() {
    const tipo = this.modal();
    if (!tipo) return;
    const cant = Math.floor(Number(this.form.cantidad));
    if (!(cant >= 1) || !this.form.fecha || !this.form.motivo) {
      this.ui.toast('Escribe la cantidad (1 o más), la fecha y el motivo', 'warning');
      return;
    }
    const esp = Math.floor(Number(this.form.conEspiritu) || 0);
    if (esp < 0 || esp > cant) {
      this.ui.toast(`Los que tienen el Espíritu Santo deben ser entre 0 y ${cant}`, 'warning');
      return;
    }
    this.guardando.set(true);
    try {
      await this.data.agregarMovimiento({
        iglesiaId: this.id,
        fraternidad: this.frat(),
        tipo,
        cantidad: cant,
        conEspiritu: esp,
        motivo: this.form.motivo,
        fecha: this.form.fecha,
        nota: (this.form.nota || '').trim(),
      });
      this.modal.set(null);
      await this.cargar();
      this.ui.toast(tipo === 'entrada' ? 'Entrada registrada' : 'Salida registrada', 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar el movimiento', 'danger');
    }
    this.guardando.set(false);
  }

  abrirBaut() {
    this.formBaut = { cantidad: 1, fecha: hoyISO(), nota: '' };
    this.modalBaut.set(true);
  }

  async guardarBaut() {
    const cant = Math.floor(Number(this.formBaut.cantidad));
    if (!(cant >= 1) || !this.formBaut.fecha) {
      this.ui.toast('Escribe la cantidad (1 o más) y la fecha', 'warning');
      return;
    }
    this.guardando.set(true);
    try {
      await this.data.agregarBautismo({
        iglesiaId: this.id,
        fraternidad: this.frat(),
        cantidad: cant,
        fecha: this.formBaut.fecha,
        nota: (this.formBaut.nota || '').trim(),
      });
      this.modalBaut.set(false);
      await this.cargar();
      this.ui.toast('Registro guardado', 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo guardar. ¿Publicaste las reglas nuevas de Firestore?', 'danger');
    }
    this.guardando.set(false);
  }

  async eliminarBaut(b: Bautismo) {
    const ok = await this.ui.confirmar('Eliminar registro', `¿Eliminar el registro de ${b.cantidad} bautizado(s) del ${fechaCorta(b.fecha)}?`);
    if (!ok) return;
    try {
      await this.data.eliminarBautismo(b.id);
      await this.cargar();
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo eliminar', 'danger');
    }
  }

  async eliminar(m: Movimiento) {
    const ok = await this.ui.confirmar('Eliminar movimiento', `¿Eliminar ${m.tipo === 'entrada' ? 'la entrada' : 'la salida'} de ${m.cantidad || 1} miembro(s) del ${fechaCorta(m.fecha)}?`);
    if (!ok) return;
    try {
      await this.data.eliminarMovimiento(m.id);
      await this.cargar();
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo eliminar', 'danger');
    }
  }
}
