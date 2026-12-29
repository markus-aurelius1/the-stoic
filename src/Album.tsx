import { useId } from "react";

// A small series of landscape prints. All edges remain sharp at display DPI.
const inks = [
  ["#1b3348", "#90b0ba", "#f4cd95", "#304954", "#142738"],
  ["#3e6e79", "#a2d2bc", "#ffebba", "#487773", "#143c42"],
  ["#1b1f44", "#836e9a", "#e4dbeb", "#423c68", "#181d39"],
  ["#813948", "#f6a06e", "#ffe19a", "#943e44", "#391e33"],
  ["#5d636f", "#edc9ab", "#fff0da", "#986959", "#483744"],
];
export function Album({ index }: { index: number }) {
  const uid = useId(),
    [zenith, sky, sun, ridge, ink] = inks[index % 5];
  const x = [226, 82, 164, 202, 96][index % 5],
    y = [54, 72, 43, 90, 62][index % 5];
  const coast = index % 2 === 1;
  return (
    <svg
      className="album"
      viewBox="0 0 320 172"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={uid} x2="0" y2="1">
          <stop stopColor={zenith} />
          <stop offset=".76" stopColor={sky} />
        </linearGradient>
      </defs>
      <path fill={"url(#" + uid + ")"} d="M0 0H320V172H0z" />
      <circle cx={x} cy={y} r={index === 2 ? 17 : 32} fill={sun} />
      {Array.from({ length: 24 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 79 + index * 17) % 320}
          cy={(i * i * 17 + 13) % 86}
          r={i % 4 ? 0.5 : 1}
          fill={sun}
          opacity={index === 2 ? 0.9 : 0.38}
        />
      ))}
      <g
        transform={index % 3 === 1 ? "translate(320 0) scale(-1 1)" : undefined}
      >
        <path
          fill={ridge}
          opacity=".52"
          d="M0 73 34 82 76 66 88 71 103 67 153 97 214 85 243 88 279 63 320 53V172H0Z"
        />
        <path
          fill={ridge}
          d={
            coast
              ? "M0 96Q30 71 63 88T136 111L0 137ZM320 65 260 98 210 109 320 133Z"
              : "M0 96 37 80 55 87 87 77 121 95 176 111 264 94 320 68V172H0Z"
          }
        />
        {index === 2 && (
          <g fill={ink}>
            <path d="M0 36L50 57 63 74 108 82 122 102 148 114H0ZM320 25L271 66 249 70 227 98 199 111H320Z" />
            <path fill={sun} d="M162 46l1 39h-2z" opacity=".34" />
          </g>
        )}
        <path fill={sky} opacity=".8" d="M0 110H320V172H0Z" />
        {Array.from({ length: 20 }, (_, i) => (
          <path
            key={i}
            stroke={i % 3 ? sun : ridge}
            opacity=".48"
            strokeWidth={i % 4 === 0 ? 1.4 : 0.65}
            d={
              "M" +
              ((index % 3 === 1 ? 320 - x : x) -
                10 +
                Math.sin(i * 45) * i * 1.6) +
              " " +
              (113 + i * 2.8) +
              "h" +
              (12 + i * 1.4)
            }
          />
        ))}
        <path
          fill={ink}
          d={
            coast
              ? "M0 109Q33 110 68 125L150 139 68 141 0 162ZM320 103 255 122 225 124 320 126Z"
              : "M0 92 22 100 70 114 161 137 42 143 0 150ZM320 89 261 116 208 124 320 128Z"
          }
        />
        {index !== 2 &&
          Array.from({ length: 38 }, (_, i) => {
            const h = 9 + ((i * i * 3) % 23) + (38 - i) * 0.51;
            return (
              <path
                key={i}
                fill={ink}
                transform={
                  "translate(" +
                  i * 2.6 +
                  " " +
                  (110 + i * 0.64) +
                  ") scale(" +
                  h / 30 +
                  ")"
                }
                d="M0 -30 -4 -17 -2 -18 -6 -9 -3 -10 -8 0H8L3 -10 6 -9 2 -18 4 -17Z"
              />
            );
          })}
        <path fill={ink} d="M0 152Q52 137 96 155T205 156L320 115V172H0Z" />
      </g>
    </svg>
  );
}
