import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import './styles.css';
import ThemeToggle, { initTheme } from './ThemeToggle';
initTheme();
import Shell from './Shell';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Courses from './pages/Courses';
import CourseDetail from './pages/CourseDetail';
import Students from './pages/Students';
import { session } from './api';
const Guard = ({ children }: { children: React.ReactElement }) => session() ? children : <Navigate to="/login" replace />;
createRoot(document.getElementById('root')!).render(
  <><ThemeToggle /><BrowserRouter><Routes>
    <Route path="/login" element={<Login />} />
    <Route element={<Guard><Shell /></Guard>}>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="/dashboard" element={<Dashboard />} /><Route path="/courses" element={<Courses />} /><Route path="/courses/:id" element={<CourseDetail />} /><Route path="/students" element={<Students />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes></BrowserRouter></>);
