import { Component, ViewChild, ElementRef, AfterViewInit, OnDestroy } from '@angular/core';
import { SharedModule } from '../../shared/shared.module';
import { BalanceService } from '../../core/services/balance.service';
import { OrdersService, OrderDoc } from '../../core/services/orders.service';
import Chart from 'chart.js/auto';

type Stock = {
  symbol: string;
  name: string;
  price: number;      // Precio actual de la acción
  change: number;     // Variación del día en dólares
  history: number[];  // Historial de precios para el gráfico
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
              <!-- Gráfico Chart.js -->
              <div class="rounded-3 bg-body-tertiary p-2" style="height:220px;">
                <canvas #chartCanvas class="w-100 h-100"></canvas>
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
export class PortfolioComponent implements AfterViewInit, OnDestroy {
  @ViewChild('chartCanvas') chartCanvas!: ElementRef<HTMLCanvasElement>;
  stocks: Stock[] = [];
  selected: Stock | null = null;
  qty = 1;
  total = 0;
  orders: Order[] = [];

  message = '';
  messageType: 'ok' | 'err' | '' = '';

  // Instancia del gráfico Chart.js
  private chart?: Chart;

  // Posiciones de acciones por símbolo (cuántas acciones tiene el usuario de cada empresa)
  private holdings: Record<string, number> = {};

  constructor(private balanceService: BalanceService, private ordersService: OrdersService) {
    // Inicializar lista de acciones con datos de ejemplo y su historial de precios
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

    // Suscribirse a las órdenes del usuario desde Firestore (tiempo real)
    this.ordersService.orders$.subscribe((list) => {
      this.orders = list;
    });
  }

  ngAfterViewInit(): void {
    // Inicializar el gráfico Chart.js cuando el canvas ya está disponible en el DOM
    this.initOrUpdateChart();
  }

  ngOnDestroy(): void {
    this.destroyChart();
  }

  selectStock(s: Stock) {
    this.selected = s;
    this.recalcTotal();
    this.initOrUpdateChart();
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
    // Actualizar posiciones locales (añadir acciones compradas)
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
    // Actualizar posiciones locales (restar acciones vendidas)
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
    // Guardar orden en Firestore (subcolección users/{uid}/orders)
    this.ordersService.add({
      side: order.side,
      symbol: order.symbol,
      qty: order.qty,
      price: order.price,
      total: order.total,
    }).catch(() => {
      // Si falla, añadir localmente como fallback (sin romper la interfaz)
      this.orders.unshift(order);
    });
  }

  private setMsg(msg: string, type: 'ok' | 'err') {
    this.message = msg;
    this.messageType = type;
    setTimeout(() => { this.message = ''; this.messageType = ''; }, 3000);
  }

  // --- Funciones auxiliares para gestionar posiciones (holdings) ---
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

  // --- Funciones auxiliares para generar y renderizar gráficos ---
  private generateHistory(price: number, change: number, points = 60): number[] {
    // Generar un "random walk" (caminata aleatoria) alrededor del precio, terminando cerca del precio actual
    const start = +(price - change - Math.random() * 2).toFixed(2);
    const history: number[] = [start];
    for (let i = 1; i < points - 1; i++) {
      const prev = history[i - 1];
      const step = (Math.random() - 0.5) * (price * 0.006); // +/- 0.6%
      history.push(+Math.max(0, prev + step).toFixed(2));
    }
    history.push(price); // El último punto es el precio actual
    return history;
  }

  /**
   * Determina si la acción subió o bajó comparando el primer y último precio del historial.
   */
  isUp(history: number[]): boolean {
    return history[history.length - 1] >= history[0];
  }

  /**
   * Inicializa o actualiza el gráfico Chart.js con los datos de la acción seleccionada.
   * Si ya existe una instancia, solo actualiza los datos; si no, crea una nueva.
   */
  private initOrUpdateChart() {
    if (!this.selected || !this.chartCanvas) return;
    const canvas = this.chartCanvas.nativeElement;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const data = this.selected.history;
    const up = this.isUp(data);
    const stroke = up ? '#22c55e' : '#ef4444'; // Verde si sube, rojo si baja
    const h = canvas.clientHeight || 220;
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, up ? 'rgba(34,197,94,0.35)' : 'rgba(239,68,68,0.35)');
    gradient.addColorStop(1, up ? 'rgba(34,197,94,0)' : 'rgba(239,68,68,0)');

    const labels = data.map((_, i) => i + 1);

    // Si el gráfico ya existe, actualizar los datos sin recrear la instancia
    if (this.chart) {
      this.chart.data.labels = labels as any;
      this.chart.data.datasets[0].data = data as any;
      this.chart.data.datasets[0].borderColor = stroke as any;
      (this.chart.data.datasets[0] as any).backgroundColor = gradient as any;
      this.chart.update();
      return;
    }

    this.chart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [
          {
            data,
            borderColor: stroke,
            backgroundColor: gradient,
            fill: true,
            pointRadius: 0,
            tension: 0.35,
            borderWidth: 2,
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: { intersect: false, mode: 'index' }
        },
        scales: {
          x: { display: false },
          y: { display: false }
        },
        animation: { duration: 300 }
      }
    });
  }

  /**
   * Destruye la instancia del gráfico Chart.js para liberar memoria.
   * Se llama automáticamente cuando el componente se destruye (ngOnDestroy).
   */
  private destroyChart() {
    if (this.chart) {
      this.chart.destroy();
      this.chart = undefined;
    }
  }
}
