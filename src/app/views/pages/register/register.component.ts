import { Component } from '@angular/core';
import { SharedModule } from '../../../shared/shared.module';
import { AuthenticateService } from '../../../core/services/authenticate.service';

@Component({
    selector: 'app-register',
    templateUrl: './register.component.html',
    styleUrls: ['./register.component.scss'],
    standalone: true,
    imports: [SharedModule]
})
export class RegisterComponent {
  public email: string = '';
  public password: string = '';
  public repeatpassword: string = '';
  public name: string = '';
  public wallet: string = '';
  public message: string = '';
  public type: string = '';
  public loadingregister: boolean = false;

  constructor(private authService: AuthenticateService) { }

  async register(): Promise<void> {
    if (this.name === '' || this.email === '' || this.password === '' || this.repeatpassword === '') {
      this.message = "Error: Ingresa un nombre, correo electrónico y contraseña válidos.";
      this.type = "danger";
      return;
    }
    if (this.password !== this.repeatpassword) {
      this.message = "Error: La contraseña y la confirmación no coinciden.";
      this.type = "danger";
      return;
    }

    this.loadingregister = true;
    this.message = '';
    try {
      await this.authService.register(this.email, this.password, this.name, this.wallet);
  this.message = "El usuario se registró correctamente. Por favor verifica tu correo electrónico para confirmar tu cuenta.";
  this.type = "success";
    } catch (error: any) {
      this.message = "Error: " + (error?.message ?? String(error));
      this.type = "danger";
    } finally {
      this.loadingregister = false;
    }
  }

}
