import { useEffect, useState, useRef, UIEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { Plus, Search, Book as BookIcon, Camera, Image as ImageIcon, ScanBarcode } from 'lucide-react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';

export function Library() {
  const { books, loadBooks, addBook } = useStore();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showScannerModal, setShowScannerModal] = useState(false);
  const [initialScannerData, setInitialScannerData] = useState<{title?: string, author?: string, coverUrl?: string}>({});
  const [showFab, setShowFab] = useState(true);
  const lastScrollY = useRef(0);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const filteredBooks = books.filter(b => b.title.includes(search) || b.author?.includes(search));

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    const currentScrollY = e.currentTarget.scrollTop;
    if (currentScrollY > lastScrollY.current + 10) {
      setShowFab(false);
    } else if (currentScrollY < lastScrollY.current - 10) {
      setShowFab(true);
    }
    lastScrollY.current = currentScrollY;
  };

  const handleScanSuccess = async (isbn: string) => {
    try {
      const apiKey = import.meta.env.VITE_GOOGLE_BOOKS_API_KEY;
      const url = `https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}${apiKey ? `&key=${apiKey}` : ''}`;
      const res = await fetch(url);
      const data = await res.json();
      
      if (data.items && data.items.length > 0) {
        const bookInfo = data.items[0].volumeInfo;
        const title = bookInfo.title || '';
        const author = bookInfo.authors ? bookInfo.authors.join(', ') : '';
        const pages = bookInfo.pageCount || 100;
        const coverUrl = bookInfo.imageLinks?.thumbnail?.replace('http:', 'https:') || undefined;
        
        // Add book directly
        await addBook(title, author, pages, coverUrl);
        setShowScannerModal(false);
        // Optional: show a success toast here
      } else {
        // Not found -> fallback to manual
        alert("لم يتم العثور على الكتاب. يرجى إدخال التفاصيل يدوياً.");
        setShowScannerModal(false);
        setInitialScannerData({ title: '', author: '' });
        setShowAddModal(true);
      }
    } catch (error) {
      alert("حدث خطأ أثناء البحث عن الكتاب. يرجى إدخال التفاصيل يدوياً.");
      setShowScannerModal(false);
      setShowAddModal(true);
    }
  };

  return (
    <div className="p-6 pb-24 h-full flex flex-col relative">
      <div className="flex justify-between items-center mb-6">
        <h1 className="text-2xl font-bold text-white">المكتبة</h1>
        <button 
          onClick={() => {
            setInitialScannerData({});
            setShowAddModal(true);
          }}
          className="bg-white/10 backdrop-blur-md text-primary p-2 rounded-full border border-white/20 shadow-[0_4px_15px_rgba(196,154,69,0.2)]"
        >
          <Plus size={24} />
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50" size={20} />
        <input 
          type="text"
          placeholder="ابحث في مكتبتك..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl py-3 pr-12 pl-4 text-white placeholder-white/50 focus:outline-none focus:border-primary/50 focus:bg-white/10 transition-all shadow-inner"
        />
      </div>

      {/* Book List */}
      <div className="flex-1 overflow-y-auto pb-6" onScroll={handleScroll}>
        {filteredBooks.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-40 text-white/50">
            <BookIcon size={48} className="opacity-20 mb-4" />
            <p>لا توجد كتب هنا.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {filteredBooks.map(book => (
              <div 
                key={book.id} 
                className="flex flex-col gap-2 cursor-pointer active:scale-95 transition-all group"
                onClick={() => navigate(`/book/${book.id}`)}
              >
                <div className="aspect-[2/3] bg-white/5 backdrop-blur-xl rounded-xl overflow-hidden border border-white/10 shadow-[0_4px_24px_rgba(0,0,0,0.2)] group-hover:border-white/20 transition-all flex items-center justify-center relative">
                  {book.cover_url ? (
                    <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
                  ) : (
                    <BookIcon size={40} className="text-primary/20" />
                  )}
                  {/* Progress Indicator */}
                  {book.current_page > 0 && (
                     <div className="absolute bottom-0 left-0 right-0 h-1 bg-black/50">
                       <div 
                         className="h-full bg-primary" 
                         style={{ width: `${(book.current_page / book.total_pages) * 100}%`}}
                       />
                     </div>
                  )}
                </div>
                <div>
                  <h3 className="font-bold text-sm text-white line-clamp-1">{book.title}</h3>
                  <p className="text-xs text-text-secondary line-clamp-1">{book.author || 'مؤلف غير معروف'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FAB for Scanner */}
      <button
        onClick={() => setShowScannerModal(true)}
        className={`absolute bottom-6 right-6 w-14 h-14 bg-primary text-black rounded-full shadow-[0_4px_24px_rgba(196,154,69,0.5)] flex items-center justify-center z-30 transition-all duration-300 ${showFab ? 'translate-y-0 opacity-100 hover:scale-105 active:scale-95' : 'translate-y-24 opacity-0 pointer-events-none'}`}
      >
        <ScanBarcode size={28} />
      </button>

      {/* Add Modal */}
      {showAddModal && (
        <AddBookModal 
          initialData={initialScannerData}
          onClose={() => setShowAddModal(false)} 
          onAdd={(t, a, p, c) => { addBook(t, a, p, c); setShowAddModal(false); }} 
        />
      )}

      {/* Scanner Modal */}
      {showScannerModal && (
        <ScannerModal 
          onClose={() => setShowScannerModal(false)}
          onScan={handleScanSuccess}
        />
      )}
    </div>
  );
}

// Internal Modals

function ScannerModal({ onClose, onScan }: { onClose: () => void, onScan: (isbn: string) => void }) {
  useEffect(() => {
    const scanner = new Html5QrcodeScanner(
      "reader",
      { fps: 10, qrbox: {width: 250, height: 250}, aspectRatio: 1.0 },
      /* verbose= */ false
    );
    
    scanner.render(
      (decodedText) => {
        scanner.clear();
        onScan(decodedText);
      },
      (error) => {
        // Ignoring background errors
      }
    );

    return () => {
      scanner.clear().catch(error => {
        console.error("Failed to clear html5QrcodeScanner. ", error);
      });
    };
  }, [onScan]);

  return (
    <div className="absolute inset-0 bg-black/40 z-[50] flex items-center justify-center p-6 backdrop-blur-md pb-32">
      <div className="bg-black/60 backdrop-blur-3xl w-full max-w-sm rounded-[32px] p-6 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.5)] max-h-[80vh] overflow-y-auto">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold text-white drop-shadow-md">مسح باركود الكتاب</h2>
          <button onClick={onClose} className="text-white/50 hover:text-white">✕</button>
        </div>
        
        <div className="bg-white/5 rounded-xl overflow-hidden mb-4">
          <div id="reader" className="w-full text-white [&>div]:!border-none [&_button]:!bg-primary [&_button]:!text-black [&_button]:!rounded-xl [&_button]:!py-2 [&_button]:!px-4 [&_select]:!bg-black/50 [&_select]:!text-white [&_select]:!rounded-lg [&_select]:!p-2"></div>
        </div>

        <p className="text-xs text-white/50 text-center">
          قم بتوجيه الكاميرا نحو باركود (ISBN) أو رمز الاستجابة السريعة الموجود على غلاف الكتاب لإضافته تلقائياً.
        </p>
      </div>
    </div>
  );
}

function AddBookModal({ onClose, onAdd, initialData = {} }: { onClose: () => void, onAdd: (title: string, author: string, pages: number, coverUrl?: string) => void, initialData?: {title?: string, author?: string, coverUrl?: string} }) {
  const [title, setTitle] = useState(initialData.title || '');
  const [author, setAuthor] = useState(initialData.author || '');
  const [pages, setPages] = useState('');
  const [coverUrl, setCoverUrl] = useState<string | undefined>(initialData.coverUrl);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setCoverUrl(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="absolute inset-0 bg-black/40 z-[40] flex items-center justify-center p-6 backdrop-blur-md pb-32">
      <div className="bg-black/60 backdrop-blur-3xl w-full max-w-sm rounded-[32px] p-6 border border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.5)] max-h-[80vh] overflow-y-auto">
        <h2 className="text-xl font-bold mb-4 text-white drop-shadow-md">إضافة كتاب جديد</h2>
        
        <div className="space-y-4">
          {/* Image Picker */}
          <div className="flex justify-center mb-4">
            <div 
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-36 bg-white/5 backdrop-blur-lg border border-dashed border-white/30 rounded-xl flex flex-col items-center justify-center cursor-pointer overflow-hidden hover:bg-white/10 transition-colors"
            >
              {coverUrl ? (
                <img src={coverUrl} alt="Cover Preview" className="w-full h-full object-cover" />
              ) : (
                <>
                  <Camera className="text-white/50 mb-2" size={24} />
                  <span className="text-[10px] text-white/50 text-center">أضف غلاف<br/>(اختياري)</span>
                </>
              )}
            </div>
            <input 
              type="file" 
              ref={fileInputRef} 
              accept="image/*" 
              onChange={handleImageUpload} 
              className="hidden" 
            />
          </div>

          <input className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/50 focus:outline-none focus:border-primary/50" placeholder="عنوان الكتاب" value={title} onChange={e => setTitle(e.target.value)} />
          <input className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/50 focus:outline-none focus:border-primary/50" placeholder="المؤلف" value={author} onChange={e => setAuthor(e.target.value)} />
          <input className="w-full bg-white/5 backdrop-blur-lg border border-white/10 rounded-xl p-3 text-sm text-white placeholder-white/50 focus:outline-none focus:border-primary/50" placeholder="عدد الصفحات" type="number" value={pages} onChange={e => setPages(e.target.value)} />
        </div>
        
        <div className="flex gap-4 mt-6">
          <button 
            disabled={!title || !pages}
            className="flex-1 bg-primary text-black font-bold py-3 rounded-xl shadow-[0_4px_20px_rgba(196,154,69,0.3)] hover:scale-105 transition-all disabled:opacity-50 disabled:hover:scale-100" 
            onClick={() => onAdd(title, author, parseInt(pages) || 0, coverUrl)}
          >
            حفظ
          </button>
          <button className="flex-1 bg-white/10 backdrop-blur-md border border-white/10 text-white font-bold py-3 rounded-xl hover:bg-white/20 transition-all" onClick={onClose}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}
