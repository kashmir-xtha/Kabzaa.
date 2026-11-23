import { useEffect, useState } from "react";
import Wordmark from "./Wordmark";

const MIN_WIDTH = 1024;
const MIN_HEIGHT = 600;

export default function ScreenSizeGuard({ children }: { children: React.ReactNode }) {
  const [size, setSize] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
  }));

  useEffect(() => {
    const handleResize = () => {
      setSize({ width: window.innerWidth, height: window.innerHeight });
    };

    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const isTooSmall = size.width < MIN_WIDTH || size.height < MIN_HEIGHT;

  return (
    <>
      {children}

      {isTooSmall && (
        <div className="fixed inset-0 z-100 bg-ink/95 backdrop-blur-md flex items-center justify-center p-6 text-center">
          <div className="border border-amber/60 bg-ink-raised-2 p-6 w-full max-w-md shadow-2xl flex flex-col items-center gap-4">
            <Wordmark size="sm" />

            <div className="space-y-1.5">
              <p className="font-display text-xl text-parchment">Larger Window Required</p>
              <p className="text-xs text-slate leading-relaxed">
                This board game is built for desktop and laptop screens. Please maximize your browser window or switch to a PC/laptop to play.
              </p>
            </div>

            <div className="w-full bg-ink/60 border border-ink-border px-3 py-2 text-[11px] font-mono text-slate flex items-center justify-between">
              <span>Current: {size.width} × {size.height}</span>
              <span className="text-amber">Min: {MIN_WIDTH} × {MIN_HEIGHT}</span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}