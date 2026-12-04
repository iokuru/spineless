import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';

interface AuraBarProps {
  balance: number;
  max: number;
}

export function AuraBar({ balance, max }: AuraBarProps) {
  const prevRef = useRef(balance);
  const [takingDamage, setTakingDamage] = useState(false);

  useEffect(() => {
    if (balance < prevRef.current) {
      setTakingDamage(true);
      const t = window.setTimeout(() => setTakingDamage(false), 450);
      prevRef.current = balance;
      return () => window.clearTimeout(t);
    }
    prevRef.current = balance;
    return undefined;
  }, [balance]);

  const pct = Math.max(0, Math.min(100, (balance / Math.max(1, max)) * 100));
  const barColor =
    pct > 60 ? '#3E8E41' : pct > 30 ? '#F4C430' : '#FF4F8B';

  return (
    <motion.div
      animate={takingDamage ? { x: [-4, 4, -3, 3, 0] } : { x: 0 }}
      transition={{ duration: 0.3 }}
      className="pixel-panel p-3"
      data-testid="aura-bar"
    >
      <div className="flex items-center justify-between mb-1.5">
        <span className="font-pixel text-xs uppercase">Aura Bar</span>
        <span className="font-pixel text-xs">
          {balance} / {max}
        </span>
      </div>
      <div className="h-6 bg-[#161616] p-0.5 relative overflow-hidden">
        <div
          className="h-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: takingDamage ? '#FF4F8B' : barColor
          }}
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'repeating-linear-gradient(90deg, transparent, transparent 18px, rgba(22,22,22,0.35) 18px, rgba(22,22,22,0.35) 20px)'
          }}
        />
      </div>
    </motion.div>
  );
}
