"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp } from "lucide-react";

export function ScrollExperience() {
  const pathname = usePathname();
  const progressRef = useRef<HTMLDivElement>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    let frame = 0;

    const update = () => {
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const documentHeight = document.documentElement.scrollHeight;
        const scrollableHeight = documentHeight - window.innerHeight;
        const progress = scrollableHeight > 0 ? window.scrollY / scrollableHeight : 0;

        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${Math.min(1, Math.max(0, progress))})`;
        }

        setShowBackToTop((visible) => {
          const nextVisible = window.scrollY > 560;
          return visible === nextVisible ? visible : nextVisible;
        });
        frame = 0;
      });
    };

    const themeElement = document.querySelector<HTMLElement>("[data-school-theme]");
    if (themeElement && progressRef.current) {
      const themeStyles = getComputedStyle(themeElement);
      const leaf = themeStyles.getPropertyValue("--color-leaf").trim();
      const saffron = themeStyles.getPropertyValue("--color-saffron").trim();
      progressRef.current.style.background = `linear-gradient(90deg, rgb(${leaf}), rgb(${saffron}))`;
    } else if (progressRef.current) {
      progressRef.current.style.removeProperty("background");
    }

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [pathname]);

  const scrollToTop = () => {
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
  };

  return (
    <>
      <div className="scroll-progress" aria-hidden="true">
        <div ref={progressRef} className="scroll-progress__bar" />
      </div>
      <button
        type="button"
        aria-label="Back to top"
        aria-hidden={!showBackToTop}
        tabIndex={showBackToTop ? 0 : -1}
        onClick={scrollToTop}
        className={`back-to-top${showBackToTop ? " back-to-top--visible" : ""}`}
      >
        <ArrowUp size={19} aria-hidden="true" />
      </button>
    </>
  );
}
