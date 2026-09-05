from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
import uuid
from datetime import datetime, timezone
from ..database import get_supabase

router = APIRouter()

class CreateBookRequest(BaseModel):
    title: str
    author: Optional[str] = None

@router.post("")
async def create_book(req: CreateBookRequest, user_id: str):
    supabase = get_supabase()
    book = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": req.title,
        "author": req.author,
    }
    result = supabase.table("books").insert(book).execute()
    return result.data[0]

@router.get("")
async def list_books(user_id: str):
    supabase = get_supabase()
    result = supabase.table("books").select("*").eq("user_id", user_id).order("created_at", desc=True).execute()
    return result.data
