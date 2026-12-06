import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.tsx';
import { Toaster } from '@/components/ui/sonner';
import { HoverTooltip } from '@/components/ui/hover-tooltip';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <Toaster position="top-right" theme="dark" />
    <HoverTooltip />
  </StrictMode>,
);
