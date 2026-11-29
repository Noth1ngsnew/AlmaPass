import { Component, DestroyRef, ElementRef, afterNextRender, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { LogoMark } from './components/logo';
import { Auth } from './core/auth';
import { I18n, TPipe } from './core/i18n';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, TPipe, LogoMark],
  template: `
    <!-- Неровная краска штампов: один фильтр на всё приложение -->
    <svg class="sr-defs" aria-hidden="true" focusable="false">
      <defs>
        <filter id="ink" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" result="noise" />
          <feColorMatrix in="noise" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.2 1.55" result="holes" />
          <feComposite in="SourceGraphic" in2="holes" operator="in" result="grain" />
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="1" seed="3" result="warp" />
          <feDisplacementMap in="grain" in2="warp" scale="2.2" />
        </filter>
      </defs>
    </svg>

    <header class="topbar">
      <div class="container topbar__inner">
        <a routerLink="/" class="logo" aria-label="AlmaPass"><app-logo-mark /><span class="logo__word">AlmaPass</span></a>

        <nav class="nav" [attr.aria-label]="'nav.events' | t">
          <a routerLink="/" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }">{{ 'nav.events' | t }}</a>
          @if (auth.isLoggedIn()) {
            <a routerLink="/favorites" routerLinkActive="is-active">{{ 'nav.favorites' | t }}</a>
            <a routerLink="/visits" routerLinkActive="is-active">{{ 'nav.visits' | t }}</a>
            <a routerLink="/scan" routerLinkActive="is-active">{{ 'nav.scan' | t }}</a>
            <a routerLink="/organizer" routerLinkActive="is-active">{{ 'nav.organizer' | t }}</a>
          }
        </nav>

        <form class="search-box" role="search" (ngSubmit)="search()">
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
            <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
          </svg>
          <input type="search" name="q" [(ngModel)]="query" [placeholder]="'nav.search' | t" [attr.aria-label]="'nav.search' | t" />
        </form>

        <a routerLink="/search" class="search-link" [attr.aria-label]="'nav.search' | t" [title]="'nav.search' | t">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
        </a>

        <div class="topbar__right">
          <div class="lang" role="group" aria-label="Language">
            @for (item of i18n.languages; track item.code) {
              <button type="button" [class.is-active]="i18n.lang() === item.code" [attr.aria-pressed]="i18n.lang() === item.code" (click)="auth.setLanguage(item.code)">
                {{ item.label }}
              </button>
            }
          </div>
          @if (auth.user(); as user) {
            <a routerLink="/profile" class="topbar__user" [title]="'nav.profile' | t">
              <span class="topbar__avatar" aria-hidden="true">{{ user.username.charAt(0).toUpperCase() }}</span>
              <span class="topbar__name">{{ user.username }}</span>
            </a>
          } @else {
            <a routerLink="/login" class="btn btn--ghost btn--small">{{ 'nav.login' | t }}</a>
            <a routerLink="/register" class="btn btn--small topbar__register">{{ 'nav.register' | t }}</a>
          }
        </div>
      </div>
    </header>

    <main><router-outlet /></main>

    <footer class="footer">
      <div class="container">{{ 'footer.text' | t }}</div>
    </footer>

    <!-- Нижняя панель на телефоне -->
    <nav class="tabbar" [attr.aria-label]="'nav.events' | t">
      <a routerLink="/" routerLinkActive="is-active" [routerLinkActiveOptions]="{ exact: true }">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16v4a2 2 0 0 0 0 4v4H4v-4a2 2 0 0 0 0-4z" /></svg>
        {{ 'nav.events' | t }}
      </a>
      <a routerLink="/search" routerLinkActive="is-active">
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4-4" /></svg>
        {{ 'search.title' | t }}
      </a>
      @if (auth.isLoggedIn()) {
        <a routerLink="/scan" routerLinkActive="is-active">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4M8 12h8" /></svg>
          {{ 'nav.scan' | t }}
        </a>
        <a routerLink="/visits" routerLinkActive="is-active">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="18" rx="2" /><circle cx="12" cy="11" r="3" /></svg>
          {{ 'tab.passport' | t }}
        </a>
        <a routerLink="/profile" routerLinkActive="is-active">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
          {{ 'nav.profile' | t }}
        </a>
      } @else {
        <a routerLink="/login" routerLinkActive="is-active">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="9" r="4" /><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6" /></svg>
          {{ 'nav.login' | t }}
        </a>
      }
    </nav>
  `,
})
export class App {
  protected auth = inject(Auth);
  protected i18n = inject(I18n);
  private router = inject(Router);

  protected query = '';

  constructor() {
    // Шапка подстраивается под длину текста: в казахском и русском пункты длиннее
    const host = inject(ElementRef<HTMLElement>);
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const bar = host.nativeElement.querySelector('.topbar__inner') as HTMLElement | null;
      if (!bar) return;
      this.bar = bar;
      const observer = new ResizeObserver(() => this.fitTopbar());
      observer.observe(bar);
      destroyRef.onDestroy(() => observer.disconnect());
      document.fonts?.ready.then(() => this.fitTopbar());
    });
    effect(() => {
      this.i18n.lang();
      this.auth.user();
      requestAnimationFrame(() => this.fitTopbar());
    });
  }

  private bar: HTMLElement | null = null;

  /** Сворачивает элементы шапки по очереди, пока всё не поместится в одну строку. */
  private fitTopbar(): void {
    const bar = this.bar;
    if (!bar) return;
    for (let level = 0; level <= 4; level++) {
      bar.dataset['fit'] = String(level);
      if (bar.scrollWidth <= bar.clientWidth) return;
    }
  }

  protected search(): void {
    const q = this.query.trim();
    if (q) this.router.navigate(['/search'], { queryParams: { q } });
  }
}
