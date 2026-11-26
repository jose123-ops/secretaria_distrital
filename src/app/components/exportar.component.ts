import { Component, Input, inject, signal } from '@angular/core';
import { IonButton, IonIcon, IonSpinner } from '@ionic/angular/standalone';
import { Reporte, exportarExcel, exportarPdf } from '../core/reportes';
import { UiService } from '../core/ui.service';

/** Botones "Excel" y "PDF" para descargar el reporte de la pantalla. */
@Component({
  selector: 'app-exportar',
  standalone: true,
  imports: [IonButton, IonIcon, IonSpinner],
  styles: [':host{display:flex;gap:8px;align-items:flex-end;align-self:flex-end}'],
  template: `
    <ion-button size="default" fill="outline" [disabled]="!reporte || ocupado() !== ''" (click)="excel()">
      @if (ocupado() === 'excel') {
        <ion-spinner name="dots" slot="start"></ion-spinner>
      } @else {
        <ion-icon slot="start" name="download-outline"></ion-icon>
      }
      Excel
    </ion-button>
    <ion-button size="default" fill="outline" [disabled]="!reporte || ocupado() !== ''" (click)="pdf()">
      @if (ocupado() === 'pdf') {
        <ion-spinner name="dots" slot="start"></ion-spinner>
      } @else {
        <ion-icon slot="start" name="document-text-outline"></ion-icon>
      }
      PDF
    </ion-button>
  `,
})
export class ExportarComponent {
  @Input() reporte: Reporte | null = null;

  private ui = inject(UiService);
  ocupado = signal<'' | 'excel' | 'pdf'>('');

  async excel() {
    await this.ejecutar('excel', exportarExcel);
  }

  async pdf() {
    await this.ejecutar('pdf', exportarPdf);
  }

  private async ejecutar(tipo: 'excel' | 'pdf', fn: (r: Reporte) => Promise<void>) {
    if (!this.reporte) return;
    this.ocupado.set(tipo);
    try {
      await fn(this.reporte);
    } catch (e) {
      console.error(e);
      this.ui.toast('No se pudo generar el reporte', 'danger');
    }
    this.ocupado.set('');
  }
}
