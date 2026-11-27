import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, computed, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Guilloche } from '../components/guilloche';
import { Stamp } from '../components/stamp';
import { Auth } from '../core/auth';
import { EventsApi } from '../core/events-api';
import { EventDatePipe, I18n, TPipe } from '../core/i18n';
import { DiscountCode, LoyaltyInfo, Visit } from '../core/models';
import { mrzLines } from '../core/passport';
import { stampFor } from '../core/stamp';

/** «Мой паспорт»: владелец и его класс слева, штампы и пустые места до следующего класса справа. */
@Component({
  selector: 'app-visits',
  imports: [RouterLink, TPipe, EventDatePipe, Guilloche, Stamp],
  template: `
    <div class="container page">
      <h1 class="page__title">{{ 'visits.title' | t }}</h1>

      @if (error()) {
        <p class="state state--error">{{ 'common.error' | t }}</p>
      } @else if (loading()) {
        <p class="state">{{ 'common.loading' | t }}</p>
      } @else {
        @if (notice(); as key) {
          <p class="form-error" role="alert">
            {{ key | t }}
            @if (key === 'visits.needWallet') {
              <a routerLink="/profile">{{ 'visits.addWallet' | t }}</a>
            }
          </p>
        }

        <div class="spread">
          <section class="holder">
            <app-guilloche />
            <div class="holder__in">
              <div class="holder__photo" aria-hidden="true">{{ initial() }}</div>
              <div class="field-view"><span>{{ 'passport.holder' | t }}</span><strong>{{ holderName() }}</strong></div>
              <div class="field-view">
                <span>{{ 'passport.wallet' | t }}</span>
                @if (wallet(); as address) {
                  <strong>{{ address }}</strong>
                } @else {
                  <strong>{{ 'passport.noWallet' | t }}</strong>
                  <a class="link" routerLink="/profile">{{ 'passport.addWallet' | t }}</a>
                }
              </div>
              <div class="field-view">
                <span>{{ 'passport.class' | t }}</span>
                <strong class="holder__class">{{ loyalty()?.current_level?.name || ('passport.noClass' | t) }}</strong>
              </div>
              <div class="field-view">
                <span>{{ 'passport.benefit' | t }}</span>
                <strong>
                  @if (loyalty()?.current_level?.discount_percent) {
                    {{ 'loyalty.discount' | t: { percent: loyalty()!.current_level!.discount_percent } }}
                  } @else {
                    {{ 'loyalty.noDiscount' | t }}
                  }
                </strong>
              </div>
            </div>
            <p class="mrz" aria-hidden="true">{{ mrz()[0] }}<br />{{ mrz()[1] }}</p>
          </section>

          <section class="stamps">
            <h2>{{ 'passport.stamps' | t }}</h2>
            <p class="stamps__summary">{{ summary() }}</p>

            <ol class="stamp-grid">
              @for (visit of ordered(); track visit.id) {
                @let status = visit.nft_reward?.status ?? 'pending';
                <li class="cell">
                  <a class="cell__art" [routerLink]="['/events', visit.event.id]">
                    @if (status === 'minted') {
                      <app-stamp [data]="stampOf(visit)" />
                    } @else {
                      <span class="slot slot--status" [class.slot--failed]="status === 'failed'">
                        @if (status === 'minting') {
                          <span class="spinner" aria-hidden="true"></span>
                        }
                        {{ 'visits.nft.' + status | t }}
                      </span>
                    }
                  </a>
                  <span class="cell__title">{{ visit.event.title }}</span>
                  @switch (status) {
                    @case ('minted') {
                      <span class="cell__meta">{{ 'passport.token' | t: { id: visit.nft_reward?.token_id ?? '' } }}</span>
                      @if (visit.nft_reward?.explorer_url; as url) {
                        <a class="link cell__link" [href]="url" target="_blank" rel="noopener">{{ 'visits.explorer' | t }}</a>
                      }
                    }
                    @case ('minting') {
                      <span class="cell__meta">{{ visit.checked_in_at | eventDate: 'day' }}</span>
                    }
                    @default {
                      <button type="button" class="btn btn--small" [disabled]="busyId() === visit.id" (click)="claim(visit)">
                        {{ (status === 'failed' ? 'visits.retry' : 'visits.claim') | t }}
                      </button>
                    }
                  }
                </li>
              }
              @for (slot of emptySlots(); track slot.index) {
                <li class="cell cell--empty">
                  <span class="cell__art"><span class="slot">{{ slot.label }}</span></span>
                </li>
              }
            </ol>

            @if (loyalty(); as data) {
              <ol class="ladder" [attr.aria-label]="'loyalty.levels' | t">
                @for (level of data.levels; track level.id) {
                  <li class="rung" [class.is-current]="data.current_level?.id === level.id" [class.is-reached]="(data.nft_count ?? 0) >= level.min_nfts">
                    <strong>{{ level.name }}</strong>
                    <span>{{ 'passport.rung' | t: { count: level.min_nfts } }}</span>
                    <span>{{ level.discount_percent ? ('passport.rungOff' | t: { percent: level.discount_percent }) : ('passport.rungNone' | t) }}</span>
                  </li>
                }
              </ol>
            }
          </section>
        </div>

        <section class="codes">
          <h2 class="section-heading">{{ 'loyalty.codes' | t }}</h2>
          @if (!discounts().length) {
            <p class="muted">{{ 'loyalty.codesEmpty' | t }}</p>
          } @else {
            <div class="stubs">
              @for (item of discounts(); track item.id) {
                <a class="stub" [class.stub--used]="item.status === 'used'" [routerLink]="['/events', item.event.id]">
                  <span>
                    <b>{{ item.code }}</b>
                    <small>{{ item.event.title }}, {{ item.event.start_at | eventDate: 'day' }}</small>
                  </span>
                  <em>−{{ item.discount_percent }}%, {{ (item.status === 'used' ? 'discount.used' : 'discount.active') | t }}</em>
                </a>
              }
            </div>
          }
        </section>
      }
    </div>
  `,
})
export class Visits implements OnDestroy {
  private api = inject(EventsApi);
  private i18n = inject(I18n);
  private auth = inject(Auth);

  protected readonly visits = signal<Visit[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);
  protected readonly notice = signal('');
  protected readonly busyId = signal<number | null>(null);
  protected readonly loyalty = signal<LoyaltyInfo | null>(null);
  protected readonly discounts = signal<DiscountCode[]>([]);
  protected readonly mintedCount = computed(
    () => this.visits().filter((visit) => visit.nft_reward?.status === 'minted').length,
  );

  /** Паспорт читается слева направо: от первого посещения к последнему */
  protected readonly ordered = computed(() => [...this.visits()].reverse());
  protected readonly mrz = computed(() => mrzLines(this.auth.user()));
  protected readonly initial = computed(() => (this.auth.user()?.username ?? '?').charAt(0).toUpperCase());
  protected readonly holderName = computed(() => {
    const user = this.auth.user();
    if (!user) return '';
    return [user.first_name, user.last_name].filter(Boolean).join(' ') || user.username;
  });
  protected readonly wallet = computed(() => {
    const address = this.auth.user()?.wallet_address ?? '';
    return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : '';
  });

  protected readonly summary = computed(() => {
    const data = this.loyalty();
    const count = data?.nft_count ?? 0;
    if (!count) return this.i18n.t('passport.summaryNone');
    if (!data?.next_level) return this.i18n.t('passport.summaryMax', { count });
    return this.i18n.t('passport.summary', {
      count,
      need: data.nfts_to_next ?? 0,
      level: data.next_level.name,
      percent: data.next_level.discount_percent,
    });
  });

  /** Пустые места до следующего класса; последнее подписано его названием */
  protected readonly emptySlots = computed(() => {
    const data = this.loyalty();
    const need = data?.next_level ? (data.nfts_to_next ?? 0) : 0;
    const pendingVisits = this.visits().length - this.mintedCount();
    const count = Math.max(0, Math.min(need - pendingVisits, 6));
    return Array.from({ length: count }, (_, index) => ({
      index,
      label: index === count - 1 && data?.next_level ? data.next_level.name : this.i18n.t('passport.slotNext'),
    }));
  });

  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    effect(() => {
      this.i18n.lang();
      this.load();
    });
  }

  private load(): void {
    // Уровень в профиле меняется после выдачи NFT — обновляем, чтобы шапка и паспорт совпадали
    this.auth.reload().subscribe({ error: () => {} });
    this.api.loyalty().subscribe({ next: (data) => this.loyalty.set(data), error: () => {} });
    this.api.myDiscounts().subscribe({ next: (res) => this.discounts.set(res.results), error: () => {} });
    this.api.visits().subscribe({
      next: (res) => {
        this.visits.set(res.results);
        this.loading.set(false);
        this.error.set(false);
        this.scheduleRefresh();
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }

  /** Пока хотя бы один NFT выдаётся, список сам обновляется каждые 4 секунды. */
  private scheduleRefresh(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = this.visits().some((visit) => visit.nft_reward?.status === 'minting')
      ? setTimeout(() => this.load(), 4000)
      : null;
  }

  protected claim(visit: Visit): void {
    this.notice.set('');
    if (!this.auth.user()?.wallet_address) {
      this.notice.set('visits.needWallet');
      return;
    }
    this.busyId.set(visit.id);
    this.api.claimNft(visit.id).subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.visits.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.scheduleRefresh();
      },
      error: (error: HttpErrorResponse) => {
        this.busyId.set(null);
        const code = error.error?.code;
        this.notice.set(
          code === 'no_wallet' ? 'visits.needWallet' : code === 'not_configured' ? 'visits.notConfigured' : 'common.error',
        );
      },
    });
  }

  protected stampOf(visit: Visit) {
    return stampFor(visit.event);
  }

  ngOnDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
  }
}
