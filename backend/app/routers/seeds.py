from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime, timezone, timedelta
from ..database import get_supabase
from ..services.memory_model import initialize_seed

router = APIRouter()

class CreateSeedRequest(BaseModel):
    book_id: str
    content: str
    source_type: str  # PERSONAL_NOTE | QUOTE | REPHRASED_IDEA
    topic: Optional[str] = None
    importance_tag: Optional[str] = None

@router.post("")
async def create_seed(req: CreateSeedRequest, user_id: str):
    supabase = get_supabase()
    now = datetime.now(timezone.utc)
    
    # Validate
    if len(req.content) < 5:
        raise HTTPException(400, "Content too short (min 5 chars)")
    if len(req.content) > 2000:
        raise HTTPException(400, "Content too long (max 2000 chars)")
    
    # Initialize memory state
    s0, d0 = initialize_seed(req.source_type)
    
    seed = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "book_id": req.book_id,
        "content": req.content,
        "source_type": req.source_type,
        "topic": req.topic,
        "importance_tag": req.importance_tag,
        "stability": s0,
        "difficulty": d0,
        "next_review_at": (now + timedelta(hours=24)).isoformat(),
    }
    
    result = supabase.table("seeds").insert(seed).execute()
    
    # Log event
    supabase.table("events").insert({
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "event_type": "SEED_CREATED",
        "event_data": {"seed_id": seed["id"], "source_type": req.source_type},
    }).execute()
    
    return result.data[0]

@router.get("/{seed_id}")
async def get_seed(seed_id: str, user_id: str):
    supabase = get_supabase()
    result = supabase.table("seeds").select("*").eq("id", seed_id).eq("user_id", user_id).single().execute()
    if not result.data:
        raise HTTPException(404, "Seed not found")
    return result.data

@router.delete("/{seed_id}")
async def archive_seed(seed_id: str, user_id: str):
    supabase = get_supabase()
    supabase.table("seeds").update({
        "is_active": False,
        "updated_at": datetime.now(timezone.utc).isoformat()
    }).eq("id", seed_id).eq("user_id", user_id).execute()
    return {"status": "archived"}
