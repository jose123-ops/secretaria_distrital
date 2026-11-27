import { Component, computed, inject, signal } from '@angular/core';
import { IonButton, IonContent, IonIcon, IonSelect, IonSelectOption, IonSpinner } from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { MESES_LARGO, construirInforme, exportarInformeExcel, exportarInformePdf, fmtNum } from '../../core/informe';
import { FRATERNIDADES } from '../../core/models';
import { Datos } from '../../core/stats';
import { UiService } from '../../core/ui.service';

@Component({
  selector: 'app-informe',
  standalone: true,
  imports: [IonContent, IonSelect, IonSelectOption, IonSpinner, IonButton, IonIcon, CabeceraComponent],
  template: `
    <app-cabecera titulo="Informe consolidado"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="filtros">
          <ion-select label="Año" label-placement="stacked" fill="outline" interface="popover" [value]="anio()" (ionChange)="anio.set($event.detail.value)">
            @for (a of anios; track a) {
              <ion-select-option [value]="a">{{ a }}</ion-select-option>
            }
          </ion-select>
          <ion-select label="Desde el mes" label-placement="stacked" fill="outline" interface="popover" [value]="mesIni()" (ionChange)="mesIni.set($event.detail.value)">
            @for (m of meses; track m.n) {
              <ion-select-option [value]="m.n">{{ m.texto }}</ion-select-option>
            }
          </ion-select>
          <ion-select label="Hasta el mes" label-placement="stacked" fill="outline" interface="popover" [value]="mesFin()" (ionChange)="mesFin.set($event.detail.value)">
            @for (m of meses; track m.n) {
              <ion-select-option [value]="m.n">{{ m.texto }}</ion-select-option>
            }
          </ion-select>
          @if (auth.esAdmin()) {
            <ion-select
              label="Fraternidades (columnas)"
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
          <ion-button fill="outline" [disabled]="!informe() || ocupado() !== ''" (click)="excel()">
            <ion-icon slot="start" name="download-outline"></ion-icon>
            Excel
          </ion-button>
          <ion-button fill="outline" [disabled]="!informe() || ocupado() !== ''" (click)="pdf()">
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
        @if (!periodoValido()) {
          <div class="tarjeta vacio">El mes final no puede ser anterior al mes inicial.</div>
        }
        @if (fratsSel().length === 0) {
          <div class="tarjeta vacio">Elige al menos una fraternidad.</div>
        }

        @if (informe(); as inf) {
          <div class="tarjeta">
            <div class="informe-tit">
              <h2>{{ inf.encabezado }}</h2>
              <h3>{{ inf.subtitulo }}</h3>
              <h4>{{ inf.titulo }}</h4>
            </div>
            <div class="tabla-scroll">
              <table class="informe">
                <thead>
                  <tr>
                    <th></th>
                    @for (c of inf.columnas; track c) {
                      <th>{{ c }}</th>
                    }
                  </tr>
                </thead>
                <tbody>
                  @for (f of inf.filas; track $index) {
                    <tr [class]="'e-' + f.estilo">
                      <td>{{ f.texto }}</td>
                      @for (v of f.valores; track $index) {
                        <td>{{ fmt(v) }}</td>
                      }
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        }
      </div>
    </ion-content>
  `,
})
export class InformePage {
  auth = inject(AuthService);
  private data = inject(DataService);
  private ui = inject(UiService);

  fmt = fmtNum;
  meses = MESES_LARGO.map((texto, i) => ({ n: i + 1, texto }));
  anios = Array.from({ length: 6 }, (_, i) => new Date().getFullYear() - i);

  datos = signal<Datos | null>(null);
  cargando = signal(true);
  error = signal('');
  ocupado = signal<'' | 'excel' | 'pdf'>('');

  anio = signal(new Date().getFullYear());
  mesIni = signal(1);
  mesFin = signal(new Date().getMonth() + 1);
  fratsSel = signal<string[]>(this.auth.fraternidades().map((f) => f.id as string));

  periodoValido = computed(() => this.mesFin() >= this.mesIni());

  informe = computed(() => {
    const d = this.datos();
    if (!d || !this.periodoValido()) return null;
    const orden = FRATERNIDADES.map((f) => f.id as string).filter((id) => this.fratsSel().includes(id));
    if (orden.length === 0) return null;
    return construirInforme(d, orden, this.anio(), this.mesIni(), this.mesFin());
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
    const inf = this.informe();
    if (!inf) return;
    this.ocupado.set('excel');
    try {
      await exportarInformeExcel(inf);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el Excel', 'danger');
    }
    this.ocupado.set('');
  }

  async pdf() {
    const inf = this.informe();
    if (!inf) return;
    this.ocupado.set('pdf');
    try {
      await exportarInformePdf(inf);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el PDF', 'danger');
    }
    this.ocupado.set('');
  }
}
