/** A larger companion to the mobile lounge illustration. */
export function Lounge() {
  return (
    <svg viewBox="0 0 620 435" aria-hidden="true" className="lounge">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#79B5A6" />
          <stop offset="1" stopColor="#D3DDAE" />
        </linearGradient>
        <linearGradient id="upholstery" x2=".1" y2="1">
          <stop stopColor="#F4A473" />
          <stop offset="1" stopColor="#BA5234" />
        </linearGradient>
        <linearGradient id="leg" x2="1" y2=".1">
          <stop stopColor="#7D4029" />
          <stop offset="1" stopColor="#452E26" />
        </linearGradient>
        <clipPath id="arch">
          <path d="M175 302V167a142 142 0 0 1 284 0v135Z" />
        </clipPath>
        <pattern id="rug" x="0" y="0" width="13" height="6" patternUnits="userSpaceOnUse">
          <path d="m0 0 6.5 6L13 0" fill="none" stroke="#C99A6B" strokeWidth=".7" />
        </pattern>
        <pattern id="weave" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M8 0 16 8 8 16 0 8Z" fill="none" stroke="#B77540" strokeWidth="1.6" />
          <circle cx="8" cy="8" r="2" fill="#B77540" />
        </pattern>
      </defs>
      <path d="M164 303V167a153 153 0 0 1 306 0v136Z" fill="#307468" />
      <g clipPath="url(#arch)">
        <path fill="url(#sky)" d="M170 20h300v290H170z" />
        <circle cx="368" cy="101" r="46" fill="#FFDC9F" />
        <path d="M160 148Q211 88 301 144T472 112v198H160" fill="#689989" />
        <path d="M162 128Q230 199 311 156T480 167V305H160" fill="#407F73" />
        <path d="M132 195Q222 125 301 184T488 132v172H122" fill="#26665E" />
        <path d="M186 94q12-9 23-6t21-4q20-14 39 10M340 126q17-12 28-8t23-3q19-9 41 11" fill="#FBEACC" opacity=".68" />
        <path stroke="#235E55" strokeWidth="6" d="M317 22v269M171 163h293" />
      </g>
      <g transform="translate(491 80)">
        <rect width="78" height="95" rx="3" fill="#BF8252" />
        <rect x="4" y="4" width="70" height="87" fill="#FFEDD0" />
        <rect x="11" y="11" width="56" height="73" fill="#EACBA0" />
        <circle cx="28" cy="33" r="13" fill="#DE7750" />
        <path d="M11 68 43 43l24 20v21H11Z" fill="#FAE4B9" />
        <path d="M11 53q27 4 56 23v8H11Z" fill="#559080" />
        <path d="M31 84q25-22 36-24v24Z" fill="#21544B" />
      </g>
      <ellipse cx="315" cy="364" rx="296" ry="35" fill="#0E3E37" />
      <ellipse cx="310" cy="375" rx="238" ry="41" fill="#E1B57D" />
      <ellipse cx="310" cy="373" rx="230" ry="37" fill="#F6D8A7" />
      <ellipse cx="310" cy="373" rx="225" ry="33" fill="url(#rug)" opacity=".6" />
      <ellipse cx="310" cy="370" rx="200" ry="27" stroke="#CC915D" strokeWidth="2" fill="none" />
      <g fill="none" stroke="#EDBC7D" strokeWidth="4">
        <path d="M73 348V126a53 53 0 0 1 106 0v8" />
        <path d="M72 332 49 354h49Z" fill="#EDBC7D" />
      </g>
      <ellipse cx="179" cy="159" rx="39" ry="7" fill="#E9AA62" />
      <circle cx="179" cy="160" r="11" fill="#FFF1BA" />
      <path d="M138 159q5-35 41-35t41 35Z" fill="#FFE6B0" />
      <path d="M139 159q3-30 35-35-18 7-20 35" fill="#F6C275" />
      <g stroke="#84B496" strokeWidth="3" fill="none">
        <path d="M523 304q3-66-34-103m41 94q2-65 28-115m-29 117q8-24 48-51m-54 44-45-27" />
      </g>
      <path
        d="M510 231q-41-12-42-51 47 12 42 51M539 233q-6-49 32-63-4 39-32 63M545 277q19-43 58-37-27 39-58 37M512 264q-40 5-55-30 37-8 55 30"
        fill="#81AC79"
      />
      <path
        d="M533 240q-41-22-27-63 30 25 27 63M548 247q8-43 42-44-8 29-42 44M588 276q-27 31-56 14 18-22 56-14"
        fill="#568A65"
      />
      <path d="M497 284h62l-8 66q-22 12-46 0Z" fill="#DEA06E" />
      <path d="M497 284h18l6 72-16-6Z" fill="#BC7250" />
      <rect x="493" y="278" width="70" height="12" rx="4" fill="#F8C48B" />
      <ellipse cx="303" cy="355" rx="183" ry="13" fill="#723923" opacity=".32" />
      <path fill="url(#leg)" d="M154 325h20l-7 34h-12Zm277 0h20l-3 34h-12Z" />
      <rect x="145" y="197" width="317" height="129" rx="30" fill="#AA472F" />
      {[150, 304].map((x) => (
        <g key={x}>
          <rect x={x} y="195" width="152" height="100" rx="22" fill="url(#upholstery)" />
          <path
            d={"M" + (x + 6) + " 245v-28q0-18 21-18h101q18 0 18 18v28"}
            fill="none"
            stroke="#FFBA8D"
            strokeWidth="1.5"
          />
          <circle cx={x + 76} cy="237" r="4" fill="#BB5838" />
        </g>
      ))}
      <g transform="rotate(-15 205 250)">
        <rect x="173" y="219" width="65" height="66" rx="11" fill="#FFE7BC" />
        <rect x="178" y="224" width="55" height="56" rx="7" fill="url(#weave)" />
      </g>
      <g transform="rotate(11 398 250)">
        <rect x="364" y="213" width="68" height="70" rx="12" fill="#49796C" />
        <path d="M371 232q1-13 16-13h22" fill="none" stroke="#85AA94" strokeWidth="2" />
      </g>
      <rect x="328" y="238" width="61" height="47" rx="10" fill="#F6BF65" transform="rotate(-7 360 260)" />
      <rect x="130" y="282" width="344" height="54" rx="12" fill="#AB4D34" />
      <rect x="134" y="302" width="339" height="24" rx="9" fill="#D66843" />
      {[156, 304].map((x) => (
        <g key={x}>
          <rect x={x} y="272" width="146" height="33" rx="10" fill="#E98255" />
          <rect x={x} y="271" width="146" height="17" rx="8" fill="#FFAB79" />
        </g>
      ))}
      {[121, 444].map((x) => (
        <g key={x}>
          <rect x={x} y="248" width="40" height="86" rx="15" fill="url(#upholstery)" />
          <rect x={x + 2} y="248" width="36" height="14" rx="7" fill="#FFAF81" />
        </g>
      ))}
      <path d="M188 268q-11 5-11 16v41h59v-44q0-9 8-13" fill="#EFCBA5" />
      <path d="M183 276h53m-58 40h58m-58 5h58" stroke="#BB6748" strokeWidth="3" />
      <path d="M181 325v8m7-8v9m7-9v8m7-8v10m7-10v8m7-8v10m7-10v8m7-8v10" stroke="#FFDDB3" strokeWidth="4" />
      <ellipse cx="356" cy="383" rx="111" ry="11" fill="#9B6037" opacity=".25" />
      <path fill="url(#leg)" d="M280 337h16l-12 47h-10Zm129 0h16l6 47h-10Zm-69-3h11v35h-9Z" />
      <path fill="#975034" d="M254 326h198v11a99 15 0 0 1-198 0Z" />
      <ellipse cx="353" cy="326" rx="99" ry="15" fill="#EFA96D" />
      <ellipse cx="353" cy="324" rx="98" ry="13" fill="#F4BB80" />
      <path fill="#285F58" d="M364 315h51v9h-51Z" />
      <path fill="#FFEDBF" d="M362 310h45v8h-45Z" />
      <rect x="359" y="306" width="51" height="5" rx="1" fill="#BA5130" />
      <path d="M316 297q5-26-15-40m17 39q1-31 19-44m-19 38-21-13" fill="none" stroke="#315247" strokeWidth="2" />
      <path
        fill="#739360"
        d="M313 270q-19-4-22-20 18-1 22 20m11 1q-3-20 20-26-1 16-20 26m-13 13q-14 3-25-11 19-1 25 11"
      />
      <path d="M308 282h18v11c24 17 8 34-9 34s-31-18-9-34Z" fill="#FFF0D2" />
      <path d="M308 293q-13 17 3 33-28-8-3-33" fill="#DAB486" />
    </svg>
  );
}
export function ToolArt({ model = false }: { model?: boolean }) {
  return (
    <svg viewBox="0 0 128 116" aria-hidden="true" className="toolArt">
      {model ? (
        <>
          <path
            d="M64 5 118 31v54l-54 26-54-26V31Z M10 31l54 26 54-26M64 57v54"
            fill="none"
            stroke="#C58B5B"
            strokeWidth="1.7"
            strokeDasharray="5 4"
          />
          <ellipse cx="63" cy="88" rx="38" ry="7" fill="#EBC9A5" />
          <path d="M35 70h8l-3 18h-5zm49 0h8l-1 18h-5z" fill="#693A2A" />
          <rect x="31" y="27" width="64" height="48" rx="12" fill="#BD5F39" />
          <rect x="34" y="27" width="58" height="34" rx="12" fill="#EE9767" />
          <rect x="49" y="36" width="27" height="23" rx="4" fill="#FFEBC5" transform="rotate(-8 63 47)" />
          <rect x="30" y="59" width="68" height="19" rx="5" fill="#BF603E" />
          <rect x="34" y="56" width="58" height="13" rx="5" fill="#FBA977" />
          <rect x="25" y="49" width="15" height="29" rx="6" fill="#DF7A50" />
          <rect x="86" y="49" width="15" height="29" rx="6" fill="#DF7A50" />
        </>
      ) : (
        <>
          <rect x="16" y="18" width="96" height="80" rx="5" fill="#AECFC1" />
          <path d="M16 77h96v16q0 5-5 5H21q-5 0-5-5Z" fill="#DEAB7A" />
          <path d="M16 22l17 14v34L16 80M112 22 95 36v34l17 10" fill="#78AB99" />
          <path d="M33 70h62l17 10H16Z" fill="#FBDCA1" />
          <path d="M48 24h32v23H48z" stroke="#FFF2D7" strokeWidth="3" fill="#6DA995" />
          <path d="M48 45l10-10 6 5 8-10 8 15" fill="#D9EBD4" />
          <rect x="38" y="53" width="52" height="23" rx="6" fill="#238172" />
          <rect x="34" y="64" width="60" height="15" rx="4" fill="#145B50" />
          <rect x="42" y="64" width="44" height="7" rx="3" fill="#66AB99" />
          <path
            stroke="#145B50"
            strokeLinecap="round"
            strokeWidth="3.2"
            d="M8 27V11h16m80 0h16v16M8 89v16h16m80 0h16V89"
            fill="none"
          />
          <path d="M7 59h114" stroke="#FFF" strokeWidth="2" strokeDasharray="4 3" />
        </>
      )}
    </svg>
  );
}
