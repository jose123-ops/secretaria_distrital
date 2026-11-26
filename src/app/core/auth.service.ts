import { Injectable, computed, signal } from '@angular/core';
import { User, onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase';
import { FRATERNIDADES, InfoFrat, Perfil } from './models';

@Injectable({ providedIn: 'root' })
export class AuthService {
  perfil = signal<Perfil | null>(null);

  esAdmin = computed(() => this.perfil()?.rol === 'admin');

  /** Fraternidades a las que el usuario tiene acceso (admin: todas, secretario: solo la suya). */
  fraternidades = computed<InfoFrat[]>(() => {
    const p = this.perfil();
    if (!p) return [];
    return p.rol === 'admin' ? FRATERNIDADES : FRATERNIDADES.filter((f) => f.id === p.fraternidad);
  });

  private resolverListo!: () => void;
  /** Se resuelve cuando Firebase ya dijo si hay sesión o no. */
  ready = new Promise<void>((r) => (this.resolverListo = r));

  constructor() {
    onAuthStateChanged(auth, async (u) => {
      await this.cargarPerfil(u);
      this.resolverListo();
    });
  }

  private async cargarPerfil(u: User | null) {
    if (!u) {
      this.perfil.set(null);
      return;
    }
    try {
      const snap = await getDoc(doc(db, 'users', u.uid));
      const d: any = snap.exists() ? snap.data() : null;
      if (d && d.activo !== false) {
        this.perfil.set({ ...d, uid: u.uid, email: d.email || u.email || '' } as Perfil);
      } else {
        this.perfil.set(null);
      }
    } catch (e) {
      console.error(e);
      this.perfil.set(null);
    }
  }

  async login(email: string, clave: string) {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), clave);
    await this.cargarPerfil(cred.user);
    if (!this.perfil()) {
      await signOut(auth);
      throw new Error('sin-perfil');
    }
  }

  async logout() {
    await signOut(auth);
    this.perfil.set(null);
  }
}
