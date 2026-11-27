import { Component, computed, input } from '@angular/core';
import { StampData } from '../core/stamp';

let nextId = 0;

/** Штамп посещения в стиле паспортной печати фиолетовыми чернилами. */
@Component({
  selector: 'app-stamp',
  host: {
    class: 'stamp',
    '[class.stamp--rect]': 'data().shape === "rect"',
    '[class.stamp--ghost]': 'ghost()',
    '[style.--tilt]': 'data().tilt + "deg"',
    role: 'img',
    '[attr.aria-label]': 'data().line + ", " + data().date',
  },
  template: `
    @let d = data();
    @let g = geometry();
    <svg [attr.viewBox]="'0 0 ' + g.w + ' ' + g.h" aria-hidden="true">
      <g filter="url(#ink)">
        @if (d.shape === 'rect') {
          <rect x="3" y="3" [attr.width]="g.w - 6" [attr.height]="g.h - 6" rx="9" class="stamp__thick" />
          <rect x="11" y="11" [attr.width]="g.w - 22" [attr.height]="g.h - 22" rx="4" class="stamp__thin" />
          <text [attr.x]="g.w / 2" y="40" text-anchor="middle" class="stamp__head" [attr.textLength]="d.title.length > 13 ? 128 : null" lengthAdjust="spacingAndGlyphs">{{ d.title }}</text>
        } @else {
          <polygon [attr.points]="g.outer" class="stamp__thick" />
          <polygon [attr.points]="g.inner" class="stamp__thin" />
          <path [attr.id]="arcId" [attr.d]="g.arc" fill="none" />
          <text class="stamp__ring"><textPath [attr.href]="'#' + arcId" startOffset="25%" text-anchor="middle">{{ d.title }}</textPath></text>
          <text class="stamp__ring"><textPath [attr.href]="'#' + arcId" startOffset="75%" text-anchor="middle">★ ALMATY ★</textPath></text>
        }
        <text [attr.x]="g.w / 2" [attr.y]="g.dateY" text-anchor="middle" class="stamp__date">{{ d.date }}</text>
        <text [attr.x]="g.w / 2" [attr.y]="g.dateY + 20" text-anchor="middle" class="stamp__line" [attr.textLength]="d.line.length > g.lineChars ? g.lineWidth : null" lengthAdjust="spacingAndGlyphs">{{ d.line }}</text>
      </g>
    </svg>
  `,
})
export class Stamp {
  readonly data = input.required<StampData>();
  /** Бледный «предпросмотр» штампа, который ещё предстоит получить */
  readonly ghost = input(false);

  protected readonly arcId = `stamp-arc-${nextId++}`;

  protected readonly geometry = computed(() => {
    const shape = this.data().shape;
    const w = 160;
    const h = shape === 'rect' ? 124 : 160;
    const cx = w / 2;
    const cy = h / 2;
    const r = 76;
    const sides = shape === 'octagon' ? 8 : 72;
    const offset = shape === 'octagon' ? Math.PI / 8 : 0;
    const poly = (radius: number) =>
      Array.from({ length: sides }, (_, i) => {
        const a = (Math.PI * 2 * i) / sides + offset;
        return `${(cx + radius * Math.cos(a)).toFixed(1)},${(cy + radius * Math.sin(a)).toFixed(1)}`;
      }).join(' ');
    const tr = r * 0.84;
    return {
      w,
      h,
      outer: poly(r),
      inner: poly(r * 0.7),
      arc: `M ${cx - tr},${cy} A ${tr},${tr} 0 1 1 ${cx + tr},${cy} A ${tr},${tr} 0 1 1 ${cx - tr},${cy}`,
      dateY: shape === 'rect' ? 74 : cy + 2,
      // Сколько символов строки помещается без сжатия и до какой ширины сжимать
      lineChars: shape === 'rect' ? 18 : 13,
      lineWidth: shape === 'rect' ? 126 : 92,
    };
  });
}
