import { Injectable } from '@angular/core';
import { initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
  getFirestore,
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { BehaviorSubject } from 'rxjs';
import { environment } from '../../environments/environment';

export type OrderSide = 'COMPRA' | 'VENTA';
export interface OrderDoc {
  time: Date;
  side: OrderSide;
  symbol: string;
  qty: number;
  price: number;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class OrdersService {
  private app = initializeApp(environment.firebase);
  private auth = getAuth(this.app);
  private db = getFirestore(this.app);

  private _orders$ = new BehaviorSubject<OrderDoc[]>([]);
  public orders$ = this._orders$.asObservable();

  private unsubscribe: (() => void) | null = null;

  constructor() {
    onAuthStateChanged(this.auth, (user) => {
      // Desadjuntar listener previo si existe
      if (this.unsubscribe) {
        try { this.unsubscribe(); } catch {}
        this.unsubscribe = null;
      }

      if (!user) {
        this._orders$.next([]);
        return;
      }

      const qRef = query(
        collection(this.db, 'users', user.uid, 'orders'),
        orderBy('time', 'desc')
      );
      this.unsubscribe = onSnapshot(qRef, (snap) => {
        const list: OrderDoc[] = [];
        snap.forEach((doc) => {
          const d: any = doc.data();
          list.push({
            side: d.side,
            symbol: d.symbol,
            qty: d.qty,
            price: d.price,
            total: d.total,
            time: d.time instanceof Timestamp ? d.time.toDate() : (d.time ? new Date(d.time) : new Date())
          });
        });
        this._orders$.next(list);
      });
    });
  }

  async add(order: Omit<OrderDoc, 'time'> & { time?: Date }): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Not authenticated');
    const data = {
      ...order,
      time: serverTimestamp(),
    } as any;
    await addDoc(collection(this.db, 'users', user.uid, 'orders'), data);
  }
}
