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
    const intervalId = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % achievementImages.length);
    }, 5000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <div className="relative h-[340px] w-full bg-[#fff5f6] sm:h-[440px]">
      <Image
        src={achievementImages[activeIndex]}
        alt={`PACB achievement ${activeIndex + 1}`}
        fill
        sizes="(max-width: 1024px) 100vw, 50vw"
        priority={activeIndex === 0}
        className="object-contain"
      />
    </div>
  );
}
