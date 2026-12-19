"use client";

import { useEffect, useState } from "react";

const lines = [
  { tag: "h1", className: "welcome-type-line welcome-type-title", text: "WELCOME TO 𝐅❼ℜᴏᴇˣ ᵂᴇᴬｖᴱʀ 📊" },
  { tag: "p", className: "welcome-type-line welcome-type-subtitle", text: "WHERE STRATEGY MEETS MARKET IMPACTS 📉📊📈" },
  { tag: "p", className: "welcome-type-line welcome-type-heading", text: "MASTER YOUR MIND. MASTER YOUR TRADING." },
  { tag: "p", className: "welcome-type-line welcome-type-body", text: "The market rewards discipline, not desperation." },
  { tag: "p", className: "welcome-type-line welcome-type-body", text: "Control your emotions. Respect your strategy. Protect your capital." },
  { tag: "p", className: "welcome-type-line welcome-type-body", text: "Never let fear, greed or impatience make your decisions." },
  { tag: "p", className: "welcome-type-line welcome-type-body", text: "Every trade does not need to be a winner. Every decision must follow a plan." },
  { tag: "p", className: "welcome-type-line welcome-type-body", text: "Stay patient. Stay disciplined. Trade with purpose. Your greatest trading advantage is self-control." },
  { tag: "p", className: "welcome-type-line welcome-type-footer", text: "DISCIPLINE BUILDS CONSISTENCY. 💎" },
] as const;

const totalCharacters = lines.reduce((total, line) => total + line.text.length, 0);

export function TypewriterWelcome() {
  const [visibleCount, setVisibleCount] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisibleCount(totalCharacters);
      return;
    }

    const interval = window.setInterval(() => {
      setVisibleCount((current) => {
        const next = Math.min(totalCharacters, current + 1);
        return next;
      });
    }, 60_000 / totalCharacters);

    return () => window.clearInterval(interval);
  }, []);

  let consumed = 0;

  return (
    <div className="welcome-copy mx-auto max-w-5xl px-1 pt-4 text-center" aria-label="Forex Weaver welcome message">
      {lines.map((line, index) => {
        const start = consumed;
        consumed += line.text.length;
        const count = Math.max(0, Math.min(line.text.length, visibleCount - start));
        const isTyping = visibleCount >= start && visibleCount < start + line.text.length;
        const Tag = line.tag;
        return (
          <Tag key={index} id={index === 0 ? "welcome-title" : undefined} className={line.className}>
            {line.text.slice(0, count)}
            {isTyping && <span className="welcome-type-cursor" aria-hidden="true">▋</span>}
          </Tag>
        );
      })}
    </div>
  );
}
