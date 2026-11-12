interface PrismMarkProps {
  className?: string
}

export function PrismMark({ className = 'h-9 w-9' }: PrismMarkProps) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="60"
        height="60"
        rx="12"
        fill="#0B1220"
        stroke="url(#prism-frame)"
        strokeWidth="2"
      />
      <path
        d="M16 16L32 32L48 16"
        stroke="#00DF89"
        strokeWidth="4.5"
        strokeLinecap="square"
      />
      <path
        d="M16 48L32 32L48 48"
        stroke="#00F0FF"
        strokeWidth="4.5"
        strokeLinecap="square"
      />
      <polygon points="32,24 40,32 32,40 24,32" fill="#FFFFFF" />
      <defs>
        <linearGradient
          id="prism-frame"
          x1="2"
          y1="2"
          x2="62"
          y2="62"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#00DF89" stopOpacity="0.8" />
          <stop offset="1" stopColor="#00F0FF" stopOpacity="0.6" />
        </linearGradient>
      </defs>
    </svg>
  )
}

export function PrismXBackdrop() {
  return (
    <svg
      viewBox="0 0 420 420"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="pointer-events-none h-full w-full select-none"
      aria-hidden="true"
    >
      <path
        d="M40 40L210 210L380 40"
        stroke="#00DF89"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <path
        d="M40 380L210 210L380 380"
        stroke="#00F0FF"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />
      <polygon
        points="210,120 300,210 210,300 120,210"
        stroke="#FFFFFF"
        strokeOpacity="0.12"
        strokeWidth="1"
      />
      <polygon
        points="210,165 255,210 210,255 165,210"
        stroke="#00DF89"
        strokeOpacity="0.28"
        strokeWidth="1"
      />
    </svg>
  )
}
