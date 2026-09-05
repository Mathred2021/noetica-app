import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../services/api';
import { Book } from '../types';
import { BookOpen, PlusSquare, Target } from 'lucide-react';
import { motion } from 'motion/react';

export function Home() {
  const [books, setBooks] = useState<Book[]>([]);
  const [dueSeeds, setDueSeeds] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    // Load books
    const { data: booksData } = await supabase
      .from('books')
      .select('*')
      .order('created_at', { ascending: false });
    setBooks(booksData || []);

    // Load due seeds
    const now = new Date().toISOString();
    const { count } = await supabase
      .from('seeds')
      .select('*', { count: 'exact', head: true })
      .eq('is_active', true)
      .lte('next_review_at', now);
    setDueSeeds(count || 0);
  }

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 pb-32"
    >
      <h1 className="text-2xl font-bold text-stone-900 mb-6 text-right">📚 مساحتك المعرفية</h1>

      {/* Review Card */}
      <button
        onClick={() => navigate('/review')}
        className="w-full bg-blue-600 p-6 rounded-2xl mb-4 text-right relative overflow-hidden transition-transform hover:scale-[1.02] active:scale-[0.98] shadow-lg shadow-blue-600/20"
      >
        <div className="relative z-10 flex flex-col items-end">
          <div className="flex items-center gap-2 mb-2 text-white/90">
            <h2 className="text-xl font-bold text-white">جلسة اليوم</h2>
            <Target size={24} />
          </div>
          <p className="text-blue-200 text-sm mb-4">
            {dueSeeds > 0
              ? `${Math.min(dueSeeds, 7)} أفكار · ~5 دقائق`
              : 'لا مراجعات اليوم! 🎉'}
          </p>
          {dueSeeds > 0 && (
            <div className="bg-white text-blue-600 px-6 py-2 rounded-xl font-bold text-sm w-fit self-end shadow-sm">
              ابدأ المراجعة
            </div>
          )}
        </div>
      </button>

      {/* Add Note Button */}
      <button
        onClick={() => navigate('/add-note')}
        className="w-full bg-stone-100 p-5 rounded-2xl mb-8 flex items-center justify-between transition-colors hover:bg-stone-200"
      >
        <div className="bg-white p-2 rounded-lg shadow-sm text-stone-600">
          <PlusSquare size={20} />
        </div>
        <span className="text-stone-700 font-medium">أضف ملاحظة أو اقتباس</span>
      </button>

      {/* Books List */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-stone-400 text-sm font-medium">{books.length}</span>
        <h3 className="text-lg font-bold text-stone-800">كتبك</h3>
      </div>
      
      <div className="space-y-3">
        {books.length === 0 ? (
          <div className="text-center p-8 border-2 border-dashed border-stone-200 rounded-2xl text-stone-400 text-sm">
            لم تقم بإضافة أي كتب بعد
          </div>
        ) : (
          books.map((book) => (
            <div key={book.id} className="bg-white p-4 rounded-xl border border-stone-100 shadow-sm flex items-start justify-end gap-4">
              <div className="flex-1 text-right">
                <h4 className="text-stone-900 font-semibold">{book.title}</h4>
                <p className="text-stone-500 text-xs mt-1">{book.author}</p>
              </div>
              <div className="bg-stone-50 p-3 rounded-lg text-stone-400">
                <BookOpen size={20} />
              </div>
            </div>
          ))
        )}
      </div>
    </motion.div>
  );
}
