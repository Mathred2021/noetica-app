import { useState } from 'react';
import { supabase } from '../services/api';

export function Auth() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    if (!email.includes('@')) {
      alert('أدخل بريدًا إلكترونيًا صحيحًا');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithOtp({ email });
    setLoading(false);
    if (error) {
      alert(error.message);
    } else {
      setSent(true);
    }
  }

  return (
    <div className="flex h-screen items-center justify-center bg-stone-50 p-6">
      <div className="w-full max-w-md bg-white p-8 rounded-2xl shadow-xl shadow-stone-200/50">
        <h1 className="text-3xl font-bold text-center text-stone-900">📚 Reading Memory</h1>
        <p className="text-center text-stone-500 mt-2 mb-8">تذكّر ما تقرأه</p>
        
        {sent ? (
          <div className="bg-emerald-50 text-emerald-800 p-4 rounded-xl text-center border border-emerald-100">
            تم الإرسال ✓ تحقق من بريدك الإلكتروني لتسجيل الدخول
          </div>
        ) : (
          <form onSubmit={signIn} className="flex flex-col gap-4">
            <input
              type="email"
              placeholder="بريدك الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-xl p-4 text-right focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-blue-600 text-white rounded-xl p-4 font-bold hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              {loading ? 'جاري الإرسال...' : 'تسجيل الدخول'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
