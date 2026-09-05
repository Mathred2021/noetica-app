import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { generateUUID } from '../lib/utils';

export type BookStatus = 'READING' | 'COMPLETED' | 'WANT_TO_READ';

export interface Book {
  id: string;
  user_id?: string;
  title: string;
  author?: string;
  total_pages: number;
  current_page: number;
  status: BookStatus;
  cover_url?: string;
  lamport_ts: number;
  synced: number;
  is_deleted: number;
}

export interface Quote {
  id: string;
  book_id: string;
  text: string;
  note?: string;
  repetition_count: number;
  ease_factor: number;
  interval_days: number;
  next_review_at: number; // timestamp ms
  last_reviewed_at?: number; // timestamp ms
  lamport_ts: number;
  synced: number;
  is_deleted: number;
}

export interface ReadingLog {
  id: string;
  book_id: string;
  user_id?: string;
  pages_read: number;
  minutes: number;
  date: string; // YYYY-MM-DD
  synced: number;
}

interface NoeticaDB extends DBSchema {
  books: {
    key: string;
    value: Book;
    indexes: { 'by-synced': number };
  };
  quotes: {
    key: string;
    value: Quote;
    indexes: { 'by-book': string; 'by-next-review': number };
  };
  reading_logs: {
    key: string;
    value: ReadingLog;
    indexes: { 'by-book': string; 'by-date': string };
  };
}

let dbPromise: Promise<IDBPDatabase<NoeticaDB>>;

export function initDB() {
  if (!dbPromise) {
    dbPromise = openDB<NoeticaDB>('noetica_db', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('books')) {
          const bookStore = db.createObjectStore('books', { keyPath: 'id' });
          bookStore.createIndex('by-synced', 'synced');
        }
        if (!db.objectStoreNames.contains('quotes')) {
          const quoteStore = db.createObjectStore('quotes', { keyPath: 'id' });
          quoteStore.createIndex('by-book', 'book_id');
          quoteStore.createIndex('by-next-review', 'next_review_at');
        }
        if (!db.objectStoreNames.contains('reading_logs')) {
          const logStore = db.createObjectStore('reading_logs', { keyPath: 'id' });
          logStore.createIndex('by-book', 'book_id');
          logStore.createIndex('by-date', 'date');
        }
      },
    });
  }
  return dbPromise;
}

// --- DB Operations ---

let globalLamport = Date.now();
function getNextLamport() {
  globalLamport += 1;
  return globalLamport;
}

export const dbService = {
  // Books
  async getBooks(): Promise<Book[]> {
    const db = await initDB();
    const all = await db.getAll('books');
    return all.filter(b => b.is_deleted === 0);
  },
  async getBook(id: string): Promise<Book | undefined> {
    const db = await initDB();
    return db.get('books', id);
  },
  async saveBook(book: Omit<Book, 'id' | 'lamport_ts' | 'synced' | 'is_deleted'>): Promise<Book> {
    const db = await initDB();
    const newBook: Book = {
      ...book,
      id: generateUUID(),
      lamport_ts: getNextLamport(),
      synced: 0,
      is_deleted: 0,
    };
    await db.put('books', newBook);
    return newBook;
  },
  async updateBook(id: string, updates: Partial<Book>): Promise<void> {
    const db = await initDB();
    const book = await db.get('books', id);
    if (!book) throw new Error('Book not found');
    
    await db.put('books', {
      ...book,
      ...updates,
      lamport_ts: getNextLamport(),
      synced: 0,
    });
  },

  // Quotes
  async getQuotesForReview(limit = 20): Promise<Quote[]> {
    const db = await initDB();
    const now = Date.now();
    const tx = db.transaction('quotes', 'readonly');
    const index = tx.store.index('by-next-review');
    
    // Get quotes where next_review_at <= now, and is_deleted == 0
    let cursor = await index.openCursor(IDBKeyRange.upperBound(now));
    const quotes: Quote[] = [];
    
    while (cursor && quotes.length < limit) {
      if (cursor.value.is_deleted === 0) {
        quotes.push(cursor.value);
      }
      cursor = await cursor.continue();
    }
    return quotes;
  },
  async getBookQuotes(bookId: string): Promise<Quote[]> {
    const db = await initDB();
    const quotes = await db.getAllFromIndex('quotes', 'by-book', bookId);
    return quotes.filter(q => q.is_deleted === 0);
  },
  async saveQuote(quote: Omit<Quote, 'id' | 'lamport_ts' | 'synced' | 'is_deleted'>): Promise<Quote> {
    const db = await initDB();
    const newQuote: Quote = {
      ...quote,
      id: generateUUID(),
      lamport_ts: getNextLamport(),
      synced: 0,
      is_deleted: 0,
    };
    await db.put('quotes', newQuote);
    return newQuote;
  },
  async updateQuote(id: string, updates: Partial<Quote>): Promise<void> {
    const db = await initDB();
    const quote = await db.get('quotes', id);
    if (!quote) return;
    await db.put('quotes', {
      ...quote,
      ...updates,
      lamport_ts: getNextLamport(),
      synced: 0,
    });
  },

  // Reading Logs
  async getBookReadingLogs(bookId: string): Promise<ReadingLog[]> {
    const db = await initDB();
    const logs = await db.getAllFromIndex('reading_logs', 'by-book', bookId);
    return logs.sort((a, b) => b.date.localeCompare(a.date)); // descending date
  },
  async saveReadingLog(log: Omit<ReadingLog, 'id' | 'synced'>): Promise<ReadingLog> {
    const db = await initDB();
    const newLog: ReadingLog = {
      ...log,
      id: generateUUID(),
      synced: 0,
    };
    await db.put('reading_logs', newLog);
    return newLog;
  }
};
