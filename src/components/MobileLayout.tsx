import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { Home, PlusSquare, BookOpen } from 'lucide-react';

export function MobileLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { path: '/', icon: Home, label: 'الرئيسية' },
    { path: '/add-note', icon: PlusSquare, label: 'ملاحظة' },
    { path: '/review', icon: BookOpen, label: 'مراجعة' },
  ];

  return (
    <div className="min-h-screen bg-black flex justify-center">
      <div className="w-full max-w-md bg-[#0a0a0a] shadow-2xl shadow-black min-h-screen flex flex-col relative overflow-hidden border-x border-neutral-900">
        
        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto pb-24">
          <Outlet />
        </main>

        {/* Bottom Navigation */}
        <nav className="absolute bottom-0 w-full bg-[#0a0a0a] border-t border-neutral-900 pb-safe">
          <div className="flex justify-around items-center p-3">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  className={`flex flex-col items-center p-2 rounded-xl transition-all ${
                    isActive 
                      ? 'text-blue-500 scale-110' 
                      : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  <item.icon size={24} strokeWidth={isActive ? 2.5 : 2} />
                  <span className="text-[10px] font-medium mt-1">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </div>
  );
}
