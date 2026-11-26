import { Component, Input, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonHeader,
  IonIcon,
  IonMenuButton,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { AuthService } from '../core/auth.service';
import { navItems } from '../core/nav';

/**
 * Encabezado de todas las pantallas.
 *  - Móvil: botón de menú lateral (hamburguesa).
 *  - Escritorio: barra de navegación horizontal (sin menú lateral).
 */
@Component({
  selector: 'app-cabecera',
  standalone: true,
  imports: [IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonMenuButton, IonBackButton, RouterLink, RouterLinkActive],
  template: `
    <ion-header>
      <ion-toolbar color="primary">
        <ion-buttons slot="start">
          @if (atras) {
            <ion-back-button [defaultHref]="atras" text=""></ion-back-button>
          }
          <ion-menu-button class="ion-hide-lg-up"></ion-menu-button>
        </ion-buttons>
        <ion-title>{{ titulo }}</ion-title>
        <ion-buttons slot="end">
          <span class="usuario-nombre ion-hide-md-down">{{ auth.perfil()?.nombre }}</span>
          <ion-button (click)="salir()" aria-label="Cerrar sesión">
            <ion-icon slot="icon-only" name="log-out-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
      <ion-toolbar class="nav-escritorio ion-hide-lg-down">
        <div class="nav-scroll">
          @for (n of items(); track n.url) {
            <ion-button fill="clear" size="small" [routerLink]="n.url" routerLinkActive="activo">
              <ion-icon slot="start" [name]="n.icono"></ion-icon>
              {{ n.texto }}
            </ion-button>
          }
        </div>
      </ion-toolbar>
    </ion-header>
  `,
})
export class CabeceraComponent {
  @Input() titulo = '';
  /** Ruta a la que vuelve el botón "atrás" (solo en pantallas de detalle). */
  @Input() atras = '';

  auth = inject(AuthService);
  private router = inject(Router);
  items = computed(() => navItems(this.auth.perfil()));

  async salir() {
    await this.auth.logout();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
