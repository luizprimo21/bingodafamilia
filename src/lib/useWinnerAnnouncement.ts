import { useEffect, useRef, useState } from 'react';
import type { Game, Winner } from './api';
import { playWinSound } from './device';

/**
 * Mostra a comemoração (com som) quando um novo vencedor é confirmado.
 * Ao abrir ou recarregar a página, vencedores que já existiam não disparam a comemoração.
 */
export function useWinnerAnnouncement(game: Game | null | undefined) {
  const seen = useRef<{ round: number; count: number } | null>(null);
  const [shown, setShown] = useState<Winner[] | null>(null);

  useEffect(() => {
    if (!game) return;
    const prev = seen.current;
    seen.current = { round: game.round, count: game.winners.length };
    if (!prev) return; // primeira leitura
    const prevCount = prev.round === game.round ? prev.count : 0;
    if (game.winners.length > prevCount) {
      const latestMode = game.winners[game.winners.length - 1].mode;
      setShown(game.winners.filter((w) => w.mode === latestMode));
      playWinSound();
    } else if (prev.round !== game.round) {
      setShown(null);
    }
  }, [game]);

  return { shown, close: () => setShown(null) };
}
