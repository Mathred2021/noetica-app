-- Supabase Schema for Noetica (Local-First Sync Engine)
-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

---------------------------------------------------------
-- 1. Books Table
---------------------------------------------------------
CREATE TABLE public.books (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    author TEXT,
    total_pages INTEGER NOT NULL DEFAULT 0,
    current_page INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'WANT_TO_READ',
    cover_url TEXT,
    lamport_ts INTEGER NOT NULL DEFAULT 0,
    is_deleted SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;

-- RLS Policies for books
CREATE POLICY "Users can view their own books" 
ON public.books FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own books" 
ON public.books FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own books" 
ON public.books FOR UPDATE 
USING (auth.uid() = user_id);

-- Index for sync pulling
CREATE INDEX idx_books_sync ON public.books(user_id, lamport_ts);

---------------------------------------------------------
-- 2. Quotes Table (Spaced Repetition)
---------------------------------------------------------
CREATE TABLE public.quotes (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    note TEXT,
    repetition_count INTEGER NOT NULL DEFAULT 0,
    ease_factor REAL NOT NULL DEFAULT 2.5,
    interval_days INTEGER NOT NULL DEFAULT 0,
    next_review_at BIGINT NOT NULL, -- Unix timestamp in milliseconds
    last_reviewed_at BIGINT, -- Unix timestamp in milliseconds
    lamport_ts INTEGER NOT NULL DEFAULT 0,
    is_deleted SMALLINT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

-- RLS Policies for quotes
CREATE POLICY "Users can view their own quotes" 
ON public.quotes FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own quotes" 
ON public.quotes FOR INSERT 
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own quotes" 
ON public.quotes FOR UPDATE 
USING (auth.uid() = user_id);

-- Index for sync pulling and review fetching
CREATE INDEX idx_quotes_sync ON public.quotes(user_id, lamport_ts);
CREATE INDEX idx_quotes_review ON public.quotes(user_id, next_review_at) WHERE is_deleted = 0;

---------------------------------------------------------
-- 3. Reading Logs Table
---------------------------------------------------------
CREATE TABLE public.reading_logs (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    book_id UUID NOT NULL REFERENCES public.books(id) ON DELETE CASCADE,
    pages_read INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    date TEXT NOT NULL, -- Format: YYYY-MM-DD
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.reading_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies for reading logs
CREATE POLICY "Users can view their own reading logs" 
ON public.reading_logs FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert their own reading logs" 
ON public.reading_logs FOR INSERT 
WITH CHECK (auth.uid() = user_id);

-- Reading logs are generally immutable, but if updates are needed:
CREATE POLICY "Users can update their own reading logs" 
ON public.reading_logs FOR UPDATE 
USING (auth.uid() = user_id);

CREATE POLICY "Users can delete their own reading logs" 
ON public.reading_logs FOR DELETE 
USING (auth.uid() = user_id);

-- Index for fetching logs by book
CREATE INDEX idx_reading_logs_book ON public.reading_logs(user_id, book_id);

---------------------------------------------------------
-- 4. Triggers for updated_at (Optional but recommended)
---------------------------------------------------------
CREATE OR REPLACE FUNCTION update_modified_column() 
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW; 
END;
$$ language 'plpgsql';

CREATE TRIGGER update_books_modtime 
BEFORE UPDATE ON public.books 
FOR EACH ROW EXECUTE PROCEDURE update_modified_column();

CREATE TRIGGER update_quotes_modtime 
BEFORE UPDATE ON public.quotes 
FOR EACH ROW EXECUTE PROCEDURE update_modified_column();
