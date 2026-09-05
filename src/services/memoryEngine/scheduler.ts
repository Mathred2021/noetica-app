// src/services/memoryEngine/scheduler.ts

import {
  calculateRetrievability,
  calculateElg,
  calculateMemoryValue,
  calculatePriority,
  selectRetrievalLevel,
  selectContext
} from './memoryModel';

export interface SeedCandidate {
  id: string;
  user_id: string;
  book_id: string;
  content: string;
  source_type: string;
  topic: string | null;
  importance_tag: string | null;
  stability: number;
  difficulty: number;
  review_count: number;
  successful_recalls: number;
  failed_recalls: number;
  consecutive_successes: number;
  consecutive_fails: number;
  is_mature: boolean;
  last_reviewed_at: Date | null;
  last_recall_rq: number | null;
  next_review_at: Date;
  created_at: Date;
  
  r_computed: number;
  elg: number;
  value_norm: number;
  priority: number;
  is_critical_save: boolean;
}

export interface SessionConfig {
  budget_minutes: number;
  capacity: number;
  composition: Record<number, number>;
}

export const SESSION_CONFIGS: Record<number, SessionConfig> = {
  3: { budget_minutes: 3, capacity: 4, composition: { 1: 1, 2: 1, 3: 2, 4: 0 } },
  5: { budget_minutes: 5, capacity: 7, composition: { 1: 1, 2: 2, 3: 3, 4: 1 } },
  10: { budget_minutes: 10, capacity: 12, composition: { 1: 2, 2: 3, 3: 5, 4: 2 } },
};

export class AdaptiveScheduler {
  adjustmentFactor: number;

  constructor(adjustmentFactor: number = 1.0) {
    this.adjustmentFactor = adjustmentFactor;
  }

  computeCandidates(seeds: any[], now: Date = new Date()): SeedCandidate[] {
    const candidates: SeedCandidate[] = [];

    for (const seedData of seeds) {
      if (seedData.is_active === false) continue;

      const createdAt = new Date(seedData.created_at);
      if ((now.getTime() - createdAt.getTime()) / 1000 < 86400) continue;

      const lastTime = seedData.last_reviewed_at ? new Date(seedData.last_reviewed_at) : createdAt;
      const daysElapsed = (now.getTime() - lastTime.getTime()) / (1000 * 3600 * 24);
      
      const r = calculateRetrievability(seedData.stability, daysElapsed, this.adjustmentFactor);
      if (r > 0.95) continue;

      const elg = calculateElg(r, seedData.stability, seedData.difficulty);
      const hasGen = (seedData.review_count || 0) > 0 && (seedData.successful_recalls || 0) > 0;
      
      const value = calculateMemoryValue(
        seedData.source_type,
        seedData.importance_tag || null,
        hasGen,
        seedData.successful_recalls || 0,
        seedData.failed_recalls || 0
      );

      let priority = calculatePriority(elg, value);

      const candidate: SeedCandidate = {
        id: seedData.id,
        user_id: seedData.user_id,
        book_id: seedData.book_id,
        content: seedData.content,
        source_type: seedData.source_type,
        topic: seedData.topic || null,
        importance_tag: seedData.importance_tag || null,
        stability: seedData.stability,
        difficulty: seedData.difficulty,
        review_count: seedData.review_count || 0,
        successful_recalls: seedData.successful_recalls || 0,
        failed_recalls: seedData.failed_recalls || 0,
        consecutive_successes: seedData.consecutive_successes || 0,
        consecutive_fails: seedData.consecutive_fails || 0,
        is_mature: seedData.is_mature || false,
        last_reviewed_at: seedData.last_reviewed_at ? new Date(seedData.last_reviewed_at) : null,
        last_recall_rq: seedData.last_recall_rq || null,
        next_review_at: new Date(seedData.next_review_at),
        created_at: createdAt,
        r_computed: r,
        elg: elg,
        value_norm: value,
        priority: priority,
        is_critical_save: false
      };

      if (value >= 0.6 && r < 0.30 && daysElapsed > 14) {
        candidate.is_critical_save = true;
        candidate.priority *= 2.0;
      }

      candidates.push(candidate);
    }

    candidates.sort((a, b) => b.priority - a.priority);
    return candidates;
  }

  buildSessionQueue(candidates: SeedCandidate[], capacity: number, isReturnSession: boolean = false): SeedCandidate[] {
    if (candidates.length === 0) return [];
    
    if (isReturnSession) {
      capacity = Math.max(4, capacity - 3);
    }

    const selected: SeedCandidate[] = [];
    const usedIds = new Set<string>();

    const critical = candidates.filter(c => c.is_critical_save);
    if (critical.length > 0) {
      selected.push(critical[0]);
      usedIds.add(critical[0].id);
    }

    const now = new Date();
    const newSeeds = candidates.filter(c => 
      !usedIds.has(c.id) && 
      ((now.getTime() - c.created_at.getTime()) / (1000 * 3600 * 24)) < 7 &&
      c.review_count === 0
    );
    for (const s of newSeeds.slice(0, 2)) {
      selected.push(s);
      usedIds.add(s.id);
    }

    const remainingSlots = capacity - selected.length - 1;
    const highPriority = candidates.filter(c => !usedIds.has(c.id));
    for (const s of highPriority.slice(0, Math.max(0, remainingSlots))) {
      selected.push(s);
      usedIds.add(s.id);
    }

    if (selected.length < capacity) {
      const explore = candidates.filter(c => !usedIds.has(c.id) && c.is_mature && c.r_computed < 0.80);
      if (explore.length > 0) {
        selected.push(explore[0]);
        usedIds.add(explore[0].id);
      } else if (selected.length < capacity) {
        for (const c of candidates) {
          if (!usedIds.has(c.id)) {
            selected.push(c);
            usedIds.add(c.id);
            break;
          }
        }
      }
    }

    return selected.slice(0, capacity);
  }

  applyInterleaving(queue: SeedCandidate[]): SeedCandidate[] {
    if (queue.length <= 2) return queue;
    
    const result = [queue[0]];
    const remaining = [...queue.slice(1)];
    
    while (remaining.length > 0) {
      const lastBook = result[result.length - 1].book_id;
      const secondLastBook = result.length >= 2 ? result[result.length - 2].book_id : null;
      
      let found = false;
      for (let j = 0; j < remaining.length; j++) {
        const seed = remaining[j];
        if (seed.book_id === lastBook && lastBook === secondLastBook) continue;
        
        result.push(remaining.splice(j, 1)[0]);
        found = true;
        break;
      }
      
      if (!found && remaining.length > 0) {
        result.push(remaining.splice(0, 1)[0]);
      }
    }
    
    return result;
  }

  getNextSeed(
    queue: SeedCandidate[],
    reviewedIds: Set<string>,
    consecutiveFails: number,
    lastBookId: string | null,
    isReturnSession: boolean
  ): SeedCandidate | null {
    const available = queue.filter(s => !reviewedIds.has(s.id));
    if (available.length === 0) return null;

    if (consecutiveFails >= 2) {
      available.sort((a, b) => b.r_computed - a.r_computed);
      return available[0];
    }

    for (const seed of available) {
      if (seed.book_id !== lastBookId) return seed;
    }

    return available[0];
  }

  prepareSeedForReview(
    seed: SeedCandidate,
    isReturnSession: boolean,
    bookTitle: string = '',
    bookAuthor: string = ''
  ): Record<string, any> {
    const level = selectRetrievalLevel(
      seed.review_count,
      seed.last_recall_rq,
      seed.r_computed,
      seed.is_mature,
      isReturnSession
    );
    const context = selectContext(seed.review_count);
    
    const presentation = this._buildPresentation(seed, level, context, bookTitle, bookAuthor);
    
    return {
      seed_id: seed.id,
      retrieval_level: level,
      context_type: context,
      presentation,
      r_predicted: Number(seed.r_computed.toFixed(3)),
      book_title: bookTitle
    };
  }

  private _buildPresentation(
    seed: SeedCandidate,
    level: number,
    context: string,
    bookTitle: string,
    bookAuthor: string
  ): string {
    if (level === 1) {
      return `هل تتذكر فكرة من كتاب «${bookTitle}»؟`;
    }
    
    let header = '';
    if (context === 'A') {
      header = `من كتاب «${bookTitle}»`;
      if (bookAuthor) header += ` لـ ${bookAuthor}`;
      if (seed.topic) header += `\nالموضوع: ${seed.topic}`;
    } else if (context === 'B') {
      header = seed.topic ? `موضوع: ${seed.topic}` : `من أحد كتبك`;
    } else {
      header = 'لديك ملاحظة مهمة';
    }
    
    if (level === 2) return `${header}\n\nما الفكرة التي كتبتها؟`;
    if (level === 3) return `${header}\n\nحاول أن تتذكر الفكرة واكتبها بكلماتك.`;
    if (level === 4) return `${header}\n\nتتذكر هذه الفكرة. كيف ترتبط بحياتك أو عملك؟`;
    
    return header;
  }
}
