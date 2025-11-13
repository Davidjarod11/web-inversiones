import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, getDoc, updateDoc, arrayUnion, arrayRemove, setDoc } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

export interface Wallet {
  address: string;      // Dirección pública
  label: string;        // Etiqueta amigable ("Principal", "Binance", etc.)
  isDefault?: boolean;  // Marca si es la predeterminada
}

/**
 * Servicio para gestionar las wallets del usuario:
 * - Carga inicial desde Firestore (users/{uid}.wallets)
 * - Agregar / eliminar / establecer por defecto
 * - Expone wallets$ de forma reactiva
 */
@Injectable({ providedIn: 'root' })
export class WalletService {
  private app = initializeApp(environment.firebase);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);

  private _wallets$ = new BehaviorSubject<Wallet[]>([]);
  public wallets$ = this._wallets$.asObservable();

  constructor() {
    onAuthStateChanged(this.auth, async (user) => {
      if (user) {
        await this.loadWallets();
      } else {
        this._wallets$.next([]);
      }
    });
  }

  /** Carga las wallets desde Firestore */
  async loadWallets(): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) { this._wallets$.next([]); return; }
    try {
      const snap = await getDoc(doc(this.db, 'users', user.uid));
  const data = snap.data();
  // TS4111: acceso a propiedad index signature requiere notación ['wallets']
  const wallets: Wallet[] = data && Array.isArray((data as any)['wallets']) ? (data as any)['wallets'] : [];
      this._wallets$.next(wallets);
    } catch (err) {
      console.warn('WalletService: error cargando wallets', err);
      this._wallets$.next([]);
    }
  }

  /** Agrega una nueva wallet (marca default si es la primera) */
  async addWallet(wallet: Wallet): Promise<boolean> {
    const user = this.auth.currentUser;
    if (!user) return false;
    try {
      const current = this._wallets$.value;
      const isDefaultFlag = current.length === 0 ? true : !!wallet.isDefault;
      // Evitar undefined dentro del objeto (Firestore no acepta undefined)
      const toAdd: Wallet = isDefaultFlag
        ? { address: wallet.address.trim(), label: wallet.label.trim(), isDefault: true }
        : { address: wallet.address.trim(), label: wallet.label.trim() };

      // Evitar duplicados por dirección
      if (current.some(w => w.address === toAdd.address)) {
        console.warn('WalletService: dirección ya existe');
        return false;
      }
      await updateDoc(doc(this.db, 'users', user.uid), { wallets: arrayUnion(toAdd) });
      await this.loadWallets();
      return true;
    } catch (err) {
      console.warn('WalletService: error agregando wallet', err);
      return false;
    }
  }

  /** Elimina una wallet y reasigna default si era la predeterminada */
  async removeWallet(wallet: Wallet): Promise<boolean> {
    const user = this.auth.currentUser;
    if (!user) return false;
    try {
      await updateDoc(doc(this.db, 'users', user.uid), { wallets: arrayRemove(wallet) });
      // Re-cargar y si no hay default, asignar la primera
      await this.loadWallets();
      const remaining = this._wallets$.value;
      if (wallet.isDefault && remaining.length > 0 && !remaining.some(w => w.isDefault)) {
        await this.setDefault(remaining[0]);
      }
      return true;
    } catch (err) {
      console.warn('WalletService: error eliminando wallet', err);
      return false;
    }
  }

  /** Establece una wallet como predeterminada */
  async setDefault(wallet: Wallet): Promise<boolean> {
    const user = this.auth.currentUser;
    if (!user) return false;
    try {
      const updated = this._wallets$.value.map(w => ({ ...w, isDefault: w.address === wallet.address }));
      await updateDoc(doc(this.db, 'users', user.uid), { wallets: updated });
      this._wallets$.next(updated);
      return true;
    } catch (err) {
      console.warn('WalletService: error estableciendo default', err);
      return false;
    }
  }

  /** Obtiene la wallet por defecto */
  getDefault(): Wallet | null { return this._wallets$.value.find(w => w.isDefault) || null; }
  /** Snapshot de wallets */
  getWallets(): Wallet[] { return this._wallets$.value; }
}