import React, { useEffect, useState } from 'react';

interface Heart {
  id: number;
  left: number; // 0-100%
  color: string;
}

const COLORS = ['#FF4D4D', '#FF85B3', '#FF4081', '#E040FB', '#7C4DFF'];

export const FloatingHearts: React.FC<{ trigger: number }> = ({ trigger }) => {
  const [hearts, setHearts] = useState<Heart[]>([]);

  useEffect(() => {
    if (trigger === 0) return;

    const newHeart: Heart = {
      id: Date.now(),
      left: 50 + (Math.random() * 40 - 20), // Center-ish biased
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    };

    setHearts((prev) => [...prev, newHeart]);

    // Cleanup heart after animation
    const timer = setTimeout(() => {
      setHearts((prev) => prev.filter((h) => h.id !== newHeart.id));
    }, 2000);

    return () => clearTimeout(timer);
  }, [trigger]);

  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden z-20">
      {hearts.map((heart) => (
        <div
          key={heart.id}
          className="absolute bottom-20 animate-float text-4xl shadow-sm"
          style={{
            left: `${heart.left}%`,
            color: heart.color,
          }}
        >
          ♥
        </div>
      ))}
    </div>
  );
};
