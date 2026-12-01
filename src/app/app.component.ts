import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import {
  IonApp,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonMenu,
  IonMenuToggle,
  IonRouterOutlet,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import { addIcons } from 'ionicons';
import {
  addOutline,
  cashOutline,
  arrowDownCircleOutline,
  arrowUpCircleOutline,
  businessOutline,
  chevronForwardOutline,
  createOutline,
  documentTextOutline,
  downloadOutline,
  flameOutline,
  happyOutline,
  keyOutline,
  logOutOutline,
  manOutline,
  peopleOutline,
  ribbonOutline,
  rocketOutline,
  statsChartOutline,
  swapHorizontalOutline,
  trashOutline,
  womanOutline,
} from 'ionicons/icons';
import { AuthService } from './core/auth.service';
import { nombreFrat } from './core/models';
import { navItems } from './core/nav';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    IonApp,
    IonRouterOutlet,
    IonMenu,
    IonMenuToggle,
    IonHeader,
    IonToolbar,
    IonTitle,
    IonContent,
    IonList,
    IonItem,
    IonIcon,
    IonLabel,
    RouterLink,
    RouterLinkActive,
  ],
  template: `
    <ion-app>
      @if (auth.perfil(); as p) {
        <!-- Menú lateral: solo existe en vista móvil (se oculta desde 992px) -->
        <ion-menu contentId="contenido" class="ion-hide-lg-up">
          <ion-header>
            <ion-toolbar color="primary">
              <ion-title>Distrito</ion-title>
            </ion-toolbar>
          </ion-header>
          <ion-content>
            <div class="menu-usuario">
              <strong>{{ p.nombre }}</strong>
              <small>{{ rolTexto() }}</small>
            </div>
            <ion-list lines="none">
              @for (n of items(); track n.url) {
                <ion-menu-toggle [autoHide]="false">
                  <ion-item button detail="false" [routerLink]="n.url" routerLinkActive="activo">
                    <ion-icon slot="start" [name]="n.icono"></ion-icon>
                    <ion-label>{{ n.texto }}</ion-label>
                  </ion-item>
                </ion-menu-toggle>
              }
              <ion-menu-toggle [autoHide]="false">
                <ion-item button detail="false" (click)="salir()">
                  <ion-icon slot="start" name="log-out-outline"></ion-icon>
                  <ion-label>Cerrar sesión</ion-label>
                </ion-item>
              </ion-menu-toggle>
            </ion-list>
          </ion-content>
        </ion-menu>
      }
      <ion-router-outlet id="contenido"></ion-router-outlet>
    </ion-app>
  `,
})
export class AppComponent {
  auth = inject(AuthService);
  private router = inject(Router);

  items = computed(() => navItems(this.auth.perfil()));
  rolTexto = computed(() => {
    const p = this.auth.perfil();
    if (!p) return '';
    return p.rol === 'admin' ? 'Secretario General del Distrito' : 'Secretario de ' + nombreFrat(p.fraternidad || '');
  });

  constructor() {
    addIcons({
      addOutline,
      cashOutline,
      arrowDownCircleOutline,
      arrowUpCircleOutline,
      businessOutline,
      chevronForwardOutline,
      createOutline,
      documentTextOutline,
      downloadOutline,
      flameOutline,
      happyOutline,
      keyOutline,
      logOutOutline,
      manOutline,
      peopleOutline,
      ribbonOutline,
      rocketOutline,
      statsChartOutline,
      swapHorizontalOutline,
      trashOutline,
      womanOutline,
    });
  }

  async salir() {
    await this.auth.logout();
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
