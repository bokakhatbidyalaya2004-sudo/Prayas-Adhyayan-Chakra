"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

const achievementImages = [
  "/images/achivements/achievement1.jpg",
  "/images/achivements/achievement2.jpg",
  "/images/achivements/achievement3.jpg",
  "/images/achivements/achievement4.jpg",
  "/images/achivements/achievement5.jpg",
  "/images/achivements/achievement6.jpg",
  "/images/achivements/achievement7.jpg",
];

export function AchievementCarousel() {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (activeIndex === achievementImages.length) return;

    const timeoutId = window.setTimeout(() => {
      setActiveIndex((current) => current + 1);
    }, 5000);

    return () => window.clearTimeout(timeoutId);
  }, [activeIndex]);

  return (
    <div className="relative h-[340px] w-full bg-[#fff5f6] sm:h-[440px]">
      {activeIndex === achievementImages.length ? (
        <video
          src="/images/Prayas/INTRO%20LOGO%20VIDEO.mp4"
          autoPlay
          muted
          playsInline
          aria-label="Prayas Adhyayan Chakra introduction"
          onEnded={() => setActiveIndex(0)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Image
          src={achievementImages[activeIndex]}
          alt={`PACB achievement ${activeIndex + 1}`}
          fill
          sizes="(max-width: 1024px) 100vw, 50vw"
          priority={activeIndex === 0}
          className="object-cover"
        />
      )}
    </div>
  );
}
