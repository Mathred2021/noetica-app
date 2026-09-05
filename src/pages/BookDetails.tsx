import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { ArrowRight, Plus, Clock, FileText, Quote as QuoteIcon } from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';

export function BookDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { currentBook, currentBookQuotes, currentBookLogs, loadBookDetails, addQuote, addReadingLog } = useStore();
  
  const [activeTab, setActiveTab] = useState<'quotes' | 'logs'>('quotes');
  const [showAddQuote, setShowAddQuote] = useState(false);
  const [showAddLog, setShowAddLog] = useState(false);

  useEffect(() => {
    if (id) {
      loadBookDetails(id);
    }
  }, [id, loadBookDetails]);

  if (!currentBook) {
    return <div className="p-6 text-white text-center mt-20">جاري التحميل...</div>;
  }

  const progressPercent = Math.round((currentBook.current_page / currentBook.total_pages) * 100);

  return (
    <div className="h-full flex flex-col bg-transparent">
      {/* Header */}
      <div className="bg-black/20 backdrop-blur-3xl sticky top-0 z-10 border-b border-white/10 shadow-sm">
        <div className="p-4 flex items-center gap-4">
          <button onClick={() => navigate(-1)} className="p-2 text-white hover:bg-white/10 rounded-full transition-colors">
            <ArrowRight size={24} />
          </button>
          <h1 className="text-xl font-bold text-white line-clamp-1 flex-1">{currentBook.title}</h1>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto pb-24 p-6">
        {/* Book Info Header */}
        <div className="flex gap-6 mb-8">
          <div className="w-24 h-36 bg-white/5 backdrop-blur-lg rounded-xl overflow-hidden border border-white/10 flex-shrink-0 shadow-[0_8px_30px_rgba(0,0,0,0.3)]">
            {currentBook.cover_url ? (
              <img src={currentBook.cover_url} alt={currentBook.title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-primary/30">
                <FileText size={32} />
              </div>
            )}
          </div>
          <div className="flex-1 flex flex-col justify-center">
            <h2 className="text-xl font-bold text-white mb-1">{currentBook.title}</h2>
            <p className="text-text-secondary mb-4">{currentBook.author || 'مؤلف غير معروف'}</p>
            
            <div className="space-y-1">
              <div className="flex justify-between text-xs text-text-secondary mb-1">
                <span className="font-bold text-primary">{progressPercent}%</span>
                <span>{currentBook.current_page} / {currentBook.total_pages} ص</span>
              </div>
              <div className="h-2 w-full bg-white/10 backdrop-blur-sm rounded-full overflow-hidden border border-white/5 shadow-inner">
                <div 
                  className="h-full bg-primary rounded-full shadow-[0_0_10px_rgba(196,154,69,0.5)]"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex gap-3 mb-8">
          <button 
            onClick={() => setShowAddLog(true)}
            className="flex-1 bg-white/5 backdrop-blur-xl border border-white/10 text-white font-medium py-3 rounded-2xl flex items-center justify-center gap-2 shadow-lg active:scale-95 transition-all"
          >
            <Clock size={18} className="text-primary" />
            <span>سجل قراءة</span>
          </button>
          <button 
            onClick={() => setShowAddQuote(true)}
            className="flex-1 bg-primary text-black font-bold py-3 rounded-2xl flex items-center justify-center gap-2 shadow-[0_4px_20px_rgba(196,154,69,0.3)] active:scale-95 transition-all"
          >
            <Plus size={18} />
            <span>إضافة اقتباس</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-white/10 mb-6">
          <button 
            onClick={() => setActiveTab('quotes')}
            className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'quotes' ? 'border-primary text-primary' : 'border-transparent text-text-secondary'}`}
          >
            الاقتباسات ({currentBookQuotes.length})
          </button>
          <button 
            onClick={() => setActiveTab('logs')}
            className={`flex-1 py-3 text-sm font-bold border-b-2 transition-colors ${activeTab === 'logs' ? 'border-primary text-primary' : 'border-transparent text-text-secondary'}`}
          >
            سجلات القراءة ({currentBookLogs.length})
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'quotes' ? (
          <div className="space-y-4">
            {currentBookQuotes.length === 0 ? (
              <div className="text-center text-text-secondary py-8">
                <QuoteIcon size={32} className="mx-auto mb-3 opacity-20" />
                <p>لم تضف أي اقتباسات بعد.</p>
              </div>
            ) : (
              currentBookQuotes.map(quote => (
                <div key={quote.id} className="bg-white/5 backdrop-blur-xl p-5 rounded-2xl border border-white/10 shadow-lg">
                  <p className="text-white leading-relaxed mb-3">"{quote.text}"</p>
                  {quote.note && (
                    <p className="text-sm text-white/70 border-t border-white/10 pt-3 mt-3">
                      <span className="text-primary mr-1 text-xs">ملاحظة:</span> {quote.note}
                    </p>
                  )}
                  <div className="text-[10px] text-white/40 mt-4 text-left">
                    المراجعة القادمة: {format(new Date(quote.next_review_at), 'd MMM', { locale: ar })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {currentBookLogs.length === 0 ? (
              <div className="text-center text-text-secondary py-8">
                <Clock size={32} className="mx-auto mb-3 opacity-20" />
                <p>لم تسجل أي جلسات قراءة بعد.</p>
              </div>
            ) : (
              currentBookLogs.map(log => (
                <div key={log.id} className="flex items-center justify-between bg-white/5 backdrop-blur-xl p-4 rounded-2xl border border-white/10 shadow-lg">
                  <div className="flex items-center gap-3">
                    <div className="bg-primary/20 backdrop-blur-md text-primary p-2 rounded-xl border border-primary/20">
                      <FileText size={20} />
                    </div>
                    <div>
                      <p className="text-white font-medium">{log.pages_read} صفحة</p>
                      <p className="text-xs text-white/60">{log.minutes} دقيقة</p>
                    </div>
                  </div>
                  <div className="text-sm text-white/60">
                    {format(new Date(log.date), 'd MMM yyyy', { locale: ar })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Modals */}
      {showAddQuote && (
        <AddQuoteModal 
          onClose={() => setShowAddQuote(false)} 
          onAdd={async (text, note) => {
            await addQuote(currentBook.id, text, note);
            setShowAddQuote(false);
          }} 
        />
      )}
      {showAddLog && (
        <AddLogModal 
          onClose={() => setShowAddLog(false)} 
          onAdd={async (pages, minutes) => {
            await addReadingLog(currentBook.id, pages, minutes);
            setShowAddLog(false);
          }} 
        />
      )}
    </div>
  );
}

// Internal Modals

function AddQuoteModal({ onClose, onAdd }: { onClose: () => void, onAdd: (text: string, note: string) => void }) {
  const [text, setText] = useState('');
  const [note, setNote] = useState('');

  return (
    <div className="absolute inset-0 bg-black/40 z-[40] flex items-center justify-center p-6 backdrop-blur-md pb-32">
      <div className="bg-black/60 backdrop-blur-3xl w-full sm:max-w-md rounded-3xl p-6 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.5)] animate-in zoom-in-95 duration-200">
        <h2 className="text-xl font-bold mb-4 text-white drop-shadow-md">إضافة اقتباس</h2>
        <div className="space-y-4">
          <textarea 
            className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-4 text-white placeholder-white/50 h-32 focus:outline-none focus:border-primary/50 shadow-inner" 
            placeholder="النص المقتبس..." 
            value={text} 
            onChange={e => setText(e.target.value)} 
          />
          <input 
            className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-4 text-white placeholder-white/50 focus:outline-none focus:border-primary/50 shadow-inner" 
            placeholder="ملاحظة (اختياري)" 
            value={note} 
            onChange={e => setNote(e.target.value)} 
          />
        </div>
        <div className="flex gap-4 mt-6">
          <button 
            disabled={!text.trim()}
            className="flex-1 bg-primary text-black font-bold py-3 rounded-xl disabled:opacity-50 shadow-[0_4px_20px_rgba(196,154,69,0.3)] hover:scale-105 transition-all" 
            onClick={() => onAdd(text, note)}
          >
            حفظ الاقتباس
          </button>
          <button className="flex-1 bg-white/10 backdrop-blur-md border border-white/10 text-white font-bold py-3 rounded-xl hover:bg-white/20 transition-all" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}

function AddLogModal({ onClose, onAdd }: { onClose: () => void, onAdd: (pages: number, minutes: number) => void }) {
  const [pages, setPages] = useState('');
  const [minutes, setMinutes] = useState('');

  return (
    <div className="absolute inset-0 bg-black/40 z-[40] flex items-center justify-center p-6 backdrop-blur-md pb-32">
      <div className="bg-black/60 backdrop-blur-3xl w-full sm:max-w-sm rounded-3xl p-6 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.5)] animate-in zoom-in-95 duration-200">
        <h2 className="text-xl font-bold mb-4 text-white drop-shadow-md">تسجيل جلسة قراءة</h2>
        <div className="space-y-4">
          <div>
            <label className="text-sm text-white/70 mb-2 block">كم صفحة قرأت؟</label>
            <input 
              className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-4 text-white text-center text-xl font-bold focus:outline-none focus:border-primary/50 shadow-inner" 
              type="number" 
              placeholder="0" 
              value={pages} 
              onChange={e => setPages(e.target.value)} 
            />
          </div>
          <div>
            <label className="text-sm text-white/70 mb-2 block">ما مدة القراءة (بالدقائق)؟</label>
            <input 
              className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-4 text-white text-center text-xl font-bold focus:outline-none focus:border-primary/50 shadow-inner" 
              type="number" 
              placeholder="0" 
              value={minutes} 
              onChange={e => setMinutes(e.target.value)} 
            />
          </div>
        </div>
        <div className="flex gap-4 mt-8">
          <button 
            disabled={!pages || !minutes}
            className="flex-1 bg-primary text-black font-bold py-3 rounded-xl disabled:opacity-50 shadow-[0_4px_20px_rgba(196,154,69,0.3)] hover:scale-105 transition-all" 
            onClick={() => onAdd(parseInt(pages) || 0, parseInt(minutes) || 0)}
          >
            حفظ الجلسة
          </button>
          <button className="flex-1 bg-white/10 backdrop-blur-md border border-white/10 text-white font-bold py-3 rounded-xl hover:bg-white/20 transition-all" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}
