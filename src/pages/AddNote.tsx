import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase, API_URL } from '../services/api';
import { Book } from '../types';
import { motion } from 'motion/react';

const SOURCE_TYPES = [
  { key: 'PERSONAL_NOTE', label: 'ملاحظة شخصية', icon: '✍️' },
  { key: 'QUOTE', label: 'اقتباس حرفي', icon: '📌' },
  { key: 'REPHRASED_IDEA', label: 'فكرة معاد صياغتها', icon: '💡' },
];

const IMPORTANCE_TAGS = [
  { key: 'CHALLENGED_ASSUMPTION', label: 'غيّرت اعتقادي' },
  { key: 'EXPLAINS_BEHAVIOR', label: 'تفسّر سلوكًا' },
  { key: 'ACTIONABLE', label: 'قابلة للتطبيق' },
  { key: 'CONNECTS_DOMAINS', label: 'تربط مجالين' },
  { key: 'SURPRISING', label: 'فاجأتني' },
];

export function AddNote() {
  const navigate = useNavigate();
  const [books, setBooks] = useState<Book[]>([]);
  const [selectedBook, setSelectedBook] = useState<string>('');
  const [content, setContent] = useState('');
  const [sourceType, setSourceType] = useState('PERSONAL_NOTE');
  const [topic, setTopic] = useState('');
  const [importanceTag, setImportanceTag] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => { loadBooks(); }, []);

  async function loadBooks() {
    const { data } = await supabase
      .from('books')
      .select('*')
      .order('created_at', { ascending: false });
    setBooks(data || []);
  }

  async function handleSave() {
    if (!selectedBook) {
      alert('اختر كتابًا');
      return;
    }
    if (content.trim().length < 5) {
      alert('الملاحظة قصيرة جدًا (5 أحرف على الأقل)');
      return;
    }

    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();

    try {
      const response = await fetch(`${API_URL}/api/seeds`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': user!.id,
        },
        body: JSON.stringify({
          book_id: selectedBook,
          content: content.trim(),
          source_type: sourceType,
          topic: topic.trim() || null,
          importance_tag: importanceTag,
        }),
      });

      if (response.ok) {
        alert('تم الحفظ ✓ ستظهر هذه الملاحظة في جلسة الغد');
        navigate(-1);
      } else {
        alert('فشل الحفظ. حاول مجددًا.');
      }
    } catch (e) {
      alert('مشكلة في الاتصال');
    } finally {
      setSaving(false);
    }
  }

  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="p-6 pb-32"
    >
      <h1 className="text-2xl font-bold text-white mb-6 text-right">✏️ أضف ملاحظة جديدة</h1>

      {/* Book Selection */}
      <div className="mb-6">
        <label className="block text-sm font-semibold text-neutral-300 mb-3 text-right">الكتاب:</label>
        <div className="flex overflow-x-auto gap-3 pb-2 -mx-2 px-2 flex-row-reverse" style={{ scrollbarWidth: 'none' }}>
          {books.map(book => (
            <button
              key={book.id}
              onClick={() => setSelectedBook(book.id)}
              className={`shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-colors ${
                selectedBook === book.id
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-900/20'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:bg-neutral-800'
              }`}
            >
              {book.title}
            </button>
          ))}
          <button
            onClick={() => {/* Navigate to add book or show modal */}}
            className="shrink-0 px-4 py-2 rounded-full text-sm font-medium border border-dashed border-blue-500/50 text-blue-400 bg-blue-900/10"
          >
            + كتاب جديد
          </button>
        </div>
      </div>

      {/* Content */}
      <div className="mb-6 flex flex-col text-right">
        <label className="block text-sm font-semibold text-neutral-300 mb-3">الفكرة:</label>
        <textarea
          placeholder="اكتب الفكرة بكلماتك..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
          className="w-full bg-neutral-900 border border-neutral-800 rounded-2xl p-4 min-h-[120px] text-right text-white focus:outline-none focus:border-blue-500 resize-none transition-colors"
          maxLength={2000}
        />
        <span className="text-xs text-neutral-500 mt-2 text-left">{content.length}/2000</span>
      </div>

      {/* Source Type */}
      <div className="mb-6 text-right">
        <label className="block text-sm font-semibold text-neutral-300 mb-3">النوع:</label>
        <div className="flex flex-wrap gap-2 justify-end">
          {SOURCE_TYPES.map(st => (
            <button
              key={st.key}
              onClick={() => setSourceType(st.key)}
              className={`px-4 py-2 rounded-xl text-sm transition-colors ${
                sourceType === st.key
                  ? 'bg-blue-900/30 border border-blue-500/50 text-blue-400 font-medium'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:bg-neutral-800'
              }`}
            >
              <span className="ml-2">{st.icon}</span>{st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Topic */}
      <div className="mb-6 text-right">
        <label className="block text-sm font-semibold text-neutral-300 mb-3">الموضوع (اختياري):</label>
        <input
          type="text"
          placeholder="مثال: عادات، قيادة، علم نفس"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          className="w-full bg-neutral-900 border border-neutral-800 text-white rounded-xl p-4 text-right focus:outline-none focus:border-blue-500 transition-colors"
        />
      </div>

      {/* Importance Tag */}
      <div className="mb-8 text-right">
        <label className="block text-sm font-semibold text-neutral-300 mb-3">لماذا اخترتها؟ (اختياري)</label>
        <div className="flex flex-wrap gap-2 justify-end">
          {IMPORTANCE_TAGS.map(tag => (
            <button
              key={tag.key}
              onClick={() => setImportanceTag(importanceTag === tag.key ? null : tag.key)}
              className={`px-4 py-2 rounded-xl text-sm transition-all ${
                importanceTag === tag.key
                  ? 'bg-amber-900/30 border border-amber-500/50 text-amber-400 font-medium'
                  : 'bg-neutral-900 border border-neutral-800 text-neutral-400 hover:bg-neutral-800'
              }`}
            >
              {tag.label}
            </button>
          ))}
        </div>
      </div>

      {/* Save Button */}
      <button
        onClick={handleSave}
        disabled={saving}
        className="w-full bg-blue-600 text-white rounded-xl p-4 font-bold hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:bg-blue-800"
      >
        {saving ? 'جاري الحفظ...' : 'حفظ الملاحظة'}
      </button>
    </motion.div>
  );
}
