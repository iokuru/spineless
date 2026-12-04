import { motion } from 'framer-motion';

const COLORS = ['#F4C430', '#FF4F8B', '#6EE7F9', '#3E8E41', '#C8603A'];

interface PixelConfettiProps {
  active: boolean;
}

export function PixelConfetti({ active }: PixelConfettiProps) {
  if (!active) return null;

  const pieces = Array.from({ length: 24 }, (_, idx) => ({
    id: idx,
    left: `${(idx * 4.1) % 98}%`,
    color: COLORS[idx % COLORS.length],
    delay: (idx % 5) * 0.06,
    dx: ((idx % 2 === 0 ? 1 : -1) * ((idx % 4) + 1)) * 12
  }));

  return (
    <div className="pointer-events-none fixed inset-0 z-50 overflow-hidden" aria-hidden="true">
      {pieces.map((p) => (
        <motion.div
          key={p.id}
          initial={{ y: -20, x: 0, opacity: 1 }}
          animate={{ y: 420, x: p.dx, opacity: 0 }}
          transition={{ duration: 1.4, delay: p.delay, ease: 'linear' }}
          style={{
            position: 'absolute',
            left: p.left,
            top: 0,
            width: 10,
            height: 10,
            backgroundColor: p.color,
            border: '2px solid #161616'
          }}
        />
      ))}
    </div>
  );
}
