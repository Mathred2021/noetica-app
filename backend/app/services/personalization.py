"""
Personal Memory Engine — Personalization Service
Implements: EMA adjustment, Return Protocol, Forgetting Pattern Detection
""" 
from datetime import datetime, timezone
from typing import Optional

EMA_ALPHA_INITIAL = 0.85
EMA_ALPHA_MIN = 0.50
ADJUSTMENT_BOUNDS = (0.5, 2.0)


def calculate_ema_alpha(sessions_count: int) -> float:
    """
    Calculate EMA alpha. Starts high (slow adaptation), decreases over time.
    """
    return max(EMA_ALPHA_MIN, 0.95 - 0.01 * sessions_count)


def update_adjustment_factor(
    current_factor: float,
    predicted_success: float,
    actual_success: float,
    sessions_count: int
) -> float:
    """
    Update personal adjustment factor using EMA.
    """
    if predicted_success < 0.05:
        predicted_success = 0.05  # Avoid division by zero
    
    session_factor = actual_success / predicted_success
    
    # Clamp session_factor to prevent wild swings
    session_factor = max(0.3, min(3.0, session_factor))
    
    alpha = calculate_ema_alpha(sessions_count)
    new_factor = alpha * current_factor + (1 - alpha) * session_factor
    
    return max(ADJUSTMENT_BOUNDS[0], min(ADJUSTMENT_BOUNDS[1], new_factor))


def detect_forgetting_pattern(
    total_reviews: int,
    first_review_successes: int,
    first_review_total: int,
    partial_rate: float,
    recognition_only_rate: float
) -> str:
    """
    Detect user's forgetting pattern (after 30+ reviews).
    """
    if total_reviews < 30:
        return "NORMAL"
    
    if first_review_total > 0:
        first_review_rate = first_review_successes / first_review_total
    else:
        first_review_rate = 0.5
    
    if first_review_rate < 0.50:
        return "FAST_DECAY"
    elif first_review_rate > 0.80:
        return "STRONG_INITIAL"
    elif partial_rate > 0.30:
        return "CONCEPT_RETAINER"
    elif recognition_only_rate > 0.20:
        return "RECOGNITION_ONLY"
    else:
        return "NORMAL"


def get_pattern_adjustments(pattern: str) -> dict:
    """
    Return adjustments based on detected forgetting pattern.
    """
    adjustments = {
        "NORMAL": {
            "s0_bonus": 0.0,
            "initial_interval_multiplier": 1.0,
            "free_recall_ratio": 0.60,
        },
        "FAST_DECAY": {
            "s0_bonus": 0.0,
            "initial_interval_multiplier": 0.5,
            "free_recall_ratio": 0.60,
        },
        "STRONG_INITIAL": {
            "s0_bonus": 0.2,
            "initial_interval_multiplier": 1.5,
            "free_recall_ratio": 0.60,
        },
        "CONCEPT_RETAINER": {
            "s0_bonus": 0.0,
            "initial_interval_multiplier": 1.0,
            "free_recall_ratio": 0.70,
        },
        "RECOGNITION_ONLY": {
            "s0_bonus": 0.0,
            "initial_interval_multiplier": 1.0,
            "free_recall_ratio": 0.40,
        },
    }
    return adjustments.get(pattern, adjustments["NORMAL"])


def check_return_protocol(
    last_session_at: Optional[datetime],
    now: datetime = None
) -> tuple[bool, int]:
    """
    Check if Return Protocol should activate.
    """
    if now is None:
        now = datetime.now(timezone.utc)
    
    if last_session_at is None:
        return False, 0
    
    days_gap = (now - last_session_at).days
    is_return = days_gap > 7
    
    return is_return, days_gap


def should_skip_adjustment_update(return_grace_count: int) -> bool:
    """
    During Return Discount period, skip adjustment_factor updates.
    """
    return return_grace_count > 0
