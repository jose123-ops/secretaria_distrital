import { Injectable, inject } from '@angular/core';
import { deleteApp, initializeApp } from 'firebase/app';
import { createUserWithEmailAndPassword, getAuth, sendPasswordResetEmail, signOut } from 'firebase/auth';
import {
  QueryConstraint,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';
import { auth, db } from './firebase';
import { Base, Bautismo, Fraternidad, Iglesia, Movimiento, Perfil, Rol, Sector } from './models';
import { TesAporte, TesConfig, TesMov } from './tesoreria';
import { Datos } from './stats';

@Injectable({ providedIn: 'root' })
export class DataService {
  private authSvc = inject(AuthService);

  /**
   * Un secretario de fraternidad SIEMPRE consulta con su fraternidad
   * (las reglas de Firestore lo exigen). El admin puede filtrar o ver todo.
   */
  private filtro(frat?: string): QueryConstraint[] {
    const p = this.authSvc.perfil();
    if (p?.rol === 'secretario' || p?.rol === 'tesorero') return [where('fraternidad', '==', p.fraternidad)];
    if (frat && frat !== 'todas') return [where('fraternidad', '==', frat)];
    return [];
  }

  // ---------------- Lectura ----------------
  async sectores(): Promise<Sector[]> {
    const s = await getDocs(collection(db, 'sectores'));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Sector).sort((a, b) => a.orden - b.orden);
  }

  async iglesias(): Promise<Iglesia[]> {
    const s = await getDocs(collection(db, 'iglesias'));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Iglesia).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }

  async iglesia(id: string): Promise<Iglesia | null> {
    const s = await getDoc(doc(db, 'iglesias', id));
    return s.exists() ? ({ id: s.id, ...(s.data() as any) } as Iglesia) : null;
  }

  async sector(id: string): Promise<Sector | null> {
    const s = await getDoc(doc(db, 'sectores', id));
    return s.exists() ? ({ id: s.id, ...(s.data() as any) } as Sector) : null;
  }

  async bases(frat?: string): Promise<Base[]> {
    const s = await getDocs(query(collection(db, 'bases'), ...this.filtro(frat)));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Base);
  }

  async basesIglesia(iglesiaId: string): Promise<Base[]> {
    const s = await getDocs(query(collection(db, 'bases'), where('iglesiaId', '==', iglesiaId), ...this.filtro()));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Base);
  }

  async movimientos(frat?: string, iglesiaId?: string): Promise<Movimiento[]> {
    const c = [...this.filtro(frat)];
    if (iglesiaId) c.push(where('iglesiaId', '==', iglesiaId));
    const s = await getDocs(query(collection(db, 'movimientos'), ...c));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Movimiento);
  }

  async bautismos(frat?: string, iglesiaId?: string): Promise<Bautismo[]> {
    const c = [...this.filtro(frat)];
    if (iglesiaId) c.push(where('iglesiaId', '==', iglesiaId));
    const s = await getDocs(query(collection(db, 'bautismos'), ...c));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as Bautismo);
  }

  async cargarTodo(frat?: string): Promise<Datos> {
    const [sectores, iglesias, bases, movs, bautismos] = await Promise.all([
      this.sectores(),
      this.iglesias(),
      this.bases(frat),
      this.movimientos(frat),
      // Si las reglas de Firestore aún no incluyen "bautismos", el resto del sistema sigue funcionando.
      this.bautismos(frat).catch((e) => {
        console.warn('No se pudieron leer los bautismos (¿publicaste las reglas nuevas?)', e);
        return [] as Bautismo[];
      }),
    ]);
    return { sectores, iglesias, bases, movs, bautismos };
  }

  // ---------------- Miembros base y movimientos ----------------
  async guardarBase(iglesiaId: string, fraternidad: Fraternidad, cantidad: number, espiritu: number) {
    await setDoc(doc(db, 'bases', `${iglesiaId}_${fraternidad}`), {
      iglesiaId,
      fraternidad,
      cantidad: Number(cantidad),
      espiritu: Number(espiritu),
    });
  }

  async agregarMovimiento(m: {
    iglesiaId: string;
    fraternidad: Fraternidad;
    tipo: 'entrada' | 'salida';
    cantidad: number;
    conEspiritu: number;
    motivo: string;
    fecha: string;
    nota: string;
  }) {
    const [anio, mes] = m.fecha.split('-').map(Number);
    await addDoc(collection(db, 'movimientos'), {
      ...m,
      anio,
      mes,
      creadoPor: this.authSvc.perfil()?.email ?? '',
      creado: serverTimestamp(),
    });
  }

  async eliminarMovimiento(id: string) {
    await deleteDoc(doc(db, 'movimientos', id));
  }

  // ---------------- Bautizados con el Espíritu Santo ----------------
  async agregarBautismo(b: { iglesiaId: string; fraternidad: Fraternidad; cantidad: number; fecha: string; nota: string }) {
    const [anio, mes] = b.fecha.split('-').map(Number);
    await addDoc(collection(db, 'bautismos'), {
      ...b,
      anio,
      mes,
      creadoPor: this.authSvc.perfil()?.email ?? '',
      creado: serverTimestamp(),
    });
  }

  async eliminarBautismo(id: string) {
    await deleteDoc(doc(db, 'bautismos', id));
  }

  // ---------------- Sectores e iglesias (solo admin) ----------------
  async crearSector(nombre: string, orden: number) {
    await addDoc(collection(db, 'sectores'), { nombre, orden });
  }

  async renombrarSector(id: string, nombre: string) {
    await updateDoc(doc(db, 'sectores', id), { nombre });
  }

  async eliminarSector(id: string) {
    await deleteDoc(doc(db, 'sectores', id));
  }

  async crearIglesia(nombre: string, sectorId: string) {
    await addDoc(collection(db, 'iglesias'), { nombre, sectorId });
  }

  async actualizarIglesia(id: string, datos: { nombre?: string; sectorId?: string }) {
    await updateDoc(doc(db, 'iglesias', id), datos);
  }

  /** Borra la iglesia junto con todos sus movimientos y miembros base. */
  async eliminarIglesia(id: string) {
    const refs: any[] = [];
    for (const col of ['movimientos', 'bases', 'bautismos']) {
      const s = await getDocs(query(collection(db, col), where('iglesiaId', '==', id)));
      s.docs.forEach((d) => refs.push(d.ref));
    }
    refs.push(doc(db, 'iglesias', id));
    for (let i = 0; i < refs.length; i += 400) {
      const b = writeBatch(db);
      refs.slice(i, i + 400).forEach((r) => b.delete(r));
      await b.commit();
    }
  }

  // ---------------- Tesorería ----------------
  async tesConfig(frat: string): Promise<TesConfig[]> {
    const s = await getDocs(query(collection(db, 'tes_config'), where('fraternidad', '==', frat)));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as TesConfig);
  }

  async tesAportes(frat: string): Promise<TesAporte[]> {
    const s = await getDocs(query(collection(db, 'tes_aportes'), where('fraternidad', '==', frat)));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as TesAporte);
  }

  async tesMovs(frat: string): Promise<TesMov[]> {
    const s = await getDocs(query(collection(db, 'tes_movs'), where('fraternidad', '==', frat)));
    return s.docs.map((d) => ({ id: d.id, ...(d.data() as any) }) as TesMov);
  }

  async guardarSaldoInicial(frat: string, anio: number, saldoInicial: number) {
    await setDoc(doc(db, 'tes_config', `${frat}_${anio}`), { fraternidad: frat, anio, saldoInicial: Number(saldoInicial) });
  }

  /** Guarda lo capturado de un mes (20% u ofrenda misionera) para varias iglesias a la vez. */
  async guardarAportesMes(
    frat: string,
    anio: number,
    tipo: 'veinte' | 'om',
    mes: number,
    filas: { iglesiaId: string; meses: number[] }[]
  ) {
    const batch = writeBatch(db);
    for (const f of filas) {
      const meses = f.meses.slice();
      meses[mes - 1] = Number(meses[mes - 1]) || 0;
      batch.set(doc(db, 'tes_aportes', `${frat}_${anio}_${tipo}_${f.iglesiaId}`), {
        fraternidad: frat,
        anio,
        tipo,
        iglesiaId: f.iglesiaId,
        meses,
      });
    }
    await batch.commit();
  }

  async agregarTesMov(m: { fraternidad: string; anio: number; mes: number; tipo: 'ingreso' | 'egreso'; concepto: string; monto: number; nota: string }) {
    await addDoc(collection(db, 'tes_movs'), { ...m, creadoPor: this.authSvc.perfil()?.uid ?? '', creado: serverTimestamp() });
  }

  async eliminarTesMov(id: string) {
    await deleteDoc(doc(db, 'tes_movs', id));
  }

  // ---------------- Usuarios (solo admin) ----------------
  async usuarios(): Promise<Perfil[]> {
    const s = await getDocs(collection(db, 'users'));
    return s.docs
      .map((d) => ({ ...(d.data() as any), uid: d.id }) as Perfil)
      .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  }

  /**
   * Crea el usuario en Firebase Auth usando una app secundaria, para que
   * la sesión del administrador no se cierre.
   */
  async crearUsuario(u: { nombre: string; email: string; clave: string; rol: Rol; fraternidad: Fraternidad | null }) {
    const secundaria = initializeApp(environment.firebase, 'secundaria-' + Date.now());
    try {
      const authSec = getAuth(secundaria);
      const cred = await createUserWithEmailAndPassword(authSec, u.email.trim(), u.clave);
      await signOut(authSec);
      await setDoc(doc(db, 'users', cred.user.uid), {
        nombre: u.nombre,
        email: u.email.trim(),
        rol: u.rol,
        fraternidad: u.rol === 'admin' || u.rol === 'tesorero_general' ? null : u.fraternidad,
        activo: true,
      });
    } finally {
      await deleteApp(secundaria);
    }
  }

  async actualizarUsuario(uid: string, datos: Partial<Perfil>) {
    await updateDoc(doc(db, 'users', uid), datos as any);
  }

  async enviarRestablecerClave(email: string) {
    await sendPasswordResetEmail(auth, email);
  }
}
