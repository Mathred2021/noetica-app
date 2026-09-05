import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useStore } from '../store/useStore';
import { BookOpen, Mail, Lock, ArrowRight, Loader2, User } from 'lucide-react';

export function Auth() {
  const navigate = useNavigate();
  const { setGuest } = useStore();
  
  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isLogin) {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        navigate('/');
      } else {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: fullName,
            }
          }
        });
        if (error) throw error;
        alert('تم إنشاء الحساب بنجاح! يمكنك الآن تسجيل الدخول.');
        setIsLogin(true);
      }
    } catch (err: any) {
      setError(err.message || 'حدث خطأ أثناء المصادقة');
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = () => {
    setGuest(true);
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6 relative overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-[-10%] left-[-10%] w-96 h-96 bg-primary/20 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-96 h-96 bg-primary/10 rounded-full blur-[100px] pointer-events-none" />

      <div className="w-full max-w-sm z-10 animate-in slide-in-from-bottom-8 duration-700 fade-in">
        <div className="flex justify-center mb-8">
          <div className="w-20 h-20 bg-white/5 backdrop-blur-2xl rounded-3xl border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] flex items-center justify-center">
            <BookOpen size={40} className="text-primary drop-shadow-[0_0_15px_rgba(196,154,69,0.5)]" />
          </div>
        </div>

        <h1 className="text-3xl font-bold text-center text-white mb-2 font-serif">Noetica</h1>
        <p className="text-center text-text-secondary mb-8">
          {isLogin ? 'مرحباً بعودتك إلى مكتبتك' : 'أنشئ مكتبتك المعرفية الخاصة'}
        </p>

        <form onSubmit={handleAuth} className="space-y-4">
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-sm text-center">
              {error === 'Invalid login credentials' ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة' : error}
            </div>
          )}

          {!isLogin && (
            <div className="relative">
              <User className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40" size={20} />
              <input 
                type="text" 
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="الاسم الكامل" 
                className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-white/40 focus:outline-none focus:border-primary/50 transition-all shadow-inner"
              />
            </div>
          )}

          <div className="relative">
            <Mail className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40" size={20} />
            <input 
              type="email" 
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="البريد الإلكتروني" 
              className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-white/40 focus:outline-none focus:border-primary/50 transition-all shadow-inner"
            />
          </div>

          <div className="relative">
            <Lock className="absolute right-4 top-1/2 -translate-y-1/2 text-white/40" size={20} />
            <input 
              type="password" 
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="كلمة المرور" 
              className="w-full bg-white/5 backdrop-blur-xl border border-white/10 rounded-2xl py-4 pr-12 pl-4 text-white placeholder-white/40 focus:outline-none focus:border-primary/50 transition-all shadow-inner"
            />
          </div>

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-primary text-black font-bold py-4 rounded-2xl flex items-center justify-center gap-2 shadow-[0_4px_24px_rgba(196,154,69,0.3)] hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-70 disabled:hover:scale-100"
          >
            {loading ? <Loader2 className="animate-spin" size={20} /> : (isLogin ? 'تسجيل الدخول' : 'إنشاء حساب')}
          </button>
        </form>

        <div className="mt-6 flex flex-col gap-4">
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="text-white/60 text-sm hover:text-primary transition-colors text-center"
          >
            {isLogin ? 'ليس لديك حساب؟ أنشئ حساباً جديداً' : 'لديك حساب بالفعل؟ سجل دخولك'}
          </button>

          <div className="flex items-center gap-4 my-2">
            <div className="h-px bg-white/10 flex-1"></div>
            <span className="text-white/30 text-xs">أو</span>
            <div className="h-px bg-white/10 flex-1"></div>
          </div>

          <button 
            onClick={handleGuest}
            className="w-full bg-white/5 border border-white/10 text-white font-medium py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-white/10 transition-all"
          >
            <span>المتابعة كزائر (بدون مزامنة سحابية)</span>
            <ArrowRight size={18} className="text-white/50" />
          </button>
        </div>
      </div>
    </div>
  );
}
