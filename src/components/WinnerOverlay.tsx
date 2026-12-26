import type { Winner } from '../lib/api';
import type { Mode } from '../lib/bingo';

/** Nome do prêmio: "LINHA", "2ª LINHA", "3ª LINHA"… ou "CARTELA CHEIA". */
export function prizeLabel({ mode, prize }: { mode: Mode; prize: number }): string {
  if (mode === 'full') return 'CARTELA CHEIA';
  return prize > 1 ? `${prize}ª LINHA` : 'LINHA';
}

export function winnersText(winners: Winner[]): string {
  const names = winners.map((w) => w.name);
  if (names.length <= 1) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} e ${names[names.length - 1]}`;
}

interface Props {
  winners: Winner[];
  myUid?: string;
  onClose: () => void;
}

export function WinnerOverlay({ winners, myUid, onClose }: Props) {
  const iWon = winners.some((w) => w.uid === myUid);
  const plural = winners.length > 1;
  return (
    <div className="overlay" onClick={onClose} role="dialog" aria-live="assertive">
      <div className="confetti" aria-hidden>
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 10) * 0.15}s` }} />
        ))}
      </div>
      <div className="overlay-box">
        <div className="overlay-emoji">🎉</div>
        <div className="overlay-title">{iWon ? 'Você ganhou!' : 'BINGO!'}</div>
        <div className="overlay-text">
          <strong>{winnersText(winners)}</strong> {plural ? 'ganharam' : 'ganhou'} a {winners[0] && prizeLabel(winners[0])}!
        </div>
        <button className="btn btn-light" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  );
}
