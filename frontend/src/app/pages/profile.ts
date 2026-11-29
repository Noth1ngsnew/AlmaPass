import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Auth } from '../core/auth';
import { I18n, TPipe } from '../core/i18n';

@Component({
  selector: 'app-profile',
  imports: [FormsModule, TPipe],
  template: `
    <div class="container page page--narrow">
      <h1 class="page__title">{{ 'profile.title' | t }}</h1>

      @if (auth.user(); as user) {
        <form class="panel" (ngSubmit)="save()">
          <div class="profile__head">
            <div class="avatar" aria-hidden="true">{{ user.username.charAt(0).toUpperCase() }}</div>
            <div>
              <strong>{{ user.username }}</strong>
              <div class="muted">{{ user.email }}</div>
            </div>
            <span class="tag">{{ 'profile.role.' + user.role | t }}</span>
          </div>

          <div class="form-row">
            <label class="field">
              <span>{{ 'profile.firstName' | t }}</span>
              <input name="firstName" [(ngModel)]="firstName" />
            </label>
            <label class="field">
              <span>{{ 'profile.lastName' | t }}</span>
              <input name="lastName" [(ngModel)]="lastName" />
            </label>
          </div>

          <label class="field">
            <span>{{ 'profile.wallet' | t }}</span>
            <input name="wallet" [(ngModel)]="wallet" placeholder="0x…" spellcheck="false" />
            <small>{{ 'profile.walletHint' | t }}</small>
          </label>
          <button type="button" class="btn btn--ghost" (click)="connectWallet()">
            <span class="fox" aria-hidden="true"></span>{{ 'profile.connect' | t }}
          </button>
          @if (walletError(); as key) {
            <p class="form-error" role="alert">{{ key | t }}</p>
          }

          <label class="field">
            <span>{{ 'profile.language' | t }}</span>
            <select name="language" [ngModel]="i18n.lang()" (ngModelChange)="auth.setLanguage($event)">
              <option value="en">English</option>
              <option value="ru">Русский</option>
              <option value="kk">Қазақша</option>
            </select>
          </label>

          @for (message of errors(); track message) {
            <p class="form-error" role="alert">{{ message }}</p>
          }
          @if (saved()) {
            <p class="form-ok" role="status">{{ 'profile.saved' | t }}</p>
          }

          <button class="btn" type="submit" [disabled]="busy()">{{ 'profile.save' | t }}</button>
        </form>
        <button type="button" class="btn btn--ghost profile__logout" (click)="logout()">{{ 'nav.logout' | t }}</button>
      } @else {
        <p class="state">{{ 'common.loading' | t }}</p>
      }
    </div>
  `,
})
export class Profile {
  protected auth = inject(Auth);
  private router = inject(Router);
  protected i18n = inject(I18n);

  protected firstName = '';
  protected lastName = '';
  protected wallet = '';
  private filledFor: number | null = null;
  protected readonly busy = signal(false);
  protected readonly saved = signal(false);
  protected readonly errors = signal<string[]>([]);
  protected readonly walletError = signal('');

  /** Запрашивает адрес у расширения MetaMask и подставляет его в поле. */
  protected async connectWallet(): Promise<void> {
    this.walletError.set('');
    const ethereum = (window as unknown as { ethereum?: { request(args: { method: string }): Promise<string[]> } })
      .ethereum;
    if (!ethereum) {
      this.walletError.set('profile.noMetamask');
      return;
    }
    try {
      const accounts = await ethereum.request({ method: 'eth_requestAccounts' });
      if (accounts[0]) this.wallet = accounts[0];
    } catch {
      this.walletError.set('profile.connectDenied');
    }
  }

  constructor() {
    // Заполняем форму, когда профиль загрузился
    effect(() => {
      const user = this.auth.user();
      // Заполняем один раз, чтобы смена языка не стирала несохранённые правки
      if (!user || user.id === this.filledFor) return;
      this.filledFor = user.id;
      this.firstName = user.first_name;
      this.lastName = user.last_name;
      this.wallet = user.wallet_address;
    });
  }

  protected logout(): void {
    this.auth.logout();
    this.router.navigateByUrl('/');
  }

  protected save(): void {
    this.busy.set(true);
    this.saved.set(false);
    this.errors.set([]);
    this.auth
      .update({
        first_name: this.firstName.trim(),
        last_name: this.lastName.trim(),
        wallet_address: this.wallet.trim(),
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.saved.set(true);
        },
        error: (error: HttpErrorResponse) => {
          this.busy.set(false);
          const body = error.error;
          this.errors.set(
            error.status === 400 && body && typeof body === 'object'
              ? Object.values(body as Record<string, string[]>).flat().map(String)
              : [this.i18n.t('common.error')],
          );
        },
      });
  }
}
