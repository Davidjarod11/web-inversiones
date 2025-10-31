import { Component, DestroyRef, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SharedModule } from '../../shared/shared.module';
import { ModalToggleDirective } from '@coreui/angular';
import { AuthenticateService } from '../../core/services/authenticate.service';
import { BalanceService } from '../../core/services/balance.service';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [SharedModule, ModalToggleDirective],
  styleUrls: ['./home.component.scss'],
  template: `
    <!-- HERO -->
    <div class="hero gradient-bg mt-3 mb-4 p-4 p-md-5 rounded-4 text-white">
      <div class="d-flex flex-column flex-md-row align-items-start align-items-md-center gap-3">
        <div class="flex-fill">
          <div class="fw-semibold text-uppercase small opacity-75">Bienvenido</div>
          <h1 class="hero-title mb-2">Hola{{ userName ? ', ' + userName : '' }} 👋</h1>
          <p class="mb-0 lead opacity-90">Gestiona tu dinero, sigue el mercado y opera acciones desde un solo lugar.</p>
        </div>
        <div class="hero-cta d-flex gap-2">
          <a routerLink="/portfolio" cButton color="light" class="fw-semibold">Explorar mercado</a>
          <button cButton color="primary" class="fw-semibold" [cModalToggle]="'modalDeposit'">Depositar</button>
        </div>
      </div>
    </div>

    <!-- KPIs -->
    <div class="row g-3 mb-4">
      <div class="col-12 col-md-6 col-lg-4">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <div class="text-body-secondary small">Saldo disponible</div>
            <div class="fs-3 fw-bold">{{ balanceText }}</div>
            <div class="mt-2"><a routerLink="/portfolio" class="link-primary small fw-semibold">Comprar/Vender acciones</a></div>
          </div>
        </div>
      </div>
      <div class="col-12 col-md-6 col-lg-4">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <div class="text-body-secondary small">Aprende y mejora</div>
            <div class="fs-5 fw-semibold">Centro de ayuda y consejos</div>
            <div class="small text-body-secondary">Buenas prácticas para invertir responsablemente.</div>
          </div>
        </div>
      </div>
      <div class="col-12 col-lg-4">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <div class="text-body-secondary small">Acciones rápidas</div>
            <div class="d-flex flex-wrap gap-2 mt-1">
              <button cButton color="primary" variant="outline" [cModalToggle]="'modalDeposit'">Depositar</button>
              <button cButton color="danger" variant="outline" [cModalToggle]="'modalWithdraw'">Retirar</button>
              <a routerLink="/portfolio" cButton color="secondary" variant="outline">Ver portafolio</a>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Sección informativa -->
    <div class="card shadow-sm">
      <div class="card-body d-grid gap-3 gap-md-4">
        <div class="row g-3">
          <div class="col-12 col-md-4">
            <div class="feature p-3 rounded-3 border h-100">
              <div class="fw-semibold mb-1">Operaciones simples</div>
              <div class="text-body-secondary small">Compra y vende acciones con unos pocos clics. Revisa tu balance en tiempo real.</div>
            </div>
          </div>
          <div class="col-12 col-md-4">
            <div class="feature p-3 rounded-3 border h-100">
              <div class="fw-semibold mb-1">Tu dinero, seguro</div>
              <div class="text-body-secondary small">Autenticación protegida y sincronización con tu cuenta.</div>
            </div>
          </div>
          <div class="col-12 col-md-4">
            <div class="feature p-3 rounded-3 border h-100">
              <div class="fw-semibold mb-1">Aprende e itera</div>
              <div class="text-body-secondary small">Explora el mercado y comienza con montos bajos.</div>
            </div>
          </div>
        </div>
        <div class="text-center">
          <a routerLink="/portfolio" cButton color="primary" class="px-4 py-2 fw-semibold">Empezar ahora</a>
        </div>
      </div>
    </div>
  `
})
export class HomeComponent {
  private destroyRef = inject(DestroyRef);
  userName = '';
  balanceText = '—';

  constructor(private router: Router, private auth: AuthenticateService, private balance: BalanceService) {
    this.auth.userProfile$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((profile) => {
        if (profile?.name) this.userName = profile.name;
        else {
          const u = this.auth.getCurrentUser();
          this.userName = u?.displayName ?? u?.email ?? '';
        }
      });

    this.balance.balance$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((bal) => this.balanceText = this.balance.format(bal, 'USD'));
  }

  goDashboard(): void { this.router.navigate(['/portfolio']); }
}
