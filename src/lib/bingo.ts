// Lógica pura do bingo de 75 números. Sem dependência de Firebase ou React.

export type Mode = 'line' | 'full';

/** Cartela em ordem de linhas: índice = linha * 5 + coluna. O centro (12) vale 0 = espaço livre. */
export type Card = number[];

export const FREE_INDEX = 12;
export const LETTERS = ['B', 'I', 'N', 'G', 'O'] as const;

export function letterFor(n: number): string {
  return LETTERS[Math.floor((n - 1) / 15)];
}

function pickDistinct(min: number, max: number, count: number, rand: () => number): number[] {
  const pool: number[] = [];
  for (let n = min; n <= max; n++) pool.push(n);
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const j = Math.floor(rand() * pool.length);
    out.push(pool.splice(j, 1)[0]);
  }
  return out;
}

/** Gera uma cartela padrão B-I-N-G-O com o centro livre. */
export function generateCard(rand: () => number = Math.random): Card {
  const columns = LETTERS.map((_, col) =>
    pickDistinct(col * 15 + 1, col * 15 + 15, 5, rand).sort((a, b) => a - b),
  );
  const card: Card = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) card.push(columns[col][row]);
  }
  card[FREE_INDEX] = 0;
  return card;
}

export function cardKey(card: Card): string {
  return card.join(',');
}

/** Gera `count` cartelas diferentes entre si. */
export function generateUniqueCards(count: number, rand: () => number = Math.random): Card[] {
  const seen = new Set<string>();
  const cards: Card[] = [];
  while (cards.length < count) {
    const c = generateCard(rand);
    const k = cardKey(c);
    if (!seen.has(k)) {
      seen.add(k);
      cards.push(c);
    }
  }
  return cards;
}

/** As 12 linhas que valem: 5 horizontais, 5 verticais e 2 diagonais. */
export const LINES: number[][] = (() => {
  const lines: number[][] = [];
  for (let r = 0; r < 5; r++) lines.push([0, 1, 2, 3, 4].map((c) => r * 5 + c));
  for (let c = 0; c < 5; c++) lines.push([0, 1, 2, 3, 4].map((r) => r * 5 + c));
  lines.push([0, 6, 12, 18, 24]);
  lines.push([4, 8, 12, 16, 20]);
  return lines;
})();

export type CellState = 'free' | 'valid' | 'wrong' | 'empty';

/**
 * Estado de cada célula para a conferência do admin:
 * valid = marcada e sorteada, wrong = marcada mas não sorteada, empty = não marcada.
 * Número sorteado e não marcado continua "empty": só vale o que o jogador marcou.
 */
export function cellStates(card: Card, marked: number[], drawn: number[]): CellState[] {
  const m = new Set(marked);
  const d = new Set(drawn);
  return card.map((n, i) => {
    if (i === FREE_INDEX) return 'free';
    if (!m.has(i)) return 'empty';
    return d.has(n) ? 'valid' : 'wrong';
  });
}

export interface Check {
  complete: boolean;
  /** Índices das células que formam a(s) linha(s) vencedora(s). */
  winningCells: number[];
  /** Todas as linhas completas da cartela (índices em LINES), inclusive as já premiadas. */
  completedLines: number[];
}

/**
 * Confere se a cartela completou, usando só marcações válidas.
 * `usedLines`: linhas com que o jogador já ganhou nesta rodada; não valem de novo.
 */
export function checkCard(
  card: Card,
  marked: number[],
  drawn: number[],
  mode: Mode,
  usedLines: number[] = [],
): Check {
  const states = cellStates(card, marked, drawn);
  const ok = (i: number) => states[i] === 'valid' || states[i] === 'free';
  const completedLines = LINES.flatMap((line, i) => (line.every(ok) ? [i] : []));
  if (mode === 'full') {
    const complete = states.every((_, i) => ok(i));
    return { complete, winningCells: complete ? states.map((_, i) => i) : [], completedLines };
  }
  const winning = new Set<number>();
  for (const l of completedLines) if (!usedLines.includes(l)) LINES[l].forEach((i) => winning.add(i));
  return { complete: winning.size > 0, winningCells: [...winning], completedLines };
}

/** Índices da cartela cujos números já foram sorteados (para quem entra atrasado). */
export function autoMarks(card: Card, drawn: number[]): number[] {
  const d = new Set(drawn);
  return card.flatMap((n, i) => (i !== FREE_INDEX && d.has(n) ? [i] : []));
}

/** Sorteia um número que ainda não saiu, ou null se todos saíram. */
export function drawNext(drawn: number[], rand: () => number = Math.random): number | null {
  const d = new Set(drawn);
  const remaining: number[] = [];
  for (let n = 1; n <= 75; n++) if (!d.has(n)) remaining.push(n);
  if (remaining.length === 0) return null;
  return remaining[Math.floor(rand() * remaining.length)];
}

export function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}
