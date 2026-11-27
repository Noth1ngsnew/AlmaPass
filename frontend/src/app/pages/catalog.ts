import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { EventCard } from '../components/event-card';
import { Guilloche } from '../components/guilloche';
import { Stamp } from '../components/stamp';
import { Auth } from '../core/auth';
import { EventsApi } from '../core/events-api';
import { I18n, TPipe } from '../core/i18n';
import { Category, EventItem, Visit } from '../core/models';
import { mrzLines } from '../core/passport';
import { stampFor } from '../core/stamp';

const PAGE_SIZE = 12;

@Component({
  selector: 'app-catalog',
  imports: [FormsModule, RouterLink, TPipe, EventCard, Guilloche, Stamp],
  template: `
    <section class="container hero">
      <div class="hero__text">
        <h1 class="hero__title">{{ 'catalog.title' | t }}</h1>
        <p class="hero__lead">{{ 'catalog.subtitle' | t }}</p>
        <div class="hero__actions">
          <a class="btn" href="#events" (click)="scrollToList($event)">{{ 'catalog.findEvent' | t }}</a>
          @if (auth.isLoggedIn()) {
            <a class="btn btn--ghost" routerLink="/visits">{{ 'catalog.openPassport' | t }}</a>
          } @else {
            <a class="btn btn--ghost" routerLink="/register">{{ 'catalog.createPassport' | t }}</a>
          }
        </div>
      </div>

      <a class="passport-page" [routerLink]="auth.isLoggedIn() ? '/visits' : '/register'" [attr.aria-label]="'nav.visits' | t">
        <app-guilloche />
        <span class="passport-page__head">
          <span>{{ owner() }}</span>
          <span>{{ 'passport.count' | t: { count: stampCount() } }}</span>
        </span>
        @for (item of heroStamps(); track item.id; let i = $index) {
          <app-stamp [class]="'passport-page__spot passport-page__spot--' + (i + 1)" [class.stamp--new]="i === heroStamps().length - 1" [data]="item.stamp" />
        }
        @for (slot of heroSlots(); track slot; let i = $index) {
          <span [class]="'slot passport-page__spot passport-page__spot--' + (heroStamps().length + i + 1)">
            {{ (stampCount() === 0 && i === 0 ? 'passport.firstStamp' : 'passport.nextStamp') | t }}
          </span>
        }
        <span class="mrz" aria-hidden="true">{{ mrz()[0] }}<br />{{ mrz()[1] }}</span>
      </a>
    </section>

    <section class="container" id="events">
      <div class="filters">
        <div class="cats" role="group" [attr.aria-label]="'form.category' | t">
          <button type="button" class="cat" [class.is-active]="!category()" [attr.aria-pressed]="!category()" (click)="setCategory('')">
            {{ 'catalog.all' | t }}
          </button>
          @for (item of categories(); track item.id) {
            <button type="button" class="cat" [class.is-active]="category() === item.slug" [attr.aria-pressed]="category() === item.slug" (click)="setCategory(item.slug)">
              {{ item.name }}
            </button>
          }
        </div>

        <div class="filters__row">
          <label class="field field--inline">
            <span>{{ 'catalog.from' | t }}</span>
            <input type="date" [ngModel]="dateFrom()" (ngModelChange)="dateFrom.set($event); page.set(1)" />
          </label>
          <label class="field field--inline">
            <span>{{ 'catalog.to' | t }}</span>
            <input type="date" [ngModel]="dateTo()" (ngModelChange)="dateTo.set($event); page.set(1)" />
          </label>
          <label class="chip-check">
            <input type="checkbox" [ngModel]="freeOnly()" (ngModelChange)="freeOnly.set($event); page.set(1)" />
            <span>{{ 'catalog.freeOnly' | t }}</span>
          </label>
          @if (hasFilters()) {
            <button type="button" class="btn btn--ghost btn--small" (click)="reset()">{{ 'catalog.reset' | t }}</button>
          }
        </div>
      </div>

      @if (scopeLabel(); as label) {
        <div class="scope">
          <span>{{ label }}</span>
          <a routerLink="/" [attr.aria-label]="'catalog.reset' | t">×</a>
        </div>
      }

      <div class="list-head">
        <h2>{{ 'catalog.listTitle' | t }}</h2>
        @if (!loading() || events().length) {
          <span>{{ 'catalog.count' | t: { count: count() } }}</span>
        }
      </div>

      @if (error()) {
        <p class="state state--error">{{ 'common.error' | t }}</p>
      } @else if (loading() && !events().length) {
        <p class="state">{{ 'common.loading' | t }}</p>
      } @else if (!events().length) {
        <p class="state">{{ 'catalog.empty' | t }}</p>
      } @else {
        <div class="tickets" [class.is-loading]="loading()">
          @for (event of events(); track event.id) {
            <app-event-card [event]="event" />
          }
        </div>

        @if (totalPages() > 1) {
          <nav class="pager">
            <button type="button" class="btn btn--ghost btn--small" [disabled]="page() === 1" (click)="page.set(page() - 1)">
              {{ 'catalog.prev' | t }}
            </button>
            <span>{{ 'catalog.page' | t: { page: page(), total: totalPages() } }}</span>
            <button type="button" class="btn btn--ghost btn--small" [disabled]="page() === totalPages()" (click)="page.set(page() + 1)">
              {{ 'catalog.next' | t }}
            </button>
          </nav>
        }
      }
    </section>
  `,
})
export class Catalog {
  private api = inject(EventsApi);
  private i18n = inject(I18n);
  protected auth = inject(Auth);

  /** Параметры адреса ?venue=3 или ?organizer=2 — приходят со страницы поиска */
  readonly venue = input<string>();
  readonly organizer = input<string>();
  private readonly scopeName = signal('');
  protected readonly scopeLabel = computed(() => {
    const name = this.scopeName();
    if (!name) return '';
    return this.i18n.t(this.venue() ? 'catalog.venueFilter' : 'catalog.organizerFilter', { name });
  });

  /** Страница паспорта в шапке: последние три штампа пользователя */
  private readonly visits = signal<Visit[]>([]);
  protected readonly stampCount = computed(() => this.auth.user()?.loyalty?.nft_count ?? 0);
  protected readonly heroStamps = computed(() =>
    this.visits()
      .filter((visit) => visit.nft_reward?.status === 'minted')
      .slice(0, 3)
      .reverse()
      .map((visit) => ({ id: visit.id, stamp: stampFor(visit.event) })),
  );
  protected readonly heroSlots = computed(() => Array.from({ length: Math.max(1, 3 - this.heroStamps().length) }, (_, i) => i));
  protected readonly owner = computed(() => {
    const user = this.auth.user();
    return user ? this.i18n.t('passport.of', { name: user.first_name || user.username }) : this.i18n.t('passport.yours');
  });
  protected readonly mrz = computed(() => mrzLines(this.auth.user()));

  protected readonly categories = signal<Category[]>([]);
  protected readonly events = signal<EventItem[]>([]);
  protected readonly count = signal(0);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  protected readonly category = signal('');
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly freeOnly = signal(false);
  protected readonly page = signal(1);

  protected readonly totalPages = computed(() => Math.max(1, Math.ceil(this.count() / PAGE_SIZE)));
  protected readonly hasFilters = computed(
    () => !!(this.category() || this.dateFrom() || this.dateTo() || this.freeOnly()),
  );

  constructor() {
    // Названия категорий зависят от языка
    effect(() => {
      this.i18n.lang();
      this.api.categories().subscribe({ next: (items) => this.categories.set(items), error: () => {} });
    });

    // Название площадки или организатора для подписи фильтра
    effect((onCleanup) => {
      const venue = this.venue();
      const organizer = this.organizer();
      untracked(() => {
        this.scopeName.set('');
        this.page.set(1);
      });
      const request: Observable<{ name: string }> | null = venue
        ? this.api.venue(venue)
        : organizer
          ? this.api.organizer(organizer)
          : null;
      const sub = request?.subscribe({ next: (item) => this.scopeName.set(item.name), error: () => {} });
      onCleanup(() => sub?.unsubscribe());
    });

    effect((onCleanup) => {
      this.i18n.lang();
      if (!this.auth.isLoggedIn()) {
        this.visits.set([]);
        return;
      }
      const sub = this.api.visits().subscribe({ next: (res) => this.visits.set(res.results), error: () => {} });
      onCleanup(() => sub.unsubscribe());
    });

    // Список перезагружается при смене фильтров, страницы, языка и после входа (отметки избранного)
    effect((onCleanup) => {
      this.i18n.lang();
      this.auth.isLoggedIn();
      const filters = {
        category: this.category(),
        venue: this.venue(),
        organizer: this.organizer(),
        date_from: this.dateFrom(),
        date_to: this.dateTo(),
        free: this.freeOnly(),
        page: this.page(),
      };
      untracked(() => this.loading.set(true));
      const sub = this.api.list(filters).subscribe({
        next: (res) => {
          this.events.set(res.results);
          this.count.set(res.count);
          this.error.set(false);
          this.loading.set(false);
        },
        error: () => {
          this.error.set(true);
          this.loading.set(false);
        },
      });
      onCleanup(() => sub.unsubscribe());
    });
  }

  protected scrollToList(event: MouseEvent): void {
    event.preventDefault();
    document.getElementById('events')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  protected setCategory(slug: string): void {
    this.category.set(slug);
    this.page.set(1);
  }

  protected reset(): void {
    this.category.set('');
    this.dateFrom.set('');
    this.dateTo.set('');
    this.freeOnly.set(false);
    this.page.set(1);
  }
}
