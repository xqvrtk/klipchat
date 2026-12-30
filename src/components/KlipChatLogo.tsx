import { useId } from 'react';

export function KlipChatLogo({
  size = 30,
  showWordmark = true,
  surface = 'dark',
}: {
  size?: number;
  showWordmark?: boolean;
  surface?: 'dark' | 'paper';
}) {
  const uid = useId().replace(/:/g, '');
  const gradId = `kc-clap-grad-${uid}`;
  const lowerClipId = `kc-lower-clip-${uid}`;
  const upperClipId = `kc-upper-clip-${uid}`;

  const isPaper = surface === 'paper';

  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={gradId} x1="10" y1="24" x2="54" y2="18" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0A84FF" />
            <stop offset="55%" stopColor="#4F6BFF" />
            <stop offset="100%" stopColor="#6B4EFF" />
          </linearGradient>

          <clipPath id={lowerClipId}>
            <rect x="10" y="25" width="43" height="9" />
          </clipPath>

          <clipPath id={upperClipId}>
            <path d="M 10 19.5 A 4.5 4.5 0 0 1 14.5 15 H 48.5 A 4.5 4.5 0 0 1 53 19.5 V 24 H 10 Z" />
          </clipPath>
        </defs>

        {isPaper && <rect width="64" height="64" rx="14" fill="#111214" />}

        <g transform={isPaper ? 'translate(32 33) scale(0.84) translate(-32 -34)' : undefined}>
          {/* Subtle silver depth rim */}
          <path
            d="M 12 27 H 55 V 46 A 6.5 6.5 0 0 1 48.5 52.5 H 28.5 L 18.2 59.3 A 1.5 1.5 0 0 1 15.9 57.9 L 17.4 52.5 H 16 A 6 6 0 0 1 10 46.5 Z"
            fill="#CFD6E0"
          />

          {/* Crisp white speech bubble body */}
          <path
            d="M 10 25 H 53 V 44.5 A 6 6 0 0 1 47 50.5 H 26.8 L 16.8 57.2 A 1.5 1.5 0 0 1 14.5 55.8 L 16 50.5 H 15 A 5 5 0 0 1 10 45.5 Z"
            fill="#FFFFFF"
          />

          {/* Lower clapper strip */}
          <g clipPath={`url(#${lowerClipId})`}>
            <rect x="10" y="25" width="43" height="9" fill="#FFFFFF" />
            <path d="M 10 25 H 21 L 16 34 H 10 Z" fill={`url(#${gradId})`} />
            <path d="M 25.5 25 H 32.5 L 27.5 34 H 20.5 Z" fill={`url(#${gradId})`} />
            <path d="M 37 25 H 44 L 39 34 H 32 Z" fill={`url(#${gradId})`} />
            <path d="M 48.5 25 H 54 L 49.5 34 H 43.5 Z" fill={`url(#${gradId})`} />
          </g>

          {/* Upper hinged clapper arm */}
          <g transform="rotate(-13 11 24)">
            <g clipPath={`url(#${upperClipId})`}>
              <rect x="10" y="15" width="43" height="9" fill="#FFFFFF" />
              <path d="M 10 15 H 17 L 22 24 H 10 Z" fill={`url(#${gradId})`} />
              <path d="M 21.5 15 H 28.5 L 33.5 24 H 26.5 Z" fill={`url(#${gradId})`} />
              <path d="M 33 15 H 40 L 45 24 H 38 Z" fill={`url(#${gradId})`} />
              <path d="M 44.5 15 H 50.5 L 54 21.5 V 24 H 49.5 Z" fill={`url(#${gradId})`} />
            </g>
          </g>
        </g>
      </svg>

      {showWordmark && (
        <span
          className={`font-display text-[17px] font-bold tracking-[-0.025em] ${
            isPaper ? 'text-[#111116]' : 'text-[#F4F4F6]'
          }`}
        >
          KlipChat
        </span>
      )}
    </span>
  );
}
