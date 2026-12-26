import { useEffect, useMemo, useRef, useState } from 'react';
import { CardGrid } from '../components/CardGrid';
import { prizeLabel, WinnerOverlay, winnersText } from '../components/WinnerOverlay';
import {
  becomeAdmin,
  checkPlayer,
  confirmWinner,
  continueRound,
  currentWinners,
  drawNumber,
  endRound,
  newGame,
  removePlayer,
  startRound,
  syncLatePlayers,
  undoLastNumber,
  useDrawn,
  useGame,
  usePlayers,
  type Game,
  type Player,
} from '../lib/api';
import { cellStates, drawNext, LETTERS, letterFor } from '../lib/bingo';
import { unlockAudio, useWakeLock } from '../lib/device';
import { ensureUser } from '../lib/firebase';
import { useWinnerAnnouncement } from '../lib/useWinnerAnnouncement';

type AuthState = 'loading' | 'ok' | 'nokey' | 'denied' | 'offline';

export function AdminPage() {
  const [auth, setAuth] = useState<AuthState>('loading');

  useEffect(() => {
    const key = decodeURIComponent(window.location.hash.slice(1)).trim();
    if (!key) {
      setAuth('nokey');
      return;
    }
    ensureUser()
      .then((u) => becomeAdmin(u.uid, key))
      .then(() => setAuth('ok'))
      .catch((e: { code?: string }) => setAuth(e?.code === 'permission-denied' ? 'denied' : 'offline'));
  }, []);

  if (auth !== 'ok') {
    const msg = {
      loading: 'Conectando…',
      nokey: 'Link de administrador incompleto. Use o link com a chave secreta (…/admin#sua-chave).',
      denied: 'Chave de administrador inválida.',
      offline: 'Não foi possível conectar. Verifique a internet e recarregue.',
    }[auth];
    return (
      <main className="screen center">
        <h1 className="logo">🎄 Bingo da Família</h1>
        <p className="muted">{msg}</p>
      </main>
    );
  }
  return <AdminConsole />;
}

function AdminConsole() {
  const game = useGame();
  const players = usePlayers(true);
  const drawn = useDrawn(true);
  const announcement = useWinnerAnnouncement(game);
  const [openUid, setOpenUid] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useWakeLock(Boolean(game && game.status !== 'idle'));

  // Quem entrou atrasado recebe os números já sorteados marcados.
  const syncing = useRef(false);
  const [syncTick, setSyncTick] = useState(0);
  useEffect(() => {
    if (!game || drawn === undefined) return;
    if (syncing.current) {
      // Já tem uma sincronização em andamento: tenta de novo quando ela terminar.
      const t = setTimeout(() => setSyncTick((n) => n + 1), 500);
      return () => clearTimeout(t);
    }
    syncing.current = true;
    syncLatePlayers(game, players, drawn)
      .catch(() => {})
      .finally(() => {
        syncing.current = false;
      });
  }, [game, players, drawn, syncTick]);

  const checks = useMemo(() => {
    const map = new Map<string, ReturnType<typeof checkPlayer>>();
    if (!game || !drawn) return map;
    for (const p of players) map.set(p.uid, checkPlayer(game, p, drawn));
    return map;
  }, [players, drawn, game]);

  if (!game || drawn === undefined) {
    return (
      <main className="screen center">
        <p className="muted">Carregando…</p>
      </main>
    );
  }

  const sorted = [...players].sort((a, b) => {
    const ca = checks.get(a.uid)?.complete ? 0 : 1;
    const cb = checks.get(b.uid)?.complete ? 0 : 1;
    return ca - cb || a.name.localeCompare(b.name, 'pt-BR');
  });
  const completed = sorted.filter((p) => checks.get(p.uid)?.complete);
  const last = drawn[drawn.length - 1];
  const open = players.find((p) => p.uid === openUid) ?? null;

  const run = async (fn: () => Promise<void>) => {
    unlockAudio();
    setBusy(true);
    try {
      await fn();
    } catch {
      alert('Algo deu errado. Verifique a internet e tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  const onDraw = () =>
    run(async () => {
      const n = drawNext(drawn);
      if (n !== null) await drawNumber(drawn, n);
    });

  const onUndo = () => {
    if (!confirm(`Desfazer o último número (${letterFor(last)} ${last})?`)) return;
    void run(() => undoLastNumber(drawn));
  };

  const onNewGame = () => {
    if (!confirm('Começar um NOVO JOGO? Todos os jogadores e o histórico serão apagados.')) return;
    void run(() => newGame(players));
  };

  const playerLink = `${window.location.origin}/`;

  return (
    <main className="screen admin">
      <header className="top">
        <div className="logo-small">🎄 Bingo da Família · Admin</div>
        <div className="muted small">{players.length} jogador(es)</div>
      </header>

      {game.status === 'idle' ? (
        <section className="panel center-text">
          <p className="muted">{game.round === 0 ? 'Nenhuma rodada ainda.' : `Rodada ${game.round} encerrada.`}</p>
          <button className="btn btn-primary btn-big" disabled={busy || players.length === 0} onClick={() => run(() => startRound(game, players))}>
            Começar rodada {game.round + 1}
          </button>
          {players.length === 0 && <p className="muted small">Aguardando jogadores entrarem pelo link.</p>}
        </section>
      ) : (
        <>
          <div className={`mode mode-${game.mode}`}>
            Rodada {game.round} · Vale <strong>{prizeLabel(game)}</strong>
          </div>

          <section className="draw">
            {last ? (
              <div className="draw-number" key={last}>
                <span className="draw-letter">{letterFor(last)}</span>
                <span className="draw-value">{last}</span>
              </div>
            ) : (
              <div className="draw-empty">Nenhum número sorteado</div>
            )}
            <div className="muted small">{drawn.length} de 75 sorteados</div>
            {game.status === 'playing' && (
              <div className="draw-actions">
                <button className="btn btn-primary btn-big" disabled={busy || drawn.length >= 75} onClick={onDraw}>
                  🎱 Sortear
                </button>
                {drawn.length > 0 && (
                  <button className="btn btn-ghost" disabled={busy} onClick={onUndo}>
                    ↩ Desfazer último
                  </button>
                )}
              </div>
            )}
          </section>

          {game.status === 'won' && <WonPanel game={game} busy={busy} run={run} />}

          {completed.length > 0 && (
            <section className="alert">
              <div className="alert-title">🔔 Completaram a {prizeLabel(game)}</div>
              <div className="alert-list">
                {completed.map((p) => (
                  <button key={p.uid} className="chip chip-alert" onClick={() => setOpenUid(p.uid)}>
                    ✅ {p.name}
                  </button>
                ))}
              </div>
            </section>
          )}

          <Board drawn={drawn} />
        </>
      )}

      <section className="panel">
        <h2 className="panel-title">Jogadores</h2>
        {sorted.length === 0 && <p className="muted small">Ninguém entrou ainda.</p>}
        <ul className="players">
          {sorted.map((p) => {
            const done = checks.get(p.uid)?.complete && game.status !== 'idle';
            return (
              <li key={p.uid}>
                <button className={`player-row ${done ? 'player-done' : ''}`} onClick={() => setOpenUid(p.uid)}>
                  <span>{p.name}</span>
                  <span>{done ? '✅ completou' : game.status === 'idle' ? '' : `${p.marked.length} marcados`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="panel footer-actions">
        <button
          className="btn btn-ghost"
          onClick={() => {
            void navigator.clipboard?.writeText(playerLink);
            alert(`Link dos jogadores copiado:\n${playerLink}`);
          }}
        >
          🔗 Copiar link dos jogadores
        </button>
        <button className="btn btn-danger" disabled={busy} onClick={onNewGame}>
          Novo jogo
        </button>
      </section>

      {open && (
        <PlayerModal
          player={open}
          game={game}
          drawn={drawn}
          busy={busy}
          onClose={() => setOpenUid(null)}
          onConfirm={() => run(() => confirmWinner(game, open, drawn)).then(() => setOpenUid(null))}
          onRemove={() => {
            if (!confirm(`Remover ${open.name} do jogo?`)) return;
            void run(() => removePlayer(open.uid)).then(() => setOpenUid(null));
          }}
        />
      )}

      {announcement.shown && <WinnerOverlay winners={announcement.shown} onClose={announcement.close} />}
    </main>
  );
}

function WonPanel({ game, busy, run }: { game: Game; busy: boolean; run: (fn: () => Promise<void>) => Promise<void> }) {
  const current = currentWinners(game);
  return (
    <section className="won-panel">
      <div className="won-title">
        🎉 {winnersText(current)} {current.length > 1 ? 'ganharam' : 'ganhou'} a {prizeLabel(game)}!
      </div>
      <p className="small">Se outra pessoa também gritou bingo neste número, confira a cartela dela e confirme também.</p>
      <div className="won-actions">
        {game.mode === 'line' && (
          <>
            <button className="btn btn-primary" disabled={busy} onClick={() => run(() => continueRound(game, 'line'))}>
              Continuar valendo MAIS UMA LINHA
            </button>
            <button className="btn btn-primary" disabled={busy} onClick={() => run(() => continueRound(game, 'full'))}>
              Continuar valendo CARTELA CHEIA
            </button>
          </>
        )}
        <button className="btn btn-light" disabled={busy} onClick={() => run(endRound)}>
          Encerrar rodada
        </button>
      </div>
    </section>
  );
}

function Board({ drawn }: { drawn: number[] }) {
  const d = new Set(drawn);
  return (
    <section className="board" aria-label="Números sorteados">
      {LETTERS.map((l, row) => (
        <div key={l} className="board-row">
          <span className="board-letter">{l}</span>
          {Array.from({ length: 15 }, (_, i) => {
            const n = row * 15 + i + 1;
            return (
              <span key={n} className={`board-cell ${d.has(n) ? 'board-on' : ''}`}>
                {n}
              </span>
            );
          })}
        </div>
      ))}
    </section>
  );
}

interface ModalProps {
  player: Player;
  game: Game;
  drawn: number[];
  busy: boolean;
  onClose: () => void;
  onConfirm: () => void;
  onRemove: () => void;
}

function PlayerModal({ player, game, drawn, busy, onClose, onConfirm, onRemove }: ModalProps) {
  const states = cellStates(player.card, player.marked, drawn);
  const check = checkPlayer(game, player, drawn);
  const wrong = states.filter((s) => s === 'wrong').length;
  const alreadyWon = currentWinners(game).some((w) => w.uid === player.uid);
  const inRound = game.status !== 'idle' && player.round === game.round;

  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>{player.name}</h2>
          <button className="btn btn-ghost" onClick={onClose} aria-label="Fechar">
            ✕
          </button>
        </div>

        {inRound ? (
          <>
            <CardGrid card={player.card} states={states} highlight={check.winningCells} size="small" />
            <div className="legend small">
              <span><i className="dot dot-valid" /> marcado e sorteado</span>
              <span><i className="dot dot-wrong" /> marcado, não saiu</span>
              <span><i className="dot dot-empty" /> não marcado</span>
            </div>
            <div className={`verdict ${check.complete ? 'verdict-ok' : 'verdict-no'}`}>
              {check.complete
                ? `✅ Completou a ${prizeLabel(game)}`
                : `❌ Não completou a ${prizeLabel(game)}`}
              {wrong > 0 && <div className="small">{wrong} número(s) marcado(s) que não saíram</div>}
            </div>
            {alreadyWon ? (
              <p className="muted center-text">Já confirmado como vencedor.</p>
            ) : (
              <button className="btn btn-primary btn-big" disabled={busy || !check.complete} onClick={onConfirm}>
                Confirmar vencedor
              </button>
            )}
          </>
        ) : (
          <p className="muted">Sem cartela na rodada atual.</p>
        )}

        <button className="btn btn-danger-ghost" disabled={busy} onClick={onRemove}>
          Remover jogador
        </button>
      </div>
    </div>
  );
}
