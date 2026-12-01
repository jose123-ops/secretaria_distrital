import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  IonBadge,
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
  IonSelect,
  IonSelectOption,
  IonSpinner,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { CabeceraComponent } from '../../components/cabecera.component';
import { AuthService } from '../../core/auth.service';
import { DataService } from '../../core/data.service';
import { FRATERNIDADES, Fraternidad, Perfil, ROLES_TEXTO, Rol, nombreFrat } from '../../core/models';
import { UiService } from '../../core/ui.service';

@Component({
  selector: 'app-admin-usuarios',
  standalone: true,
  imports: [
    FormsModule,
    IonContent,
    IonBadge,
    IonButton,
    IonButtons,
    IonHeader,
    IonIcon,
    IonInput,
    IonItem,
    IonLabel,
    IonList,
    IonModal,
    IonSelect,
    IonSelectOption,
    IonSpinner,
    IonTitle,
    IonToggle,
    IonToolbar,
    CabeceraComponent,
  ],
  template: `
    <app-cabecera titulo="Usuarios"></app-cabecera>
    <ion-content>
      <div class="pagina">
        <div class="acciones">
          <ion-button (click)="nuevo()">
            <ion-icon slot="start" name="add-outline"></ion-icon>
            Nuevo usuario
          </ion-button>
        </div>

        @if (cargando()) {
          <div class="vacio"><ion-spinner></ion-spinner></div>
        }

        <div class="tarjeta">
          <h3>Usuarios con acceso al sistema</h3>
          <ion-list lines="full">
            @for (u of usuarios(); track u.uid) {
              <ion-item>
                <ion-label class="ion-text-wrap">
                  <h2>{{ u.nombre }} @if (u.activo === false) { <small>(desactivado)</small> }</h2>
                  <p>{{ u.email }}</p>
                  <p>{{ textoRol(u) }}</p>
                </ion-label>
                <div slot="end" class="fila-acciones">
                  <ion-button size="small" fill="clear" (click)="editar(u)" aria-label="Editar usuario">
                    <ion-icon slot="icon-only" name="create-outline"></ion-icon>
                  </ion-button>
                  <ion-button size="small" fill="clear" (click)="restablecer(u)" aria-label="Enviar correo para restablecer contraseña">
                    <ion-icon slot="icon-only" name="key-outline"></ion-icon>
                  </ion-button>
                </div>
              </ion-item>
            }
          </ion-list>
        </div>
      </div>

      <ion-modal [isOpen]="abierto()" (didDismiss)="abierto.set(false)">
        <ng-template>
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>{{ form.uid ? 'Editar usuario' : 'Nuevo usuario' }}</ion-title>
              <ion-buttons slot="end">
                <ion-button (click)="abierto.set(false)">Cerrar</ion-button>
              </ion-buttons>
            </ion-toolbar>
          </ion-header>
          <ion-content class="ion-padding">
            <ion-input label="Nombre completo" label-placement="stacked" fill="outline" [(ngModel)]="form.nombre" style="margin-bottom:14px"></ion-input>

            @if (!form.uid) {
              <ion-input
                label="Correo electrónico"
                label-placement="stacked"
                fill="outline"
                type="email"
                [(ngModel)]="form.email"
                style="margin-bottom:14px"
              ></ion-input>
              <ion-input
                label="Contraseña (mínimo 6 caracteres)"
                label-placement="stacked"
                fill="outline"
                type="text"
                [(ngModel)]="form.clave"
                style="margin-bottom:14px"
              ></ion-input>
            } @else {
              <p style="margin-top:0;color:#5b6672">{{ form.email }}</p>
            }

            <ion-select label="Rol" label-placement="stacked" fill="outline" interface="popover" [(ngModel)]="form.rol" style="margin-bottom:14px">
              <ion-select-option value="secretario">Secretario de fraternidad</ion-select-option>
              <ion-select-option value="tesorero">Tesorero de fraternidad</ion-select-option>
              <ion-select-option value="tesorero_general">Tesorero General del Distrito</ion-select-option>
              <ion-select-option value="admin">Secretario General del Distrito</ion-select-option>
            </ion-select>

            @if (form.rol === 'secretario' || form.rol === 'tesorero') {
              <ion-select
                label="Fraternidad"
                label-placement="stacked"
                fill="outline"
                interface="popover"
                [(ngModel)]="form.fraternidad"
                style="margin-bottom:14px"
              >
                @for (f of fraternidades; track f.id) {
                  <ion-select-option [value]="f.id">{{ f.nombre }}</ion-select-option>
                }
              </ion-select>
            }

            @if (form.uid && form.uid !== auth.perfil()?.uid) {
              <ion-item lines="none">
                <ion-toggle [(ngModel)]="form.activo">Usuario activo</ion-toggle>
              </ion-item>
            }

            <ion-button expand="block" style="margin-top:18px" (click)="guardar()" [disabled]="guardando()">Guardar</ion-button>
          </ion-content>
        </ng-template>
      </ion-modal>
    </ion-content>
  `,
})
export class AdminUsuariosPage {
  auth = inject(AuthService);
  private data = inject(DataService);
  private ui = inject(UiService);

  fraternidades = FRATERNIDADES;
  usuarios = signal<Perfil[]>([]);
  cargando = signal(true);
  abierto = signal(false);
  guardando = signal(false);

  form: { uid: string; nombre: string; email: string; clave: string; rol: Rol; fraternidad: Fraternidad | null; activo: boolean } =
    { uid: '', nombre: '', email: '', clave: '', rol: 'secretario', fraternidad: null, activo: true };

  textoRol(u: Perfil) {
    if (u.rol === 'secretario') return 'Secretario de ' + this.nombre(u.fraternidad);
    if (u.rol === 'tesorero') return 'Tesorero de ' + this.nombre(u.fraternidad);
    return ROLES_TEXTO[u.rol] ?? u.rol;
  }

  nombre(id: string | null) {
    return id ? nombreFrat(id) : '—';
  }

  ionViewWillEnter() {
    this.cargar();
  }

  async cargar() {
    try {
      this.usuarios.set(await this.data.usuarios());
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudieron cargar los usuarios', 'danger');
    }
    this.cargando.set(false);
  }

  nuevo() {
    this.form = { uid: '', nombre: '', email: '', clave: '', rol: 'secretario', fraternidad: null, activo: true };
    this.abierto.set(true);
  }

  editar(u: Perfil) {
    this.form = { uid: u.uid, nombre: u.nombre, email: u.email, clave: '', rol: u.rol, fraternidad: u.fraternidad, activo: u.activo !== false };
    this.abierto.set(true);
  }

  async guardar() {
    const f = this.form;
    if (!f.nombre.trim()) return this.ui.toast('Escribe el nombre', 'warning');
    if ((f.rol === 'secretario' || f.rol === 'tesorero') && !f.fraternidad) return this.ui.toast('Elige la fraternidad', 'warning');
    if (!f.uid && (!f.email.trim() || f.clave.length < 6)) {
      return this.ui.toast('Escribe un correo y una contraseña de al menos 6 caracteres', 'warning');
    }

    this.guardando.set(true);
    try {
      if (!f.uid) {
        await this.data.crearUsuario({ nombre: f.nombre.trim(), email: f.email, clave: f.clave, rol: f.rol, fraternidad: f.fraternidad });
      } else {
        await this.data.actualizarUsuario(f.uid, {
          nombre: f.nombre.trim(),
          rol: f.rol,
          fraternidad: f.rol === 'admin' || f.rol === 'tesorero_general' ? null : f.fraternidad,
          activo: f.activo,
        });
      }
      this.abierto.set(false);
      await this.cargar();
      this.ui.toast('Usuario guardado', 'success');
    } catch (e: any) {
      console.error(e);
      if (e?.code === 'auth/email-already-in-use') this.ui.toast('Ese correo ya tiene una cuenta', 'danger');
      else if (e?.code === 'auth/invalid-email') this.ui.toast('El correo no es válido', 'danger');
      else if (e?.code === 'auth/weak-password') this.ui.toast('La contraseña es muy débil', 'danger');
      else this.ui.toast('No se pudo guardar el usuario', 'danger');
    }
    this.guardando.set(false);
  }

  async restablecer(u: Perfil) {
    const ok = await this.ui.confirmar('Restablecer contraseña', `Se enviará un correo a ${u.email} para que cree una nueva contraseña.`, 'Enviar');
    if (!ok) return;
    try {
      await this.data.enviarRestablecerClave(u.email);
      this.ui.toast('Correo enviado', 'success');
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo enviar el correo', 'danger');
    }
  }
}
