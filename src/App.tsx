import React, { Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SurveyPage } from './pages/SurveyPage';

const AdminPage = React.lazy(() => import('./pages/AdminPage'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<SurveyPage />} />
        <Route
          path="/admin"
          element={
            <Suspense
              fallback={
                <div className="min-h-[100dvh] bg-[var(--bg-canvas)] flex items-center justify-center p-6">
                  <div className="w-full max-w-2xl h-64 rounded-[24px] skeleton-shimmer" />
                </div>
              }
            >
              <AdminPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
