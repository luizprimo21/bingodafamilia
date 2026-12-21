import { useEffect, useRef, useState } from 'react';
import { CardGrid } from '../components/CardGrid';
import { modeLabel, WinnerOverlay, winnersText } from '../components/WinnerOverlay';
import { joinGame, NameTakenError, setMarked, useGame, usePlayer, type Game, type Player } from '../lib/api';
import { unlockAudio, useWakeLock } from '../lib/device';
import { ensureUser } from '../lib/firebase';
import { useWinnerAnnouncement } from '../lib/useWinnerAnnouncement';

export function PlayerPage() {
  const [uid, setUid] = useState<string | null>(null);
  const [authError, setAuthError] = useState(false);

  useEffect(() => {
    ensureUser()
      .then((u) => setUid(u.uid))
      .catch(() => setAuthError(true));
  }, []);

  const game = useGame(Boolean(uid));
  const player = usePlayer(uid);
  const announcement = useWinnerAnnouncement(game);

  // Saber se o jogador existia e sumiu (foi removido pelo admin ou o jogo recomeçou).
  const hadPlayer = useRef(false);
  const [removed, setRemoved] = useState(false);
  useEffect(() => {
    if (player) {
      hadPlayer.current = true;
      setRemoved(false);
    } else if (player === null && hadPlayer.current) {
      hadPlayer.current = false;
      setRemoved(true);
    }
  }, [player]);

  useWakeLock(Boolean(player && game && game.status !== 'idle'));

  if (authError) {
    return (
      <Shell>
        <p className="muted">Não foi possível conectar. Verifique a internet e recarregue a página.</p>
      </Shell>
    );
  }
  if (!uid || game === undefined || player === undefined) {
    return (
      <Shell>
        <p className="muted">Carregando…</p>
      </Shell>
    );
  }

  return (
    <>
      {player ? (
        <PlayerBoard player={player} game={game} />
      ) : (
        <JoinForm uid={uid} game={game} removed={removed} />
      )}
      {announcement.shown && <WinnerOverlay winners={announcement.shown} myUid={uid} onClose={announcement.close} />}
    </>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="screen center">
      <h1 className="logo">🎄 Bingo da Família</h1>
      {children}
    </main>
  );
}

function JoinForm({ uid, game, removed }: { uid: string; game: Game | null; removed: boolean }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!game) {
    return (
      <Shell>
        <p className="muted">O organizador ainda não abriu o jogo. Aguarde e recarregue a página daqui a pouco.</p>
      </Shell>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    unlockAudio();
    if (!name.trim()) return;
    setBusy(true);
    setError('');
    try {
      await joinGame(uid, name, game);
    } catch (err) {
      if (err instanceof NameTakenError) {
        setError(`“${err.message}” já está jogando. Use outro nome, por exemplo com o sobrenome.`);
      } else {
        setError('Não deu certo. Verifique a internet e tente de novo.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Shell>
      {removed && <p className="notice">Você saiu do jogo. Digite seu nome para entrar de novo.</p>}
      <form className="join" onSubmit={submit}>
        <label htmlFor="name" className="join-label">
          Qual é o seu nome?
        </label>
        <input
          id="name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          autoComplete="given-name"
          autoFocus
          placeholder="Ex.: Vó Maria"
        />
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary btn-big" disabled={busy || !name.trim()}>
          {busy ? 'Entrando…' : 'Pegar minha cartela'}
        </button>
      </form>
    </Shell>
  );
}

function PlayerBoard({ player, game }: { player: Player; game: Game | null }) {
  if (!game) return null;
  const ready = player.round === game.round && !player.needsSync;
  const roundWinners = game.winners;
  const lastMode = roundWinners[roundWinners.length - 1]?.mode;
  const lastWinners = roundWinners.filter((w) => w.mode === lastMode);
  const wonText = lastMode
    ? `${winnersText(lastWinners)} ${lastWinners.length > 1 ? 'ganharam' : 'ganhou'} a ${modeLabel(lastMode)}`
    : '';

  const toggle = (i: number) => {
    unlockAudio();
    const set = new Set(player.marked);
    if (set.has(i)) set.delete(i);
    else set.add(i);
    void setMarked(player.uid, [...set]);
  };

  return (
    <main className="screen">
      <header className="top">
        <div className="logo-small">🎄 Bingo da Família</div>
        <div className="player-name">{player.name}</div>
      </header>

      {game.status === 'idle' ? (
        <div className="waiting">
          <div className="waiting-emoji">⏳</div>
          <p>{game.round === 0 ? 'O jogo vai começar em breve…' : 'Aguardando a próxima rodada…'}</p>
          {roundWinners.length > 0 && (
            <p className="muted">
              Última rodada: {wonText}.
            </p>
          )}
        </div>
      ) : (
        <>
          <div className={`mode mode-${game.mode}`}>
            Rodada {game.round} · Vale <strong>{modeLabel(game.mode)}</strong>
          </div>
          {game.status === 'won' && (
            <div className="won-banner">
              🎉 {wonText}!
            </div>
          )}
          {ready ? (
            <>
              <CardGrid card={player.card} marked={player.marked} onToggle={toggle} />
              <p className="hint">Toque no número para marcar. Toque de novo para desmarcar.</p>
            </>
          ) : (
            <p className="muted center-text">Preparando sua cartela…</p>
          )}
        </>
      )}
    </main>
  );
}
