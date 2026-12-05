export type PixelIconName =
  | 'home'
  | 'stats'
  | 'receipts'
  | 'chat'
  | 'museum'
  | 'friends'
  | 'settings'
  | 'bell'
  | 'crown'
  | 'lock'
  | 'download'
  | 'upload';

interface PixelIconProps {
  name: PixelIconName;
  size?: number;
  className?: string;
}

export function PixelIcon({ name, size = 18, className = '' }: PixelIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      {name === 'home' && (
        <>
          <rect x="7" y="2" width="2" height="2" fill="#F4C430" />
          <rect x="5" y="4" width="6" height="2" fill="#F4C430" />
          <rect x="3" y="6" width="10" height="2" fill="#C8603A" />
          <rect x="4" y="8" width="8" height="6" fill="#FAF0D4" />
          <rect x="7" y="10" width="2" height="4" fill="#994224" />
        </>
      )}
      {name === 'stats' && (
        <>
          <rect x="2" y="13" width="12" height="1" fill="#8C7A6B" />
          <rect x="3" y="9" width="2" height="4" fill="#6BC25F" />
          <rect x="7" y="6" width="2" height="7" fill="#6EE7F9" />
          <rect x="11" y="3" width="2" height="10" fill="#F4C430" />
        </>
      )}
      {name === 'receipts' && (
        <>
          <rect x="3" y="2" width="10" height="12" fill="#FFF8E7" />
          <rect x="5" y="4" width="6" height="1" fill="#161616" />
          <rect x="5" y="7" width="6" height="1" fill="#C8603A" />
          <rect x="5" y="10" width="4" height="1" fill="#161616" />
          <rect x="3" y="14" width="2" height="1" fill="#FFF8E7" />
          <rect x="7" y="14" width="2" height="1" fill="#FFF8E7" />
          <rect x="11" y="14" width="2" height="1" fill="#FFF8E7" />
        </>
      )}
      {name === 'chat' && (
        <>
          <rect x="2" y="3" width="12" height="8" fill="#6EE7F9" />
          <rect x="4" y="5" width="8" height="4" fill="#181A3B" />
          <rect x="4" y="11" width="3" height="2" fill="#6EE7F9" />
          <rect x="5" y="6" width="2" height="2" fill="#F4C430" />
          <rect x="9" y="6" width="2" height="2" fill="#F4C430" />
        </>
      )}
      {name === 'museum' && (
        <>
          <rect x="3" y="3" width="10" height="2" fill="#F4C430" />
          <rect x="2" y="5" width="12" height="1" fill="#FAF0D4" />
          <rect x="3" y="6" width="2" height="6" fill="#FAF0D4" />
          <rect x="7" y="6" width="2" height="6" fill="#FAF0D4" />
          <rect x="11" y="6" width="2" height="6" fill="#FAF0D4" />
          <rect x="2" y="12" width="12" height="2" fill="#C8603A" />
        </>
      )}
      {name === 'friends' && (
        <>
          <rect x="3" y="4" width="4" height="4" fill="#6BC25F" />
          <rect x="9" y="4" width="4" height="4" fill="#6EE7F9" />
          <rect x="2" y="9" width="6" height="4" fill="#3E8E41" />
          <rect x="8" y="9" width="6" height="4" fill="#C8603A" />
        </>
      )}
      {name === 'settings' && (
        <>
          <rect x="6" y="2" width="4" height="2" fill="#FAF0D4" />
          <rect x="6" y="12" width="4" height="2" fill="#FAF0D4" />
          <rect x="2" y="6" width="2" height="4" fill="#FAF0D4" />
          <rect x="12" y="6" width="2" height="4" fill="#FAF0D4" />
          <rect x="4" y="4" width="8" height="8" fill="#8C7A6B" />
          <rect x="6" y="6" width="4" height="4" fill="#181A3B" />
        </>
      )}
      {name === 'bell' && (
        <>
          <rect x="7" y="2" width="2" height="1" fill="#F4C430" />
          <rect x="5" y="3" width="6" height="2" fill="#F4C430" />
          <rect x="4" y="5" width="8" height="5" fill="#F4C430" />
          <rect x="3" y="10" width="10" height="2" fill="#C8603A" />
          <rect x="7" y="12" width="2" height="2" fill="#FFF8E7" />
        </>
      )}
      {name === 'crown' && (
        <>
          <rect x="2" y="4" width="2" height="2" fill="#F4C430" />
          <rect x="7" y="3" width="2" height="3" fill="#F4C430" />
          <rect x="12" y="4" width="2" height="2" fill="#F4C430" />
          <rect x="2" y="6" width="12" height="5" fill="#F4C430" />
          <rect x="2" y="11" width="12" height="2" fill="#C8603A" />
          <rect x="7" y="8" width="2" height="2" fill="#FF4F8B" />
        </>
      )}
      {name === 'lock' && (
        <>
          <rect x="5" y="3" width="6" height="2" fill="#8C7A6B" />
          <rect x="5" y="5" width="1" height="2" fill="#8C7A6B" />
          <rect x="10" y="5" width="1" height="2" fill="#8C7A6B" />
          <rect x="4" y="7" width="8" height="6" fill="#C8603A" />
          <rect x="7" y="9" width="2" height="2" fill="#161616" />
        </>
      )}
      {name === 'download' && (
        <>
          <rect x="7" y="2" width="2" height="7" fill="#6EE7F9" />
          <rect x="5" y="7" width="6" height="2" fill="#6EE7F9" />
          <rect x="6" y="9" width="4" height="2" fill="#6EE7F9" />
          <rect x="3" y="12" width="10" height="2" fill="#FAF0D4" />
        </>
      )}
      {name === 'upload' && (
        <>
          <rect x="6" y="3" width="4" height="2" fill="#6BC25F" />
          <rect x="5" y="5" width="6" height="2" fill="#6BC25F" />
          <rect x="7" y="7" width="2" height="4" fill="#6BC25F" />
          <rect x="3" y="12" width="10" height="2" fill="#FAF0D4" />
        </>
      )}
    </svg>
  );
}

export function PixelHearts({ filled, total = 3 }: { filled: number; total?: number }) {
  return (
    <div className="flex items-center justify-center gap-1" aria-label={`${filled} of ${total} spine hearts`}>
      {Array.from({ length: total }, (_, idx) => {
        const active = idx < filled;
        return (
          <svg
            key={idx}
            width="16"
            height="14"
            viewBox="0 0 8 7"
            shapeRendering="crispEdges"
            aria-hidden="true"
          >
            <rect x="1" y="0" width="2" height="1" fill={active ? '#FF4F8B' : '#2B2D5E'} />
            <rect x="5" y="0" width="2" height="1" fill={active ? '#FF4F8B' : '#2B2D5E'} />
            <rect x="0" y="1" width="8" height="2" fill={active ? '#FF4F8B' : '#2B2D5E'} />
            <rect x="1" y="3" width="6" height="1" fill={active ? '#FF4F8B' : '#2B2D5E'} />
            <rect x="2" y="4" width="4" height="1" fill={active ? '#C8603A' : '#181A3B'} />
            <rect x="3" y="5" width="2" height="1" fill={active ? '#C8603A' : '#181A3B'} />
            {active && <rect x="1" y="1" width="1" height="1" fill="#FFF8E7" />}
          </svg>
        );
      })}
    </div>
  );
}
