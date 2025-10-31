import { Component } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { BalanceService } from '../../core/services/balance.service';
import { OrdersService, OrderDoc } from '../../core/services/orders.service';

type Stock = {
  symbol: string;
  name: string;
  price: number;   // precio actual
  change: number;  // variación del día
  history: number[]; // historial de precios para gráfico
};

type Order = OrderDoc;

@Component({
  selector: 'app-portfolio',
  standalone: true,
  imports: [SharedModule],
  template: `
    <div class="container-fluid py-3">
      <div class="row g-3">
        <!-- Lista de acciones -->
        <div class="col-12 col-lg-4">
          <div class="card h-100">
            <div class="card-header fw-semibold">Acciones Disponibles</div>
            <div class="list-group list-group-flush" style="max-height:70vh; overflow:auto">
              <button type="button"
                class="list-group-item list-group-item-action d-flex justify-content-between align-items-center"
                [class.active]="s.symbol === selected?.symbol"
                *ngFor="let s of stocks"
                (click)="selectStock(s)">
                <div>
                  <div class="fw-bold">{{ s.symbol }}</div>
                  <div class="text-body-secondary small">{{ s.name }}</div>
                  <div class="fw-semibold mt-1">{{ s.price | currency:'USD':'symbol' }}</div>
                  <div class="small text-body-secondary">Posición: {{ getHolding(s.symbol) || 0 }}</div>
                </div>
                <div class="fw-semibold"
                  [class.text-success]="s.change >= 0"
                  [class.text-danger]="s.change < 0">
                  {{ s.change >= 0 ? '+' : ''}}{{ s.change | number:'1.2-2' }}
                  ({{ (s.change / s.price) * 100 | number:'1.2-2' }}%)
                </div>
              </button>
            </div>
          </div>
        </div>

        <!-- Detalle y orden -->
        <div class="col-12 col-lg-5">
          <div class="card h-100">
            <div class="card-header d-flex justify-content-between align-items-center">
              <div class="fw-semibold">{{ selected?.name }} ({{ selected?.symbol }})</div>
              <div class="fw-bold"
                   [class.text-success]="selected?.change! >= 0"
                   [class.text-danger]="selected?.change! < 0">
                {{ selected?.price | currency:'USD':'symbol' }}
                <span class="small">({{ selected?.change! >= 0 ? '+' : ''}}{{ selected?.change | number:'1.2-2' }})</span>
              </div>
            </div>
            <div class="card-body d-flex flex-column">
              <!-- Gráfico sparkline -->
              <div class="rounded-3 bg-body-tertiary p-2" style="height:220px;">
                <svg
                  class="w-100 h-100"
                  preserveAspectRatio="none"
                  [attr.viewBox]="'0 0 ' + chartW + ' ' + chartH">
                  <defs>
                    <linearGradient id="gradUp" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#22c55e" stop-opacity="0.35"/>
                      <stop offset="100%" stop-color="#22c55e" stop-opacity="0"/>
                    </linearGradient>
                    <linearGradient id="gradDown" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stop-color="#ef4444" stop-opacity="0.35"/>
                      <stop offset="100%" stop-color="#ef4444" stop-opacity="0"/>
                    </linearGradient>
                  </defs>
                  <g *ngIf="selected as sel">
                    <path [attr.d]="areaPath(sel.history)"
                          [attr.fill]="isUp(sel.history) ? 'url(#gradUp)' : 'url(#gradDown)'"
                          fill-opacity="0.5"></path>
                    <path [attr.d]="linePath(sel.history)"
                          [attr.stroke]="isUp(sel.history) ? '#22c55e' : '#ef4444'"
                          stroke-width="2"
                          fill="none"
                          stroke-linejoin="round"
                          stroke-linecap="round"></path>
                  </g>
                </svg>
              </div>

              <div class="row mt-4">
                <div class="col-12 col-md-6">
                  <label class="form-label fw-semibold">Cantidad:</label>
                  <input type="number" min="1" class="form-control" [(ngModel)]="qty" (ngModelChange)="recalcTotal()">
                </div>
                <div class="col-12 col-md-6 d-flex flex-column justify-content-end">
                  <div class="text-body-secondary">Total:</div>
                  <div class="fs-4 fw-bold text-primary">{{ total | currency:'USD':'symbol' }}</div>
                </div>
              </div>

              <div class="mt-3 d-flex gap-2 align-items-end">
                <div class="me-auto small text-body-secondary" *ngIf="selected as sel">
                  Posición actual en {{ sel.symbol }}:
                  <span class="fw-semibold">{{ getHolding(sel.symbol) || 0 }}</span>
                </div>
                <button class="btn btn-success btn-lg fw-bold flex-fill" (click)="buy()" [disabled]="!selected">COMPRAR</button>
                <button class="btn btn-danger btn-lg fw-bold flex-fill" (click)="sell()" [disabled]="!selected">VENDER</button>
              </div>

              <div class="mt-3">
                <div *ngIf="message" [class.text-success]="messageType==='ok'" [class.text-danger]="messageType==='err'">
                  {{ message }}
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Historial -->
        <div class="col-12 col-lg-3">
          <div class="card h-100">
            <div class="card-header fw-semibold">Historial de Órdenes</div>
            <div class="card-body" *ngIf="orders.length === 0">
              <span class="text-body-secondary">No hay órdenes ejecutadas</span>
            </div>
            <ul class="list-group list-group-flush" *ngIf="orders.length > 0" style="max-height:70vh; overflow:auto">
              <li class="list-group-item" *ngFor="let o of orders | slice:0:50">
                <div class="d-flex justify-content-between">
                  <div>
                    <span class="badge" [class.text-bg-success]="o.side==='COMPRA'" [class.text-bg-danger]="o.side==='VENTA'">{{ o.side }}</span>
                    <span class="ms-2 fw-semibold">{{ o.symbol }}</span>
                    <span class="ms-2">x{{ o.qty }}</span>
                  </div>
                  <div class="fw-semibold">{{ o.total | currency:'USD':'symbol' }}</div>
                </div>
                <div class="small text-body-secondary">{{ o.time | date:'short' }} • {{ o.price | currency:'USD':'symbol' }}/u</div>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .list-group-item.active { background:#3b82f6; border-color:#3b82f6; }
  `]
})
export class PortfolioComponent {
  stocks: Stock[] = [];
  selected: Stock | null = null;
  qty = 1;
  total = 0;
  orders: Order[] = [];

  message = '';
  messageType: 'ok' | 'err' | '' = '';

  // Sparkline dimensions
  chartW = 600;
  chartH = 160;

  // Posiciones por símbolo
  private holdings: Record<string, number> = {};

  constructor(private balanceService: BalanceService, private ordersService: OrdersService) {
    // Inicializar datos de ejemplo con historial
    const base: Array<[string,string,number,number]> = [
      ['AAPL','Apple Inc.', 182.63, 1.25],
      ['MSFT','Microsoft',  407.81, 3.42],
      ['GOOGL','Alphabet',  171.48,-0.75],
      ['TSLA','Tesla',      245.18, 5.32],
      ['AMZN','Amazon',     174.49, 1.18],
    ];
    this.stocks = base.map(([sym, name, price, change]) => ({
      symbol: sym,
      name,
      price,
      change,
      history: this.generateHistory(price, change)
    }));

    if (this.stocks.length) {
      this.selected = this.stocks[0];
      this.total = this.stocks[0].price;
    }
    this.loadHoldings();

    // Suscribirse a órdenes del usuario desde Firestore
    this.ordersService.orders$.subscribe((list) => {
      this.orders = list;
    });
  }

  selectStock(s: Stock) {
    this.selected = s;
    this.recalcTotal();
  }

  recalcTotal() {
    const p = this.selected?.price ?? 0;
    const q = Math.max(1, Number(this.qty) || 1);
    this.qty = q;
    this.total = +(p * q).toFixed(2);
  }

  async buy() {
    if (!this.selected) return;
    const bal = await this.balanceService.getBalance();
    if (bal < this.total) {
      this.setMsg('Saldo insuficiente para completar la compra.', 'err');
      return;
    }
    await this.balanceService.setBalance(+(bal - this.total).toFixed(2));
    this.pushOrder('COMPRA');
    // actualizar posiciones
    this.addHolding(this.selected.symbol, this.qty);
    this.setMsg('Compra ejecutada correctamente.', 'ok');
  }

  async sell() {
    if (!this.selected) return;
    const current = this.getHolding(this.selected.symbol) || 0;
    if (current < this.qty) {
      this.setMsg(`No tienes suficientes acciones de ${this.selected.symbol} para vender.`, 'err');
      return;
    }
    const bal = await this.balanceService.getBalance();
    await this.balanceService.setBalance(+(bal + this.total).toFixed(2));
    this.pushOrder('VENTA');
    // actualizar posiciones
    this.addHolding(this.selected.symbol, -this.qty);
    this.setMsg('Venta ejecutada correctamente.', 'ok');
  }

  private pushOrder(side: 'COMPRA' | 'VENTA') {
    if (!this.selected) return;
    const order: Order = {
      time: new Date(),
      side,
      symbol: this.selected.symbol,
      qty: this.qty,
      price: this.selected.price,
      total: +(this.total).toFixed(2)
    };
    // Guardar en Firestore (subcolección users/{uid}/orders)
    this.ordersService.add({
      side: order.side,
      symbol: order.symbol,
      qty: order.qty,
      price: order.price,
      total: order.total,
    }).catch(() => {
      // fallback local si falla (sin romper la UI)
      this.orders.unshift(order);
    });
  }

  private setMsg(msg: string, type: 'ok' | 'err') {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => { this.message = ''; this.messageType = ''; }, 3000);
  }

  // --- Holdings helpers ---
  private loadHoldings() {
    try {
      const raw = localStorage.getItem('wi_holdings');
      this.holdings = raw ? JSON.parse(raw) : {};
    } catch { this.holdings = {}; }
  }

  private saveHoldings() {
    try { localStorage.setItem('wi_holdings', JSON.stringify(this.holdings)); } catch {}
  }

  getHolding(symbol: string | undefined): number | 0 {
    if (!symbol) return 0;
    return this.holdings[symbol] ?? 0;
  }

  private addHolding(symbol: string, delta: number) {
    const cur = this.holdings[symbol] ?? 0;
    this.holdings[symbol] = Math.max(0, cur + delta);
    this.saveHoldings();
  }

  // --- Chart helpers ---
  private generateHistory(price: number, change: number, points = 60): number[] {
    // random walk alrededor del precio, terminando cerca de price
    const start = +(price - change - Math.random() * 2).toFixed(2);
    const history: number[] = [start];
    for (let i = 1; i < points - 1; i++) {
      const prev = history[i - 1];
      const step = (Math.random() - 0.5) * (price * 0.006); // +/- 0.6%
      history.push(+Math.max(0, prev + step).toFixed(2));
    }
    history.push(price); // último punto = precio actual
    return history;
  }

  isUp(history: number[]): boolean {
    return history[history.length - 1] >= history[0];
  }

  private scale(history: number[]) {
    const min = Math.min(...history);
    const max = Math.max(...history);
    const padY = 8;
    const H = this.chartH - padY * 2;
    const W = this.chartW;
    const range = (max - min) || 1;
    const x = (i: number) => (i / (history.length - 1)) * W;
    const y = (v: number) => this.chartH - padY - ((v - min) / range) * H;
    return { x, y, min, max, H, W };
  }

  linePath(history: number[]): string {
    const { x, y } = this.scale(history);
    return history.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(v)}`).join(' ');
  }

  areaPath(history: number[]): string {
    const { x, y } = this.scale(history);
    const top = history.map((v, i) => `${i === 0 ? 'M' : 'L'} ${x(i)} ${y(v)}`).join(' ');
    const lastX = x(history.length - 1);
    const baseY = this.chartH;
    return `${top} L ${lastX} ${baseY} L 0 ${baseY} Z`;
  }
}
