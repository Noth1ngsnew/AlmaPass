import { User } from './models';

const LINE = 30;

function mrzPart(text: string): string {
  // Машиночитаемая строка паспорта: только латиница и цифры, остальное — «<»
  return text.toUpperCase().replace(/[^A-Z0-9]+/g, '<').replace(/^<+|<+$/g, '');
}

function pad(text: string): string {
  return (text + '<'.repeat(LINE)).slice(0, LINE);
}

/** Две строки в стиле нижней части паспорта: имя и уровень владельца. */
export function mrzLines(user: User | null): [string, string] {
  if (!user) return [pad('P<KAZALMAPASS<<'), pad('0000')];
  const last = mrzPart(user.last_name);
  const first = mrzPart(user.first_name) || mrzPart(user.username) || 'HOLDER';
  const name = last ? `${last}<<${first}` : first;
  const loyalty = user.loyalty;
  const count = String(loyalty?.nft_count ?? 0).padStart(4, '0');
  const level = loyalty?.level ? `${loyalty.level.toUpperCase()}<${loyalty.discount_percent}` : '';
  return [pad(`P<KAZALMAPASS<<${name}`), pad(`${count}${level}`)];
}
