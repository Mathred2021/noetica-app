// src/services/memoryEngine/memoryModel.ts

// CONSTANTS
export const W_BASE = 9.0;
export const R_TARGET = 0.75;
export const ELG_A = 0.5;
export const ELG_B = 0.5;
export const ELG_C = 1.0;

export const INITIAL_STABILITY: Record<string, number> = {
  PERSONAL_NOTE: 0.6,
  REPHRASED_IDEA: 0.55,
  QUOTE: 0.4,
};
export const INITIAL_DIFFICULTY = 0.3;

export interface MemoryState {
  stability: number;
  difficulty: number;
  review_count: number;
  successful_recalls: number;
  failed_recalls: number;
  consecutive_successes: number;
  consecutive_fails: number;
  is_mature: boolean;
}

export function calculateRetrievability(
  stability: number,
  daysElapsed: number,
  adjustmentFactor: number = 1.0
): number {
  if (stability <= 0) stability = 0.1;
  const wEffective = W_BASE * adjustmentFactor;
  const r = Math.pow(1 + daysElapsed / (wEffective * stability), -1);
  return Math.max(0.0, Math.min(1.0, r));
}

export function calculateElg(
  retrievability: number,
  stability: number,
  difficulty: number
): number {
  if (retrievability <= 0 || stability <= 0) return 0.0;
  
  const deltaS =
    ELG_A *
    Math.exp(-difficulty) *
    Math.pow(stability, -ELG_B) *
    (Math.exp(ELG_C * (1 - retrievability)) - 1);
  
  const elg = retrievability * deltaS;
  return Math.max(0.0, elg);
}

export function calculateMemoryValue(
  sourceType: string,
  importanceTag: string | null | undefined,
  hasGenerativeAttempt: boolean,
  successfulRecalls: number,
  failedRecalls: number
): number {
  let raw = 0;
  if (sourceType === 'PERSONAL_NOTE' || sourceType === 'REPHRASED_IDEA') raw += 1;
  if (importanceTag !== null && importanceTag !== undefined) raw += 1;
  if (hasGenerativeAttempt) raw += 1;
  if (successfulRecalls > 0) raw += 1;
  if (failedRecalls >= 3 && successfulRecalls === 0) raw -= 1;
  
  const vNorm = (raw + 1) / 5.0;
  return Math.max(0.0, Math.min(1.0, vNorm));
}

export function calculatePriority(elg: number, valueNorm: number): number {
  return elg * (0.3 + 0.7 * valueNorm);
}

export function calculateNextReviewInterval(
  stability: number,
  adjustmentFactor: number = 1.0,
  rTarget: number = R_TARGET
): number {
  const wEffective = W_BASE * adjustmentFactor;
  const interval = wEffective * stability * (1.0 / rTarget - 1);
  return Math.max(1.0, Math.min(365.0, interval));
}

export function determineRq(
  wroteSomething: boolean,
  selfRating: string,
  retrievalLevel: number
): number {
  if (retrievalLevel >= 3 && !wroteSomething) {
    if (selfRating === 'FULL' || selfRating === 'PARTIAL') return 0.3;
    else return 0.1;
  }
  
  let ratingMap: Record<string, number>;
  if (wroteSomething) {
    ratingMap = { FULL: 1.0, PARTIAL: 0.6, NONE: -0.1 };
  } else {
    ratingMap = { FULL: 1.0, PARTIAL: 0.6, NONE: 0.0 };
  }
  
  return ratingMap[selfRating] !== undefined ? ratingMap[selfRating] : 0.0;
}

export function updateMemoryState(
  state: MemoryState,
  rq: number,
  rAtReview: number
): MemoryState {
  let s = state.stability;
  let d = state.difficulty;
  
  if (rq >= 0.6) {
    let deltaS =
      ELG_A *
      Math.exp(-d) *
      Math.pow(s, -ELG_B) *
      (Math.exp(ELG_C * (1 - rAtReview)) - 1);
      
    if (rAtReview < 0.60) deltaS *= 1.3;
    else if (rAtReview > 0.90) deltaS *= 0.5;
    
    const rqMultiplier = rq === 1.0 ? 1.0 : (rq === 0.8 ? 0.8 : (rq >= 0.6 ? 0.3 : 0.5));
    s = s + deltaS * rqMultiplier;
    
    if (rq >= 0.8) d = Math.max(0.05, d - 0.05);
    
    state.successful_recalls += 1;
    state.consecutive_successes += 1;
    state.consecutive_fails = 0;
  } else if (rq === 0.3) {
    s = s + 0.1 * ELG_A * (1 - s);
  } else if (rq >= 0.0) {
    const penalty = rq === 0.1 ? 0.10 : 0.15;
    d = Math.min(0.95, d + penalty);
    state.failed_recalls += 1;
    state.consecutive_fails += 1;
    state.consecutive_successes = 0;
  } else if (rq === -0.1) {
    s = s * 0.7;
    d = Math.min(0.95, d + 0.20);
    state.failed_recalls += 1;
    state.consecutive_fails += 1;
    state.consecutive_successes = 0;
  } else if (rq === -0.2) {
    s = s * 0.8;
    d = Math.min(0.95, d + 0.15);
    state.failed_recalls += 1;
    state.consecutive_fails += 1;
    state.consecutive_successes = 0;
  }
  
  state.stability = Math.max(0.1, s);
  state.difficulty = Math.max(0.05, Math.min(0.95, d));
  state.review_count += 1;
  
  if (state.consecutive_successes >= 6 && state.stability > 4.0) {
    state.is_mature = true;
  }
  
  return state;
}

export function selectRetrievalLevel(
  reviewCount: number,
  lastRecallRq: number | null,
  retrievability: number,
  isMature: boolean,
  isReturnSession: boolean
): number {
  if (reviewCount === 0) return 2;
  if (lastRecallRq !== null && lastRecallRq <= 0.1) return 2;
  if (isReturnSession) return 2;
  if (retrievability < 0.50) return 2;
  if (retrievability >= 0.85 && isMature) return 4;
  return 3;
}

export function selectContext(reviewCount: number): string {
  if (reviewCount < 3) return 'A';
  if (reviewCount < 6) return 'B';
  return Math.random() < 0.5 ? 'B' : 'C';
}

export function initializeSeed(sourceType: string): [number, number] {
  const s = INITIAL_STABILITY[sourceType] !== undefined ? INITIAL_STABILITY[sourceType] : 0.5;
  return [s, INITIAL_DIFFICULTY];
}
