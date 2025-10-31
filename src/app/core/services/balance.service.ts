import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import { getFirestore, doc, onSnapshot, getDoc, setDoc } from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class BalanceService {
  private app = initializeApp(environment.firebase);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);

  // current numeric balance
  private _balance$ = new BehaviorSubject<number | null>(null);
  public balance$ = this._balance$.asObservable();

  private unsubscribeSnapshot: (() => void) | null = null;

  constructor() {
    // Watch auth state and attach/detach Firestore listener for the user's document
    onAuthStateChanged(this.auth, async (user) => {
      // detach previous
      if (this.unsubscribeSnapshot) {
        try { this.unsubscribeSnapshot(); } catch (err) { /* ignore */ }
        this.unsubscribeSnapshot = null;
      }

      if (user) {
        // try to read once for immediate value
        try {
          const docRef = doc(this.db, 'users', user.uid);
          const snap = await getDoc(docRef);
          const value = snap.exists() ? (snap.data() as any).balance ?? 0 : 0;
          this._balance$.next(value);
        } catch (err) {
          console.warn('BalanceService: failed initial getDoc', err);
          this._balance$.next(0);
        }

        // subscribe to realtime updates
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
        // no user: clear balance
        this._balance$.next(null);
      }
    });
  }

  public async getBalance(): Promise<number> {
    const current = this._balance$.getValue();
    if (current !== null) return current;
    // if no cached value, attempt to read from Firestore if user available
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

  public format(balance: number | null, currency: string = 'USD'): string {
    if (balance === null) return '—';
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(balance);
  }

  /**
   * Update the user's balance in Firestore (overwrites the balance field).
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
