interface ScrollOdometerProps {
  meters: number;
}

export function ScrollOdometer({ meters }: ScrollOdometerProps) {
  const formatted = meters.toFixed(1).padStart(7, '0');

  return (
    <div className="pixel-subpanel px-3 py-2 inline-flex items-center gap-2" data-testid="scroll-odometer">
      <span className="font-pixel text-[11px] uppercase tracking-wider text-[#F4C430]">
        Scroll
      </span>
      <div className="flex items-center gap-0.5 bg-[#161616] p-1 border-2 border-[#8C7A6B]">
        {formatted.split('').map((ch, i) => (
          <span
            key={i}
            className={`font-pixel text-base w-6 h-7 flex items-center justify-center ${
              ch === '.'
                ? 'bg-[#161616] text-[#F4C430] w-3'
                : i >= formatted.length - 1
                  ? 'bg-[#2B2D5E] text-[#6EE7F9]'
                  : 'bg-[#FFF8E7] text-[#161616]'
            }`}
          >
            {ch}
          </span>
        ))}
        <span className="font-pixel text-xs text-[#F2D7A0] px-1">M</span>
      </div>
    </div>
  );
}
