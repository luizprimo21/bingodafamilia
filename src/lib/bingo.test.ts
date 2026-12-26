import { describe, expect, it } from 'vitest';
import {
  autoMarks,
  cellStates,
  checkCard,
  drawNext,
  generateCard,
  generateUniqueCards,
  letterFor,
  LINES,
  normalizeName,
} from './bingo';

// Cartela fixa para os testes (ordem de linhas, centro livre).
const card = [
  1, 16, 31, 46, 61,
  2, 17, 32, 47, 62,
  3, 18, 0, 48, 63,
  4, 19, 34, 49, 64,
  5, 20, 35, 50, 65,
];

describe('generateCard', () => {
  it('respeita as faixas de cada coluna, sem repetir, com centro livre', () => {
    for (let t = 0; t < 200; t++) {
      const c = generateCard();
      expect(c).toHaveLength(25);
      expect(c[12]).toBe(0);
      for (let i = 0; i < 25; i++) {
        if (i === 12) continue;
        const col = i % 5;
        expect(c[i]).toBeGreaterThanOrEqual(col * 15 + 1);
        expect(c[i]).toBeLessThanOrEqual(col * 15 + 15);
      }
      expect(new Set(c).size).toBe(25);
    }
  });

  it('gera cartelas diferentes entre si', () => {
    const cards = generateUniqueCards(50);
    expect(new Set(cards.map((c) => c.join())).size).toBe(50);
  });
});

describe('letterFor', () => {
  it('mapeia faixas para B-I-N-G-O', () => {
    expect(letterFor(1)).toBe('B');
    expect(letterFor(15)).toBe('B');
    expect(letterFor(16)).toBe('I');
    expect(letterFor(42)).toBe('N');
    expect(letterFor(60)).toBe('G');
    expect(letterFor(75)).toBe('O');
  });
});

describe('LINES', () => {
  it('tem 12 linhas (5 horizontais, 5 verticais, 2 diagonais)', () => {
    expect(LINES).toHaveLength(12);
  });
});

describe('checkCard', () => {
  it('linha horizontal completa com números sorteados vence', () => {
    const r = checkCard(card, [0, 1, 2, 3, 4], [1, 16, 31, 46, 61], 'line');
    expect(r.complete).toBe(true);
    expect(r.winningCells.sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4]);
  });

  it('o centro livre ajuda a completar linha e diagonal', () => {
    const row = checkCard(card, [10, 11, 13, 14], [3, 18, 48, 63], 'line');
    expect(row.complete).toBe(true);
    const diag = checkCard(card, [0, 6, 18, 24], [1, 17, 49, 65], 'line');
    expect(diag.complete).toBe(true);
  });

  it('vertical vence', () => {
    expect(checkCard(card, [0, 5, 10, 15, 20], [1, 2, 3, 4, 5], 'line').complete).toBe(true);
  });

  it('marcação de número não sorteado não conta', () => {
    expect(checkCard(card, [0, 1, 2, 3, 4], [1, 16, 31, 46], 'line').complete).toBe(false);
  });

  it('número sorteado mas não marcado não conta', () => {
    expect(checkCard(card, [0, 1, 2, 3], [1, 16, 31, 46, 61], 'line').complete).toBe(false);
  });

  it('cartela cheia exige tudo', () => {
    const all = card.filter((n) => n !== 0);
    const idx = card.flatMap((n, i) => (n ? [i] : []));
    expect(checkCard(card, idx, all, 'full').complete).toBe(true);
    expect(checkCard(card, idx.slice(1), all, 'full').complete).toBe(false);
    // Uma linha só não basta para cartela cheia
    expect(checkCard(card, [0, 1, 2, 3, 4], [1, 16, 31, 46, 61], 'full').complete).toBe(false);
  });
});

describe('continuar valendo mais uma linha', () => {
  it('a linha já premiada não vale de novo, mas uma linha nova vale', () => {
    const first = checkCard(card, [0, 1, 2, 3, 4], [1, 16, 31, 46, 61], 'line');
    expect(first.completedLines).toEqual([0]);
    const again = checkCard(card, [0, 1, 2, 3, 4], [1, 16, 31, 46, 61], 'line', first.completedLines);
    expect(again.complete).toBe(false);
    expect(again.winningCells).toEqual([]);

    const drawn = [1, 16, 31, 46, 61, 2, 17, 32, 47, 62];
    const second = checkCard(card, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], drawn, 'line', first.completedLines);
    expect(second.complete).toBe(true);
    expect(second.winningCells.sort((a, b) => a - b)).toEqual([5, 6, 7, 8, 9]);
  });

  it('linhas premiadas não atrapalham a cartela cheia', () => {
    const all = card.filter((n) => n !== 0);
    const idx = card.flatMap((n, i) => (n ? [i] : []));
    expect(checkCard(card, idx, all, 'full', [0, 1]).complete).toBe(true);
  });
});

describe('cellStates', () => {
  it('distingue válido, errado, vazio e livre', () => {
    const s = cellStates(card, [0, 1], [1, 2]);
    expect(s[0]).toBe('valid');
    expect(s[1]).toBe('wrong');
    expect(s[5]).toBe('empty'); // 2 sorteado, mas não marcado
    expect(s[12]).toBe('free');
  });
});

describe('autoMarks', () => {
  it('marca os números já sorteados da cartela', () => {
    expect(autoMarks(card, [1, 18, 75]).sort((a, b) => a - b)).toEqual([0, 11]);
  });
});

describe('drawNext', () => {
  it('nunca repete e acaba em 75', () => {
    const drawn: number[] = [];
    for (let i = 0; i < 75; i++) {
      const n = drawNext(drawn)!;
      expect(drawn).not.toContain(n);
      drawn.push(n);
    }
    expect(drawNext(drawn)).toBeNull();
  });
});

describe('normalizeName', () => {
  it('ignora maiúsculas, acentos e espaços extras', () => {
    expect(normalizeName('  Ána   Paula ')).toBe(normalizeName('ana paula'));
  });
});
