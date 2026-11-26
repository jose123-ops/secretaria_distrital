import { Injectable, inject } from '@angular/core';
import { AlertController, ToastController } from '@ionic/angular/standalone';

export interface OpcionElegir {
  value: string;
  label: string;
}

/** Pequeños diálogos reutilizables (avisos, confirmar, pedir un dato, elegir una opción). */
@Injectable({ providedIn: 'root' })
export class UiService {
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  async toast(mensaje: string, color: 'success' | 'danger' | 'warning' | 'dark' = 'dark') {
    const t = await this.toastCtrl.create({ message: mensaje, duration: 2600, color, position: 'bottom' });
    await t.present();
  }

  confirmar(header: string, message: string, textoOk = 'Eliminar'): Promise<boolean> {
    return new Promise(async (resolve) => {
      const a = await this.alertCtrl.create({
        header,
        message,
        buttons: [
          { text: 'Cancelar', role: 'cancel', handler: () => resolve(false) },
          { text: textoOk, cssClass: 'alerta-peligro', handler: () => resolve(true) },
        ],
      });
      a.onDidDismiss().then(() => resolve(false));
      await a.present();
    });
  }

  /** Pide un texto o un número. Devuelve null si cancela. */
  entrada(
    header: string,
    opts: { valor?: string; placeholder?: string; tipo?: 'text' | 'number'; mensaje?: string } = {}
  ): Promise<string | null> {
    return new Promise(async (resolve) => {
      const a = await this.alertCtrl.create({
        header,
        message: opts.mensaje,
        inputs: [{ name: 'v', type: opts.tipo ?? 'text', value: opts.valor ?? '', placeholder: opts.placeholder ?? '' }],
        buttons: [
          { text: 'Cancelar', role: 'cancel', handler: () => resolve(null) },
          {
            text: 'Guardar',
            handler: (d: any) => {
              const v = String(d?.v ?? '').trim();
              if (!v) return false;
              resolve(v);
              return true;
            },
          },
        ],
      });
      a.onDidDismiss().then(() => resolve(null));
      await a.present();
    });
  }

  /** Elegir una opción de una lista. Devuelve null si cancela. */
  elegir(header: string, opciones: OpcionElegir[], valorActual?: string): Promise<string | null> {
    return new Promise(async (resolve) => {
      const a = await this.alertCtrl.create({
        header,
        inputs: opciones.map((o) => ({ type: 'radio' as const, label: o.label, value: o.value, checked: o.value === valorActual })),
        buttons: [
          { text: 'Cancelar', role: 'cancel', handler: () => resolve(null) },
          { text: 'Aceptar', handler: (v: any) => resolve(v ?? null) },
        ],
      });
      a.onDidDismiss().then(() => resolve(null));
      await a.present();
    });
  }
}
