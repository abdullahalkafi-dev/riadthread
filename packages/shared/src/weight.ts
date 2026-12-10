/** "360 g" under a kilo, otherwise kilos to one decimal: "14.2 kg". */
export function formatWeight(grams: number): string {
  if (grams < 1000) return `${Math.round(grams)} g`;
  return `${Math.round(grams / 100) / 10} kg`;
}

/** Pieces of one style needed to cover a weight; 0 when the piece weight is not known. */
export function piecesFor(grams: number, perPiece: number): number {
  return perPiece > 0 && grams > 0 ? Math.ceil(grams / perPiece) : 0;
}

/** Weight of one piece, always in grams as the supplier lists it: "1,048 g". */
export function formatPieceWeight(grams: number): string {
  return `${Math.round(grams).toLocaleString('en-GB')} g`;
}
