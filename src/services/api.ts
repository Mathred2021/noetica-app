// src/services/api.ts

import { createClient } from '@supabase/supabase-js';

// يمكنك تغيير هذا الرابط لاحقاً ليطابق الرابط الذي ستحصل عليه من Render
// مثال: 'https://reading-memory-api.onrender.com'

export const API_URL = import.meta.env.VITE_API_URL || 'https://reading-memory-api.onrender.com';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const endpoints = {
  health: `${API_URL}/api/health`,
  
  // Books
  books: `${API_URL}/api/books`,
  
  // Seeds
  seeds: `${API_URL}/api/seeds`,
  
  // Sessions
  startSession: `${API_URL}/api/sessions`,
  submitResponse: (sessionId: string) => `${API_URL}/api/sessions/${sessionId}/responses`,
  completeSession: (sessionId: string) => `${API_URL}/api/sessions/${sessionId}/complete`,
};
