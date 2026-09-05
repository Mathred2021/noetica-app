"""
Personal Memory Engine — Core Memory Model
Implements: R(t), Stability, Difficulty, ELG, Memory State Updates
"""

import math
from datetime import datetime, timezone, timedelta
from dataclasses import dataclass
from typing import Optional

# ============================================
# CONSTANTS (tunable, will be calibrated from data)
# ============================================
W_BASE = 9.0          # Base scaling factor
R_TARGET = 0.75       # Target retrievability for next review
ELG_A = 0.5           # ELG coefficient
ELG_B = 0.5           # Stability decay exponent
ELG_C = 1.0           # Difficulty sensitivity

# Initial values by source type
INITIAL_STABILITY = {
    "PERSONAL_NOTE": 0.6,
    "REPHRASED_IDEA": 0.55,
    "QUOTE": 0.4,
}
INITIAL_DIFFICULTY = 0.3


@dataclass
class MemoryState:
    """Represents the current state of a Seed's memory."""
    stability: float
    difficulty: float
    review_count: int = 0
    successful_recalls: int = 0
    failed_recalls: int = 0
    consecutive_successes: int = 0
    consecutive_fails: int = 0
    is_mature: bool = False


def calculate_retrievability(
    stability: float,
    days_elapsed: float,
    adjustment_factor: float = 1.0
) -> float:
    """
    Calculate current retrievability R(t).
    """
    if stability <= 0:
        stability = 0.1
    
    w_effective = W_BASE * adjustment_factor
    r = (1 + days_elapsed / (w_effective * stability)) ** -1
    return max(0.0, min(1.0, r))


def calculate_elg(
    retrievability: float,
    stability: float,
    difficulty: float
) -> float:
    """
    Calculate Expected Learning Gain.
    """
    if retrievability <= 0 or stability <= 0:
        return 0.0
    
    delta_s = (
        ELG_A 
        * math.exp(-difficulty) 
        * (stability ** -ELG_B) 
        * (math.exp(ELG_C * (1 - retrievability)) - 1)
    )
    elg = retrievability * delta_s
    return max(0.0, elg)


def calculate_memory_value(
    source_type: str,
    importance_tag: Optional[str],
    has_generative_attempt: bool,
    successful_recalls: int,
    failed_recalls: int
) -> float:
    """
    Calculate Memory Value Score (V1 — 4 signals).
    """
    raw = 0
    
    if source_type in ("PERSONAL_NOTE", "REPHRASED_IDEA"):
        raw += 1
    if importance_tag is not None:
        raw += 1
    if has_generative_attempt:
        raw += 1
    if successful_recalls > 0:
        raw += 1
    if failed_recalls >= 3 and successful_recalls == 0:
        raw -= 1
    
    v_norm = (raw + 1) / 5.0
    return max(0.0, min(1.0, v_norm))


def calculate_priority(
    elg: float,
    value_norm: float
) -> float:
    """
    Calculate Review Priority.
    """
    return elg * (0.3 + 0.7 * value_norm)


def calculate_next_review_interval(
    stability: float,
    adjustment_factor: float = 1.0,
    r_target: float = R_TARGET
) -> float:
    """
    Calculate days until next review.
    """
    w_effective = W_BASE * adjustment_factor
    interval = w_effective * stability * (1.0 / r_target - 1)
    return max(1.0, min(365.0, interval))


def determine_rq(
    wrote_something: bool,
    self_rating: str,
    retrieval_level: int
) -> float:
    """
    Determine Recall Quality score.
    """
    if retrieval_level >= 3 and not wrote_something:
        if self_rating in ("FULL", "PARTIAL"):
            return 0.3
        else:
            return 0.1
    
    if wrote_something:
        rating_map = {"FULL": 1.0, "PARTIAL": 0.6, "NONE": -0.1}
    else:
        rating_map = {"FULL": 1.0, "PARTIAL": 0.6, "NONE": 0.0}
    
    return rating_map.get(self_rating, 0.0)


def update_memory_state(
    state: MemoryState,
    rq: float,
    r_at_review: float
) -> MemoryState:
    """
    Update memory state after a review.
    """
    s = state.stability
    d = state.difficulty
    
    if rq >= 0.6:
        delta_s = (
            ELG_A 
            * math.exp(-d) 
            * (s ** -ELG_B) 
            * (math.exp(ELG_C * (1 - r_at_review)) - 1)
        )
        
        if r_at_review < 0.60:
            delta_s *= 1.3
        elif r_at_review > 0.90:
            delta_s *= 0.5
        
        rq_multiplier = {1.0: 1.0, 0.8: 0.8, 0.6: 0.3}.get(rq, 0.5)
        s = s + delta_s * rq_multiplier
        
        if rq >= 0.8:
            d = max(0.05, d - 0.05)
        
        state.successful_recalls += 1
        state.consecutive_successes += 1
        state.consecutive_fails = 0
    
    elif rq == 0.3:
        s = s + 0.1 * ELG_A * (1 - s)
    
    elif rq >= 0.0:
        penalty = 0.10 if rq == 0.1 else 0.15
        d = min(0.95, d + penalty)
        state.failed_recalls += 1
        state.consecutive_fails += 1
        state.consecutive_successes = 0
    
    elif rq == -0.1:
        s = s * 0.7
        d = min(0.95, d + 0.20)
        state.failed_recalls += 1
        state.consecutive_fails += 1
        state.consecutive_successes = 0
    
    elif rq == -0.2:
        s = s * 0.8
        d = min(0.95, d + 0.15)
        state.failed_recalls += 1
        state.consecutive_fails += 1
        state.consecutive_successes = 0
    
    state.stability = max(0.1, s)
    state.difficulty = max(0.05, min(0.95, d))
    state.review_count += 1
    
    if state.consecutive_successes >= 6 and state.stability > 4.0:
        state.is_mature = True
    
    return state


def select_retrieval_level(
    review_count: int,
    last_recall_rq: Optional[float],
    retrievability: float,
    is_mature: bool,
    is_return_session: bool
) -> int:
    """
    Select retrieval level (1-4) for a seed.
    """
    if review_count == 0:
        return 2
    if last_recall_rq is not None and last_recall_rq <= 0.1:
        return 2
    if is_return_session:
        return 2
    if retrievability < 0.50:
        return 2
    if retrievability >= 0.85 and is_mature:
        return 4
    return 3


def select_context(review_count: int) -> str:
    """
    Select context type for presentation.
    """
    if review_count < 3:
        return "A"
    elif review_count < 6:
        return "B"
    else:
        import random
        return "B" if random.random() < 0.5 else "C"


def initialize_seed(source_type: str) -> tuple[float, float]:
    """Return initial (stability, difficulty) for a new seed."""
    s = INITIAL_STABILITY.get(source_type, 0.5)
    return s, INITIAL_DIFFICULTY
