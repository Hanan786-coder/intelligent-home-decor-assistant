import Svg, { Circle, Ellipse, G, Path, Polygon, Rect } from 'react-native-svg';
import { findEntry, getFinish, type Category, type Project } from '@decor/scene';

/** Small room vignette for the scan action. */
export function Lounge() {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 176 160" accessible={false}>
      <Path fill="#317669" d="M22 151V77a67 67 0 0 1 134 0v74Z" />
      <Circle cx="123" cy="42" r="21" fill="#EAB77E" />
      <Path fill="#639589" d="M22 109 156 69v82H22Z" />
      <Ellipse cx="89" cy="136" rx="78" ry="13" fill="#0C413B" />
      <Ellipse cx="91" cy="134" rx="66" ry="9" fill="#E4C8A6" />
      <Path fill="none" stroke="#E8CDA9" strokeWidth="2" d="M36 133V42h41v13M24 133h24" />
      <Path fill="#FFF2D5" d="M61 64a16 16 0 0 1 32 0Z" />
      <Path
        fill="#113E35"
        d="M144 110Q127 65 152 56q5 37-8 54M145 110q-5-38 28-40-1 20-28 40M145 110q-32-7-30-39 20 6 30 39"
      />
      <Path fill="#F2B077" d="M131 103h27l-4 27h-19Z" />
      <Path stroke="#492E25" strokeWidth="5" d="m64 121-3 16m55-16 3 16" />
      <Rect x="54" y="76" width="72" height="41" rx="13" fill="#DF835B" />
      <Path d="M90 79v27" stroke="#B95D43" />
      <Rect x="62" y="84" width="23" height="23" rx="5" fill="#FFF0CF" transform="rotate(-12 73 94)" />
      <Rect x="96" y="85" width="23" height="23" rx="5" fill="#F2BD76" transform="rotate(12 107 96)" />
      <Rect x="47" y="104" width="86" height="23" rx="6" fill="#AD5136" />
      <Rect x="57" y="104" width="66" height="13" rx="6" fill="#FFAA77" />
      <Rect x="46" y="96" width="13" height="29" rx="6" fill="#F09668" />
      <Rect x="121" y="96" width="13" height="29" rx="6" fill="#F09668" />
      <Path stroke="#593924" strokeWidth="3" d="m37 121-4 18m27-18 4 18" />
      <Ellipse cx="48" cy="121" rx="25" ry="5" fill="#96644A" />
      <Ellipse cx="48" cy="119" rx="25" ry="4" fill="#FFE1B1" />
      <Path fill="#F9F3E0" d="M37 110h14q3 9-7 9t-7-9" />
      <Path stroke="#FFEDCA" strokeWidth="2" fill="none" d="M51 111q7-1 0 5" />
    </Svg>
  );
}

export function FloorPlan({ project: p }: { project: Project }) {
  const points = p.room.polygon;
  const xs = points.map((v) => v.x),
    zs = points.map((v) => v.z);
  const left = Math.min(...xs),
    top = Math.min(...zs);
  const w = Math.max(...xs) - left,
    h = Math.max(...zs) - top;
  const pad = Math.max(w, h) * 0.13;
  return (
    <Svg
      width={68}
      height={68}
      viewBox={[left - pad, top - pad, w + 2 * pad, h + 2 * pad].join(' ')}
      accessible={false}
    >
      <Polygon
        points={points.map((v) => v.x + ',' + v.z).join(' ')}
        fill="#FAF8F2"
        stroke="#34645D"
        strokeLinejoin="round"
        strokeWidth={pad * 0.32}
      />
      {p.items.map((item) => {
        const e = findEntry(item.catalogId);
        return (
          e && (
            <Rect
              key={item.id}
              x={item.x - e.width / 2}
              y={item.z - e.depth / 2}
              width={e.width}
              height={e.depth}
              rx={pad * 0.12}
              transform={'rotate(' + (-item.rotation * 180) / Math.PI + ' ' + item.x + ' ' + item.z + ')'}
              fill={getFinish(item.fabric ?? item.finish).color}
              stroke="#fff"
              strokeWidth={pad * 0.08}
            />
          )
        );
      })}
      {p.room.openings.map((o) => {
        const a = points[o.wallIndex],
          b = points[(o.wallIndex + 1) % points.length];
        if (!a || !b) return null;
        return (
          <G
            key={o.id}
            transform={
              'translate(' + a.x + ' ' + a.z + ') rotate(' + (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI + ')'
            }
          >
            <Rect
              x={o.offset}
              y={-pad * 0.19}
              width={o.width}
              height={pad * 0.38}
              fill={o.kind === 'door' ? '#E9AF73' : '#80B8CE'}
            />
          </G>
        );
      })}
    </Svg>
  );
}

/** Category silhouettes use the actual catalogue fabric or finish. */
export function Piece({ category: c, color }: { category: Category; color: string }) {
  const seating = ['sofa', 'chair', 'diwan'].includes(c);
  const leg = '#583F32';
  return (
    <Svg width={82} height={46} viewBox="0 0 88 50" accessible={false}>
      <Ellipse cx="44" cy="45" rx="37" ry="3" fill="#192F2A" opacity={0.09} />
      <G stroke="#423931" strokeWidth={0.6} fill={color} strokeLinejoin="round">
        {seating ? (
          <G transform={c === 'chair' ? 'translate(16 0) scale(.64 1)' : undefined}>
            <Path stroke={leg} strokeWidth="4" d="M16 36v9m56-9v9" />
            <Rect x="12" y={c === 'diwan' ? 23 : 10} width="64" height={c === 'diwan' ? 14 : 25} rx="6" />
            {c === 'sofa' && <Path d="M44 11v15" />}
            <Rect x="10" y="27" width="68" height="12" rx="3" />
            <Rect x="14" y="27" width="60" height="7" rx="3" fill="#fff" fillOpacity=".18" />
            <Rect x="6" y="22" width="10" height="17" rx="3" />
            <Rect x="72" y="22" width="10" height="17" rx="3" />
          </G>
        ) : c === 'bed' ? (
          <>
            <Rect x="15" y="8" width="58" height="30" rx="4" />
            <Rect x="20" y="16" width="23" height="10" fill="#fff" rx="2" />
            <Rect x="45" y="16" width="23" height="10" fill="#fff" rx="2" />
            <Path d="M15 24H73L81 36H7Z" fill="#C9D8D4" />
            <Rect x="7" y="36" width="74" height="8" rx="2" />
          </>
        ) : c === 'lamp' ? (
          <>
            <Path d="M44 14V43M32 43H56" stroke={color} strokeWidth="4" />
            <Path d="M31 4H57L62 19H26Z" fill="#FFE1A0" />
          </>
        ) : c === 'vanity' ? (
          <>
            <Circle cx="44" cy="14" r="12" fill="#C9D8D4" stroke={color} strokeWidth="3" />
            <Path d="M20 29V44M68 29V44" stroke={color} strokeWidth="4" />
            <Rect x="15" y="26" width="58" height="8" rx="2" />
          </>
        ) : c === 'wardrobe' ? (
          <>
            <Rect x="22" y="3" width="44" height="41" rx="2" />
            <Path d="M44 3v41M40 21v6m8-6v6" stroke="#E7CBA1" strokeWidth="2" />
          </>
        ) : c === 'tv-unit' ? (
          <>
            <Rect x="19" y="5" width="50" height="28" rx="2" fill="#314144" />
            <Rect x="7" y="33" width="74" height="11" rx="1" />
            <Path d="M31 33v11m25-11v11" />
          </>
        ) : c === 'rug' ? (
          <>
            <Path d="M20 14h48l16 28H4Z" />
            <Path d="M23 18h42l11 20H12Z M30 28l14-7 14 7-14 7Z" fill="none" stroke="#FFF1CB" strokeWidth="1.5" />
          </>
        ) : (
          <G transform={c === 'side-table' ? 'translate(22 0) scale(.5 1)' : undefined}>
            {c === 'dining' && <Path d="M13 43V9h17v34M58 43V9h17v34" stroke={leg} strokeWidth="3" />}
            <Path d="M15 26h6l-3 19h-5Zm52 0h6l2 19h-5Z" />
            <Rect x="7" y="20" width="74" height="8" rx="3" />
          </G>
        )}
      </G>
    </Svg>
  );
}
