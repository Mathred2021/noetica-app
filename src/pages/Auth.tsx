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
    <div className="flex h-screen items-center justify-center bg-black p-6">
      <div className="w-full max-w-md bg-[#111] border border-neutral-800 p-8 rounded-2xl shadow-2xl">
        <h1 className="text-3xl font-bold text-center text-white">📚 Reading Memory</h1>
        <p className="text-center text-neutral-400 mt-2 mb-8">تذكّر ما تقرأه</p>
        
        {sent ? (
          <div className="bg-emerald-900/30 text-emerald-400 p-4 rounded-xl text-center border border-emerald-800/50">
            تم الإرسال ✓ تحقق من بريدك الإلكتروني لتسجيل الدخول
          </div>
        ) : (
          <form onSubmit={signIn} className="flex flex-col gap-4">
            <input
              type="email"
              placeholder="بريدك الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-neutral-900 border border-neutral-800 text-white rounded-xl p-4 text-right focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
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
