import { Injectable, Pipe, PipeTransform, inject, signal } from '@angular/core';
import { Lang } from './models';
import { TRANSLATIONS } from './translations';

const STORAGE_KEY = 'almapass.lang';

// В Chrome нет казахских данных для дат (выводит «M11», «Fri»), поэтому названия свои
const KK_MONTHS = ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'];
const KK_MONTHS_SHORT = ['қаң.', 'ақп.', 'нау.', 'сәу.', 'мам.', 'мау.', 'шіл.', 'там.', 'қыр.', 'қаз.', 'қар.', 'жел.'];
const KK_WEEKDAYS_SHORT = ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'];

export type DateMode = 'full' | 'day' | 'time' | 'month' | 'weekday';

@Injectable({ providedIn: 'root' })
export class I18n {
  readonly languages: { code: Lang; label: string }[] = [
    { code: 'en', label: 'EN' },
    { code: 'ru', label: 'RU' },
    { code: 'kk', label: 'KZ' },
  ];
  readonly lang = signal<Lang>(this.initial());

  set(lang: Lang): void {
    this.lang.set(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      /* хранилище может быть недоступно */
    }
    document.documentElement.lang = lang;
  }

  /** Перевод по ключу; если перевода нет, показывается английский текст. */
  t(key: string, params?: Record<string, string | number>): string {
    let text = TRANSLATIONS[this.lang()][key] ?? TRANSLATIONS.en[key] ?? key;
    for (const [name, value] of Object.entries(params ?? {})) {
      text = text.replace(`{${name}}`, String(value));
    }
    return text;
  }

  /** Дата на языке интерфейса. full: «пт, 27 ноября, 15:37», day: «27 нояб.», time, month, weekday. */
  formatDate(value: Date, mode: DateMode): string {
    const time = () => new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit' }).format(value);
    if (this.lang() === 'kk') {
      switch (mode) {
        case 'time':
          return time();
        case 'month':
          return KK_MONTHS_SHORT[value.getMonth()];
        case 'weekday':
          return KK_WEEKDAYS_SHORT[value.getDay()];
        case 'day':
          return `${value.getDate()} ${KK_MONTHS_SHORT[value.getMonth()]}`;
        default:
          return `${KK_WEEKDAYS_SHORT[value.getDay()]}, ${value.getDate()} ${KK_MONTHS[value.getMonth()]}, ${time()}`;
      }
    }
    const options: Record<DateMode, Intl.DateTimeFormatOptions> = {
      full: { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' },
      day: { day: 'numeric', month: 'short' },
      time: { hour: '2-digit', minute: '2-digit' },
      month: { month: 'short' },
      weekday: { weekday: 'short' },
    };
    return new Intl.DateTimeFormat(this.locale(), options[mode]).format(value);
  }

  /** Локаль для дат и чисел. */
  locale(): string {
    return { en: 'en-GB', ru: 'ru-RU', kk: 'kk-KZ' }[this.lang()];
  }

  private initial(): Lang {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === 'en' || saved === 'ru' || saved === 'kk') return saved;
    } catch {
      /* ignore */
    }
    return 'en';
  }
}

@Pipe({ name: 't', pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);

  transform(key: string, params?: Record<string, string | number>): string {
    return this.i18n.t(key, params);
  }
}

/** Дата в формате текущего языка: «14 ноября, 19:00». */
@Pipe({ name: 'eventDate', pure: false })
export class EventDatePipe implements PipeTransform {
  private i18n = inject(I18n);

  transform(value: string, mode: 'full' | 'day' | 'time' = 'full'): string {
    return this.i18n.formatDate(new Date(value), mode);
  }
}
