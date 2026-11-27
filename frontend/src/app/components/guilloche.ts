import { Component } from '@angular/core';

/** Гильош — тонкий волнистый узор паспортной бумаги. Рисуется один раз и растягивается по блоку. */
function band(baseY: number, amp: number, period: number, colorIndex: number) {
  return Array.from({ length: 20 }, (_, k) => {
    let d = '';
    for (let x = 0; x <= 600; x += 6) {
      const y = baseY + Math.sin(x / period + k * 0.29) * amp + Math.sin(x / 113 + k * 0.6) * 12 + (k - 10) * 1.5;
      d += `${x ? 'L' : 'M'}${x},${y.toFixed(1)}`;
    }
    return { d, colorIndex };
  });
}

const PATHS = [...band(90, 24, 36, 0), ...band(215, 30, 46, 1)];

@Component({
  selector: 'app-guilloche',
  host: { class: 'guilloche', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 600 300" preserveAspectRatio="none">
      @for (path of paths; track $index) {
        <path [attr.d]="path.d" [class]="path.colorIndex ? 'guilloche__violet' : 'guilloche__green'" />
      }
    </svg>
  `,
})
export class Guilloche {
  protected readonly paths = PATHS;
}
