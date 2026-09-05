import { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Library, BrainCircuit } from 'lucide-react';
import { useStore } from '../store/useStore';

const FEATURES = [
  { icon: <BookOpen size={28} />, title: 'لن تنسى أين توقفت', text: 'أكمل قراءتك من حيث توقفت، مع تذكير بآخر اقتباس.' },
  { icon: <Library size={28} />, title: 'مكتبتك كاملة', text: 'نظّم كتبك واقتباساتك في مكان واحد.' },
  { icon: <BrainCircuit size={28} />, title: 'تكرار ذكي', text: 'تذكّر اقتباساتك بذكاء عبر الزمن.' },
];

export function WelcomeScreen() {
  const navigate = useNavigate();
  const { setHasSeenWelcome } = useStore();
  const [activeSlide, setActiveSlide] = useState(0);

  const handleStart = () => {
    setHasSeenWelcome(true);
    navigate('/');
  };

  return (
    <div className="flex flex-col min-h-[100dvh] bg-black font-['Tajawal'] text-white">
      {/* Ambient iOS 18 Style Glass Background Mesh */}
      <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-[20%] -left-[20%] w-[70%] h-[50%] rounded-full bg-primary/20 blur-[100px]" />
        <div className="absolute top-[30%] -right-[30%] w-[80%] h-[60%] rounded-full bg-primary/10 blur-[120px]" />
        <div className="absolute -bottom-[20%] left-[10%] w-[60%] h-[50%] rounded-full bg-primary/15 blur-[100px]" />
      </div>

      <div className="flex-1 relative z-10 flex flex-col pt-16 pb-8 px-6">
        {/* Brand */}
        <div className="flex flex-col items-center mb-12">
          <div className="w-24 h-24 bg-primary/20 backdrop-blur-xl border border-primary/30 rounded-[28px] shadow-[0_0_40px_rgba(196,154,69,0.3)] flex items-center justify-center mb-6">
            <BookOpen size={48} className="text-primary" />
          </div>
          <h1 className="text-4xl font-bold mb-2 tracking-tight drop-shadow-md">نويتيكا</h1>
          <p className="text-white/60 text-center">مكتبتك، ذاكرتك، بصمتك القرائية</p>
        </div>

        {/* Carousel (Simulated for Web) */}
        <div className="flex-1 flex flex-col justify-center mb-12">
          <div className="bg-white/5 backdrop-blur-2xl border border-white/10 rounded-[32px] p-8 shadow-[0_8px_32px_rgba(0,0,0,0.3)] min-h-[240px] flex flex-col items-center justify-center text-center transition-all duration-500">
            <div className="w-16 h-16 rounded-full bg-primary/20 text-primary flex items-center justify-center mb-6 border border-primary/20 shadow-inner">
              {FEATURES[activeSlide].icon}
            </div>
            <h2 className="text-2xl font-bold mb-4 drop-shadow-sm">{FEATURES[activeSlide].title}</h2>
            <p className="text-white/70 leading-relaxed max-w-[280px]">
              {FEATURES[activeSlide].text}
            </p>
          </div>

          {/* Dots */}
          <div className="flex justify-center gap-2 mt-8">
            {FEATURES.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setActiveSlide(idx)}
                className={`h-2 rounded-full transition-all duration-300 ${
                  activeSlide === idx 
                    ? 'w-6 bg-primary shadow-[0_0_8px_rgba(196,154,69,0.8)]' 
                    : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="mt-auto space-y-3">
          <button 
            className="w-full bg-white text-black font-bold text-base py-3.5 rounded-2xl flex items-center justify-center gap-3 active:scale-95 transition-all"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" xmlns="http://www.w3.org/2000/svg">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            المتابعة عبر Google
          </button>

          <button 
            className="w-full bg-black border border-white/20 text-white font-bold text-base py-3.5 rounded-2xl flex items-center justify-center gap-3 active:scale-95 transition-all hover:bg-white/5"
          >
            <svg viewBox="0 0 384 512" width="20" height="20" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
              <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/>
            </svg>
            المتابعة عبر Apple
          </button>

          <button 
            onClick={() => {
              setHasSeenWelcome(true);
              navigate('/auth');
            }}
            className="w-full bg-primary text-black font-bold text-base py-3.5 rounded-2xl flex items-center justify-center gap-3 shadow-[0_4px_20px_rgba(196,154,69,0.3)] active:scale-95 transition-all"
          >
            المتابعة عبر البريد الإلكتروني
          </button>
          
          <div className="text-center pt-2">
             <button 
                onClick={() => {
                  setHasSeenWelcome(true);
                  navigate('/auth');
                }} 
                className="text-white/60 text-sm hover:text-white transition-colors"
             >
               لديك حساب بالفعل؟ سجل دخولك
             </button>
          </div>

          <div className="flex items-center gap-4 py-2 mt-2">
            <div className="flex-1 h-px bg-white/10" />
            <span className="text-sm text-white/40">أو</span>
            <div className="flex-1 h-px bg-white/10" />
          </div>

          <button 
            onClick={() => {
              setHasSeenWelcome(true);
              navigate('/');
            }}
            className="w-full text-white/50 font-medium text-sm py-3 rounded-2xl active:scale-95 transition-all hover:text-white hover:bg-white/5"
          >
            المتابعة كزائر (دون حفظ البيانات)
          </button>
        </div>
      </div>
    </div>
  );
}
