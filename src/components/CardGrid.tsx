import { FREE_INDEX, LETTERS, type Card, type CellState } from '../lib/bingo';

interface Props {
  card: Card;
  /** Modo jogador: células marcadas. */
  marked?: number[];
  /** Modo admin: estado de conferência de cada célula. */
  states?: CellState[];
  highlight?: number[];
  onToggle?: (index: number) => void;
  size?: 'large' | 'small';
}

export function CardGrid({ card, marked, states, highlight, onToggle, size = 'large' }: Props) {
  const m = new Set(marked ?? []);
  const h = new Set(highlight ?? []);
  return (
    <div className={`card card-${size}`}>
      {LETTERS.map((l) => (
        <div key={l} className="card-head">
          {l}
        </div>
      ))}
      {card.map((n, i) => {
        const free = i === FREE_INDEX;
        const state = states?.[i];
        const cls = [
          'cell',
          free && 'cell-free',
          !states && !free && m.has(i) && 'cell-marked',
          state && `cell-${state}`,
          h.has(i) && 'cell-win',
        ]
          .filter(Boolean)
          .join(' ');
        const label = free ? '★' : String(n);
        if (onToggle && !free) {
          return (
            <button key={i} className={cls} onClick={() => onToggle(i)} aria-pressed={m.has(i)} aria-label={`Número ${n}`}>
              {label}
            </button>
          );
        }
        return (
          <div key={i} className={cls}>
            {label}
          </div>
        );
      })}
    </div>
  );
}
