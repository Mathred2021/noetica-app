import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, API_URL } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';
import { Check, Info, ArrowLeft, BrainCircuit } from 'lucide-react';

type ReviewPhase = 'question' | 'reveal' | 'complete';

export function Review() {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<ReviewPhase>('question');
  const [seeds, setSeeds] = useState<any[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [writtenText, setWrittenText] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => { startSession(); }, []);

  async function startSession() {
    setLoading(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    try {
      // Call backend to start session
      const response = await fetch(`${API_URL}/api/sessions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-user-id': user.id },
        body: JSON.stringify({ budget_minutes: 5 }),
      });
      const data = await response.json();
      setSessionId(data.session_id);
      
      // Load seeds due for review
      const now = new Date().toISOString();
      const { data: dueSeeds } = await supabase
        .from('seeds')
        .select('*, books(title, author)')
        .eq('is_active', true)
        .lte('next_review_at', now)
        .order('next_review_at', { ascending: true })
        .limit(7);
        
      setSeeds(dueSeeds || []);
    } catch (error) {
      console.error("Error starting session:", error);
    } finally {
      setLoading(false);
    }
  }

  async function submitResponse(rating: string) {
    const seed = seeds[currentIndex];
    const wrote = writtenText.trim().length > 0;

    const { data: { user } } = await supabase.auth.getUser();
    
    // Fire and forget backend call
    fetch(`${API_URL}/api/sessions/${sessionId}/responses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-user-id': user!.id },
      body: JSON.stringify({
        seed_id: seed.id,
        wrote_something: wrote,
        written_text: writtenText || null,
        self_rating: rating,
        response_ms: 0,
      }),
    });

    setResults([...results, { rating, seed }]);
    setWrittenText('');

    if (currentIndex + 1 < seeds.length) {
      setCurrentIndex(currentIndex + 1);
      setPhase('question');
    } else {
      setPhase('complete');
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-6 bg-transparent">
        <BrainCircuit size={48} className="text-blue-500 animate-pulse mb-4" />
        <p className="text-neutral-500 font-medium">جاري تحضير جلستك...</p>
      </div>
    );
  }

  if (seeds.length === 0) {
    return (
      <div className="flex flex-col h-full items-center justify-center p-6 text-center">
        <div className="bg-emerald-900/30 text-emerald-400 p-6 rounded-full mb-6">
          <Check size={48} />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">لا توجد مراجعات اليوم! 🎉</h2>
        <p className="text-neutral-400 mb-8">لقد أتممت جميع مراجعاتك المجدولة بنجاح.</p>
        <button 
          onClick={() => navigate(-1)}
          className="text-blue-500 font-bold hover:text-blue-400 transition-colors"
        >
          العودة للرئيسية
        </button>
      </div>
    );
  }

  const seed = seeds[currentIndex];

  if (phase === 'complete') {
    const full = results.filter(r => r.rating === 'FULL').length;
    const partial = results.filter(r => r.rating === 'PARTIAL').length;
    const none = results.filter(r => r.rating === 'NONE').length;
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col h-full items-center justify-center p-6"
      >
        <div className="bg-emerald-900/30 text-emerald-400 p-6 rounded-full mb-6">
          <Check size={48} />
        </div>
        <h2 className="text-3xl font-bold text-white mb-2">✓ انتهيت لليوم!</h2>
        <p className="text-neutral-400 mb-8 text-lg">راجعت {results.length} أفكار بنجاح.</p>
        
        <div className="w-full bg-[#111] rounded-2xl p-6 border border-neutral-800 mb-8 space-y-4">
          <div className="flex justify-between items-center text-emerald-400 bg-emerald-900/20 border border-emerald-800/50 p-3 rounded-xl">
            <span className="font-bold">{full}</span>
            <span>تذكرت بالكامل</span>
          </div>
          <div className="flex justify-between items-center text-amber-400 bg-amber-900/20 border border-amber-800/50 p-3 rounded-xl">
            <span className="font-bold">{partial}</span>
            <span>تذكرت جزئيًا</span>
          </div>
          <div className="flex justify-between items-center text-rose-400 bg-rose-900/20 border border-rose-800/50 p-3 rounded-xl">
            <span className="font-bold">{none}</span>
            <span>لم تتذكر</span>
          </div>
        </div>

        <button 
          onClick={() => navigate('/')}
          className="w-full bg-blue-600 text-white rounded-xl p-4 font-bold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-900/20"
        >
          العودة للرئيسية
        </button>
      </motion.div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen p-6 pb-32">
      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between items-center mb-2 text-sm text-neutral-500 font-medium">
          <span>{seeds.length}</span>
          <span>الفكرة {currentIndex + 1}</span>
        </div>
        <div className="w-full bg-neutral-900 h-2 rounded-full overflow-hidden flex flex-row-reverse border border-neutral-800">
          <motion.div 
            className="h-full bg-blue-600 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: `${((currentIndex) / seeds.length) * 100}%` }}
          />
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentIndex}-${phase}`}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          className="flex-1 flex flex-col"
        >
          {phase === 'question' ? (
            <>
              {/* Context */}
              <div className="bg-blue-900/10 border border-blue-900/30 p-5 rounded-2xl mb-8 flex flex-col text-right">
                <h3 className="text-lg font-bold text-blue-300">
                  من كتاب «{seed.books?.title || 'غير معروف'}»
                </h3>
                {seed.topic && <p className="text-sm text-blue-500 mt-2 flex items-center justify-end gap-1"><Info size={14} /> الموضوع: {seed.topic}</p>}
              </div>

              <h2 className="text-xl font-bold text-white mb-4 text-right">ماذا كتبت عن هذه الفكرة؟</h2>

              <textarea
                className="w-full flex-1 min-h-[160px] max-h-[300px] bg-neutral-900 border border-neutral-800 rounded-2xl p-5 text-right text-white focus:outline-none focus:border-blue-500 resize-none shadow-sm mb-6"
                placeholder="اكتب ما تتذكره..."
                value={writtenText}
                onChange={(e) => setWrittenText(e.target.value)}
              />

              <div className="flex justify-between items-center mt-auto">
                <button
                  onClick={() => setPhase('reveal')}
                  className="px-6 py-4 bg-neutral-900 border border-neutral-800 text-neutral-400 font-medium rounded-xl hover:bg-neutral-800 transition-colors"
                >
                  لا أتذكر
                </button>
                <button
                  onClick={() => setPhase('reveal')}
                  className="flex items-center gap-2 px-8 py-4 bg-blue-600 text-white font-bold rounded-xl hover:bg-blue-700 transition-colors shadow-md shadow-blue-900/20"
                >
                  <ArrowLeft size={20} />
                  رأيت
                </button>
              </div>
            </>
          ) : (
            <>
              {/* Reveal Phase */}
              <div className="flex-1 overflow-y-auto mb-6 flex flex-col gap-4">
                {writtenText ? (
                  <div className="bg-emerald-900/10 border border-emerald-900/30 p-5 rounded-2xl text-right">
                    <span className="block text-xs font-bold text-emerald-500 mb-2">ما كتبته:</span>
                    <p className="text-emerald-100 leading-relaxed whitespace-pre-wrap">{writtenText}</p>
                  </div>
                ) : null}

                <div className="bg-amber-900/10 border border-amber-900/30 p-5 rounded-2xl text-right shadow-sm">
                  <span className="block text-xs font-bold text-amber-500 mb-2">الملاحظة الأصلية:</span>
                  <p className="text-amber-100 font-medium leading-relaxed text-lg whitespace-pre-wrap">{seed.content}</p>
                </div>
              </div>

              <div className="mt-auto">
                <h3 className="text-center font-bold text-neutral-300 mb-4">كيف كان تذكرك؟</h3>
                <div className="flex gap-3 justify-center">
                  <button 
                    onClick={() => submitResponse('NONE')}
                    className="flex-1 py-4 bg-rose-900/20 text-rose-400 border border-rose-800/50 font-bold rounded-xl hover:bg-rose-900/40 transition-colors flex flex-col items-center gap-1"
                  >
                    <span>✗</span>
                    <span className="text-sm">لم أتذكر</span>
                  </button>
                  <button 
                    onClick={() => submitResponse('PARTIAL')}
                    className="flex-1 py-4 bg-amber-900/20 text-amber-400 border border-amber-800/50 font-bold rounded-xl hover:bg-amber-900/40 transition-colors flex flex-col items-center gap-1"
                  >
                    <span>~</span>
                    <span className="text-sm">جزئي</span>
                  </button>
                  <button 
                    onClick={() => submitResponse('FULL')}
                    className="flex-1 py-4 bg-emerald-900/20 text-emerald-400 border border-emerald-800/50 font-bold rounded-xl hover:bg-emerald-900/40 transition-colors flex flex-col items-center gap-1"
                  >
                    <span>✓</span>
                    <span className="text-sm">كامل</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
