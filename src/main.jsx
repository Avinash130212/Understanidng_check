import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { HomePage } from "./pages/HomePage.jsx";
import { InterviewPage } from "./pages/InterviewPage.jsx";
import "./styles.css";

function App() {
  const [route, setRoute] = useState(window.location.pathname);
  const navigate = (path) => {
    window.history.pushState({}, "", path);
    setRoute(path);
  };

  useEffect(() => {
    const handlePopState = () => setRoute(window.location.pathname);
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  return <main className="app-shell">
    <header className="site-header">
      <a className="wordmark" href="/" onClick={(event) => { event.preventDefault(); navigate("/"); }}>Understanding Check</a>
    </header>
    {route === "/interview" ? <InterviewPage navigate={navigate} /> : <HomePage navigate={navigate} />}
  </main>;
}

createRoot(document.getElementById("root")).render(<React.StrictMode><App /></React.StrictMode>);
