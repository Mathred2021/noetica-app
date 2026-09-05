import { useEffect, useState } from 'react';
import { useStore } from '../store/useStore';
import { BrainCircuit } from 'lucide-react';
import { Quote } from '../db/database';

export function Review() {
  const { quotesDue, loadDueQuotes, handleQuoteReview } = useStore();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    loadDueQuotes();
  }, [loadDueQuotes]);

  const currentQuote: Quote | undefined = quotesDue[currentIndex];

  const handleReview = async (quality: number) => {
    if (!currentQuote) return;
    await handleQuoteReview(currentQuote, quality);
    setShowAnswer(false);
    
    // Move to next quote in the local array, or if none left, the component will re-fetch empty.
    if (currentIndex < quotesDue.length - 1) {
      setCurrentIndex(prev => prev + 1);
    } else {
      loadDueQuotes(); // Reload to check if there are any left
      setCurrentIndex(0);
    }
  };

  if (!currentQuote) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-6 text-center">
        <div className="bg-primary/10 p-6 rounded-full mb-6">
          <BrainCircuit size={64} className="text-primary" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">أحسنت!</h2>
        <p className="text-text-secondary">لقد أنهيت جميع المراجعات المستحقة لهذا اليوم. عد غداً لتثبيت المزيد من الاقتباسات في ذاكرتك.</p>
      </div>
    );
  }

  return (
    <div className="h-full p-6 pb-24 flex flex-col">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-2xl font-bold text-white">المراجعة</h1>
        <span className="text-sm font-bold text-primary bg-primary/10 py-1 px-3 rounded-full">
          {currentIndex + 1} / {quotesDue.length}
        </span>
      </div>

      <div className="flex-1 flex flex-col justify-center mb-8">
        <div className="bg-white/5 backdrop-blur-3xl rounded-[32px] p-8 border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.3)] relative min-h-[300px] flex flex-col justify-center">
          <p className="text-2xl font-medium leading-relaxed text-center text-white drop-shadow-sm">
            "{currentQuote.text}"
          </p>
          
          {showAnswer && currentQuote.note && (
            <div className="mt-8 pt-8 border-t border-white/10 animate-in fade-in slide-in-from-top-4 duration-300">
              <span className="text-xs text-primary mb-2 block font-bold">ملاحظتك:</span>
              <p className="text-white/70">{currentQuote.note}</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-auto">
        {!showAnswer ? (
          <button 
            onClick={() => setShowAnswer(true)}
            className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white font-bold text-lg py-4 rounded-2xl shadow-lg hover:bg-white/20 active:scale-95 transition-all"
          >
            إظهار الملاحظة / التقييم
          </button>
        ) : (
          <div className="grid grid-cols-4 gap-2 animate-in fade-in slide-in-from-bottom-4 duration-300">
            <button onClick={() => handleReview(0)} className="bg-error/20 backdrop-blur-md border border-error/30 text-error py-3 rounded-2xl font-bold flex flex-col items-center gap-1 active:scale-95 transition-transform shadow-lg">
              <span className="text-xs opacity-70">0</span>
              <span className="text-sm">نسيت</span>
            </button>
            <button onClick={() => handleReview(2)} className="bg-orange-500/20 backdrop-blur-md border border-orange-500/30 text-orange-500 py-3 rounded-2xl font-bold flex flex-col items-center gap-1 active:scale-95 transition-transform shadow-lg">
              <span className="text-xs opacity-70">2</span>
              <span className="text-sm">صعب</span>
            </button>
            <button onClick={() => handleReview(4)} className="bg-success/20 backdrop-blur-md border border-success/30 text-success py-3 rounded-2xl font-bold flex flex-col items-center gap-1 active:scale-95 transition-transform shadow-lg">
              <span className="text-xs opacity-70">4</span>
              <span className="text-sm">جيد</span>
            </button>
            <button onClick={() => handleReview(5)} className="bg-blue-500/20 backdrop-blur-md border border-blue-500/30 text-blue-500 py-3 rounded-2xl font-bold flex flex-col items-center gap-1 active:scale-95 transition-transform shadow-lg">
              <span className="text-xs opacity-70">5</span>
              <span className="text-sm">سهل</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
