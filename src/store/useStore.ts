import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Book, Quote, ReadingLog, dbService } from '../db/database';

interface AppState {
  // Auth State
  isAuthenticated: boolean;
  isGuest: boolean;
  userId: string | null;
  userToken: string | null;
  setAuth: (userId: string | null, token: string | null) => void;
  setGuest: (value: boolean) => void;
  logout: () => void;

  books: Book[];
  quotesDue: Quote[];
  isLoading: boolean;
  hasSeenWelcome: boolean;
  
  // Single Book State
  currentBook: Book | null;
  currentBookQuotes: Quote[];
  currentBookLogs: ReadingLog[];
  
  // Actions
  setHasSeenWelcome: (value: boolean) => void;
  loadBooks: () => Promise<void>;
  addBook: (title: string, author: string, totalPages: number, cover_url?: string) => Promise<void>;
  updateBookProgress: (id: string, current_page: number) => Promise<void>;
  
  loadBookDetails: (id: string) => Promise<void>;
  addQuote: (bookId: string, text: string, note?: string) => Promise<void>;
  addReadingLog: (bookId: string, pages: number, minutes: number) => Promise<void>;

  loadDueQuotes: () => Promise<void>;
  handleQuoteReview: (quote: Quote, quality: number) => Promise<void>;
}

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      // Auth State
      isAuthenticated: false,
      isGuest: false,
      userId: null,
      userToken: null,
      setAuth: (userId, token) => set({ isAuthenticated: !!userId, userId, userToken: token, isGuest: false }),
      setGuest: (value) => set({ isGuest: value, isAuthenticated: false, userId: null, userToken: null }),
      logout: () => set({ isAuthenticated: false, isGuest: false, userId: null, userToken: null, hasSeenWelcome: false }),

      books: [],
      quotesDue: [],
      isLoading: true,
      hasSeenWelcome: false,
      
      currentBook: null,
      currentBookQuotes: [],
      currentBookLogs: [],

      setHasSeenWelcome: (value) => set({ hasSeenWelcome: value }),

      loadBooks: async () => {
        set({ isLoading: true });
        const books = await dbService.getBooks();
        set({ books, isLoading: false });
      },

      addBook: async (title, author, totalPages, cover_url) => {
        await dbService.saveBook({
          title,
          author,
          total_pages: totalPages,
          current_page: 0,
          status: 'WANT_TO_READ',
          cover_url,
        });
        await get().loadBooks();
      },

      updateBookProgress: async (id, current_page) => {
        const book = get().books.find(b => b.id === id);
        if (!book) return;
        
        let status = book.status;
        if (current_page > 0 && current_page < book.total_pages) status = 'READING';
        if (current_page >= book.total_pages) status = 'COMPLETED';

        await dbService.updateBook(id, { current_page, status });
        await get().loadBooks();
        
        // If we are currently viewing this book, update it in state
        if (get().currentBook?.id === id) {
          await get().loadBookDetails(id);
        }
      },

      loadBookDetails: async (id) => {
        const book = await dbService.getBook(id);
        if (book) {
          const quotes = await dbService.getBookQuotes(id);
          const logs = await dbService.getBookReadingLogs(id);
          set({ 
            currentBook: book, 
            currentBookQuotes: quotes,
            currentBookLogs: logs 
          });
        }
      },

      addQuote: async (bookId, text, note) => {
        await dbService.saveQuote({
          book_id: bookId,
          text,
          note,
          repetition_count: 0,
          ease_factor: 2.5,
          interval_days: 0,
          next_review_at: Date.now(), // Due immediately
        });
        await get().loadBookDetails(bookId);
        await get().loadDueQuotes();
      },

      addReadingLog: async (bookId, pages, minutes) => {
        const today = new Date().toISOString().split('T')[0];
        await dbService.saveReadingLog({
          book_id: bookId,
          pages_read: pages,
          minutes,
          date: today
        });
        
        const book = await dbService.getBook(bookId);
        if (book) {
          const newPage = Math.min(book.current_page + pages, book.total_pages);
          await get().updateBookProgress(bookId, newPage);
        }
      },

      loadDueQuotes: async () => {
        const quotes = await dbService.getQuotesForReview();
        set({ quotesDue: quotes });
      },

      handleQuoteReview: async (quote, quality) => {
        const { calculateSM2 } = await import('../services/sm2');
        
        const { repetitions, easeFactor, intervalDays } = calculateSM2(
          quality,
          quote.repetition_count,
          quote.ease_factor,
          quote.interval_days
        );

        const next_review_at = Date.now() + (intervalDays * 24 * 60 * 60 * 1000);

        await dbService.updateQuote(quote.id, {
          repetition_count: repetitions,
          ease_factor: easeFactor,
          interval_days: intervalDays,
          next_review_at,
          last_reviewed_at: Date.now(),
        });

        await get().loadDueQuotes();
      }
    }),
    {
      name: 'noetica-storage',
      partialize: (state) => ({ 
        hasSeenWelcome: state.hasSeenWelcome,
        isGuest: state.isGuest,
        // Don't persist userToken or userId here if Supabase handles its own session persistence,
        // but we can persist isGuest so they don't get logged out of guest mode.
      }),
    }
  )
);
