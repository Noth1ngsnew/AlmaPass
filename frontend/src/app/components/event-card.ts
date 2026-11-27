import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { EventDatePipe, I18n, TPipe } from '../core/i18n';
import { EventItem } from '../core/models';
import { stampFor } from '../core/stamp';
import { FavoriteToggle } from './favorite-toggle';
import { Stamp } from './stamp';

/** Событие в списке — билет с отрывным корешком-датой и местом для штампа. */
@Component({
  selector: 'app-event-card',
  imports: [RouterLink, TPipe, EventDatePipe, FavoriteToggle, Stamp],
  template: `
    @let item = event();
    <article class="ticket" [class.ticket--ended]="ended()">
      <div class="ticket__date" aria-hidden="true">
        <span class="ticket__day">{{ day() }}</span>
        <span class="ticket__month">{{ dateLabel() }}</span>
      </div>

      <div class="ticket__main">
        @if (live()) {
          <span class="live">{{ 'ticket.live' | t }}</span>
        } @else if (ended()) {
          <span class="ticket__ended">{{ 'ticket.ended' | t }}</span>
        }
        <h3 class="ticket__title">
          <a [routerLink]="['/events', item.id]">{{ item.title }}</a>
        </h3>
        <p class="ticket__meta">
          <span>{{ item.venue.name }}</span>
          <span>{{ item.start_at | eventDate: 'time' }}</span>
          <span>{{ item.category.name }}</span>
        </p>
      </div>

      <div class="ticket__side">
        <p class="price" [class.price--free]="isFree()">
          {{ isFree() ? ('event.free' | t) : money(item.price) + ' ₸' }}
          @if (memberPrice(); as member) {
            <small>{{ 'ticket.memberPrice' | t: { price: member.price, level: member.level } }}</small>
          }
        </p>
        <div class="ticket__actions">
          @if (item.is_visited) {
            <app-stamp class="stamp--mini" [data]="stamp()" [attr.title]="'ticket.collected' | t" />
          } @else {
            <span class="slot slot--mini" aria-hidden="true">{{ 'ticket.slot' | t }}</span>
          }
          <app-favorite-toggle [event]="item" compact (changed)="changed.emit($event)" />
        </div>
      </div>
    </article>
  `,
})
export class EventCard {
  private auth = inject(Auth);
  private i18n = inject(I18n);

  readonly event = input.required<EventItem>();
  readonly changed = output<boolean>();

  protected readonly stamp = computed(() => stampFor(this.event()));
  protected readonly day = computed(() => new Date(this.event().start_at).getDate());
  protected readonly ended = computed(() => new Date(this.event().end_at).getTime() < Date.now());
  protected readonly live = computed(() => {
    const now = Date.now();
    return new Date(this.event().start_at).getTime() <= now && now <= new Date(this.event().end_at).getTime();
  });

  /** «нояб., сб» или «нояб., сегодня» на языке интерфейса */
  protected readonly dateLabel = computed(() => {
    const date = new Date(this.event().start_at);
    const isToday = date.toDateString() === new Date().toDateString();
    const weekday = isToday ? this.i18n.t('ticket.today') : this.i18n.formatDate(date, 'weekday');
    return `${this.i18n.formatDate(date, 'month')}, ${weekday}`;
  });

  /** Цена со скидкой по уровню пользователя, если она действует на это событие */
  protected readonly memberPrice = computed(() => {
    const item = this.event();
    const loyalty = this.auth.user()?.loyalty;
    const price = Number(item.price);
    if (!loyalty?.discount_percent || !item.nft_discount || !price || this.ended()) return null;
    return { price: this.money(Math.round((price * (100 - loyalty.discount_percent)) / 100)), level: loyalty.level };
  });

  protected isFree(): boolean {
    return Number(this.event().price) === 0;
  }

  protected money(value: string | number): string {
    return Number(value).toLocaleString('ru-RU');
  }
}
