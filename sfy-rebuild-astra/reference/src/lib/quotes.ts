// quotes.ts — a rotation of motivational lines on health, strength, discipline
// and pursuing your goals, from a mix of voices (philosophers, athletes,
// thinkers). One shows per day (deterministic by date, so it's stable on refresh).

export interface Quote {
  text: string;
  author: string;
}

export const QUOTES: Quote[] = [
  { text: "No man has the right to be an amateur in the matter of physical training.", author: "Socrates" },
  { text: "Take care of your body. It's the only place you have to live.", author: "Jim Rohn" },
  { text: "The groundwork of all happiness is health.", author: "Leigh Hunt" },
  { text: "It is health that is real wealth, and not pieces of gold and silver.", author: "Mahatma Gandhi" },
  { text: "The first wealth is health.", author: "Ralph Waldo Emerson" },
  { text: "We do not stop exercising because we grow old — we grow old because we stop exercising.", author: "Kenneth Cooper" },
  { text: "The body achieves what the mind believes.", author: "Napoleon Hill" },
  { text: "A fit body, a calm mind, a house full of love. These things cannot be bought — they must be earned.", author: "Naval Ravikant" },
  { text: "If you don't make time for your wellness, you'll be forced to make time for your illness.", author: "Joyce Sunada" },
  { text: "Discipline is choosing between what you want now and what you want most.", author: "Abraham Lincoln" },
  { text: "You have power over your mind — not outside events. Realize this, and you will find strength.", author: "Marcus Aurelius" },
  { text: "Difficulties strengthen the mind, as labor does the body.", author: "Seneca" },
  { text: "It's not the will to win that matters — everyone has that. It's the will to prepare to win that matters.", author: "Paul “Bear” Bryant" },
  { text: "Continuous improvement is better than delayed perfection.", author: "Mark Twain" },
  { text: "The successful warrior is the average person, with laser-like focus.", author: "Bruce Lee" },
  { text: "Whether you think you can, or you think you can't — you're right.", author: "Henry Ford" },
];

/** Deterministic quote-of-the-day so it doesn't flicker on refresh. */
export function quoteOfTheDay(d = new Date()): Quote {
  const dayIndex = Math.floor(
    Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000
  );
  return QUOTES[((dayIndex % QUOTES.length) + QUOTES.length) % QUOTES.length];
}
