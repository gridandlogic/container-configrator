import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./studio/base.css";
import { lazy, Suspense } from "react";
import Home from "./Home";
const Studio = lazy(() => import("./studio/Studio"));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {new URLSearchParams(location.search).has("studio") ? <Suspense fallback="Opening studio…"><Studio /></Suspense> : <Home />}
  </StrictMode>,
);
