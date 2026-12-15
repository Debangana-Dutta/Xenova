import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ThemeProvider } from './context/ThemeContext';

import PrivateLayout from './components/PrivateLayout';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Finance from './pages/Finance';
import FocusTimer from './pages/FocusTimer';
import Activities from './pages/Activities';
import Subjects from './pages/Subjects';
import Calendar from './pages/Calendar';
import TimerProvider from './study/Timer';
import StudyRoom from './study/StudyRoom';
import Growth from './pages/Growth';
import Landing from './pages/Landing';
import SettingsPage from './pages/Settings';

function App() {
  return (
    // ThemeProvider sits outermost so the `dark` class is applied to <html>
    // before the login screen paints, not just inside the private layout.
    <ThemeProvider>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route element={<TimerProvider><StudyRoom><PrivateLayout /></StudyRoom></TimerProvider>}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/finance" element={<Finance />} />
                <Route path="/focus" element={<FocusTimer />} />
                <Route path="/subjects" element={<Subjects />} />
                <Route path="/calendar" element={<Calendar />} />
                <Route path="/growth" element={<Growth />} />
                <Route path="/activities" element={<Activities />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
