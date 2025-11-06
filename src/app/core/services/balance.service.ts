import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, getDoc, setDoc, Unsubscribe } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BalanceService {
  private app = initializeApp(environment.firebase);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);

  // Saldo numérico actual del usuario
  private _balance$ = new BehaviorSubject<number | null>(null);
  public balance$ = this._balance$.asObservable();

  private unsubscribeSnapshot: Unsubscribe | null = null;

  constructor() {
    // Escuchar cambios en el estado de autenticación y adjuntar/desadjuntar el listener de Firestore
    onAuthStateChanged(this.auth, async (user) => {
      // Desadjuntar listener previo si existe
      if (this.unsubscribeSnapshot) {
        try { this.unsubscribeSnapshot(); } catch (err) { /* ignorar */ }
        this.unsubscribeSnapshot = null;
      }

      if (user) {
        // Intentar leer una vez para obtener valor inmediato
        try {
          const docRef = doc(this.db, 'users', user.uid);
          const snap = await getDoc(docRef);
          const value = snap.exists() ? (snap.data() as any).balance ?? 0 : 0;
          this._balance$.next(value);
        } catch (err) {
          console.warn('BalanceService: failed initial getDoc', err);
          this._balance$.next(0);
        }

        // Suscribirse a actualizaciones en tiempo real
        const docRef = doc(this.db, 'users', user.uid);
        this.unsubscribeSnapshot = onSnapshot(docRef, (snap) => {
          if (!snap.exists()) {
            this._balance$.next(0);
            return;
          }
          const data = snap.data() as any;
          const bal = typeof data.balance === 'number' ? data.balance : (data.balance ? Number(data.balance) : 0);
          this._balance$.next(bal ?? 0);
        }, (err) => {
          console.warn('BalanceService onSnapshot error', err);
        });
      } else {
        // No hay usuario: limpiar saldo
        this._balance$.next(null);
      }
    });
  }

  /**
   * Devuelve el saldo actual. Si no está en caché, intenta leerlo desde Firestore.
   */
  public async getBalance(): Promise<number> {
    const current = this._balance$.getValue();
    if (current !== null) return current;
    // Si no hay valor en caché, intentar leer desde Firestore si hay usuario disponible
    const user = this.auth.currentUser;
    if (!user) return 0;
    try {
      const snap = await getDoc(doc(this.db, 'users', user.uid));
      return snap.exists() ? (snap.data() as any).balance ?? 0 : 0;
    } catch (err) {
      console.warn('BalanceService.getBalance error', err);
      return 0;
    }
  }

  /**
   * Formatea el saldo como moneda (ej: "$1,234.56")
   */
  public format(balance: number | null, currency: string = 'USD'): string {
    if (balance === null) return '—';
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(balance);
  }

  /**
   * Actualiza el saldo del usuario en Firestore (sobrescribe el campo balance).
   */
  public async setBalance(amount: number): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    try {
      await setDoc(doc(this.db, 'users', user.uid), { balance: amount }, { merge: true });
    } catch (err) {
      console.warn('BalanceService.setBalance error', err);
      throw err;
    }
  }
}
