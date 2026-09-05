// src/services/memoryEngine/personalization.ts

export const EMA_ALPHA_INITIAL = 0.85;
export const EMA_ALPHA_MIN = 0.50;
export const ADJUSTMENT_BOUNDS = [0.5, 2.0];

export function calculateEmaAlpha(sessionsCount: number): number {
  return Math.max(EMA_ALPHA_MIN, 0.95 - 0.01 * sessionsCount);
}

export function updateAdjustmentFactor(
  currentFactor: number,
  predictedSuccess: number,
  actualSuccess: number,
  sessionsCount: number
): number {
  if (predictedSuccess < 0.05) predictedSuccess = 0.05;
  
  let sessionFactor = actualSuccess / predictedSuccess;
  sessionFactor = Math.max(0.3, Math.min(3.0, sessionFactor));
  
  const alpha = calculateEmaAlpha(sessionsCount);
  const newFactor = alpha * currentFactor + (1 - alpha) * sessionFactor;
  
  return Math.max(ADJUSTMENT_BOUNDS[0], Math.min(ADJUSTMENT_BOUNDS[1], newFactor));
}

export function detectForgettingPattern(
  totalReviews: number,
  firstReviewSuccesses: number,
  firstReviewTotal: number,
  partialRate: number,
  recognitionOnlyRate: number
): string {
  if (totalReviews < 30) return 'NORMAL';
  
  const firstReviewRate = firstReviewTotal > 0 ? firstReviewSuccesses / firstReviewTotal : 0.5;
  
  if (firstReviewRate < 0.50) return 'FAST_DECAY';
  if (firstReviewRate > 0.80) return 'STRONG_INITIAL';
  if (partialRate > 0.30) return 'CONCEPT_RETAINER';
  if (recognitionOnlyRate > 0.20) return 'RECOGNITION_ONLY';
  return 'NORMAL';
}

export function getPatternAdjustments(pattern: string): Record<string, number> {
  const adjustments: Record<string, Record<string, number>> = {
    NORMAL: { s0_bonus: 0.0, initial_interval_multiplier: 1.0, free_recall_ratio: 0.60 },
    FAST_DECAY: { s0_bonus: 0.0, initial_interval_multiplier: 0.5, free_recall_ratio: 0.60 },
    STRONG_INITIAL: { s0_bonus: 0.2, initial_interval_multiplier: 1.5, free_recall_ratio: 0.60 },
    CONCEPT_RETAINER: { s0_bonus: 0.0, initial_interval_multiplier: 1.0, free_recall_ratio: 0.70 },
    RECOGNITION_ONLY: { s0_bonus: 0.0, initial_interval_multiplier: 1.0, free_recall_ratio: 0.40 },
  };
  return adjustments[pattern] || adjustments['NORMAL'];
}

export function checkReturnProtocol(lastSessionAt: Date | null, now: Date = new Date()): [boolean, number] {
  if (!lastSessionAt) return [false, 0];
  
  const daysGap = Math.floor((now.getTime() - lastSessionAt.getTime()) / (1000 * 3600 * 24));
  const isReturn = daysGap > 7;
  
  return [isReturn, daysGap];
}

export function shouldSkipAdjustmentUpdate(returnGraceCount: number): boolean {
  return returnGraceCount > 0;
}
