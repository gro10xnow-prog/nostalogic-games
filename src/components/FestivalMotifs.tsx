interface FloralMarkProps {
  className?: string
  petals?: 8 | 4
}

export function FloralMark({
  className = 'h-[34px] w-[34px]',
  petals = 8,
}: FloralMarkProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      className={className}
      aria-hidden="true"
    >
      <g stroke="#241E33" strokeWidth="1.6" strokeLinejoin="round">
        <ellipse cx="20" cy="8" rx="4.4" ry="7" fill="#E93A7D" />
        <ellipse cx="20" cy="32" rx="4.4" ry="7" fill="#E93A7D" />
        <ellipse cx="8" cy="20" rx="7" ry="4.4" fill="#FF9F1C" />
        <ellipse cx="32" cy="20" rx="7" ry="4.4" fill="#FF9F1C" />
        {petals === 8 && (
          <>
            <ellipse
              cx="11.5"
              cy="11.5"
              rx="5.4"
              ry="5.4"
              fill="#FF9F1C"
              transform="rotate(-45 11.5 11.5)"
            />
            <ellipse
              cx="28.5"
              cy="28.5"
              rx="5.4"
              ry="5.4"
              fill="#FF9F1C"
              transform="rotate(-45 28.5 28.5)"
            />
            <ellipse
              cx="28.5"
              cy="11.5"
              rx="5.4"
              ry="5.4"
              fill="#E93A7D"
              transform="rotate(45 28.5 11.5)"
            />
            <ellipse
              cx="11.5"
              cy="28.5"
              rx="5.4"
              ry="5.4"
              fill="#E93A7D"
              transform="rotate(45 11.5 28.5)"
            />
          </>
        )}
      </g>
      <circle
        cx="20"
        cy="20"
        r="5"
        fill="#F5B301"
        stroke="#241E33"
        strokeWidth="1.6"
      />
    </svg>
  )
}

export function HeroFloralBackdrop({
  className = 'pointer-events-none select-none',
}: {
  className?: string
}) {
  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
      <g stroke="#241E33" strokeWidth="1" opacity="0.55">
        <ellipse cx="20" cy="8" rx="4.4" ry="7" fill="#E93A7D" />
        <ellipse cx="20" cy="32" rx="4.4" ry="7" fill="#E93A7D" />
        <ellipse cx="8" cy="20" rx="7" ry="4.4" fill="#FF9F1C" />
        <ellipse cx="32" cy="20" rx="7" ry="4.4" fill="#FF9F1C" />
        <ellipse
          cx="11.5"
          cy="11.5"
          rx="5"
          ry="5"
          fill="#FF9F1C"
          transform="rotate(-45 11.5 11.5)"
        />
        <ellipse
          cx="28.5"
          cy="28.5"
          rx="5"
          ry="5"
          fill="#FF9F1C"
          transform="rotate(-45 28.5 28.5)"
        />
        <ellipse
          cx="28.5"
          cy="11.5"
          rx="5"
          ry="5"
          fill="#E93A7D"
          transform="rotate(45 28.5 11.5)"
        />
        <ellipse
          cx="11.5"
          cy="28.5"
          rx="5"
          ry="5"
          fill="#E93A7D"
          transform="rotate(45 11.5 28.5)"
        />
      </g>
      <circle
        cx="20"
        cy="20"
        r="5"
        fill="#F5B301"
        stroke="#241E33"
        strokeWidth="1"
      />
    </svg>
  )
}

export function BuntingStrip() {
  return (
    <svg
      className="block h-[34px] w-full"
      viewBox="0 0 1200 34"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <line x1="0" y1="2" x2="1200" y2="2" stroke="#241E33" strokeWidth="1.5" />
      <g stroke="#241E33" strokeWidth="1.4" strokeLinejoin="round">
        <polygon points="20,2 45,30 70,2" fill="#E93A7D" />
        <polygon points="90,2 115,30 140,2" fill="#FF9F1C" />
        <polygon points="160,2 185,30 210,2" fill="#2FA84F" />
        <polygon points="230,2 255,30 280,2" fill="#0E7C7B" />
        <polygon points="300,2 325,30 350,2" fill="#6C2BD9" />
        <polygon points="370,2 395,30 420,2" fill="#E93A7D" />
        <polygon points="440,2 465,30 490,2" fill="#FF9F1C" />
        <polygon points="510,2 535,30 560,2" fill="#2FA84F" />
        <polygon points="580,2 605,30 630,2" fill="#0E7C7B" />
        <polygon points="650,2 675,30 700,2" fill="#6C2BD9" />
        <polygon points="720,2 745,30 770,2" fill="#E93A7D" />
        <polygon points="790,2 815,30 840,2" fill="#FF9F1C" />
        <polygon points="860,2 885,30 910,2" fill="#2FA84F" />
        <polygon points="930,2 955,30 980,2" fill="#0E7C7B" />
        <polygon points="1000,2 1025,30 1050,2" fill="#6C2BD9" />
        <polygon points="1070,2 1095,30 1120,2" fill="#E93A7D" />
        <polygon points="1140,2 1165,30 1190,2" fill="#FF9F1C" />
      </g>
    </svg>
  )
}
