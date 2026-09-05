import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect } from 'react';
import { supabase } from './lib/supabase';
import { MobileLayout } from './components/MobileLayout';
import { Home } from './pages/Home';
import { Library } from './pages/Library';
import { Review } from './pages/Review';
import { Settings } from './pages/Settings';
import { BookDetails } from './pages/BookDetails';
import { WelcomeScreen } from './pages/Welcome';
import { Auth } from './pages/Auth';
import { useStore } from './store/useStore';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { hasSeenWelcome, isAuthenticated, isGuest } = useStore();
  
  if (!hasSeenWelcome) return <Navigate to="/welcome" replace />;
  if (!isAuthenticated && !isGuest) return <Navigate to="/auth" replace />;
  
  return <>{children}</>;
}

export default function App() {
  const { setAuth, logout } = useStore();

  useEffect(() => {
    // Check active session on startup
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setAuth(session.user.id, session.access_token);
      }
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setAuth(session.user.id, session.access_token);
      } else if (event === 'SIGNED_OUT') {
        logout();
      }
    });

    return () => subscription.unsubscribe();
  }, [setAuth, logout]);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/welcome" element={<WelcomeScreen />} />
        <Route path="/auth" element={<Auth />} />
        
        <Route element={<ProtectedRoute><MobileLayout /></ProtectedRoute>}>
          <Route path="/" element={<Home />} />
          <Route path="/library" element={<Library />} />
          <Route path="/book/:id" element={<BookDetails />} />
          <Route path="/review" element={<Review />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

