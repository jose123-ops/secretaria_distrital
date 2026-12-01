import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, IonSelect, IonSelectOption, IonSpinner } from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { AuthService } from '../../core/auth.service';
import { construirComparativo, exportarComparativoExcel, exportarComparativoPdf, fmtVar } from '../../core/comparativo';
import { DataService } from '../../core/data.service';
import { MESES_LARGO } from '../../core/informe';
import { Datos } from '../../core/stats';
import { UiService } from '../../core/ui.service';

@Component({
  selector: 'app-comparativo',
  standalone: true,
  imports: [IonContent, IonSelect, IonSelectOption, IonSpinner, IonButton, IonIcon, CabeceraComponent],
  template: `
    <app-cabecera titulo="Comparativo"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="filtros">
          <ion-select label="Año (primer mes)" label-placement="stacked" fill="outline" interface="popover" [value]="anioA()" (ionChange)="anioA.set($event.detail.value)">
            @for (a of anios; track a) {
              <ion-select-option [value]="a">{{ a }}</ion-select-option>
            }
          </ion-select>
          <ion-select label="Primer mes" label-placement="stacked" fill="outline" interface="popover" [value]="mesA()" (ionChange)="mesA.set($event.detail.value)">
            @for (m of meses; track m.n) {
              <ion-select-option [value]="m.n">{{ m.texto }}</ion-select-option>
            }
          </ion-select>
          <ion-select label="Año (segundo mes)" label-placement="stacked" fill="outline" interface="popover" [value]="anioB()" (ionChange)="anioB.set($event.detail.value)">
            @for (a of anios; track a) {
              <ion-select-option [value]="a">{{ a }}</ion-select-option>
            }
          </ion-select>
          <ion-select label="Segundo mes" label-placement="stacked" fill="outline" interface="popover" [value]="mesB()" (ionChange)="mesB.set($event.detail.value)">
            @for (m of meses; track m.n) {
              <ion-select-option [value]="m.n">{{ m.texto }}</ion-select-option>
            }
          </ion-select>
          @if (auth.esAdmin()) {
            <ion-select
              label="Fraternidades"
              label-placement="stacked"
              fill="outline"
              interface="popover"
              [multiple]="true"
              [value]="fratsSel()"
              (ionChange)="fratsSel.set($event.detail.value)"
            >
              @for (f of auth.fraternidades(); track f.id) {
                <ion-select-option [value]="f.id">{{ f.nombre }}</ion-select-option>
              }
            </ion-select>
          }
        </div>

        <div class="acciones">
          <ion-button fill="outline" [disabled]="!comparativo() || ocupado() !== ''" (click)="excel()">
            <ion-icon slot="start" name="download-outline"></ion-icon>
            Excel
          </ion-button>
          <ion-button fill="outline" [disabled]="!comparativo() || ocupado() !== ''" (click)="pdf()">
            <ion-icon slot="start" name="document-text-outline"></ion-icon>
            PDF
          </ion-button>
        </div>

        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }
        @if (error()) {
          <div class="tarjeta vacio">{{ error() }}</div>
        }
        @if (fratsSel().length === 0) {
          <div class="tarjeta vacio">Elige al menos una fraternidad.</div>
        }

        @if (comparativo(); as c) {
          <div class="tarjeta">
            <div class="informe-tit">
              <h3>{{ c.encabezado }}</h3>
              <h4>{{ c.titulo }}</h4>
            </div>
            @if (c.filas.length === 0) {
              <p class="vacio">Aún no hay iglesias registradas.</p>
            } @else {
              <div class="tabla-scroll">
                <table class="comparativo">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Congregación</th>
                      <th>{{ c.colA }}</th>
                      <th>{{ c.colB }}</th>
                      <th>Variación</th>
                    </tr>
                  </thead>
                  <tbody>
                    @for (f of c.filas; track f.n) {
                      <tr>
                        <td>{{ f.n }}</td>
                        <td>{{ f.nombre }}</td>
                        <td>{{ f.a }}</td>
                        <td>{{ f.b }}</td>
                        <td [class.rojo]="f.var < 0">{{ fv(f.var) }}</td>
                      </tr>
                    }
                    <tr class="total">
                      <td></td>
                      <td>Total</td>
                      <td>{{ c.totalA }}</td>
                      <td>{{ c.totalB }}</td>
                      <td [class.rojo]="c.totalVar < 0">{{ fv(c.totalVar) }}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            }
          </div>
        }
      </div>
    </ion-content>
  `,
})
export class ComparativoPage {
  auth = inject(AuthService);
  private data = inject(DataService);
  private ui = inject(UiService);

  fv = fmtVar;
  meses = MESES_LARGO.map((texto, i) => ({ n: i + 1, texto }));
  anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  datos = signal<Datos | null>(null);
  cargando = signal(true);
  error = signal('');
  ocupado = signal<'' | 'excel' | 'pdf'>('');

  anioA = signal(new Date().getFullYear());
  mesA = signal(Math.max(1, new Date().getMonth() - 1));
  anioB = signal(new Date().getFullYear());
  mesB = signal(new Date().getMonth() + 1);
  fratsSel = signal<string[]>(this.auth.fraternidades().map((f) => f.id as string));

  comparativo = computed(() => {
    const d = this.datos();
    const fr = this.fratsSel();
    if (!d || fr.length === 0) return null;
    return construirComparativo(d, fr, this.anioA(), this.mesA(), this.anioB(), this.mesB());
  });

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
      this.error.set('No se pudieron cargar los datos.');
    }
    this.cargando.set(false);
  }

  async excel() {
    const c = this.comparativo();
    if (!c) return;
    this.ocupado.set('excel');
    try {
      await exportarComparativoExcel(c);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el Excel', 'danger');
    }
    this.ocupado.set('');
  }

  async pdf() {
    const c = this.comparativo();
    if (!c) return;
    this.ocupado.set('pdf');
    try {
      await exportarComparativoPdf(c);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el PDF', 'danger');
    }
    this.ocupado.set('');
  }
}
