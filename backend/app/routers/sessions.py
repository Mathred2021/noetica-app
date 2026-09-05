"""
Session Management API — The heart of the review experience.
"""

from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import Optional
from datetime import datetime, timezone, timedelta
import uuid

from ..database import get_supabase
from ..services.memory_model import (
    calculate_retrievability,
    calculate_next_review_interval,
    determine_rq,
    update_memory_state,
    MemoryState,
    W_BASE,
)
from ..services.scheduler import AdaptiveScheduler, SESSION_CONFIGS
from ..services.personalization import (
    update_adjustment_factor,
    check_return_protocol,
    should_skip_adjustment_update,
)

router = APIRouter()


# ============================================
# REQUEST/RESPONSE MODELS
# ============================================

class StartSessionRequest(BaseModel):
    budget_minutes: int = 5

class StartSessionResponse(BaseModel):
    session_id: str
    planned_seeds: int
    is_return_session: bool
    first_seed: Optional[dict]

class SubmitResponseRequest(BaseModel):
    seed_id: str
    wrote_something: bool
    written_text: Optional[str] = None
    self_rating: str  # FULL | PARTIAL | NONE
    response_ms: int = 0

class SubmitResponseResult(BaseModel):
    rq: float
    original_content: str
    next_review_hint: str
    session_progress: dict

class CompleteSessionResult(BaseModel):
    total_reviewed: int
    success_rate: float
    duration_seconds: int
    breakdown: dict


# ============================================
# ENDPOINTS
# ============================================

@router.post("", response_model=StartSessionResponse)
async def start_session(req: StartSessionRequest, user_id: str):
    """Start a new review session."""
    supabase = get_supabase()
    now = datetime.now(timezone.utc)
    
    # Load user profile
    profile = supabase.table("profiles").select("*").eq("id", user_id).single().execute()
    if not profile.data:
        raise HTTPException(404, "User not found")
    user = profile.data
    
    # Check Return Protocol
    last_session = user.get("last_session_at")
    if last_session:
        last_session = datetime.fromisoformat(last_session)
    is_return, days_gap = check_return_protocol(last_session, now)
    
    # Session config
    config = SESSION_CONFIGS.get(req.budget_minutes, SESSION_CONFIGS[5])
    capacity = config.capacity
    if is_return:
        capacity = max(4, capacity - 3)
    
    # Load active seeds
    seeds_result = supabase.table("seeds").select("*").eq("user_id", user_id).eq("is_active", True).execute()
    seeds = seeds_result.data or []
    
    # Compute candidates
    scheduler = AdaptiveScheduler(user["adjustment_factor"])
    candidates = scheduler.compute_candidates(seeds, now)
    
    if not candidates:
        # Create session anyway (empty)
        session_data = {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "planned_seeds": 0,
            "was_return": is_return,
        }
        supabase.table("review_sessions").insert(session_data).execute()
        return StartSessionResponse(
            session_id=session_data["id"],
            planned_seeds=0,
            is_return_session=is_return,
            first_seed=None,
        )
    
    # Build queue
    queue = scheduler.build_session_queue(candidates, capacity, is_return)
    queue = scheduler.apply_interleaving(queue)
    
    # Create session
    session_id = str(uuid.uuid4())
    session_data = {
        "id": session_id,
        "user_id": user_id,
        "planned_seeds": len(queue),
        "was_return": is_return,
    }
    supabase.table("review_sessions").insert(session_data).execute()
    
    # Store queue in session metadata (simplified — in production use Redis or DB)
    # For MVP: client will call /next with session_id
    
    # Prepare first seed
    first = queue[0] if queue else None
    first_seed = None
    if first:
        book = supabase.table("books").select("title, author").eq("id", first.book_id).single().execute()
        book_data = book.data or {}
        first_seed = scheduler.prepare_seed_for_review(
            first, is_return,
            book_data.get("title", ""),
            book_data.get("author", "")
        )
    
    # Update return grace
    if is_return:
        supabase.table("profiles").update({
            "return_grace_count": 3
        }).eq("id", user_id).execute()
    
    return StartSessionResponse(
        session_id=session_id,
        planned_seeds=len(queue),
        is_return_session=is_return,
        first_seed=first_seed,
    )


@router.post("/{session_id}/responses", response_model=SubmitResponseResult)
async def submit_response(
    session_id: str,
    req: SubmitResponseRequest,
    user_id: str
):
    """Submit a review response and update memory state."""
    supabase = get_supabase()
    now = datetime.now(timezone.utc)
    
    # Load seed
    seed_result = supabase.table("seeds").select("*").eq("id", req.seed_id).single().execute()
    if not seed_result.data:
        raise HTTPException(404, "Seed not found")
    seed = seed_result.data
    
    # Load user
    profile = supabase.table("profiles").select("*").eq("id", user_id).single().execute()
    user = profile.data
    
    # Calculate R at time of review
    last_time = seed.get("last_reviewed_at") or seed["created_at"]
    if isinstance(last_time, str):
        last_time = datetime.fromisoformat(last_time)
    days_elapsed = (now - last_time).total_seconds() / 86400
    r_at_review = calculate_retrievability(
        seed["stability"], days_elapsed, user["adjustment_factor"]
    )
    
    # Determine RQ
    # For MVP: assume retrieval_level 3 (Free Recall) if wrote_something, else 2
    retrieval_level = 3 if req.wrote_something else 2
    rq = determine_rq(req.wrote_something, req.self_rating, retrieval_level)
    
    # Update memory state
    state = MemoryState(
        stability=seed["stability"],
        difficulty=seed["difficulty"],
        review_count=seed["review_count"],
        successful_recalls=seed["successful_recalls"],
        failed_recalls=seed["failed_recalls"],
        consecutive_successes=seed["consecutive_successes"],
        consecutive_fails=seed["consecutive_fails"],
        is_mature=seed["is_mature"],
    )
    
    old_s, old_d = state.stability, state.difficulty
    state = update_memory_state(state, rq, r_at_review)
    
    # Calculate next review
    interval = calculate_next_review_interval(
        state.stability, user["adjustment_factor"]
    )
    next_review = now + timedelta(days=interval)
    
    # Update seed in DB
    update_data = {
        "stability": state.stability,
        "difficulty": state.difficulty,
        "review_count": state.review_count,
        "successful_recalls": state.successful_recalls,
        "failed_recalls": state.failed_recalls,
        "consecutive_successes": state.consecutive_successes,
        "consecutive_fails": state.consecutive_fails,
        "is_mature": state.is_mature,
        "last_reviewed_at": now.isoformat(),
        "last_recall_rq": rq,
        "next_review_at": next_review.isoformat(),
        "updated_at": now.isoformat(),
    }
    supabase.table("seeds").update(update_data).eq("id", req.seed_id).execute()
    
    # Log review event
    event_data = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "seed_id": req.seed_id,
        "session_id": session_id,
        "retrieval_level": retrieval_level,
        "context_type": "A",  # Simplified for MVP
        "wrote_something": req.wrote_something,
        "written_text": req.written_text,
        "self_rating": req.self_rating,
        "rq": rq,
        "r_at_review": r_at_review,
        "s_before": old_s,
        "d_before": old_d,
        "s_after": state.stability,
        "d_after": state.difficulty,
        "presented_at": now.isoformat(),
        "responded_at": now.isoformat(),
        "response_ms": req.response_ms,
    }
    supabase.table("review_events").insert(event_data).execute()
    
    # Update session counter
    supabase.rpc("increment_reviewed", {
        "session_id": session_id
    }).execute() if False else None  # Simplified
    
    # Determine hint
    if interval < 2:
        hint = "غدًا"
    elif interval < 7:
        hint = f"بعد {int(interval)} أيام"
    elif interval < 30:
        hint = f"بعد {int(interval/7)} أسبوع"
    else:
        hint = f"بعد {int(interval/30)} شهر"
    
    return SubmitResponseResult(
        rq=rq,
        original_content=seed["content"],
        next_review_hint=hint,
        session_progress={
            "current": seed["review_count"],  # Simplified
            "total": 7,
        }
    )


@router.post("/{session_id}/complete", response_model=CompleteSessionResult)
async def complete_session(session_id: str, user_id: str):
    """Complete a session and update personal model."""
    supabase = get_supabase()
    now = datetime.now(timezone.utc)
    
    # Load session events
    events = supabase.table("review_events").select("*").eq("session_id", session_id).execute()
    events_data = events.data or []
    
    if not events_data:
        supabase.table("review_sessions").update({
            "completed": True,
            "ended_at": now.isoformat(),
            "reviewed_seeds": 0,
        }).eq("id", session_id).execute()
        return CompleteSessionResult(
            total_reviewed=0, success_rate=0, duration_seconds=0,
            breakdown={"full": 0, "partial": 0, "none": 0}
        )
    
    # Calculate metrics
    total = len(events_data)
    successes = sum(1 for e in events_data if e["rq"] >= 0.6)
    success_rate = successes / total
    
    breakdown = {
        "full": sum(1 for e in events_data if e["rq"] >= 0.8),
        "partial": sum(1 for e in events_data if 0.3 <= e["rq"] < 0.8),
        "none": sum(1 for e in events_data if e["rq"] < 0.3),
    }
    
    # Update session
    session = supabase.table("review_sessions").select("*").eq("id", session_id).single().execute()
    session_data = session.data
    
    started = datetime.fromisoformat(session_data["started_at"])
    duration = int((now - started).total_seconds())
    
    supabase.table("review_sessions").update({
        "completed": True,
        "ended_at": now.isoformat(),
        "reviewed_seeds": total,
        "success_rate": success_rate,
        "avg_r_predicted": sum(e["r_at_review"] for e in events_data) / total,
    }).eq("id", session_id).execute()
    
    # Update personal model
    profile = supabase.table("profiles").select("*").eq("id", user_id).single().execute()
    user = profile.data
    
    grace = user.get("return_grace_count", 0)
    if grace > 0:
        supabase.table("profiles").update({
            "return_grace_count": grace - 1,
            "sessions_count": user["sessions_count"] + 1,
            "last_session_at": now.isoformat(),
        }).eq("id", user_id).execute()
    else:
        predicted = sum(e["r_at_review"] for e in events_data) / total
        new_factor = update_adjustment_factor(
            user["adjustment_factor"],
            predicted,
            success_rate,
            user["sessions_count"]
        )
        supabase.table("profiles").update({
            "adjustment_factor": round(new_factor, 4),
            "avg_success_rate": success_rate,
            "sessions_count": user["sessions_count"] + 1,
            "last_session_at": now.isoformat(),
        }).eq("id", user_id).execute()
    
    return CompleteSessionResult(
        total_reviewed=total,
        success_rate=round(success_rate, 3),
        duration_seconds=duration,
        breakdown=breakdown,
    )
