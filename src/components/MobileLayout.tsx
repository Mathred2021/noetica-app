import React from 'react';
import { Outlet, NavLink } from 'react-router-dom';
import { BookOpen, Library, BrainCircuit, Settings } from 'lucide-react';
import { cn } from '../lib/utils';

export function MobileLayout() {
  return (
    <div className="flex justify-center min-h-screen bg-black sm:py-8 font-['Tajawal']">
      <div className="w-full sm:max-w-md bg-[#0a0a0a] h-[100dvh] sm:h-[850px] sm:rounded-[40px] sm:shadow-[0_0_40px_rgba(0,0,0,0.5)] sm:border-[8px] border-white/10 relative overflow-hidden flex flex-col z-0">
        
        {/* Ambient iOS 18 Style Glass Background Mesh */}
        <div className="absolute inset-0 z-[-1] overflow-hidden pointer-events-none">
          <div className="absolute -top-[20%] -left-[20%] w-[70%] h-[50%] rounded-full bg-primary/20 blur-[100px]" />
          <div className="absolute top-[30%] -right-[30%] w-[80%] h-[60%] rounded-full bg-primary/10 blur-[120px]" />
          <div className="absolute -bottom-[20%] left-[10%] w-[60%] h-[50%] rounded-full bg-primary/15 blur-[100px]" />
        </div>

        {/* Main Content Area */}
        <main className="flex-1 overflow-y-auto pb-32 relative z-10">
          <Outlet />
        </main>

        {/* Bottom Navigation - Floating Ultra Glass */}
        <div className="absolute bottom-6 sm:bottom-8 left-6 right-6 z-50">
          <nav className="bg-black/40 backdrop-blur-3xl saturate-200 border border-white/10 rounded-[32px] py-3 px-6 flex justify-between items-center shadow-[0_20px_40px_rgba(0,0,0,0.5)]">
            <NavItem to="/" icon={<BookOpen size={24} />} label="الرئيسية" />
            <NavItem to="/library" icon={<Library size={24} />} label="المكتبة" />
            <NavItem to="/review" icon={<BrainCircuit size={24} />} label="المراجعة" />
            <NavItem to="/settings" icon={<Settings size={24} />} label="الإعدادات" />
          </nav>
        </div>
      </div>
    </div>
  );
}

function NavItem({ to, icon, label }: { to: string; icon: React.ReactNode; label: string }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) => cn(
        "flex flex-col items-center gap-1 p-2 transition-all duration-300",
        isActive ? "text-primary scale-110 drop-shadow-[0_0_8px_rgba(196,154,69,0.5)]" : "text-white/50 hover:text-white/80"
      )}
    >
      {icon}
      <span className="text-[10px] font-medium">{label}</span>
    </NavLink>
  );
}
