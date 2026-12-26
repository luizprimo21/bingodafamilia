import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { useEffect, useState } from 'react';
import { autoMarks, checkCard, generateCard, generateUniqueCards, normalizeName, type Card, type Mode } from './bingo';
import { db } from './firebase';

export type Status = 'idle' | 'playing' | 'won';

export interface Winner {
  uid: string;
  name: string;
  mode: Mode;
  /** Em qual prêmio da rodada ganhou (1 = primeira linha, 2 = o seguinte…). */
  prize: number;
  /** Linhas que a cartela já tinha completas ao ganhar; não valem para a próxima linha. */
  lines: number[];
}

export interface Game {
  round: number;
  status: Status;
  mode: Mode;
  /** Número do prêmio em disputa na rodada; aumenta a cada "continuar". */
  prize: number;
  winners: Winner[];
  drawCount: number;
}

export interface Player {
  uid: string;
  name: string;
  nameKey: string;
  card: Card;
  marked: number[];
  round: number;
  needsSync: boolean;
}

const gameRef = () => doc(db, 'config', 'game');
const drawRef = () => doc(db, 'private', 'draw');
const playerRef = (uid: string) => doc(db, 'players', uid);

/** Prêmio de dados gravados pela primeira versão do app, que não tinha o campo `prize`. */
const legacyPrize = (mode: Mode) => (mode === 'full' ? 2 : 1);

function readGame(data: Partial<Game>): Game {
  const game = { ...EMPTY_GAME, ...data };
  return {
    ...game,
    prize: data.prize ?? legacyPrize(game.mode),
    winners: game.winners.map((w) => ({ ...w, prize: w.prize ?? legacyPrize(w.mode), lines: w.lines ?? [] })),
  };
}

/** Vencedores do prêmio que está (ou acabou de estar) em disputa. */
export function currentWinners(game: Game): Winner[] {
  return game.winners.filter((w) => w.prize === game.prize);
}

/** Confere a cartela para o prêmio atual: quem já ganhou nesta rodada precisa de uma linha nova. */
export function checkPlayer(game: Game, player: Player, drawn: number[]) {
  const used = game.winners.filter((w) => w.uid === player.uid && w.prize < game.prize).flatMap((w) => w.lines);
  return checkCard(player.card, player.marked, drawn, game.mode, used);
}

const EMPTY_GAME: Game = { round: 0, status: 'idle', mode: 'line', prize: 1, winners: [], drawCount: 0 };

// ---------- Leitura ao vivo ----------

/** undefined = carregando, null = jogo ainda não criado pelo admin. */
export function useGame(enabled = true): Game | null | undefined {
  const [game, setGame] = useState<Game | null | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(gameRef(), (s) => setGame(s.exists() ? readGame(s.data()) : null));
  }, [enabled]);
  return game;
}

/** undefined = carregando, null = não existe. */
export function usePlayer(uid: string | null): Player | null | undefined {
  const [player, setPlayer] = useState<Player | null | undefined>(undefined);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(playerRef(uid), (s) => setPlayer(s.exists() ? ({ uid: s.id, ...s.data() } as Player) : null));
  }, [uid]);
  return player;
}

export function usePlayers(enabled: boolean): Player[] {
  const [players, setPlayers] = useState<Player[]>([]);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(collection(db, 'players'), (s) =>
      setPlayers(s.docs.map((d) => ({ uid: d.id, ...d.data() }) as Player)),
    );
  }, [enabled]);
  return players;
}

/** undefined = carregando. */
export function useDrawn(enabled: boolean): number[] | undefined {
  const [drawn, setDrawn] = useState<number[] | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    return onSnapshot(drawRef(), (s) => setDrawn((s.data()?.numbers as number[]) ?? []));
  }, [enabled]);
  return drawn;
}

// ---------- Jogador ----------

export class NameTakenError extends Error {}

export async function joinGame(uid: string, rawName: string, game: Game): Promise<void> {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const nameKey = normalizeName(name);
  const same = await getDocs(query(collection(db, 'players'), where('nameKey', '==', nameKey)));
  if (same.docs.some((d) => d.id !== uid)) throw new NameTakenError(name);

  const player: Omit<Player, 'uid'> & { createdAt: unknown } = {
    name,
    nameKey,
    card: generateCard(),
    marked: [],
    round: game.round,
    // Entrou com a rodada em andamento: o aparelho do admin marca os números que já saíram.
    needsSync: game.status !== 'idle',
    createdAt: serverTimestamp(),
  };
  await setDoc(playerRef(uid), player);
}

export async function setMarked(uid: string, marked: number[]): Promise<void> {
  await updateDoc(playerRef(uid), { marked });
}

// ---------- Admin ----------

/** Registra este aparelho como admin. Falha se a chave não existir em adminKeys. */
export async function becomeAdmin(uid: string, key: string): Promise<void> {
  await setDoc(doc(db, 'admins', uid), { key });
  const s = await getDoc(gameRef());
  if (!s.exists()) {
    await setDoc(gameRef(), EMPTY_GAME);
    await setDoc(drawRef(), { numbers: [] });
  }
}

export async function startRound(game: Game, players: Player[]): Promise<void> {
  const round = game.round + 1;
  const cards = generateUniqueCards(players.length);
  const batch = writeBatch(db);
  players.forEach((p, i) => batch.update(playerRef(p.uid), { card: cards[i], marked: [], round, needsSync: false }));
  batch.set(drawRef(), { numbers: [] });
  batch.set(gameRef(), { round, status: 'playing', mode: 'line', prize: 1, winners: [], drawCount: 0 } satisfies Game);
  await batch.commit();
}

export async function drawNumber(drawn: number[], n: number): Promise<void> {
  const numbers = [...drawn, n];
  const batch = writeBatch(db);
  batch.set(drawRef(), { numbers });
  batch.update(gameRef(), { drawCount: numbers.length });
  await batch.commit();
}

export async function undoLastNumber(drawn: number[]): Promise<void> {
  const numbers = drawn.slice(0, -1);
  const batch = writeBatch(db);
  batch.set(drawRef(), { numbers });
  batch.update(gameRef(), { drawCount: numbers.length });
  await batch.commit();
}

export async function confirmWinner(game: Game, player: Player, drawn: number[]): Promise<void> {
  const winner: Winner = {
    uid: player.uid,
    name: player.name,
    mode: game.mode,
    prize: game.prize,
    lines: checkPlayer(game, player, drawn).completedLines,
  };
  await updateDoc(gameRef(), { status: 'won', winners: arrayUnion(winner) });
}

/** Segue a rodada com as mesmas cartelas e números, valendo mais uma linha ou a cartela cheia. */
export async function continueRound(game: Game, mode: Mode): Promise<void> {
  await updateDoc(gameRef(), { status: 'playing', mode, prize: game.prize + 1 });
}

export async function endRound(): Promise<void> {
  await updateDoc(gameRef(), { status: 'idle' });
}

export async function removePlayer(uid: string): Promise<void> {
  await deleteDoc(playerRef(uid));
}

export async function newGame(players: Player[]): Promise<void> {
  const batch = writeBatch(db);
  players.forEach((p) => batch.delete(playerRef(p.uid)));
  batch.set(drawRef(), { numbers: [] });
  batch.set(gameRef(), EMPTY_GAME);
  await batch.commit();
}

/**
 * Feito pelo aparelho do admin: quem entrou com a rodada em andamento (ou ficou com cartela
 * de outra rodada) recebe a cartela certa, com os números já sorteados marcados.
 */
export async function syncLatePlayers(game: Game, players: Player[], drawn: number[]): Promise<void> {
  const pending = players.filter((p) => p.needsSync || p.round !== game.round);
  if (pending.length === 0) return;
  const batch = writeBatch(db);
  for (const p of pending) {
    const card = p.round === game.round ? p.card : generateCard();
    const marked = game.status === 'idle' ? [] : autoMarks(card, drawn);
    batch.update(playerRef(p.uid), { card, marked, round: game.round, needsSync: false });
  }
  await batch.commit();
}
