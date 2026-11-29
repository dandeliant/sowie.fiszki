// 🦉 Sowie Fiszki: ActoMind features that need the paid ActoMind Node server (Google Cloud Text-to-Speech).
// Sowie Fiszki has no such server (static Vercel + Supabase), so the Google Cloud engine and its settings
// are hidden and no request to /api/… is ever made. The code stays – set to true only with a backend.
export const CLOUD_TTS = false;
