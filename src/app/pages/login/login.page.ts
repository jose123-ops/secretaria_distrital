import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { IonButton, IonContent, IonInput, IonSpinner } from '@ionic/angular/standalone';
import { AuthService } from '../../core/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, IonContent, IonInput, IonButton, IonSpinner],
  template: `
    <ion-content class="ion-padding fondo-login">
      <div class="login-caja">
        <h1>Sistema del Distrito</h1>
        <p>Estadísticas de iglesias por fraternidad</p>
        <form (ngSubmit)="entrar()">
          <ion-input
            label="Correo electrónico"
            label-placement="stacked"
            fill="outline"
            type="email"
            name="email"
            autocomplete="username"
            [(ngModel)]="email"
          ></ion-input>
          <ion-input
            label="Contraseña"
            label-placement="stacked"
            fill="outline"
            type="password"
            name="clave"
            autocomplete="current-password"
            [(ngModel)]="clave"
          ></ion-input>
          @if (error) {
            <p class="error">{{ error }}</p>
          }
          <ion-button type="submit" expand="block" [disabled]="cargando">
            @if (cargando) {
              <ion-spinner name="dots"></ion-spinner>
            } @else {
              Entrar
            }
          </ion-button>
        </form>
      </div>
    </ion-content>
  `,
})
export class LoginPage implements OnInit {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  clave = '';
  error = '';
  cargando = false;

  async ngOnInit() {
    await this.auth.ready;
    if (this.auth.perfil()) this.router.navigateByUrl(this.auth.inicioUrl(), { replaceUrl: true });
  }

  async entrar() {
    this.error = '';
    if (!this.email.trim() || !this.clave) {
      this.error = 'Escribe tu correo y tu contraseña.';
      return;
    }
    this.cargando = true;
    try {
      await this.auth.login(this.email, this.clave);
      this.router.navigateByUrl(this.auth.inicioUrl(), { replaceUrl: true });
    } catch (e: any) {
      if (e?.message === 'sin-perfil') {
        this.error = 'Tu usuario no tiene permisos en el sistema o está desactivado. Habla con el Secretario General.';
      } else if (e?.code === 'auth/too-many-requests') {
        this.error = 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.';
      } else {
        this.error = 'Correo o contraseña incorrectos.';
      }
    }
    this.cargando = false;
  }
}
