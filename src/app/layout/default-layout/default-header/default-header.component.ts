import { Component, computed, DestroyRef, inject, Input } from '@angular/core';
import {
  AvatarComponent,
  // BreadcrumbRouterComponent eliminado (no se usa en el template)
  ColorModeService,
  ContainerComponent,
  DropdownComponent,
  DropdownItemDirective,
  DropdownMenuDirective,
  DropdownToggleDirective,
  ModalToggleDirective,
  HeaderComponent,
  HeaderNavComponent,
  HeaderTogglerDirective,
  NavItemComponent,
  NavLinkDirective,
  SidebarToggleDirective,
  TextColorDirective,
  ButtonDirective,
  ThemeDirective,
  // Componentes de modal y formularios
  ModalComponent,
  ModalHeaderComponent,
  ModalBodyComponent,
  ModalFooterComponent,
  SpinnerComponent,
  FormDirective,
  FormControlDirective
} from '@coreui/angular';
import { NgStyle, NgTemplateOutlet, NgIf, NgForOf } from '@angular/common';
import { ActivatedRoute, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { IconDirective } from '@coreui/icons-angular';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { delay, filter, map, tap } from 'rxjs/operators';
import { AuthenticateService } from '../../../core/services/authenticate.service';
import { BalanceService } from '../../../core/services/balance.service';
import { WalletService, Wallet } from '../../../core/services/wallet.service';

@Component({
  selector: 'app-default-header',
  templateUrl: './default-header.component.html',
  standalone: true,
  imports: [
    ContainerComponent,
    HeaderTogglerDirective,
    SidebarToggleDirective,
    IconDirective,
    HeaderNavComponent,
    NavItemComponent,
    NavLinkDirective,
    RouterLink,
    RouterLinkActive,
    NgTemplateOutlet,
  NgIf,
  NgForOf,
    ThemeDirective,
    DropdownComponent,
    DropdownToggleDirective,
  ModalToggleDirective,
  TextColorDirective,
  AvatarComponent,
  DropdownMenuDirective,
  DropdownItemDirective,
    // Componentes de modal y formularios
    ModalComponent,
    ModalHeaderComponent,
    ModalBodyComponent,
    ModalFooterComponent,
    SpinnerComponent,
  FormDirective,
  FormControlDirective,
    FormsModule
  ]
})
export class DefaultHeaderComponent extends HeaderComponent {

  readonly #activatedRoute: ActivatedRoute = inject(ActivatedRoute);
  readonly #colorModeService = inject(ColorModeService);
  readonly colorMode = this.#colorModeService.colorMode;
  readonly #destroyRef: DestroyRef = inject(DestroyRef);
  readonly #balanceService: BalanceService = inject(BalanceService);
  readonly #walletService: WalletService = inject(WalletService);

  public balanceText: string = '—';
  public userName: string = '';

  readonly colorModes = [
    { name: 'light', text: 'Light', icon: 'cilSun' },
    { name: 'dark', text: 'Dark', icon: 'cilMoon' },
    { name: 'auto', text: 'Auto', icon: 'cilContrast' }
  ];

  readonly icons = computed(() => {
    const currentMode = this.colorMode();
    return this.colorModes.find(mode => mode.name === currentMode)?.icon ?? 'cilSun';
  });

  constructor(private authService: AuthenticateService, private router: Router) {
    super();
    this.#colorModeService.localStorageItemName.set('coreui-free-angular-admin-template-theme-default');
    this.#colorModeService.eventName.set('ColorSchemeChange');

    this.#activatedRoute.queryParams
      .pipe(
        delay(1),
        map(params => <string>params['theme']?.match(/^[A-Za-z0-9\s]+/)?.[0]),
        filter(theme => ['dark', 'light', 'auto'].includes(theme)),
        tap(theme => {
          this.colorMode.set(theme);
        }),
        takeUntilDestroyed(this.#destroyRef)
      )
      .subscribe();

    this.#balanceService.balance$
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe((bal) => {
        this.balanceText = this.#balanceService.format(bal, 'USD');
      });

    this.authService.userProfile$
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe((profile) => {
        if (profile?.name) this.userName = profile.name;
        else {
          const user = this.authService.getCurrentUser();
          this.userName = user?.displayName ?? user?.email ?? '';
        }
      });

    // Suscripción a wallets cargadas desde Firestore
    this.#walletService.wallets$
      .pipe(takeUntilDestroyed(this.#destroyRef))
      .subscribe(ws => {
        this.wallets = ws;
        if (!this.selectedWalletAddress && ws.length > 0) {
          const def = ws.find(w => w.isDefault);
          this.selectedWalletAddress = def?.address || ws[0].address;
        }
      });
  }

  // Gestión de wallets para retiro
  toggleAddWallet(): void {
    this.showAddWallet = !this.showAddWallet;
    if (!this.showAddWallet) {
      this.newWalletLabel = '';
      this.newWalletAddress = '';
    }
  }

  async saveNewWallet(): Promise<void> {
    if (!this.newWalletLabel.trim() || !this.newWalletAddress.trim()) {
      this.message = 'Complete etiqueta y dirección.';
      this.messageType = 'danger';
      return;
    }
    const ok = await this.#walletService.addWallet({ address: this.newWalletAddress.trim(), label: this.newWalletLabel.trim() });
    if (ok) {
      this.message = 'Wallet agregada.';
      this.messageType = 'success';
      this.toggleAddWallet();
      setTimeout(() => this.message = '', 1500);
    } else {
      this.message = 'Error al agregar wallet.';
      this.messageType = 'danger';
    }
  }

  async deleteWallet(w: Wallet): Promise<void> {
    if (!confirm(`¿Eliminar wallet "${w.label}"?`)) return;
    const ok = await this.#walletService.removeWallet(w);
    if (ok) {
      this.message = 'Wallet eliminada.';
      this.messageType = 'success';
      if (this.selectedWalletAddress === w.address) this.selectedWalletAddress = '';
      setTimeout(() => this.message = '', 1500);
    } else {
      this.message = 'Error al eliminar.';
      this.messageType = 'danger';
    }
  }

  async setDefaultWallet(w: Wallet): Promise<void> {
    const ok = await this.#walletService.setDefault(w);
    if (ok) {
      this.message = 'Wallet marcada como predeterminada.';
      this.messageType = 'success';
      setTimeout(() => this.message = '', 1500);
    } else {
      this.message = 'Error al actualizar.';
      this.messageType = 'danger';
    }
  }

  // Estado del modal de depósito
  public depositVisible: boolean = false;
  public depositAmount: number | null = null;
  public paymentMethod: 'debit' | 'credit' = 'debit';

  // Estado del modal de retiro
  public withdrawVisible: boolean = false;
  public withdrawAmount: number | null = null;

  // Wallets de retiro
  public wallets: Wallet[] = [];
  public selectedWalletAddress: string = '';
  public showAddWallet: boolean = false;
  public newWalletLabel: string = '';
  public newWalletAddress: string = '';

  // Campos de tarjeta (simulación para demo)
  public cardName: string = '';
  public cardNumber: string = '';
  public cardExp: string = '';
  public cardCvv: string = '';
  public loading: boolean = false;
  public message: string = '';
  public messageType: 'success' | 'danger' | 'info' = 'info';

  openDepositModal(): void {
    this.depositVisible = true;
    this.depositAmount = null;
    this.paymentMethod = 'debit';
    this.message = '';
  }

  closeDepositModal(): void {
    this.depositVisible = false;
    setTimeout(() => {
      this.depositAmount = null;
      this.cardName = this.cardNumber = this.cardExp = this.cardCvv = '';
      this.loading = false;
      this.message = '';
    }, 200);
  }

  openWithdrawModal(): void {
    this.withdrawVisible = true;
    this.withdrawAmount = null;
    this.message = '';
  }

  closeWithdrawModal(): void {
    this.withdrawVisible = false;
    setTimeout(() => {
      this.withdrawAmount = null;
      this.loading = false;
      this.message = '';
    }, 200);
  }

  public async pay(): Promise<void> {
    if (!this.depositAmount || this.depositAmount <= 0) {
      this.message = 'Ingrese un monto válido.';
      this.messageType = 'danger';
      return;
    }
    // Validación básica simulada de tarjeta
    if (this.cardName.trim() === '' || this.cardNumber.trim().length < 12 || this.cardCvv.trim().length < 3) {
      this.message = 'Complete los datos de la tarjeta correctamente.';
      this.messageType = 'danger';
      return;
    }
    this.loading = true;
    this.message = '';
    try {
      const current = await this.#balanceService.getBalance();
      const newTotal = (Number(current) || 0) + Number(this.depositAmount || 0);
      await this.#balanceService.setBalance(newTotal);
      this.message = 'Depósito realizado correctamente.';
      this.messageType = 'success';
      setTimeout(() => this.closeDepositModal(), 800);
    } catch (err) {
      console.error('Failed to process deposit', err);
      this.message = 'Error procesando el pago. Intente nuevamente.';
      this.messageType = 'danger';
    } finally {
      this.loading = false;
    }
  }

  public async withdraw(): Promise<void> {
    if (!this.withdrawAmount || this.withdrawAmount <= 0) {
      this.message = 'Ingrese un monto válido para retirar.';
      this.messageType = 'danger';
      return;
    }
    if (!this.selectedWalletAddress) {
      this.message = 'Seleccione una wallet de destino.';
      this.messageType = 'danger';
      return;
    }
    this.loading = true;
    this.message = '';
    try {
      const current = await this.#balanceService.getBalance();
      const numericCurrent = Number(current) || 0;
      if (this.withdrawAmount > numericCurrent) {
        this.message = 'Saldo insuficiente.';
        this.messageType = 'danger';
        return;
      }
      const newTotal = numericCurrent - Number(this.withdrawAmount || 0);
      await this.#balanceService.setBalance(newTotal);
      this.message = 'Retiro realizado correctamente.';
      this.messageType = 'success';
      setTimeout(() => this.closeWithdrawModal(), 800);
    } catch (err) {
      console.error('Failed to process withdraw', err);
      this.message = 'Error procesando el retiro. Intente nuevamente.';
      this.messageType = 'danger';
    } finally {
      this.loading = false;
    }
  }

  public newMessages = [
    {
      id: 0,
      from: 'Jessica Williams',
      avatar: '7.jpg',
      status: 'success',
      title: 'Urgent: System Maintenance Tonight',
      time: 'Just now',
      link: 'apps/email/inbox/message',
      message: 'Attention team, we\'ll be conducting critical system maintenance tonight from 10 PM to 2 AM. Plan accordingly...'
    },
    {
      id: 1,
      from: 'Richard Johnson',
      avatar: '6.jpg',
      status: 'warning',
      title: 'Project Update: Milestone Achieved',
      time: '5 minutes ago',
      link: 'apps/email/inbox/message',
      message: 'Kudos on hitting sales targets last quarter! Let\'s keep the momentum. New goals, new victories ahead...'
    },
    {
      id: 2,
      from: 'Angela Rodriguez',
      avatar: '5.jpg',
      status: 'danger',
      title: 'Social Media Campaign Launch',
      time: '1:52 PM',
      link: 'apps/email/inbox/message',
      message: 'Exciting news! Our new social media campaign goes live tomorrow. Brace yourselves for engagement...'
    },
    {
      id: 3,
      from: 'Jane Lewis',
      avatar: '4.jpg',
      status: 'info',
      title: 'Inventory Checkpoint',
      time: '4:03 AM',
      link: 'apps/email/inbox/message',
      message: 'Team, it\'s time for our monthly inventory check. Accurate counts ensure smooth operations. Let\'s nail it...'
    },
    {
      id: 4,
      from: 'Ryan Miller',
      avatar: '4.jpg',
      status: 'info',
      title: 'Customer Feedback Results',
      time: '3 days ago',
      link: 'apps/email/inbox/message',
      message: 'Our latest customer feedback is in. Let\'s analyze and discuss improvements for an even better service...'
    }
  ];

  public newNotifications = [
    { id: 0, title: 'New user registered', icon: 'cilUserFollow', color: 'success' },
    { id: 1, title: 'User deleted', icon: 'cilUserUnfollow', color: 'danger' },
    { id: 2, title: 'Sales report is ready', icon: 'cilChartPie', color: 'info' },
    { id: 3, title: 'New client', icon: 'cilBasket', color: 'primary' },
    { id: 4, title: 'Server overloaded', icon: 'cilSpeedometer', color: 'warning' }
  ];

  public newStatus = [
    { id: 0, title: 'CPU Usage', value: 25, color: 'info', details: '348 Processes. 1/4 Cores.' },
    { id: 1, title: 'Memory Usage', value: 70, color: 'warning', details: '11444GB/16384MB' },
    { id: 2, title: 'SSD 1 Usage', value: 90, color: 'danger', details: '243GB/256GB' }
  ];

  public newTasks = [
    { id: 0, title: 'Upgrade NPM', value: 0, color: 'info' },
    { id: 1, title: 'ReactJS Version', value: 25, color: 'danger' },
    { id: 2, title: 'VueJS Version', value: 50, color: 'warning' },
    { id: 3, title: 'Add new layouts', value: 75, color: 'info' },
    { id: 4, title: 'Angular Version', value: 100, color: 'success' }
  ];

  logout(){
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  // El saldo se obtiene mediante suscripción a BalanceService.balance$

  @Input() sidebarId: string = 'sidebar1';

}
