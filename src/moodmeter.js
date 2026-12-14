// The Yale Mood Meter: 100 feeling words on a 10×10 map (ported from the
// JournalOS iPhone picker). Across: unpleasant → pleasant. Down: high energy →
// low energy. Red top left, yellow top right, blue bottom left, green bottom
// right; the strongest words sit in the corners.
//
// A day's mood is saved as { date, word, score, note }. `score` is how pleasant
// the word is on the old 1–5 scale (the column, left to right), so the weekly
// review and insights carry on working, and older entries (score only) still count.

const QUADRANTS = {
  red: {
    hue: 355, label: 'High energy · Unpleasant',
    grid: [
      ['Enraged', 'Panicked', 'Stressed', 'Jittery', 'Shocked'],
      ['Livid', 'Furious', 'Frustrated', 'Tense', 'Stunned'],
      ['Fuming', 'Frightened', 'Angry', 'Nervous', 'Restless'],
      ['Anxious', 'Apprehensive', 'Worried', 'Irritated', 'Annoyed'],
      ['Repulsed', 'Troubled', 'Concerned', 'Uneasy', 'Peeved'],
    ],
  },
  yellow: {
    hue: 45, label: 'High energy · Pleasant',
    grid: [
      ['Surprised', 'Upbeat', 'Festive', 'Exhilarated', 'Ecstatic'],
      ['Hyper', 'Cheerful', 'Motivated', 'Inspired', 'Elated'],
      ['Energized', 'Lively', 'Enthusiastic', 'Optimistic', 'Excited'],
      ['Pleased', 'Happy', 'Focused', 'Proud', 'Thrilled'],
      ['Pleasant', 'Joyful', 'Hopeful', 'Playful', 'Blissful'],
    ],
  },
  green: {
    hue: 150, label: 'Low energy · Pleasant',
    grid: [
      ['At ease', 'Easygoing', 'Content', 'Loving', 'Fulfilled'],
      ['Calm', 'Secure', 'Satisfied', 'Grateful', 'Touched'],
      ['Relaxed', 'Chill', 'Restful', 'Blessed', 'Balanced'],
      ['Mellow', 'Thoughtful', 'Peaceful', 'Comfy', 'Carefree'],
      ['Sleepy', 'Complacent', 'Tranquil', 'Cozy', 'Serene'],
    ],
  },
  blue: {
    hue: 215, label: 'Low energy · Unpleasant',
    grid: [
      ['Disgusted', 'Glum', 'Disappointed', 'Down', 'Apathetic'],
      ['Pessimistic', 'Morose', 'Discouraged', 'Sad', 'Bored'],
      ['Alienated', 'Miserable', 'Lonely', 'Disheartened', 'Tired'],
      ['Despondent', 'Depressed', 'Sullen', 'Exhausted', 'Fatigued'],
      ['Despair', 'Hopeless', 'Desolate', 'Spent', 'Drained'],
    ],
  },
};

// Where each quadrant sits on the map, in 5×5 blocks
const PLACEMENT = { red: [0, 0], yellow: [0, 1], blue: [1, 0], green: [1, 1] };

// 0 (mild, near the middle of the chart) → 1 (the far corner)
function intensity(quad, row, col) {
  if (quad === 'red') return (8 - row - col) / 8;
  if (quad === 'yellow') return ((4 - row) + col) / 8;
  if (quad === 'blue') return (row + (4 - col)) / 8;
  return (row + col) / 8;
}

export const quadrantColour = (quad) => `hsl(${QUADRANTS[quad].hue}, 60%, 44%)`;
export const quadrantLabel = (quad) => QUADRANTS[quad].label;

export const WORDS = Object.entries(QUADRANTS).flatMap(([quad, q]) => {
  const [qr, qc] = PLACEMENT[quad];
  return q.grid.flatMap((cells, r) => cells.map((word, c) => {
    const t = intensity(quad, r, c);
    const col = qc * 5 + c;
    return {
      word, quad, row: qr * 5 + r, col,
      bg: `hsl(${q.hue}, ${45 + t * 40}%, ${80 - t * 40}%)`,
      fg: t > 0.55 ? '#fff' : 'rgba(0,0,0,0.75)',
      score: Math.round((1 + (col * 4) / 9) * 10) / 10,
    };
  }));
});

const BY_WORD = new Map(WORDS.map(w => [w.word.toLowerCase(), w]));
export const wordInfo = (word) => (word ? BY_WORD.get(String(word).toLowerCase()) ?? null : null);
export const wordAt = (row, col) => WORDS.find(w => w.row === row && w.col === col) ?? null;
