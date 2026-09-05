"""
Personal Memory Engine — Adaptive Scheduler
Implements: Candidate selection, Priority ranking, Dynamic Queue, Session management
"""

from datetime import datetime, timezone, timedelta
from dataclasses import dataclass, field
from typing import Optional
import random

from .memory_model import (
    calculate_retrievability,
    calculate_elg,
    calculate_memory_value,
    calculate_priority,
    calculate_next_review_interval,
    select_retrieval_level,
    select_context,
    determine_rq,
    update_memory_state,
    MemoryState,
    R_TARGET,
)

@dataclass
class SeedCandidate:
    """A seed with computed scheduling fields."""
    id: str
    user_id: str
    book_id: str
    content: str
    source_type: str
    topic: Optional[str]
    importance_tag: Optional[str]
    
    stability: float
    difficulty: float
    review_count: int
    successful_recalls: int
    failed_recalls: int
    consecutive_successes: int
    consecutive_fails: int
    is_mature: bool
    last_reviewed_at: Optional[datetime]
    last_recall_rq: Optional[float]
    next_review_at: datetime
    created_at: datetime
    
    r_computed: float = 0.0
    elg: float = 0.0
    value_norm: float = 0.0
    priority: float = 0.0
    is_critical_save: bool = False

@dataclass
class SessionConfig:
    budget_minutes: int
    capacity: int
    composition: dict

SESSION_CONFIGS = {
    3: SessionConfig(3, 4, {1: 1, 2: 1, 3: 2, 4: 0}),
    5: SessionConfig(5, 7, {1: 1, 2: 2, 3: 3, 4: 1}),
    10: SessionConfig(10, 12, {1: 2, 2: 3, 3: 5, 4: 2}),
}

class AdaptiveScheduler:
    
    def __init__(self, adjustment_factor: float = 1.0):
        self.adjustment_factor = adjustment_factor
    
    def compute_candidates(
        self,
        seeds: list[dict],
        now: datetime = None
    ) -> list[SeedCandidate]:
        if now is None:
            now = datetime.now(timezone.utc)
        
        candidates = []
        for seed_data in seeds:
            if not seed_data.get("is_active", True):
                continue
            
            created_at = seed_data["created_at"]
            if isinstance(created_at, str):
                created_at = datetime.fromisoformat(created_at)
                
            if (now - created_at).total_seconds() < 86400:
                continue
            
            last_time = seed_data.get("last_reviewed_at") or created_at
            if isinstance(last_time, str):
                last_time = datetime.fromisoformat(last_time)
                
            days_elapsed = (now - last_time).total_seconds() / 86400
            r = calculate_retrievability(
                seed_data["stability"],
                days_elapsed,
                self.adjustment_factor
            )
            
            if r > 0.95:
                continue
            
            elg = calculate_elg(r, seed_data["stability"], seed_data["difficulty"])
            has_gen = seed_data.get("review_count", 0) > 0 and seed_data.get("successful_recalls", 0) > 0
            value = calculate_memory_value(
                seed_data["source_type"],
                seed_data.get("importance_tag"),
                has_gen,
                seed_data.get("successful_recalls", 0),
                seed_data.get("failed_recalls", 0)
            )
            priority = calculate_priority(elg, value)
            
            next_rev = seed_data["next_review_at"]
            if isinstance(next_rev, str):
                next_rev = datetime.fromisoformat(next_rev)
                
            candidate = SeedCandidate(
                id=seed_data["id"],
                user_id=seed_data["user_id"],
                book_id=seed_data["book_id"],
                content=seed_data["content"],
                source_type=seed_data["source_type"],
                topic=seed_data.get("topic"),
                importance_tag=seed_data.get("importance_tag"),
                stability=seed_data["stability"],
                difficulty=seed_data["difficulty"],
                review_count=seed_data.get("review_count", 0),
                successful_recalls=seed_data.get("successful_recalls", 0),
                failed_recalls=seed_data.get("failed_recalls", 0),
                consecutive_successes=seed_data.get("consecutive_successes", 0),
                consecutive_fails=seed_data.get("consecutive_fails", 0),
                is_mature=seed_data.get("is_mature", False),
                last_reviewed_at=last_time if seed_data.get("last_reviewed_at") else None,
                last_recall_rq=seed_data.get("last_recall_rq"),
                next_review_at=next_rev,
                created_at=created_at,
                r_computed=r,
                elg=elg,
                value_norm=value,
                priority=priority,
            )
            
            if value >= 0.6 and r < 0.30 and days_elapsed > 14:
                candidate.is_critical_save = True
                candidate.priority *= 2.0
            
            candidates.append(candidate)
        
        candidates.sort(key=lambda c: c.priority, reverse=True)
        return candidates
    
    def build_session_queue(
        self,
        candidates: list[SeedCandidate],
        capacity: int,
        is_return_session: bool = False
    ) -> list[SeedCandidate]:
        if not candidates:
            return []
        
        if is_return_session:
            capacity = max(4, capacity - 3)
        
        selected = []
        used_ids = set()
        
        critical = [c for c in candidates if c.is_critical_save]
        if critical:
            selected.append(critical[0])
            used_ids.add(critical[0].id)
        
        now = datetime.now(timezone.utc)
        new_seeds = [
            c for c in candidates 
            if c.id not in used_ids 
            and (now - c.created_at).days < 7
            and c.review_count == 0
        ]
        for s in new_seeds[:2]:
            selected.append(s)
            used_ids.add(s.id)
        
        remaining_slots = capacity - len(selected) - 1
        high_priority = [c for c in candidates if c.id not in used_ids]
        for s in high_priority[:max(0, remaining_slots)]:
            selected.append(s)
            used_ids.add(s.id)
        
        if len(selected) < capacity:
            explore = [
                c for c in candidates
                if c.id not in used_ids
                and c.is_mature
                and c.r_computed < 0.80
            ]
            if explore:
                selected.append(explore[0])
            elif len(selected) < capacity:
                for c in candidates:
                    if c.id not in used_ids:
                        selected.append(c)
                        break
        
        return selected[:capacity]
    
    def apply_interleaving(self, queue: list[SeedCandidate]) -> list[SeedCandidate]:
        if len(queue) <= 2:
            return queue
        
        result = [queue[0]]
        remaining = queue[1:]
        
        for i in range(1, len(queue)):
            last_book = result[-1].book_id
            second_last_book = result[-2].book_id if len(result) >= 2 else None
            
            found = False
            for j, seed in enumerate(remaining):
                if seed.book_id == last_book and last_book == second_last_book:
                    continue
                result.append(remaining.pop(j))
                found = True
                break
            
            if not found:
                if remaining:
                    result.append(remaining.pop(0))
        
        return result
    
    def get_next_seed(
        self,
        queue: list[SeedCandidate],
        reviewed_ids: set[str],
        consecutive_fails: int,
        last_book_id: Optional[str],
        is_return_session: bool
    ) -> Optional[SeedCandidate]:
        available = [s for s in queue if s.id not in reviewed_ids]
        if not available:
            return None
        
        if consecutive_fails >= 2:
            available.sort(key=lambda s: s.r_computed, reverse=True)
            return available[0]
        
        for seed in available:
            if seed.book_id != last_book_id:
                return seed
        
        return available[0]
    
    def prepare_seed_for_review(
        self,
        seed: SeedCandidate,
        is_return_session: bool,
        book_title: str = "",
        book_author: str = ""
    ) -> dict:
        level = select_retrieval_level(
            seed.review_count,
            seed.last_recall_rq,
            seed.r_computed,
            seed.is_mature,
            is_return_session
        )
        context = select_context(seed.review_count)
        presentation = self._build_presentation(seed, level, context, book_title, book_author)
        
        return {
            "seed_id": seed.id,
            "retrieval_level": level,
            "context_type": context,
            "presentation": presentation,
            "r_predicted": round(seed.r_computed, 3),
            "book_title": book_title,
        }
    
    def _build_presentation(
        self,
        seed: SeedCandidate,
        level: int,
        context: str,
        book_title: str,
        book_author: str
    ) -> str:
        if level == 1:
            return f"هل تتذكر فكرة من كتاب «{book_title}»؟"
        
        if context == "A":
            header = f"من كتاب «{book_title}»"
            if book_author:
                header += f" لـ {book_author}"
            if seed.topic:
                header += f"\nالموضوع: {seed.topic}"
        elif context == "B":
            header = f"موضوع: {seed.topic or 'عام'}" if seed.topic else f"من أحد كتبك"
        else:
            header = "لديك ملاحظة مهمة"
        
        if level == 2:
            return f"{header}\n\nما الفكرة التي كتبتها؟"
        elif level == 3:
            return f"{header}\n\nحاول أن تتذكر الفكرة واكتبها بكلماتك."
        elif level == 4:
            return f"{header}\n\nتتذكر هذه الفكرة. كيف ترتبط بحياتك أو عملك؟"
        
        return header
