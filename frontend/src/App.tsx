import { useEffect, useState } from "react";
import { Moon, Sun } from "@phosphor-icons/react";
import { LiquidBackdrop } from "./components/LiquidBackdrop";
import { GlassButton, LiquidSvgFilter } from "./components/LiquidGlass";
import { ShareViewPage } from "./pages/ShareViewPage";
import { UploadPage } from "./pages/UploadPage";

function parseShareCodeFromLocation(): string | null {
  const path = window.location.pathname;
  const match = path.match(/^\/(?:s|share)\/([^/?#]+)/i);
  if (match && match[1]) {
    return decodeURIComponent(match[1]);
  }
  const params = new URLSearchParams(window.location.search);
  const queryCode = params.get("code");
  return queryCode ? queryCode.trim() : null;
}

export function App() {
  const [shareCode, setShareCode] = useState<string | null>(() =>
    parseShareCodeFromLocation()
  );
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("quickshare-theme");
      if (saved === "light" || saved === "dark") return saved;
      return window.matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
    }
    return "light";
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    window.localStorage.setItem("quickshare-theme", theme);
  }, [theme]);

  useEffect(() => {
    const onPopState = () => {
      setShareCode(parseShareCodeFromLocation());
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigateToShare = (code: string) => {
    const clean = code.trim();
    if (!clean) return;
    window.history.pushState(null, "", `/s/${encodeURIComponent(clean)}`);
    setShareCode(clean);
  };

  return (
    <div className="relative min-h-screen flex flex-col justify-center px-4 py-8 sm:px-6">
      <LiquidSvgFilter />
      <LiquidBackdrop theme={theme} />

      {/* Minimal top-right theme toggle (no brand logo or icon clutter) */}
      <div className="fixed top-4 right-4 sm:top-6 sm:right-6 z-20">
        <GlassButton
          variant="secondary"
          size="sm"
          aria-label={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}
          onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
        >
          {theme === "dark" ? (
            <Sun size={16} aria-hidden="true" />
          ) : (
            <Moon size={16} aria-hidden="true" />
          )}
        </GlassButton>
      </div>

      {/* Main Content */}
      <main className="w-full my-6">
        {shareCode ? (
          <ShareViewPage code={shareCode} />
        ) : (
          <UploadPage onOpenShare={navigateToShare} />
        )}
      </main>
    </div>
  );
}

export default App;
