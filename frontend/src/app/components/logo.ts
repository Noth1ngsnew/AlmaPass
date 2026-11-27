import { Component } from '@angular/core';

/** Знак AlmaPass: маленькая печать с яблоком — символом Алматы. */
@Component({
  selector: 'app-logo-mark',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 30 30" width="30" height="30">
      <circle cx="15" cy="15" r="13.5" fill="none" stroke="currentColor" stroke-width="2" />
      <circle cx="15" cy="15" r="10" fill="none" stroke="currentColor" stroke-width="0.8" />
      <path
        d="M15 11.5c-2-1.4-5.2-.4-5.2 3 0 3.3 2.3 6.2 3.8 6.2.7 0 1-.4 1.4-.4s.7.4 1.4.4c1.5 0 3.8-2.9 3.8-6.2 0-3.4-3.2-4.4-5.2-3z"
        fill="currentColor"
      />
      <path d="M15 11.3c.2-1.6 1.2-2.6 2.6-2.8" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" />
    </svg>
  `,
})
export class LogoMark {}
