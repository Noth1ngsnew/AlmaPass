import { EventItem } from './models';

export type StampShape = 'circle' | 'rect' | 'octagon';

/** Что напечатано на штампе события */
export interface StampData {
  title: string;
  line: string;
  date: string;
  shape: StampShape;
  tilt: number;
}

function cut(text: string, max: number): string {
  const clean = text.trim().toUpperCase();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + '…' : clean;
}

/** Штамп для события: форма и наклон зависят от id, поэтому у каждого события свой, но всегда одинаковый. */
export function stampFor(event: Pick<EventItem, 'id' | 'title' | 'venue' | 'start_at'>): StampData {
  const date = new Date(event.start_at);
  const pad = (n: number) => String(n).padStart(2, '0');
  const shapes: StampShape[] = ['circle', 'rect', 'octagon'];
  return {
    title: cut(event.venue.name, 24),
    line: cut(event.title, 20),
    date: `${pad(date.getDate())}.${pad(date.getMonth() + 1)}.${String(date.getFullYear()).slice(2)}`,
    shape: shapes[event.id % 3],
    tilt: ((event.id * 37) % 25) - 12,
  };
}
