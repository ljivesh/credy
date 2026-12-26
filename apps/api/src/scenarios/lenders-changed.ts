/** The two facts about a lender that tell us whether a result is stale. */
export interface LenderStamp {
  id: string;
  updatedAt: Date;
}

/**
 * Whether the lenders differ from the ones a saved result was worked out
 * with, so that recalculating could give a different answer. True when a
 * lender was edited after the calculation, added since, or removed since
 * (in practice: switched on or off; only active lenders are passed in).
 */
export function lendersChangedSince(
  calculatedAt: Date,
  /** The lenders that appear in the saved result. */
  resultLenderIds: string[],
  /** The active lenders as they are now. */
  lenders: LenderStamp[]
): boolean {
  const edited = lenders.some((lender) => lender.updatedAt > calculatedAt);
  const inResult = new Set(resultLenderIds);
  const sameLenders =
    lenders.length === inResult.size &&
    lenders.every((lender) => inResult.has(lender.id));
  return edited || !sameLenders;
}
