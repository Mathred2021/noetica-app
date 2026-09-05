import { Settings2, Cloud, Trash2, LogOut, User, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useStore } from '../store/useStore';
import { supabase } from '../lib/supabase';
import { useEffect, useState } from 'react';

export function Settings() {
  const navigate = useNavigate();
  const { isAuthenticated, isGuest, logout } = useStore();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      supabase.auth.getUser().then(({ data: { user } }) => {
        if (user) {
          setUserEmail(user.email ?? null);
        }
      });
    }
  }, [isAuthenticated]);

  const handleLogout = async () => {
    if (isAuthenticated) {
      await supabase.auth.signOut();
    }
    logout();
    navigate('/welcome');
  };

  return (
    <div className="p-6 pb-24 h-full overflow-y-auto relative">
      <h1 className="text-2xl font-bold text-white mb-8">الإعدادات</h1>
      
      <div className="space-y-6">
        
        {/* Account Section */}
        <section>
          <h2 className="text-sm font-bold text-white/50 mb-3 px-2 uppercase tracking-wider">الحساب والمزامنة</h2>
          <div className="bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 overflow-hidden shadow-lg">
            <div className="p-4 flex flex-col gap-4 border-b border-white/5">
              <div className="flex items-center gap-3">
                <div className="bg-primary/20 backdrop-blur-md p-3 rounded-2xl text-primary border border-primary/20">
                  <Cloud size={20} />
                </div>
                <div className="flex-1">
                  <h3 className="font-medium text-white text-lg">المزامنة السحابية</h3>
                  <p className="text-xs text-white/50">
                    {isAuthenticated ? 'متصل (يتم مزامنة بياناتك)' : 'غير متصل (Local-First Mode)'}
                  </p>
                </div>
              </div>
              
              {isAuthenticated ? (
                <div className="bg-black/30 rounded-2xl p-4 border border-white/5 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="bg-white/10 p-2 rounded-full">
                      <User size={18} className="text-white/70" />
                    </div>
                    <div className="text-sm text-white/80">{userEmail || 'جاري التحميل...'}</div>
                  </div>
                </div>
              ) : (
                <button 
                  onClick={() => navigate('/auth')}
                  className="w-full text-primary text-sm font-bold bg-primary/10 px-4 py-3 rounded-2xl border border-primary/20 shadow-inner hover:bg-primary/20 transition-all text-center"
                >
                  إنشاء حساب / تسجيل الدخول
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Danger Zone */}
        <section>
          <h2 className="text-sm font-bold text-white/50 mb-3 px-2 uppercase tracking-wider">البيانات المحلية</h2>
          <div className="bg-white/5 backdrop-blur-xl rounded-3xl border border-white/10 overflow-hidden shadow-lg flex flex-col">
            <button 
              className="w-full p-4 flex items-center gap-3 text-white hover:bg-white/5 border-b border-white/5 transition-colors"
              onClick={() => setShowLogoutModal(true)}
            >
              <div className="bg-white/10 p-2 rounded-xl text-white">
                <LogOut size={20} />
              </div>
              <span className="font-medium text-lg">تسجيل الخروج</span>
            </button>

            <button 
              className="w-full p-4 flex items-center gap-3 text-error hover:bg-error/10 transition-colors"
              onClick={() => {
                if(window.confirm('هل أنت متأكد من مسح جميع البيانات المحلية؟ هذا الإجراء لا يمكن التراجع عنه.')) {
                   localStorage.clear();
                   window.location.href = '/';
                }
              }}
            >
              <div className="bg-error/10 p-2 rounded-xl text-error">
                <Trash2 size={20} />
              </div>
              <span className="font-medium text-lg">مسح جميع البيانات المحلية</span>
            </button>
          </div>
        </section>
        
      </div>

      {/* Logout Confirmation Modal */}
      {showLogoutModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#1A1A1A] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 text-center">
              <div className="w-16 h-16 bg-error/10 rounded-full flex items-center justify-center mx-auto mb-4">
                <LogOut size={32} className="text-error" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2 font-serif">تسجيل الخروج</h3>
              <p className="text-white/60 text-sm mb-6 leading-relaxed">
                هل أنت متأكد أنك تريد تسجيل الخروج والعودة إلى الصفحة الترحيبية؟
                {!isAuthenticated && " لن تفقد بياناتك المحلية، ولكنك ستخرج من الجلسة الحالية."}
              </p>
              
              <div className="flex gap-3">
                <button 
                  onClick={handleLogout}
                  className="flex-1 py-3 rounded-2xl font-bold text-black bg-error hover:bg-error/90 transition-colors shadow-[0_4px_20px_rgba(255,82,82,0.3)]"
                >
                  تأكيد الخروج
                </button>
                <button 
                  onClick={() => setShowLogoutModal(false)}
                  className="flex-1 py-3 rounded-2xl font-bold text-white bg-white/10 hover:bg-white/20 transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
