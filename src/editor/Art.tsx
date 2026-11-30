export function Landscape({
  variant = "forest",
  className = "",
}: {
  variant?: string;
  className?: string;
}) {
  const night = variant === "night",
    sunset = variant === "sunset";
  return (
    <svg viewBox="0 0 800 400" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={"sky" + variant} x2="0" y2="1">
          <stop
            stopColor={night ? "#1d294b" : sunset ? "#8b6265" : "#285c59"}
          />
          <stop
            offset="1"
            stopColor={night ? "#344967" : sunset ? "#c3a477" : "#96b897"}
          />
        </linearGradient>
        <linearGradient id={"land" + variant} x2="0" y2="1">
          <stop stopColor="#6f9973" />
          <stop offset="1" stopColor="#24483d" />
        </linearGradient>
      </defs>
      <rect width="800" height="400" fill={`url(#sky${variant})`} />
      <circle cx="570" cy="100" r="48" fill="#edf4c9" opacity=".6" />
      <circle cx="570" cy="100" r="70" fill="#edf4c9" opacity=".06" />
      <path
        d="M0 240 140 90 280 240 410 120 600 290 760 90 860 220V400H0"
        fill="#406c69"
        opacity=".55"
      />
      <path
        d="M0 270 190 170 360 290 520 160 700 280 800 210V400H0"
        fill="#345a54"
      />
      <path d="M0 330Q100 255 230 305T490 280T800 280V400H0" fill="#274c43" />
      {[25, 80, 120, 690, 740, 790].map((x, i) => (
        <g key={x} transform={`translate(${x} ${(i % 2) * 35})`}>
          <path d="M0 340V135" stroke="#203f39" strokeWidth="10" />
          <path
            d="M-45 260 0 115 45 260ZM-35 210 0 85 35 210Z"
            fill={i % 2 ? "#284e43" : "#1b4038"}
          />
        </g>
      ))}
      <path
        d="M155 301 600 301 650 330 610 365 165 365 120 333Z"
        fill="#1b3932"
      />
      <path
        d="M155 298 600 298 650 322 600 340 160 340 120 322Z"
        fill={`url(#land${variant})`}
      />
      <path d="M155 299H600" stroke="#c0d68c" strokeWidth="4" />
      <path d="M290 350 310 368H480L503 349" fill="#162f2c" />
      <g transform="translate(270 268)">
        <rect x="-14" y="-18" width="28" height="38" rx="8" fill="#c6ec95" />
        <rect x="-10" y="-10" width="20" height="13" rx="4" fill="#28493e" />
        <circle cx="-4" cy="-4" r="2" fill="#e4f5cd" />
        <circle cx="4" cy="-4" r="2" fill="#e4f5cd" />
        <path d="M-12 21h8M4 21h8" stroke="#19372c" strokeWidth="7" />
      </g>
      <g transform="translate(550 255)">
        <rect
          x="-19"
          y="-40"
          width="38"
          height="74"
          rx="19"
          fill="#a0a2e2"
          opacity=".25"
          stroke="#b4b9f0"
          strokeWidth="4"
        />
        <rect
          x="-11"
          y="-31"
          width="22"
          height="57"
          rx="11"
          fill="#cbd2f4"
          opacity=".3"
        />
      </g>
      {[350, 400, 450].map((x) => (
        <g key={x}>
          <circle cx={x} cy="265" r="9" fill="#f2d486" />
          <circle cx={x} cy="265" r="5" fill="none" stroke="#9d824a" />
        </g>
      ))}
      {[180, 220, 470, 590].map((x, i) => (
        <g key={x}>
          <path d={`M${x} 299v-12`} stroke="#9cab70" />
          <circle cx={x} cy="285" r="3" fill={i % 2 ? "#ddb6b1" : "#d5e1ac"} />
        </g>
      ))}
      <g fill="#d4e9be" opacity=".5">
        <circle cx="320" cy="193" r="2" />
        <circle cx="480" cy="166" r="2" />
        <circle cx="615" cy="215" r="2" />
        <circle cx="200" cy="215" r="2" />
      </g>
    </svg>
  );
}
