import { cn } from "@/lib/utils";

/**
 * Marka illüstrasyonu: akşamüstü ufukta dökme yük gemisi, logonun turuncusuyla güneş ve deniz haritası çizgileri.
 * Giriş ekranında, dashboard'un üst bandında ve portal kontrat kartında kullanılır. Tema bağımsızdır (her zaman koyu sahne).
 */
export function SeaScene({ className, ship = true }: { className?: string; ship?: boolean }) {
  const cranes = [205, 258, 311, 364];
  const hatches = [180, 232, 285, 338, 390];
  return (
    <svg viewBox="0 0 600 240" preserveAspectRatio="xMidYMax slice" className={cn("block h-full w-full", className)} aria-hidden="true">
      <defs>
        <linearGradient id="vcv-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a2a2c" />
          <stop offset="1" stopColor="#4d4c4e" />
        </linearGradient>
        <linearGradient id="vcv-sea" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#38383a" />
          <stop offset="1" stopColor="#202022" />
        </linearGradient>
        <linearGradient id="vcv-hull" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a3a3c" />
          <stop offset="1" stopColor="#1c1c1e" />
        </linearGradient>
        <clipPath id="vcv-above">
          <rect x="0" y="0" width="600" height="172" />
        </clipPath>
      </defs>

      {/* Gökyüzü ve harita ızgarası */}
      <rect width="600" height="240" fill="url(#vcv-sky)" />
      <g stroke="#ffffff" strokeOpacity="0.07" strokeWidth="1">
        {[60, 120, 180, 240, 300, 360, 420, 480, 540].map((x) => (
          <line key={x} x1={x} y1="0" x2={x} y2="172" />
        ))}
        {[40, 80, 120].map((y) => (
          <line key={y} x1="0" y1={y} x2="600" y2={y} />
        ))}
      </g>
      <g fill="#ffffff" fillOpacity="0.22" fontSize="8" fontFamily="ui-monospace, monospace">
        <text x="64" y="36">
          28°58′E
        </text>
        <text x="484" y="76">
          41°01′N
        </text>
      </g>

      {/* Güneş (ufkun altında kalan kısmı kesilir) */}
      <circle cx="118" cy="172" r="40" fill="#E96133" clipPath="url(#vcv-above)" />
      <circle cx="118" cy="172" r="56" fill="#E96133" fillOpacity="0.12" clipPath="url(#vcv-above)" />

      {/* Uzak kıyı */}
      <path d="M0 172 L0 160 C40 154 70 158 96 152 C130 146 150 156 186 154 L186 172 Z" fill="#59585b" />
      <path d="M470 172 C500 160 530 158 560 152 C580 149 592 152 600 150 L600 172 Z" fill="#535255" />

      {/* Deniz */}
      <rect y="172" width="600" height="68" fill="url(#vcv-sea)" />
      <g stroke="#E96133" strokeLinecap="round">
        <line x1="84" y1="180" x2="152" y2="180" strokeOpacity="0.55" strokeWidth="2" />
        <line x1="94" y1="188" x2="142" y2="188" strokeOpacity="0.4" strokeWidth="2" />
        <line x1="104" y1="196" x2="132" y2="196" strokeOpacity="0.28" strokeWidth="2" />
        <line x1="112" y1="204" x2="124" y2="204" strokeOpacity="0.18" strokeWidth="2" />
      </g>
      <g stroke="#ffffff" strokeOpacity="0.1" strokeLinecap="round" strokeWidth="1.5" fill="none">
        <path d="M20 214 q10 -4 20 0 t20 0" />
        <path d="M230 226 q10 -4 20 0 t20 0 t20 0" />
        <path d="M500 210 q10 -4 20 0 t20 0" />
        <path d="M400 232 q10 -4 20 0 t20 0" />
      </g>

      {ship && (
        <g>
          {/* Gölge */}
          <path d="M168 190 L466 190 L452 198 L182 198 Z" fill="#000000" fillOpacity="0.25" />
          {/* Ambar kapakları ve vinçler */}
          {hatches.map((x) => (
            <rect key={x} x={x} y="146" width="38" height="8" fill="#4a4a4c" />
          ))}
          {cranes.map((x) => (
            <g key={x} stroke="#E96133" strokeWidth="3" strokeLinecap="square">
              <line x1={x} y1="154" x2={x} y2="126" />
              <line x1={x} y1="128" x2={x + 30} y2="116" strokeWidth="2" />
            </g>
          ))}
          {/* Köprüüstü ve baca */}
          <rect x="420" y="112" width="40" height="42" fill="#d9d8da" />
          <rect x="420" y="112" width="40" height="6" fill="#ffffff" />
          <rect x="414" y="122" width="52" height="4" fill="#c4c3c6" />
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={425 + i * 9} y="129" width="6" height="4" fill="#2a2a2c" />
          ))}
          <rect x="438" y="94" width="14" height="18" fill="#3a3a3c" />
          <rect x="438" y="99" width="14" height="5" fill="#E96133" />
          {/* Gövde */}
          <path d="M150 154 L484 154 L468 190 L170 190 Z" fill="url(#vcv-hull)" />
          <path d="M150 154 L484 154 L483 157 L151 157 Z" fill="#6b6a6d" />
          <path d="M163 182 L474 182 L471 186 L166 186 Z" fill="#E96133" />
        </g>
      )}
    </svg>
  );
}
