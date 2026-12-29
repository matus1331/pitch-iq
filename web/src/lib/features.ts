/**
 * Duels are switched off because nobody played them (December 2026). If nobody misses them by the end of the season
 * (May 2027), delete them. VITE_DUELS=on brings them back, in a production build and on the dev server alike.
 */
export const DUELS_ENABLED = import.meta.env.VITE_DUELS === 'on'
