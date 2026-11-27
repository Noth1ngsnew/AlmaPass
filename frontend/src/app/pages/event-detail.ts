import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DiscountBox } from '../components/discount-box';
import { FavoriteToggle } from '../components/favorite-toggle';
import { Stamp } from '../components/stamp';
import { Auth } from '../core/auth';
import { EventsApi } from '../core/events-api';
import { EventDatePipe, I18n, TPipe } from '../core/i18n';
import { EventItem } from '../core/models';
import { stampFor } from '../core/stamp';

@Component({
  selector: 'app-event-detail',
  imports: [RouterLink, TPipe, EventDatePipe, FavoriteToggle, DiscountBox, Stamp],
  template: `
    <div class="container detail">
      <a routerLink="/" class="back">{{ 'event.back' | t }}</a>

      @if (event(); as item) {
        <div class="detail__grid">
          <div class="detail__main">
            <div class="detail__tags">
              <span class="tag">{{ item.category.name }}</span>
              @if (item.status !== 'published') {
                <span class="tag tag--warn">{{ 'event.pending' | t }}</span>
              }
            </div>
            <h1 class="detail__title">{{ item.title }}</h1>

            <dl class="detail__facts">
              <div>
                <dt>{{ 'event.when' | t }}</dt>
                <dd>{{ item.start_at | eventDate }} – {{ item.end_at | eventDate: 'time' }}</dd>
              </div>
              <div>
                <dt>{{ 'event.where' | t }}</dt>
                <dd>{{ item.venue.name }}<small>{{ item.venue.address }}</small></dd>
              </div>
              <div>
                <dt>{{ 'event.organizer' | t }}</dt>
                <dd>
                  {{ item.organizer.name }}
                  @if (item.organizer.is_verified) {
                    <span class="verified">✓ {{ 'event.verified' | t }}</span>
                  }
                </dd>
              </div>
            </dl>

            <div class="detail__media">
              <!-- Горы Заилийского Алатау — видны, пока фото не загрузилось или если его нет -->
              <svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
                <rect width="800" height="400" fill="#2a2d4a" />
                <path d="M0 260 L120 150 L190 205 L300 90 L380 170 L460 110 L560 200 L640 140 L800 230 V400 H0Z" fill="#454a70" />
                <path d="M300 90 L330 122 L310 118 L290 130 L276 115Z M460 110 L486 136 L468 132 L452 142 L440 128Z" fill="#e9ecf5" />
                <path d="M0 320 L160 250 L300 300 L470 240 L620 300 L800 260 V400 H0Z" fill="#1a1c33" />
                <circle cx="640" cy="90" r="34" fill="#cdc3ec" opacity="0.8" />
              </svg>
              @if (item.image_url) {
                <img [src]="item.image_url" [alt]="'event.photo' | t" (load)="shown($event)" (error)="hide($event)" />
              }
            </div>
            @if (item.description) {
              <p class="detail__text">{{ item.description }}</p>
            }
          </div>

          <aside class="pass">
            <div class="pass__top">
              @if (isFree(item)) {
                <p class="pass__price"><span class="now">{{ 'event.free' | t }}</span></p>
              } @else {
                <app-discount-box [event]="item" />
              }
              @if (item.source_url) {
                <a class="btn btn--ghost btn--block" [href]="item.source_url" target="_blank" rel="noopener">{{ 'event.tickets' | t }}</a>
              }
              @if (canManage(item)) {
                <a class="btn btn--block" [routerLink]="['/events', item.id, 'qr']">{{ 'qr.open' | t }}</a>
              }
              <app-favorite-toggle [event]="item" />
            </div>

            <div class="pass__tear" aria-hidden="true"></div>

            <div class="pass__bottom">
              <app-stamp [data]="stamp(item)" [ghost]="!item.is_visited" />
              <div>
                @if (item.is_visited) {
                  <h3>{{ 'event.visited' | t }}</h3>
                  <p>{{ 'event.haveStamp' | t }}</p>
                  <a class="link" routerLink="/visits">{{ 'catalog.openPassport' | t }}</a>
                } @else {
                  <h3>{{ 'event.getStamp' | t }}</h3>
                  <p>{{ 'event.getStampText' | t: { date: (item.start_at | eventDate: 'day') } }}</p>
                  @if (!hasEnded(item)) {
                    <a class="link" routerLink="/scan">{{ 'event.scanCta' | t }}</a>
                  }
                }
              </div>
            </div>
          </aside>
        </div>
      } @else if (error()) {
        <p class="state state--error">{{ 'event.notFound' | t }}</p>
      } @else {
        <p class="state">{{ 'common.loading' | t }}</p>
      }
    </div>
  `,
})
export class EventDetail {
  private api = inject(EventsApi);
  private i18n = inject(I18n);
  private auth = inject(Auth);

  /** Параметр маршрута /events/:id */
  readonly id = input.required<string>();

  protected readonly event = signal<EventItem | null>(null);
  protected readonly error = signal(false);

  constructor() {
    effect((onCleanup) => {
      this.i18n.lang();
      this.auth.isLoggedIn();
      const sub = this.api.get(Number(this.id())).subscribe({
        next: (item) => {
          this.event.set(item);
          this.error.set(false);
        },
        error: () => this.error.set(true),
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  /** Если фото не загрузилось, видны горы-заглушка. */
  protected shown(event: Event): void {
    (event.target as HTMLElement).classList.add('is-loaded');
  }

  protected hide(event: Event): void {
    (event.target as HTMLElement).hidden = true;
  }

  /** QR-код видят организатор события и администратор. */
  protected canManage(item: EventItem): boolean {
    const user = this.auth.user();
    return !!user && (user.role === 'admin' || user.organizer_id === item.organizer.id);
  }

  protected hasEnded(item: EventItem): boolean {
    return new Date(item.end_at).getTime() < Date.now();
  }

  protected isFree(item: EventItem): boolean {
    return Number(item.price) === 0;
  }

  protected stamp(item: EventItem) {
    return stampFor(item);
  }
}
