import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ToastProvider } from "./ui";
import { Admin } from "./admin";
import { Student } from "./student";
import "./style.css";

const client = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 5 * 60000, gcTime: 15 * 60000, refetchOnWindowFocus: false }
  }
});

function App() {
  const location = useLocation();
  const [dark, setDark] = useState(() => localStorage.getItem("goup-theme") === "dark");
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? "dark" : "light";
    localStorage.setItem("goup-theme", dark ? "dark" : "light");
  }, [dark]);

  const isAdmin = location.pathname.startsWith("/admin");

  if (isAdmin) {
    return (
      <Routes>
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/domains" element={<Navigate to="/admin/studio" replace />} />
        <Route path="/admin/questions" element={<Navigate to="/admin/studio" replace />} />
        <Route path="/admin/tests" element={<Navigate to="/admin/templates" replace />} />
        <Route path="/admin/:section" element={<Admin dark={dark} toggleDark={() => setDark(!dark)} />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/student" element={<Student dark={dark} toggleDark={() => setDark(!dark)} />} />
      <Route path="/student/:attemptId" element={<Student dark={dark} toggleDark={() => setDark(!dark)} />} />
      <Route path="*" element={<Navigate to="/student" replace />} />
    </Routes>
  );
}

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <QueryClientProvider client={client}>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
