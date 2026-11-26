import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { IonButton, IonContent, IonIcon, IonItem, IonLabel, IonList, IonSpinner } from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { DataService } from '../../core/data.service';
import { Iglesia, Sector } from '../../core/models';
import { UiService } from '../../core/ui.service';

@Component({
  selector: 'app-admin-iglesias',
  standalone: true,
  imports: [IonContent, IonButton, IonIcon, IonItem, IonLabel, IonList, IonSpinner, RouterLink, CabeceraComponent],
  template: `
    <app-cabecera titulo="Sectores e iglesias"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="acciones">
          <ion-button (click)="nuevoSector()">
            <ion-icon slot="start" name="add-outline"></ion-icon>
            Nuevo sector
          </ion-button>
          @if (!cargando() && sectores().length === 0) {
            <ion-button fill="outline" (click)="crearSeis()">Crear los 6 sectores</ion-button>
          }
        </div>

        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }

        @if (!cargando() && sectores().length === 0) {
          <div class="tarjeta vacio">
            Todavía no hay sectores. Puedes crear los 6 sectores de una vez y luego cambiarles el nombre.
          </div>
        }

        @for (g of porSector(); track g.sector.id) {
          <div class="tarjeta">
            <div class="sector-cab">
              <h3>{{ g.sector.nombre }} <small>({{ g.iglesias.length }} iglesias)</small></h3>
              <div class="fila-acciones">
                <ion-button size="small" (click)="nuevaIglesia(g.sector)">
                  <ion-icon slot="start" name="add-outline"></ion-icon>
                  Iglesia
                </ion-button>
                <ion-button size="small" fill="clear" (click)="renombrarSector(g.sector)" aria-label="Cambiar nombre del sector">
                  <ion-icon slot="icon-only" name="create-outline"></ion-icon>
                </ion-button>
                <ion-button size="small" fill="clear" color="danger" (click)="eliminarSector(g)" aria-label="Eliminar sector">
                  <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                </ion-button>
              </div>
            </div>

            @if (g.iglesias.length === 0) {
              <p class="vacio" style="padding:12px">Sin iglesias en este sector.</p>
            } @else {
              <ion-list lines="full">
                @for (i of g.iglesias; track i.id) {
                  <ion-item>
                    <ion-label>
                      <h2>{{ i.nombre }}</h2>
                    </ion-label>
                    <div slot="end" class="fila-acciones">
                      <ion-button size="small" fill="outline" [routerLink]="['/iglesia', i.id]">Abrir</ion-button>
                      <ion-button size="small" fill="clear" (click)="renombrarIglesia(i)" aria-label="Cambiar nombre">
                        <ion-icon slot="icon-only" name="create-outline"></ion-icon>
                      </ion-button>
                      <ion-button size="small" fill="clear" (click)="moverIglesia(i)" aria-label="Mover a otro sector">
                        <ion-icon slot="icon-only" name="swap-horizontal-outline"></ion-icon>
                      </ion-button>
                      <ion-button size="small" fill="clear" color="danger" (click)="eliminarIglesia(i)" aria-label="Eliminar iglesia">
                        <ion-icon slot="icon-only" name="trash-outline"></ion-icon>
                      </ion-button>
                    </div>
                  </ion-item>
                }
              </ion-list>
            }
          </div>
        }
      </div>
    </ion-content>
  `,
})
export class AdminIglesiasPage {
  private data = inject(DataService);
  private ui = inject(UiService);

  sectores = signal<Sector[]>([]);
  iglesias = signal<Iglesia[]>([]);
  cargando = signal(true);

  porSector = computed(() =>
    this.sectores().map((s) => ({ sector: s, iglesias: this.iglesias().filter((i) => i.sectorId === s.id) }))
  );

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    try {
      const [s, i] = await Promise.all([this.data.sectores(), this.data.iglesias()]);
      this.sectores.set(s);
      this.iglesias.set(i);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo cargar la información', 'danger');
    }
    this.cargando.set(false);
  }

  private async ejecutar(fn: () => Promise<void>, ok = 'Guardado') {
    try {
      await fn();
      await this.cargar();
      this.ui.toast(ok, 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo completar la acción', 'danger');
    }
  }

  // ---- Sectores ----
  async nuevoSector() {
    const nombre = await this.ui.entrada('Nuevo sector', { placeholder: 'Ej. Sector 1' });
    if (!nombre) return;
    const orden = Math.max(0, ...this.sectores().map((s) => s.orden)) + 1;
    await this.ejecutar(() => this.data.crearSector(nombre, orden), 'Sector creado');
  }

  async crearSeis() {
    await this.ejecutar(async () => {
      for (let n = 1; n <= 6; n++) await this.data.crearSector('Sector ' + n, n);
    }, 'Sectores creados');
  }

  async renombrarSector(s: Sector) {
    const nombre = await this.ui.entrada('Nombre del sector', { valor: s.nombre });
    if (!nombre) return;
    await this.ejecutar(() => this.data.renombrarSector(s.id, nombre));
  }

  async eliminarSector(g: { sector: Sector; iglesias: Iglesia[] }) {
    if (g.iglesias.length > 0) {
      this.ui.toast('Primero elimina o mueve las iglesias de este sector', 'warning');
      return;
    }
    const ok = await this.ui.confirmar('Eliminar sector', `¿Eliminar "${g.sector.nombre}"?`);
    if (!ok) return;
    await this.ejecutar(() => this.data.eliminarSector(g.sector.id), 'Sector eliminado');
  }

  // ---- Iglesias ----
  async nuevaIglesia(s: Sector) {
    const nombre = await this.ui.entrada('Nueva iglesia en ' + s.nombre, { placeholder: 'Nombre de la iglesia' });
    if (!nombre) return;
    await this.ejecutar(() => this.data.crearIglesia(nombre, s.id), 'Iglesia creada');
  }

  async renombrarIglesia(i: Iglesia) {
    const nombre = await this.ui.entrada('Nombre de la iglesia', { valor: i.nombre });
    if (!nombre) return;
    await this.ejecutar(() => this.data.actualizarIglesia(i.id, { nombre }));
  }

  async moverIglesia(i: Iglesia) {
    const destino = await this.ui.elegir(
      'Mover "' + i.nombre + '" a:',
      this.sectores().map((s) => ({ value: s.id, label: s.nombre })),
      i.sectorId
    );
    if (!destino || destino === i.sectorId) return;
    await this.ejecutar(() => this.data.actualizarIglesia(i.id, { sectorId: destino }), 'Iglesia movida');
  }

  async eliminarIglesia(i: Iglesia) {
    const ok = await this.ui.confirmar(
      'Eliminar iglesia',
      `¿Eliminar "${i.nombre}"? También se borrarán todas sus entradas, salidas y miembros base. Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    await this.ejecutar(() => this.data.eliminarIglesia(i.id), 'Iglesia eliminada');
  }
}
