// GHOR's own small dimensional illustrations (2026-12-23), drawn for the category tabs and
// the homepage discovery shortcuts. One consistent system: a 64×64 box, a soft ground
// shadow, lit top/left faces and shaded right faces, GHOR blue with warm cream, wood and
// amber accents. Decorative only — every use sits next to a text label, so they're
// aria-hidden.

type Props = { className?: string };

const BLUE = '#2563EB';
const BLUE_DARK = '#1D4ED8';
const BLUE_LIGHT = '#60A5FA';
const SKY = '#BFDBFE';
const CREAM = '#F6F1E7';
const CREAM_SHADE = '#E2D8C6';
const WOOD = '#B07A4F';
const WOOD_DARK = '#8A5A36';

function Shadow({ cx = 32, cy = 56, rx = 22 }: { cx?: number; cy?: number; rx?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={3.6} fill="#0F172A" opacity={0.1} />;
}

function House({ dx = 0, dy = 0, s = 1, roof = BLUE, roofShade = BLUE_DARK }: { dx?: number; dy?: number; s?: number; roof?: string; roofShade?: string }) {
  return (
    <g transform={`translate(${dx} ${dy}) scale(${s})`}>
      {/* side wall */}
      <path d="M30 37 L48 30.5 L48 50 L30 56.5 Z" fill={CREAM_SHADE} />
      {/* side window */}
      <path d="M35.5 41 L42.5 38.5 L42.5 44.5 L35.5 47 Z" fill={SKY} />
      <path d="M35.5 41 L42.5 38.5 L42.5 39.6 L35.5 42.1 Z" fill={BLUE_LIGHT} opacity={0.6} />
      {/* front wall + gable */}
      <path d="M12 37 L21 26.5 L30 37 L30 56.5 L12 56.5 Z" fill={CREAM} />
      {/* door */}
      <path d="M18 46 h6 v10.5 h-6 Z" fill={WOOD} />
      <circle cx={22.6} cy={51.5} r={0.7} fill={CREAM} />
      {/* gable window */}
      <circle cx={21} cy={34} r={2.4} fill={SKY} />
      {/* roof */}
      <path d="M20 25.4 L39.4 18.4 L50.6 31.2 L31.2 38.2 Z" fill={roof} />
      <path d="M31.2 38.2 L50.6 31.2 L50.6 32.8 L31.2 39.8 Z" fill={roofShade} />
      <path d="M10.4 38 L20 25.4 L21.4 27 L12.6 38.4 Z" fill={roofShade} />
    </g>
  );
}

/** "All homes": a small neighbourhood. */
export function HomesIllustration({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow rx={25} />
      <House dx={17} dy={-1} s={0.72} roof="#F59E0B" roofShade="#D97706" />
      <House dx={-4} dy={0} s={1} />
      {/* tree */}
      <ellipse cx={55} cy={46} rx={5} ry={6.5} fill="#34A06B" />
      <ellipse cx={56.4} cy={47.5} rx={3.2} ry={4.6} fill="#23845A" />
      <rect x={54.3} y={51} width={1.6} height={5} rx={0.6} fill={WOOD_DARK} />
    </svg>
  );
}

/** "Rooms": a made bed with a blue blanket. */
export function RoomIllustration({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={55} rx={24} />
      {/* legs */}
      <rect x={10.4} y={43} width={2} height={6} rx={0.6} fill={WOOD_DARK} />
      <rect x={29.2} y={50.5} width={2} height={6} rx={0.6} fill={WOOD_DARK} />
      <rect x={52.2} y={41} width={2} height={6} rx={0.6} fill={WOOD_DARK} />
      {/* headboard */}
      <path d="M9 38.5 L33.5 28.5 L33.5 14.5 Q21 17 9 24.5 Z" fill={WOOD} />
      <path d="M33.5 28.5 L36 29.5 L36 15.5 L33.5 14.5 Z" fill={WOOD_DARK} />
      {/* frame */}
      <path d="M9 38.5 L31 47.5 L31 52 L9 43 Z" fill={WOOD_DARK} />
      <path d="M31 47.5 L56 37.5 L56 42 L31 52 Z" fill="#74482A" />
      {/* mattress */}
      <path d="M10 37 L34 27.5 L55 36 L31 45.5 Z" fill="#FFFFFF" />
      <path d="M10 37 L31 45.5 L31 48.6 L10 40.1 Z" fill="#E5E7EB" />
      <path d="M31 45.5 L55 36 L55 39.1 L31 48.6 Z" fill="#D1D5DB" />
      {/* pillow */}
      <path d="M14.5 34.6 L28.8 28.9 Q31.4 29.3 32.6 31.2 L18.4 36.9 Q15.6 36.6 14.5 34.6 Z" fill="#F3F4F6" />
      <path d="M18.4 36.9 L32.6 31.2 L32.6 32.4 L18.4 38.1 Z" fill="#E5E7EB" />
      {/* blanket */}
      <path d="M21 41.5 L44.5 31.8 L55 36 L31 45.5 Z" fill={BLUE_LIGHT} />
      <path d="M21 41.5 L31 45.5 L31 51.2 L21 47.2 Z" fill={BLUE} />
      <path d="M31 45.5 L55 36 L55 41.7 L31 51.2 Z" fill={BLUE_DARK} />
      <path d="M24 42.7 L47.5 33 L49 33.6 L25.5 43.3 Z" fill="#FFFFFF" opacity={0.55} />
    </svg>
  );
}

/** "Flats": a mid-rise block. */
export function FlatIllustration({ className }: Props) {
  const winL = (x: number, y: number) => <path key={`l${x}-${y}`} d={`M${x} ${y} l4.2 1.9 v4 l-4.2 -1.9 Z`} fill={SKY} />;
  const winR = (x: number, y: number) => <path key={`r${x}-${y}`} d={`M${x} ${y} l4.2 -1.9 v4 l-4.2 1.9 Z`} fill={BLUE_LIGHT} />;
  const rows = [22, 30, 38];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={56} rx={22} />
      {/* faces */}
      <path d="M14 18 L32 26 L32 57 L14 49 Z" fill={CREAM} />
      <path d="M32 26 L50 18 L50 49 L32 57 Z" fill={CREAM_SHADE} />
      <path d="M14 18 L32 10 L50 18 L32 26 Z" fill="#FFFFFF" />
      {/* roof parapet + water tank */}
      <path d="M14 18 L32 26 L32 27.6 L14 19.6 Z" fill={BLUE} />
      <path d="M32 26 L50 18 L50 19.6 L32 27.6 Z" fill={BLUE_DARK} />
      <ellipse cx={37} cy={15} rx={3.4} ry={1.6} fill={BLUE_LIGHT} />
      <path d="M33.6 15 v-4 a3.4 1.6 0 0 1 6.8 0 v4 a3.4 1.6 0 0 1 -6.8 0 Z" fill={BLUE} />
      <ellipse cx={37} cy={11} rx={3.4} ry={1.6} fill={BLUE_LIGHT} />
      {/* windows */}
      {rows.map((y) => [winL(17, y), winL(24, y + 3.1)])}
      {rows.map((y) => [winR(35.6, y + 4.6), winR(42.6, y + 1.5)])}
      {/* door + balcony accents */}
      <path d="M20.5 46.5 l5 2.2 v6.3 l-5 -2.2 Z" fill={WOOD} />
      <path d="M35 51 L48 45.2 L48 46.6 L35 52.4 Z" fill={BLUE} opacity={0.8} />
    </svg>
  );
}

/** "Explore Guwahati": a pin on a folded map. */
export function MapIllustration({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={55} rx={26} />
      <path d="M6 44 L19 38 L19 50 L6 56 Z" fill="#CDEBD8" />
      <path d="M19 38 L32 43 L32 55 L19 50 Z" fill="#A9DCBE" />
      <path d="M32 43 L45 37 L45 49 L32 55 Z" fill="#CDEBD8" />
      <path d="M45 37 L58 42 L58 54 L45 49 Z" fill="#A9DCBE" />
      {/* river + roads */}
      <path d="M7 50 Q16 44 24 47.5 T44 44 T57 47" stroke={BLUE_LIGHT} strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <path d="M12 44 L28 52 M38 41 L52 48" stroke="#FFFFFF" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.9} />
      {/* pin */}
      <ellipse cx={33} cy={45.5} rx={4} ry={1.4} fill="#0F172A" opacity={0.18} />
      <path d="M33 45 C27 36 23.5 31.5 23.5 26 a9.5 9.5 0 0 1 19 0 C42.5 31.5 39 36 33 45 Z" fill={BLUE} />
      <path d="M33 45 C39 36 42.5 31.5 42.5 26 a9.5 9.5 0 0 0 -6 -8.8 C40 21 40 29 33 45 Z" fill={BLUE_DARK} />
      <circle cx={33} cy={26} r={3.6} fill="#FFFFFF" />
    </svg>
  );
}

/** "Rooms under ₹10,000": a rupee price tag. */
export function PriceTagIllustration({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={56} rx={20} />
      {/* string */}
      <path d="M20 13 Q12 9 9 16" stroke={WOOD_DARK} strokeWidth={1.4} fill="none" strokeLinecap="round" />
      <g transform="rotate(-18 34 34)">
        <path d="M20 14 h22 a4 4 0 0 1 4 4 v30 l-15 10 l-15 -10 v-30 a4 4 0 0 1 4 -4 Z" fill={BLUE_DARK} transform="translate(2.4 1.6)" />
        <path d="M20 14 h22 a4 4 0 0 1 4 4 v30 l-15 10 l-15 -10 v-30 a4 4 0 0 1 4 -4 Z" fill={BLUE} />
        <circle cx={31} cy={20.5} r={2.6} fill="#FFFFFF" />
        <text x={31} y={44} textAnchor="middle" fontSize={17} fontWeight={800} fill="#FFFFFF" fontFamily="inherit">
          ₹
        </text>
      </g>
      {/* coins */}
      <ellipse cx={50} cy={52} rx={7} ry={2.6} fill="#D97706" />
      <path d="M43 49 v3 a7 2.6 0 0 0 14 0 v-3 Z" fill="#D97706" />
      <ellipse cx={50} cy={49} rx={7} ry={2.6} fill="#FBBF24" />
      <path d="M44 45.6 v3 a7 2.6 0 0 0 14 0 v-3 Z" fill="#D97706" />
      <ellipse cx={51} cy={45.6} rx={7} ry={2.6} fill="#FCD34D" />
    </svg>
  );
}

// A tiny isometric projector, so boxy objects (the sofa) have true parallel edges.
type Faces = { top: string; left: string; right: string };
function isoBox(o: { cx: number; cy: number; s: number }, x: number, y: number, z: number, dx: number, dy: number, dz: number, f: Faces, key: string) {
  const P = (X: number, Y: number, Z: number) => `${(o.cx + (X - Y) * 0.866 * o.s).toFixed(2)} ${(o.cy + (X + Y) * 0.5 * o.s - Z * o.s).toFixed(2)}`;
  const [x1, y1, z1] = [x + dx, y + dy, z + dz];
  return (
    <g key={key}>
      <path d={`M${P(x, y1, z)} L${P(x1, y1, z)} L${P(x1, y1, z1)} L${P(x, y1, z1)} Z`} fill={f.left} />
      <path d={`M${P(x1, y, z)} L${P(x1, y1, z)} L${P(x1, y1, z1)} L${P(x1, y, z1)} Z`} fill={f.right} />
      <path d={`M${P(x, y, z1)} L${P(x1, y, z1)} L${P(x1, y1, z1)} L${P(x, y1, z1)} Z`} fill={f.top} />
    </g>
  );
}

/** "Furnished homes": a sofa with a cushion. */
export function SofaIllustration({ className }: Props) {
  const o = { cx: 32 - 2 * 0.866 * 4.2, cy: 29, s: 4.2 };
  const fabric: Faces = { top: '#FCD34D', left: '#F59E0B', right: '#D97706' };
  const leg: Faces = { top: WOOD, left: WOOD, right: WOOD_DARK };
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={55} rx={24} />
      {isoBox(o, 0.2, 0.2, -0.6, 0.4, 0.4, 0.6, leg, 'l1')}
      {isoBox(o, 7.4, 0.2, -0.6, 0.4, 0.4, 0.6, leg, 'l2')}
      {isoBox(o, 0.2, 3.4, -0.6, 0.4, 0.4, 0.6, leg, 'l3')}
      {isoBox(o, 7.4, 3.4, -0.6, 0.4, 0.4, 0.6, leg, 'l4')}
      {isoBox(o, 0, 0, 0, 1, 4, 2.5, fabric, 'armL')}
      {isoBox(o, 1, 0, 0, 6, 1, 3.6, fabric, 'back')}
      {isoBox(o, 1, 1, 0, 6, 3, 1.7, { top: '#FDE68A', left: '#F59E0B', right: '#D97706' }, 'seat')}
      {isoBox(o, 1.6, 1.05, 1.7, 2.2, 0.7, 1.7, { top: BLUE_LIGHT, left: BLUE, right: BLUE_DARK }, 'cushion')}
      {isoBox(o, 7, 0, 0, 1, 4, 2.5, fabric, 'armR')}
    </svg>
  );
}

/** "PG": two single beds with a shared bedside table. */
export function PgIllustration({ className }: Props) {
  const o = { cx: 28.1, cy: 23.5, s: 5 };
  const wood: Faces = { top: WOOD, left: WOOD, right: WOOD_DARK };
  const frame: Faces = { top: WOOD, left: '#9C6A43', right: WOOD_DARK };
  const sheet: Faces = { top: '#FFFFFF', left: '#E5E7EB', right: '#D1D5DB' };
  const pillow: Faces = { top: '#F3F4F6', left: '#E5E7EB', right: '#D1D5DB' };
  const bed = (x: number, blanket: Faces, k: string) => [
    isoBox(o, x, 0, 0, 2.2, 0.3, 2.3, wood, `${k}h`),
    isoBox(o, x, 0.3, 0, 2.2, 4.1, 0.55, frame, `${k}f`),
    isoBox(o, x + 0.1, 0.35, 0.55, 2, 3.95, 0.45, sheet, `${k}m`),
    isoBox(o, x + 0.35, 0.55, 1, 1.5, 0.8, 0.35, pillow, `${k}p`),
    isoBox(o, x + 0.05, 1.9, 0.95, 2.1, 2.45, 0.2, blanket, `${k}b`),
  ];
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow cy={53} rx={24} />
      {bed(0, { top: BLUE_LIGHT, left: BLUE, right: BLUE_DARK }, 'a')}
      {isoBox(o, 2.55, 0, 0, 1.1, 1, 1.3, { top: '#D9A574', left: WOOD, right: WOOD_DARK }, 'n')}
      {isoBox(o, 2.9, 0.3, 1.3, 0.4, 0.4, 0.5, { top: '#FDE68A', left: '#FBBF24', right: '#F59E0B' }, 'lamp')}
      {bed(4, { top: '#FCD34D', left: '#F59E0B', right: '#D97706' }, 'b')}
    </svg>
  );
}

/** "I have a place to rent": a home and its key. */
export function KeysIllustration({ className }: Props) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden focusable="false">
      <Shadow rx={25} />
      <House dx={-5} dy={-3} s={1} />
      {/* key: shaded edge, then the lit face */}
      {['#B45309', '#F59E0B'].map((fill, i) => (
        <g key={fill} fill={fill} transform={`translate(${i ? 0 : 1.1} ${i ? 0 : 1.1}) rotate(38 47 38)`}>
          <path fillRule="evenodd" d="M47 27 a7.2 7.2 0 1 1 -0.01 0 Z M47 30.6 a2.6 2.6 0 1 0 0.01 0 Z" />
          <path d="M45.3 40.6 h3.4 V57.5 L47 59.3 L45.3 57.5 Z" />
          <path d="M48 47 h4.6 v3 h-4.6 Z M48 52 h3.6 v3 h-3.6 Z" />
        </g>
      ))}
      <path d="M41.6 31.2 a7.2 7.2 0 0 1 5 -3.6" fill="none" stroke="#FDE68A" strokeWidth={1.2} strokeLinecap="round" opacity={0.9} />
    </svg>
  );
}
