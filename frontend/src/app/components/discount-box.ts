import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, effect, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { EventsApi } from '../core/events-api';
import { I18n, TPipe } from '../core/i18n';
import { EventItem, LoyaltyInfo } from '../core/models';

/** Цена платного события и скидка владельца NFT: предпросмотр, получение кода, сам код. */
@Component({
  selector: 'app-discount-box',
  imports: [RouterLink, TPipe],
  host: { class: 'discount' },
  template: `
    @let item = event();
    <p class="pass__price">
      @if (shownPercent()) {
        <span class="now">{{ money(finalPrice(shownPercent())) }} ₸</span>
        <s>{{ money(item.price) }} ₸</s>
      } @else {
        <span class="now">{{ money(item.price) }} ₸</span>
      }
    </p>

    @if (offered()) {
      @if (code(); as current) {
        <p class="pass__level">{{ 'discount.title' | t }}: −{{ current.discount_percent }}%</p>
        <div class="code" [class.is-used]="current.status === 'used'">
          <b>{{ current.code }}</b>
          <span>{{ (current.status === 'used' ? 'discount.used' : 'discount.active') | t }}</span>
        </div>
        <p class="pass__hint">{{ 'discount.show' | t }}</p>
      } @else if (loyalty(); as data) {
        @if (!auth.isLoggedIn()) {
          <p class="pass__hint">{{ 'discount.guest' | t: { percent: maxPercent() } }}</p>
          <a class="link" routerLink="/login">{{ 'nav.login' | t }}</a>
        } @else if (myPercent()) {
          <p class="pass__level">{{ 'discount.eligible' | t: { level: data.current_level!.name, percent: myPercent() } }}</p>
          <button type="button" class="btn btn--violet btn--block" [disabled]="busy()" (click)="getCode()">{{ 'discount.get' | t }}</button>
        } @else if (firstDiscount(); as target) {
          <p class="pass__hint">{{ 'discount.locked' | t: { count: target.min_nfts - (data.nft_count ?? 0), percent: target.discount_percent } }}</p>
          <a class="link" routerLink="/visits">{{ 'discount.levelsLink' | t }}</a>
        }
      }
    }

    @if (errorKey(); as key) {
      <p class="form-error" role="alert">{{ key | t }}</p>
    }
  `,
})
export class DiscountBox {
  protected auth = inject(Auth);
  private api = inject(EventsApi);
  private i18n = inject(I18n);

  readonly event = input.required<EventItem>();

  protected readonly code = linkedSignal(() => this.event().my_discount);
  protected readonly loyalty = signal<LoyaltyInfo | null>(null);
  protected readonly busy = signal(false);
  protected readonly errorKey = signal('');

  protected readonly ended = computed(() => new Date(this.event().end_at).getTime() < Date.now());
  /** Скидка показывается, если организатор её даёт и событие не прошло (или код уже выдан) */
  protected readonly offered = computed(() => !!this.code() || (this.event().nft_discount && !this.ended()));
  protected readonly myPercent = computed(() => this.loyalty()?.current_level?.discount_percent ?? 0);
  protected readonly shownPercent = computed(() => {
    const current = this.code();
    if (current) return current.discount_percent;
    return this.offered() && this.auth.isLoggedIn() ? this.myPercent() : 0;
  });
  protected readonly firstDiscount = computed(() => this.loyalty()?.levels.find((level) => level.discount_percent > 0));
  protected readonly maxPercent = computed(() => Math.max(0, ...(this.loyalty()?.levels ?? []).map((l) => l.discount_percent)));

  constructor() {
    effect(() => {
      this.i18n.lang();
      this.auth.isLoggedIn();
      this.api.loyalty().subscribe({ next: (data) => this.loyalty.set(data), error: () => {} });
    });
  }

  protected getCode(): void {
    this.busy.set(true);
    this.errorKey.set('');
    this.api.getDiscount(this.event().id).subscribe({
      next: (item) => {
        this.busy.set(false);
        this.code.set({ code: item.code, status: item.status, discount_percent: item.discount_percent });
      },
      error: (error: HttpErrorResponse) => {
        this.busy.set(false);
        const code = error.error?.code;
        this.errorKey.set(
          ['level_too_low', 'ended', 'not_offered'].includes(code) ? `discount.error.${code}` : 'common.error',
        );
      },
    });
  }

  protected finalPrice(percent: number): number {
    return Math.round((Number(this.event().price) * (100 - percent)) / 100);
  }

  protected money(value: number | string): string {
    return Number(value).toLocaleString('ru-RU');
  }
}
