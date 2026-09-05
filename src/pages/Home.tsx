import { useEffect } from 'react';
import { useStore } from '../store/useStore';
import { BrainCircuit, BookOpen } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export function Home() {
  const { books, quotesDue, loadBooks, loadDueQuotes } = useStore();
  const navigate = useNavigate();

  useEffect(() => {
    loadBooks();
    loadDueQuotes();
  }, [loadBooks, loadDueQuotes]);

  const readingBooks = books.filter(b => b.status === 'READING');

  return (
    <div className="p-6 pb-24 h-full overflow-y-auto">
      {/* Header */}
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">مرحباً بك</h1>
          <p className="text-text-secondary">ماذا سنقرأ اليوم؟</p>
        </div>
        <img src="/logo.png" alt="Noetica Logo" className="w-12 h-12 object-contain" />
      </header>

      {/* Review CTA */}
      <div 
        onClick={() => navigate('/review')}
        className="bg-white/5 backdrop-blur-2xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.3)] rounded-3xl p-6 mb-8 relative overflow-hidden cursor-pointer active:scale-95 transition-all"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent pointer-events-none" />
        <div className="relative z-10 flex items-start justify-between">
          <div>
            <h2 className="text-lg font-bold text-primary mb-2">المراجعة الذكية</h2>
            <p className="text-sm text-white/70 max-w-[200px]">
              {quotesDue.length > 0 
                ? `لديك ${quotesDue.length} اقتباسات مستحقة للمراجعة اليوم.`
                : 'ليس لديك اقتباسات مستحقة للمراجعة الآن. استمر في القراءة!'}
            </p>
          </div>
          <div className="bg-primary/20 backdrop-blur-md p-3 rounded-full text-primary border border-primary/20 shadow-[0_0_15px_rgba(196,154,69,0.2)]">
            <BrainCircuit size={28} />
          </div>
        </div>
      </div>

      {/* Current Reading */}
      <div>
        <h2 className="text-xl font-bold text-white mb-4 drop-shadow-md">تُقرأ حالياً</h2>
        {readingBooks.length === 0 ? (
          <div className="bg-white/5 backdrop-blur-xl rounded-3xl p-8 text-center border border-white/10 shadow-lg flex flex-col items-center">
            <BookOpen size={48} className="text-white/30 mb-4" />
            <p className="text-white/60">لا توجد كتب تقرأها حالياً.</p>
            <button 
              onClick={() => navigate('/library')}
              className="mt-4 bg-primary text-black font-bold py-2 px-6 rounded-full shadow-[0_4px_20px_rgba(196,154,69,0.3)] hover:scale-105 transition-transform"
            >
              تصفح المكتبة
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {readingBooks.map(book => (
              <div 
                key={book.id} 
                onClick={() => navigate(`/book/${book.id}`)}
                className="bg-white/5 backdrop-blur-xl rounded-2xl p-4 flex gap-4 border border-white/10 shadow-lg items-center cursor-pointer active:scale-95 transition-all"
              >
                <div className="w-16 h-20 bg-black/50 rounded-lg overflow-hidden flex-shrink-0 border border-white/5 shadow-inner">
                  {book.cover_url ? (
                    <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full bg-primary/20 flex items-center justify-center text-primary">
                      <BookOpen size={24} />
                    </div>
                  )}
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-white line-clamp-1">{book.title}</h3>
                  <p className="text-sm text-text-secondary line-clamp-1">{book.author || 'مؤلف غير معروف'}</p>
                  
                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-text-secondary mb-1">
                      <span>{Math.round((book.current_page / book.total_pages) * 100)}%</span>
                      <span>{book.current_page} / {book.total_pages}</span>
                    </div>
                    <div className="h-1.5 w-full bg-black rounded-full overflow-hidden">
                      <div 
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${(book.current_page / book.total_pages) * 100}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
