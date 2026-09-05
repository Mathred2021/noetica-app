export interface Book {
  id: string;
  title: string;
  author: string;
  created_at: string;
}

export interface Seed {
  id: string;
  book_id: string;
  content: string;
  topic?: string;
  next_review_at: string;
  books?: {
    title: string;
    author: string;
  };
}

export interface ReviewResult {
  rating: string;
  seed: Seed;
}
