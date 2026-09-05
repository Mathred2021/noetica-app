"""
Personal Memory Engine — FastAPI Application
"""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .routers import books, seeds, sessions

app = FastAPI(
    title="Personal Memory Engine",
    version="0.1.0",
    description="Reading Memory — Remember what you read",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Restrict in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(books.router, prefix="/api/books", tags=["Books"])
app.include_router(seeds.router, prefix="/api/seeds", tags=["Seeds"])
app.include_router(sessions.router, prefix="/api/sessions", tags=["Sessions"])


@app.get("/api/health")
async def health_check():
    return {"status": "ok", "version": "0.1.0"}
