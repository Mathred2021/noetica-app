/**
 * SuperMemo-2 (SM-2) Spaced Repetition Algorithm
 */

export interface SM2Result {
  repetitions: number;
  easeFactor: number;
  intervalDays: number;
}

/**
 * Calculates the next interval and ease factor based on the SM-2 algorithm.
 * 
 * @param quality 0-5 (0: Blackout, 1: Wrong, 2: Hard, 3: Good, 4: Easy, 5: Perfect)
 * @param repetitions Number of times the item has been reviewed
 * @param easeFactor Current ease factor (default 2.5)
 * @param interval Current interval in days
 */
export function calculateSM2(
  quality: number,
  repetitions: number,
  easeFactor: number,
  interval: number
): SM2Result {
  let newRepetitions = repetitions;
  let newInterval = interval;
  let newEaseFactor = easeFactor;

  // Quality >= 3 means correct response
  if (quality >= 3) {
    if (repetitions === 0) {
      newInterval = 1;
    } else if (repetitions === 1) {
      newInterval = 6;
    } else {
      newInterval = Math.round(interval * easeFactor);
    }
    newRepetitions++;
  } else {
    // Incorrect response, reset repetitions
    newRepetitions = 0;
    newInterval = 1;
  }

  // Calculate new ease factor
  newEaseFactor = easeFactor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  
  // Floor for ease factor is 1.3
  if (newEaseFactor < 1.3) {
    newEaseFactor = 1.3;
  }

  return {
    repetitions: newRepetitions,
    easeFactor: newEaseFactor,
    intervalDays: newInterval,
  };
}
