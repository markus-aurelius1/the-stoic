import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs";
import sharp from "sharp";
import { createHash } from "node:crypto";
// Original artwork. Logical composition is 1600 × 900, rendered directly to 5120 × 2880.
const shots = [
  [
    "twilight",
    "Blue Hour Book Club",
    0,
    251,
    "evening purple city desk cat cozy lofi moon stars",
    "cat",
    1280,
    782,
    1.04,
    "stars",
    "midnight",
    "#252452 #665caa #ec9fb1 #ffda9d",
  ],
  [
    "meadow",
    "Cloudberry Hill",
    1,
    170,
    "day green flowers summer sunny dog nature sea clouds playful",
    "pup",
    328,
    766,
    1.08,
    "pollen",
    "garden",
    "#459abe #90dbde #fff2bf #eecc85",
  ],
  [
    "library",
    "Rainy Library",
    0,
    32,
    "evening amber warm rainy books owl window dark academia",
    "owl",
    1245,
    757,
    1,
    "rain",
    "library",
    "#182943 #345878 #83aba5 #f5aa78",
  ],
  [
    "kyoto",
    "Sakura Tea House",
    2,
    343,
    "morning pink spring Kyoto Japan bunny cafe cherry blossom pagoda",
    "bunny",
    345,
    779,
    0.98,
    "petals",
    "kyoto",
    "#826ca6 #efadc3 #ffdebb #fff3d7",
  ],
  [
    "cabin",
    "Ember & Snow",
    1,
    204,
    "morning winter snow mountains fox cabin cozy blue forest",
    "fox",
    1185,
    763,
    1.13,
    "snow",
    "retreat",
    "#537093 #95bacd #ffc6a9 #ffe9c3",
  ],
  [
    "stars",
    "Pocket Galaxy",
    3,
    235,
    "night stars moon blue purple cosmos space fantasy bear",
    "bear",
    400,
    741,
    1.02,
    "stars",
    "midnight",
    "#080c2d #252662 #554788 #b67cb1",
  ],
  [
    "cafe",
    "Lantern Lane",
    2,
    18,
    "night warm Japanese street red rain cafe city cat cozy Kyoto",
    "ginger",
    1250,
    768,
    1,
    "rain",
    "kyoto",
    "#121c37 #294565 #83637d #f08c69",
  ],
  [
    "garden",
    "Fernlight Hollow",
    3,
    159,
    "evening green fireflies mushrooms fantasy forest deer magical",
    "deer",
    365,
    766,
    1.06,
    "flies",
    "garden",
    "#122937 #23545c #4e9174 #f5dc86",
  ],
  [
    "forum",
    "The Olive Terrace",
    2,
    27,
    "day Rome Stoic philosophy columns cream ocean Mediterranean kitten",
    "cat",
    1290,
    783,
    0.91,
    "pollen",
    "athenaeum",
    "#4597bd #92d7dc #ffdfa2 #fff0c3",
  ],
  [
    "journal",
    "Wishkeepers",
    3,
    280,
    "night lanterns water purple lake rabbit mountains stars magical",
    "bunny",
    1190,
    755,
    0.89,
    "lantern",
    "himalaya",
    "#1d1849 #483571 #ba6480 #f7a76f",
  ],
  [
    "desk",
    "Coral Post Office",
    3,
    187,
    "day turquoise underwater coral ocean bubbles axolotl fish fantasy",
    "axolotl",
    365,
    693,
    1.14,
    "bubbles",
    "ocean",
    "#76dfcd #2599a5 #196189 #192a55",
  ],
  [
    "seneca",
    "Maple Pass",
    1,
    19,
    "morning orange autumn red trees panda Himalayan mountain valley forest",
    "panda",
    1225,
    779,
    1.04,
    "maple",
    "himalaya",
    "#527891 #b1cacf #ffe0a0 #f29d62",
  ],
];
let seed, defs, serial;
const rnd = () =>
  (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
const R = (a, b) => a + (b - a) * rnd(),
  pick = (a) => a[Math.floor(rnd() * a.length)],
  rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const rect = (x, y, w, h, c, r = 0, o = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" opacity="${o}"/>`;
const oval = (x, y, w, h, c, o = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" fill="${c}" opacity="${o}"/>`;
const dot = (x, y, r, c, o = 1) => oval(x, y, r, r, c, o);
const path = (d, c, o = 1, s = "none", w = 0) =>
  `<path d="${d}" fill="${c}" opacity="${o}" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line = (d, c, w = 2, o = 1) => path(d, "none", o, c, w);
const at = (x, y, b, s = 1, a = 0, o = 1) =>
  `<g opacity="${o}" transform="translate(${x} ${y}) rotate(${a}) scale(${s})">${b}</g>`;
const group = (k, s) => '<g class="' + k + '">' + s + "</g>";
function grad(colors, rad = false) {
  const id = "g" + serial++,
    tag = rad ? "radialGradient" : "linearGradient";
  defs +=
    "<" +
    tag +
    ' id="' +
    id +
    '" ' +
    (rad ? "" : 'x2="0" y2="1"') +
    ">" +
    colors
      .split(" ")
      .map(
        (c, i, a) =>
          '<stop offset="' +
          i / (a.length - 1) +
          '" stop-color="' +
          c.slice(0, 7) +
          '" stop-opacity="' +
          (c.length > 7 ? parseInt(c.slice(7), 16) / 255 : 1) +
          '"/>',
      )
      .join("") +
    "</" +
    tag +
    ">";
  return "url(#" + id + ")";
}
const glow = (x, y, r, c, o = 1) =>
  dot(x, y, r, grad(c + " " + c + "00", true), o);
const shine = (x, y, s, c = "#fff7cf") =>
  at(x, y, path("M0 -13Q1 -1 8 0Q1 1 0 13Q-1 1 -8 0Q-1 -1 0 -13", c), s);
function starfield(n = 420) {
  return rep(n, () => {
    let x = R(0, 1600),
      y = R(0, 637),
      s = R(0.3, 2);
    return rnd() < 0.04
      ? shine(x, y, s * 0.55)
      : dot(x, y, s, "#fffbec", R(0.25, 0.92));
  });
}
function clouds(n, day) {
  const shade = grad(
    day ? "#fff9df #ffe9cb #e1cbcd" : "#ffccab #edabb7 #957bac",
  );
  return rep(n, () => {
    let x = pick([R(-120, 290), R(1280, 1710)]),
      y = R(110, 520);
    return at(
      x,
      y,
      rep(32, () => {
        let dx = R(-260, 260),
          r = R(15, 86);
        return oval(dx, Math.abs(dx) * 0.42 + R(-16, 22), r * 1.52, r, shade);
      }) + oval(0, 107, 380, 24, shade),
      R(0.6, 1.1),
      0,
      R(0.4, 0.85),
    );
  });
}
function mountains(y, height, colors, snow = false) {
  let x = -200,
    peaks = [];
  while (x < 2000) {
    peaks.push([x, y - R(0.3, 1) * height]);
    x += R(190, 420);
  }
  return peaks
    .map(([x, top]) => {
      let slope = R(0.85, 1.5),
        t = y - top,
        left = x - t * slope,
        right = x + t * 1.45;
      function edge(a, b) {
        return rep(23, (i) => {
          let f = (i + 1) / 23;
          return (
            "L" + (x + (a - x) * f + R(-12, 12)) + " " + (top + (b - top) * f)
          );
        });
      }
      let contour = edge(left, y),
        east = edge(right, y);
      return (
        path(
          "M" + x + " " + top + contour + "V925H" + right + "V" + y + "Z",
          colors[0],
        ) +
        path(
          "M" +
            x +
            " " +
            top +
            east +
            "H" +
            x +
            "L" +
            (x + 23) +
            " " +
            (top + t * 0.7) +
            "l-32 -37 29 -19Z",
          colors[1],
        ) +
        (snow
          ? at(
              x,
              top,
              path(
                "M0 0 " +
                  -t * slope * 0.42 +
                  " " +
                  t * 0.42 +
                  "l54 -24 -16 33 43 -36 -4 25 32 -22 21 26 14 -16 32 26Z",
                colors[2],
                0.94,
              ) +
                path(
                  "M0 0l12 38 -17 8 26 9 -8 26 35 -19 31 21Z",
                  colors[3],
                  0.85,
                ),
            )
          : "")
      );
    })
    .join("");
}
function pine(x, y, h, c, snow = false) {
  let a = rect(-3, -203, 6, 205, c);
  for (let i = 0; i < 10; i++) {
    let w = 58 - i * 5,
      t = -13 - i * 19;
    a += at(
      0,
      t,
      path(
        "M0 -59Q" +
          -w * 0.71 +
          " -6 " +
          -w +
          " 0 l14 -1 -7 7 Q0 1 " +
          w +
          " 5Q" +
          w * 0.43 +
          " -23 0 -59",
        c,
      ) +
        (snow
          ? path(
              "M0 -55Q" +
                -w * 0.67 +
                " -7 " +
                -w +
                " -2l13 -4 -1 4 17 -6 12 6 13 -4 13 4Q8 -29 0 -55",
              "#e3edf9",
              0.8,
            )
          : ""),
    );
  }
  return at(x, y, a, h / 240);
}
function grove(y, h, color, n, snow = false) {
  return rep(n, (i) => {
    let x = i * (1700 / n) - 40;
    return pine(x, y + Math.sin(x / 250) * 58, h * R(0.4, 1.25), color, snow);
  });
}
const water = (y, c, glint) =>
  rect(0, y, 1600, 920 - y, grad(c)) +
  rep(620, () => {
    let k = R(0, 900 - y);
    return rect(
      R(-30, 1600),
      y + k,
      R(3, 55) * (1 + k / 550),
      R(0.6, 3),
      glint,
      2,
      R(0.08, 0.57),
    );
  });
function lights(x, y, w, h, n, c = "#ffe3a1") {
  return rep(n, () => {
    let X = x + R(0, w),
      Y = y + R(0, h);
    return dot(X, Y, R(0.7, 2.8), c) + glow(X, Y, 9, c, 0.5);
  });
}
function city(base, h, color, n, lit) {
  return rep(n, (i) => {
    let x = (1700 * i) / n - 50,
      H =
        R(0.12, h > 190 ? 0.78 : 1) * h + (Math.abs(x - 800) / 800) * h * 0.35,
      w = R(24, 89);
    return at(
      x,
      base - H,
      rect(0, 0, w, H, color) +
        rect(6, -7, w * 0.5, 9, color) +
        line("M14 0V-24", color, 2) +
        rep(Math.floor(H / 14), (j) =>
          rep(Math.floor(w / 12), (k) =>
            rect(6 + k * 12, 6 + j * 14, 6, 7, pick(lit), 1, R(0.16, 0.86)),
          ),
        ),
    );
  });
}
function moon(x, y, r, crescent = false) {
  return (
    glow(x, y, r * 3.5, "#fff1bc", 0.34) +
    (crescent
      ? at(
          x,
          y,
          path("M27 -47A55 55 0 1 0 52 17A47 47 0 0 1 27 -47", "#fff2c9"),
          r / 55,
        )
      : dot(x, y, r, "#ffefd1") +
        rep(16, () =>
          dot(
            x + R(-r * 0.56, r * 0.56),
            y + R(-r * 0.56, r * 0.56),
            r * R(0.03, 0.22),
            "#e6af97",
            0.2,
          ),
        ))
  );
}
const leaf = (x, y, s, a, c) =>
  at(
    x,
    y,
    path("M0 0Q-15 -27 3 -43Q25 -16 0 0", c) +
      line("M0 0L4 -32", "#ffecaf", 1, 0.4),
    s,
    a,
  );
function tree(x, y, colors, s = 1, flip = false) {
  const branch = (depth, size) => {
    let b = line("M0 0 Q20 -50 0 -116", colors[0], depth * 4 + 3);
    if (depth > 0)
      b +=
        at(0, -106, branch(depth - 1), 0.82, R(-49, -12)) +
        at(10, -72, branch(depth - 1), 0.87, R(24, 64));
    else
      b += rep(105, () => {
        let X = R(-145, 145),
          Y = R(-102, 6) + (X * X) / 220;
        return oval(
          X,
          Y,
          R(4, 34),
          R(5, 25),
          pick(colors.slice(1)),
          R(0.62, 1),
        );
      });
    return b;
  };
  return at(x, y, branch(4), flip ? -s + " " + s : s);
}
function garland(y, h) {
  let f = (x) => y + h * Math.sin((Math.PI * x) / 1600);
  return (
    line("M0 " + y + " Q800 " + (y + h * 2.03) + " 1600 " + y, "#352339", 4) +
    rep(20, (i) => {
      let x = i * 82 + 18,
        t = f(x);
      return (
        line("M" + x + " " + t + "v14", "#38223a", 4) +
        glow(x, t + 18, 35, "#ffbd57", 0.76) +
        dot(x, t + 19, 7, "#fff8c3")
      );
    })
  );
}
function books(x, y, n, s = 1) {
  return at(
    x,
    y,
    rep(n, (i) => {
      let c = pick(["#894154", "#254f57", "#af633f", "#70506b", "#545682"]),
        w = R(130, 192);
      return at(
        R(-10, 9),
        -24 * i,
        rect(0, -22, w, 24, c, 6) +
          rect(8, -18, w - 10, 16, "#ffce96", 3) +
          line("M13 -11H" + (w - 3), "#bc8059", 1.5) +
          rect(0, -22, 31, 24, c, 5) +
          rect(8, -22, 3, 24, "#f8c97c"),
      );
    }),
    s,
  );
}
function shelf(x, y, s = 1) {
  return at(
    x,
    y,
    rect(0, -198, 275, 201, "#251a2d") +
      rep(11, (i) => {
        let h = R(88, 174),
          c = pick([
            "#433f58",
            "#874054",
            "#22525a",
            "#824547",
            "#b77241",
            "#693756",
          ]);
        return at(
          24 * i + 6,
          0,
          rect(0, -h, 23, h, c, 3) +
            rect(3, -h + 4, 2, h - 9, "#ffcf9e", 1, 0.25) +
            rect(1, -h + 14, 21, 3, "#fac983", 1, 0.6) +
            rect(1, -16, 21, 3, "#fac983", 1, 0.6) +
            rect(6, -h + 25, 11, 23, "#e6ba84", 1, 0.6),
        );
      }) +
      rect(-4, -3, 282, 18, "#572e37") +
      rect(-4, -4, 282, 5, "#bf7750"),
    s,
  );
}
function mug(x, y, c) {
  return at(
    x,
    y,
    oval(0, -1, 68, 9, "#30172e", 0.5) +
      line("M33 -62C99 -78 89 -12 28 -16", c, 13) +
      rect(-49, -78, 98, 79, c, 21) +
      oval(0, -74, 48, 10, "#fff0d1") +
      oval(0, -73, 42, 7, "#653242") +
      path("M0 -42C-13 -63 -34 -36 0 -22C34 -36 13 -63 0 -42", "#fdf0cf"),
  );
}
function plant(x, y, s) {
  return at(
    x,
    y,
    rep(21, () => {
      let a = R(-65, 65),
        h = R(60, 150);
      return at(
        0,
        -55,
        line("M0 0V-" + h, "#34635a", 3) +
          leaf(
            0,
            -h,
            R(0.8, 1.7),
            R(-23, 23),
            pick(["#518061", "#326362", "#88a768", "#457057"]),
          ),
        1,
        a,
      );
    }) +
      path("M-61 -102H61L43 0H-43Z", "#bd6553") +
      rect(-70, -113, 140, 26, "#f39b73", 6) +
      line("M-48 -63L-24 -42 0 -63 24 -42 48 -63", "#ffcd91", 4),
    s,
  );
}
const table = (y) =>
  rect(0, y, 1600, 920 - y, grad("#c68162 #78424a #48293d")) +
  rep(130, () =>
    rect(
      R(-60, 1600),
      R(y, 902),
      R(40, 500),
      R(0.7, 3),
      "#3a1e36",
      2,
      R(0.04, 0.2),
    ),
  );
function windowFrame(c = "#40253b") {
  return (
    [40, 260, 1370, 1540]
      .map(
        (x) => rect(x, -10, 23, 780, c) + rect(x, 0, 5, 775, "#db8364", 0, 0.6),
      )
      .join("") +
    rect(0, 115, 1600, 20, c) +
    rect(0, 663, 1600, 26, c)
  );
}
function lamp(x, y) {
  return at(
    x,
    y,
    oval(0, 0, 100, 13, "#382436") +
      oval(0, -5, 82, 12, "#ec995e") +
      rect(-9, -282, 18, 281, "#673442") +
      rect(-7, -268, 6, 260, "#ffbb62") +
      glow(0, -222, 265, "#ffad4d", 0.61) +
      path("M-72 -347H72L125 -196H-125Z", grad("#d57643 #ffbf60 #ffdc83")) +
      oval(0, -195, 125, 17, "#ffe9aa") +
      oval(0, -199, 59, 21, "#fff7da") +
      line("M64 -199V-111", "#673442", 2) +
      dot(64, -106, 6, "#ffb664"),
  );
}

// Characters share a rig with independently animated ears, eyes, paws and tail.
function friend(species) {
  const [fur, shade, cream, scarf] = {
    cat: ["#393451", "#211e36", "#fff1ce", "#e29659"],
    ginger: ["#f6b872", "#c46338", "#fff0cc", "#5eb3a4"],
    pup: ["#ffcc7d", "#ac623f", "#ffeccb", "#cf574f"],
    fox: ["#ee9044", "#b14432", "#fff3de", "#377474"],
    owl: ["#aa7159", "#643943", "#ffe1a2", "#b54446"],
    bear: ["#fff3da", "#c39798", "#ffe1b8", "#9079ce"],
    bunny: ["#fff1da", "#d79691", "#fff8ec", "#e18795"],
    deer: ["#df9c63", "#9c5140", "#ffe1bd", "#59885e"],
    axolotl: ["#ffbfd0", "#e96691", "#ffdecb", "#b14d72"],
    panda: ["#d86a43", "#6c3340", "#ffe3b9", "#d49140"],
  }[species];
  let f = grad(fur + " " + fur + " " + shade),
    dark = "#311f31",
    pink = "#ff9399";
  const pair = (fn) => [-1, 1].map((k) => at(0, 0, fn(k), k + " 1")).join("");
  const ink = (d) => line(d, species === "cat" ? cream : dark, 3);
  let ears = pair((k) => {
    if (species === "bunny")
      return at(
        49,
        -121,
        rect(-21, -106, 43, 115, fur, 21) +
          rect(-13, -94, 25, 93, "#f8b6ad", 14),
        1,
        13,
      );
    if (species === "bear" || species === "panda")
      return dot(61, -156, 30, cream) + dot(62, -155, 22, shade);
    if (species === "pup")
      return at(74, -116, oval(0, 0, 29, 55, shade), 1, -18);
    if (species === "axolotl")
      return at(
        75,
        -112,
        rep(3, (i) =>
          at(
            0,
            0,
            path("M0 0Q17 -17 44 -9L41 -4Q60 -3 58 2C40 15 18 18 0 0", shade) +
              line("M3 0L45 0", pink, 4),
            1,
            i * 47 - 51,
          ),
        ),
      );
    if (species === "deer")
      return (
        line(
          "M40 -151 Q78 -181 61 -207M64 -174Q86 -184 85 -199",
          "#8c4540",
          10,
        ) +
        path("M55 -150Q71 -180 112 -162Q101 -121 62 -137", fur) +
        oval(85, -151, 14, 7, pink)
      );
    return (
      path("M22 -162Q74 -215 80 -194 Q84 -180 82 -112Z", fur, 1, shade, 2) +
      path("M40 -162L71 -187L73 -139Z", pink)
    );
  });
  let face = path(
    "M-86 -103C-86 -158 -51 -177 0 -177S86 -158 86 -103Q91 -46 0 -47Q-91 -46 -86 -103",
    f,
    1,
    shade,
    2,
  );
  if (["fox", "panda", "pup", "deer", "ginger"].includes(species))
    face += pair(() => path("M0 -89Q43 -76 85 -113Q95 -48 0 -48Z", cream));
  if (species === "owl") face += pair(() => oval(32, -109, 40, 44, cream));
  if (species === "deer" || species === "panda")
    face += pair(() => oval(25, -149, 12, 6, cream));
  if (species === "pup" || species === "panda")
    face += pair(() =>
      oval(36, -107, 23, 27, species === "pup" ? cream : shade),
    );
  if (species === "ginger" || species === "cat")
    face += pair(
      () =>
        line("M16 -168L14 -148M34 -162L29 -151", shade, 7) +
        ink("M65 -90L102 -96M67 -83L98 -77"),
    );
  face += pair(() => oval(57, -89, 13, 7, pink, 0.75));
  face += group(
    "blink",
    pair(() => {
      const r = species === "owl" ? 20 : 10;
      return (
        dot(
          35,
          -108,
          r + 2,
          species === "cat" || species === "owl" ? "#ffc65b" : dark,
        ) +
        dot(35, -108, r, dark) +
        dot(32, -112, r * 0.34, "#fff") +
        dot(39, -104, 1.9, "#ffdaae")
      );
    }),
  );
  face +=
    species === "owl"
      ? path("M-10 -95L0 -80L10 -95Q0 -102 -10 -95", "#ed8631")
      : species === "axolotl"
        ? ink("M-9 -98Q0 -90 9 -98")
        : oval(0, -96, 6, 4, species === "cat" ? "#fca299" : dark) +
          ink("M-12 -87Q-6 -82 0 -91Q6 -82 12 -87");
  const tail =
    species === "bunny"
      ? dot(68, -26, 26, cream)
      : ["bear", "owl", "deer", "axolotl"].includes(species)
        ? ""
        : group(
            "tail",
            line("M42 -23 Q127 4 107 -56 Q99 -81 122 -82", shade, 29) +
              line(
                "M110 -68Q111 -81 122 -82",
                species === "cat" ? fur : cream,
                28,
              ),
          );
  const prop =
    species === "bear"
      ? glow(0, -24, 55, "#ffc252", 0.8) +
        path(
          "M0 -60L12 -37L39 -34L19 -15L23 10L0 -2L-23 10L-19 -15L-39 -34L-12 -37Z",
          "#ffda66",
          1,
          "#fff7b4",
          3,
        ) +
        shine(4, -27, 0.77)
      : species === "fox" || species === "ginger"
        ? at(0, 1, mug(0, 0, scarf), 0.69)
        : species === "axolotl"
          ? rect(-44, -44, 88, 50, "#fff6d7", 6) +
            line("M-41 -41L0 -12L41 -41", "#e2a08e", 3) +
            dot(0, -18, 9, "#e45673") +
            shine(0, -18, 0.43)
          : species === "pup" || species === "deer"
            ? rep(3, (i) =>
                at(
                  (i - 1) * 24,
                  i === 1 ? -45 : -31,
                  line("M0 0V42", "#41795c", 5) +
                    leaf(0, 30, 0.52, 52, "#8dad55") +
                    rep(6, (k) =>
                      at(
                        0,
                        0,
                        oval(0, -10, 8, 12, i === 1 ? "#fff4a4" : "#ffd4ce"),
                        1,
                        60 * k,
                      ),
                    ) +
                    dot(0, 0, 8, "#ff9a46"),
                  0.84,
                  (i - 1) * 26,
                ),
              )
            : path(
                "M0 -34L-44 -45L-41 -11L0 0L41 -11L44 -45Z",
                "#fce3a7",
                1,
                "#5c3543",
                2,
              ) +
              path("M0 -28L-45 -39L-42 -8L0 3L42 -8L45 -39Z", scarf) +
              line("M0 -27V1", "#fff1ce", 2) +
              shine(21, -19, 0.56);
  return (
    tail +
    oval(0, -50, 72, 57, f) +
    oval(0, -37, 45, 40, cream) +
    pair(() => oval(44, -9, 27, 15, fur) + oval(43, -7, 15, 7, pink, 0.61)) +
    group(
      "breath",
      path("M-60 -69Q-4 -41 56 -70L54 -46Q0 -19 -61 -48Z", scarf) +
        path("M-52 -57L-67 -22L-42 -16L-29 -52Z", scarf) +
        line("M-61 -31L-42 -26", "#ffdec2", 4) +
        group("ears", ears) +
        face +
        prop +
        pair(() => oval(43, -26, 15, 12, fur)),
    )
  );
}
const animations = `<style>
@media(prefers-reduced-motion:no-preference){
.breath{animation:breathe 4.7s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 100%}
.blink{animation:blink 6.7s infinite;transform-box:fill-box;transform-origin:center}
.tail{animation:sway 3.9s ease-in-out infinite;transform-box:fill-box;transform-origin:0% 100%}
.ears{animation:wiggle 8s ease-in-out infinite;transform-box:fill-box;transform-origin:50% 80%}
@keyframes blink{0%,34%,37%,87%,90%,100%{transform:scaleY(1)}35%,36%,88%,89%{transform:scaleY(.08)}}
@keyframes breathe{50%{transform:scale(.994,1.026) translateY(-1px)}}
@keyframes sway{50%{transform:rotate(13deg)}}
@keyframes wiggle{0%,38%,46%,100%{transform:rotate(0)}41%{transform:rotate(4deg)}44%{transform:rotate(-2deg)}}
}</style>`;
function cottage(x, y, s) {
  return at(
    x,
    y,
    rect(-90, -113, 180, 113, "#713844") +
      rect(38, -173, 24, 70, "#744153") +
      path("M-111 -102L0 -194 113 -102Z", "#4a3344") +
      line("M-111 -102L0 -194 113 -102", "#fff0db", 15) +
      dot(0, -139, 15, "#ffcc66") +
      rep(3, (i) =>
        at(
          i * 57 - 57,
          -58,
          rect(-16, -22, 32, 44, "#ffcc65", 4) +
            line("M0 -21V21M-16 0H16", "#85434d", 3) +
            glow(0, 0, 58, "#ffc966", 0.6),
        ),
      ),
    s,
  );
}
function petalBed(colors, n, top = 695) {
  return rep(n, () => {
    let x = R(-10, 1610),
      y = R(top, 927),
      s = ((y - top + 20) / 200) * R(0.22, 0.89);
    return at(
      x,
      y,
      line("M0 0Q1 15 -8 49", "#528752", 3) +
        leaf(-2, 25, 0.57, 48, "#a0b959") +
        at(
          0,
          0,
          rep(6, (k) => at(0, 0, oval(0, -9, 6, 9, colors[0]), 1, 60 * k)) +
            dot(0, 0, 6, colors[1]),
          1,
          R(0, 70),
        ) +
        "",
      s,
      R(-30, 30),
    );
  });
}
function pagoda(x, y, s) {
  return at(
    x,
    y,
    line("M0 -357V-486", "#502f47", 6) +
      rep(6, (i) => dot(0, -451 + i * 9, 9, "#965343")) +
      rep(5, (i) =>
        at(
          0,
          -i * 82,
          rect(-65, -90, 130, 100, "#a43f42") +
            rep(6, (j) => rect(-56 + j * 20, -61, 10, 33, "#ffc281")) +
            path(
              "M-164 -90Q-83 -80 0 -141Q83 -80 164 -90L108 -64H-108Z",
              "#34344b",
            ) +
            line("M-164 -90Q-83 -80 0 -141Q83 -80 164 -90", "#ffbb94", 4) +
            rect(-101, -62, 202, 6, "#612239"),
          1 - i * 0.093 + " 1",
        ),
      ),
    s,
  );
}
function lantern(x, y, s) {
  return at(
    x,
    y,
    glow(0, 0, 98, "#ff9863", 0.76) +
      rect(-21, -48, 42, 97, "#421d34", 6) +
      rect(-36, -41, 72, 82, grad("#ff7841 #ffda76 #ff8943"), 29) +
      rep(6, (i) =>
        line("M-34 " + (-26 + i * 10) + "q34 -4 68 0", "#dc5047", 1.2, 0.59),
      ) +
      line("M0 48v28", "#ffe37a", 3),
    s,
  );
}
function coral(x, y, c, s) {
  const limb = (n) =>
    line("M0 0Q-15 -39 0 -75", c, n * 3 + 3) +
    (n
      ? at(0, -74, limb(n - 1), 0.8, R(-30, 20)) +
        at(-6, -34, limb(n - 1), 0.74, pick([-54, 52]))
      : "");
  return at(x, y, limb(4), s, R(-21, 21));
}
function scene(id, sky, x, y, size) {
  let a = rect(0, 0, 1600, 900, grad(sky));
  const lit = ["#ffd891", "#ffd89b", "#938dd9", "#fb9396", "#fff5ca"];
  const sakura = ["#5e3145", "#e68099", "#f5a0ad", "#ffb4ba", "#ffddc6"];
  const autumn = ["#542638", "#bc4834", "#dc6739", "#f89643", "#ffc95e"];
  const forest = ["#162b34", "#194340", "#1a524e", "#2e6955", "#509365"];
  const near = grad("#344865 #201d38");
  if (id === "twilight") {
    a +=
      starfield() +
      moon(1154, 236, 68, true) +
      clouds(4, false) +
      mountains(640, 129, ["#776496", "#58558b"]) +
      water(590, "#bc86a6 #413775", "#fedeae") +
      city(673, 183, "#50467b", 43, lit) +
      city(735, 112, "#29294d", 34, lit) +
      lights(0, 582, 1600, 112, 140) +
      windowFrame() +
      garland(6, 79) +
      table(719) +
      lamp(183, 765) +
      plant(1505, 759, 0.95) +
      books(310, 778, 4) +
      books(85, 854, 2, 1.23) +
      mug(1040, 788, "#488182");
  }
  if (id === "meadow") {
    a +=
      clouds(7, true) +
      mountains(580, 161, ["#74adad", "#599dae"]) +
      water(542, "#65bebd #166585", "#ffedba") +
      rep(7, () =>
        at(
          R(460, 1440),
          R(563, 629),
          path("M0 -44L-24 -4H0ZM5 -31V-4H21Z M-27 0H25L17 8H-21Z", "#fff8e4"),
          R(0.3, 0.88),
        ),
      ) +
      path(
        "M0 539Q393 735 949 642T1600 572V910H0Z",
        grad("#aed072 #62944c #385850"),
      ) +
      cottage(1316, 622, 0.67) +
      pine(1486, 616, 247, "#366b56") +
      pine(1190, 639, 132, "#4f7d55") +
      petalBed(["#fff4d9", "#ed9b2b"], 750, 666) +
      tree(-78, 425, forest, 0.95);
  }
  if (id === "library") {
    a +=
      city(728, 305, "#354660", 44, lit) +
      lights(215, 490, 1140, 112, 118) +
      windowFrame() +
      line("M320 689V356C320 -57 1280 -57 1280 356V689", "#3b2031", 37) +
      path(
        "M0 0H1600V751H1280V356C1280 -57 320 -57 320 356V751H0Z",
        "#532a33",
      ) +
      rep(
        4,
        (i) => shelf(10, 152 + i * 198, 1.1) + shelf(1292, 152 + i * 198, 1.1),
      ) +
      garland(-50, 132) +
      table(685) +
      lamp(293, 730) +
      books(27, 791, 5) +
      books(1155, 831, 3, 1.1) +
      books(1418, 738, 6) +
      mug(449, 759, "#567570") +
      plant(110, 843, 0.8);
  }
  if (id === "kyoto") {
    a +=
      moon(424, 215, 90) +
      mountains(590, 234, ["#b4869e", "#96718d", "#fff6d7", "#e3bac4"], true) +
      city(610, 101, "#82536b", 36, lit) +
      pagoda(1265, 613, 0.88) +
      water(603, "#a6748d #856b89", "#ffd6ad") +
      tree(25, 752, sakura, 1.81) +
      tree(1648, 757, sakura, 1.94, true) +
      table(731) +
      mug(528, 784, "#628877") +
      plant(1458, 762, 1.06) +
      rep(76, () =>
        at(
          R(0, 1600),
          R(748, 886),
          oval(0, 0, 10, 5, "#ffc8ce", 0.72),
          R(0.45, 1),
          R(0, 180),
        ),
      );
  }
  if (id === "cabin") {
    a +=
      moon(398, 213, 79) +
      mountains(633, 469, ["#cad9e6", "#8a9dbd", "#ffead8", "#bacbdd"], true) +
      grove(638, 185, "#6382a1", 84) +
      grove(732, 232, "#314b67", 38, true) +
      path("M0 613Q580 733 1600 627V909H0Z", grad("#f9edee #8faecf")) +
      cottage(344, 672, 1.27) +
      pine(76, 781, 660, "#2e4055", true) +
      pine(1493, 749, 490, "#323c55", true) +
      pine(1582, 793, 394, "#213452", true) +
      lights(249, 529, 209, 127, 17) +
      rep(15, (i) =>
        oval(
          544 + i * 37,
          701 + 7 * i + Math.sin(i * 3) * 9,
          12,
          5,
          "#849dc2",
          0.62,
        ),
      );
  }
  if (id === "stars") {
    a +=
      starfield(1450) +
      glow(371, 462, 380, "#ee84db", 0.3) +
      moon(366, 517, 258) +
      at(
        1347,
        246,
        dot(0, 0, 87, grad("#fba987 #ab6492 #4c427f")) +
          line(
            "M-171 0C-150 56 150 56 171 0M-171 0Q-171 -17 -78 -26M171 0Q171 -17 78 -26",
            "#ffd6a3",
            10,
          ),
        1,
        -26,
      ) +
      rep(5, () => moon(R(650, 1500), R(65, 665), R(6, 17))) +
      rep(3, (i) =>
        rep(26, (j) =>
          oval(
            j * 68,
            786 + i * 73 + R(-30, 63),
            R(65, 167),
            R(58, 136),
            ["#9b84bd", "#7566a1", "#433a73"][i],
          ),
        ),
      ) +
      starfield(130);
  }
  if (id === "cafe") {
    a +=
      city(612, 355, "#3a3957", 59, lit) +
      city(707, 227, "#25233f", 42, lit) +
      water(633, "#634369 #333052", "#ffc068") +
      lights(0, 491, 1600, 151, 240) +
      windowFrame() +
      rep(7, (i) => {
        let x = [45, 196, 336, 1258, 1401, 1515, 1110][i],
          y = R(88, 267);
        return (
          line("M" + x + " 0V" + y, "#2d1f2d", 4) + lantern(x, y, R(0.68, 1.43))
        );
      }) +
      table(705) +
      plant(148, 757, 1.53) +
      mug(998, 767, "#c76948") +
      books(1342, 818, 3, 1.4) +
      plant(1492, 705, 0.88);
  }
  if (id === "garden") {
    a +=
      glow(826, 469, 538, "#fff7a2", 0.46) +
      rep(40, () => {
        let x = R(0, 1600),
          w = R(9, 73);
        return path(
          "M" + x + " 0l-40 711h" + w + "L" + (x + w) + " 0",
          "#163434",
          0.18,
        );
      }) +
      tree(1442, 693, forest, 1.61, true) +
      tree(69, 705, forest, 1.77) +
      path("M0 621Q604 788 1600 587V945H0Z", grad("#408450 #132f39")) +
      rep(39, () => {
        let x = pick([R(0, 215), R(1140, 1630)]);
        return at(
          x,
          R(652, 896),
          glow(0, -95, 157, "#ffe781", 0.33) +
            path("M-17 0Q-33 -74 -9 -104H13L18 0Z", "#f4cea0") +
            path(
              "M-80 -74C-71 -157 53 -177 80 -74Q0 -42 -80 -74",
              grad("#ffab5c #db5e43"),
            ) +
            oval(-31, -99, 13, 9, "#fff3ba") +
            dot(15, -116, 10, "#ffebbf") +
            oval(34, -84, 9, 5, "#fff4cc"),
          R(0.25, 1.44),
        );
      }) +
      lights(0, 0, 1600, 763, 146, "#fffab1") +
      petalBed(["#f8dc84", "#fff2bc"], 176, 802);
  }
  if (id === "forum") {
    a +=
      clouds(4, true) +
      mountains(568, 144, ["#88bcb9", "#619ca3"]) +
      water(523, "#76ced0 #2c9caa", "#fff6c5") +
      path("M140 645Q313 542 563 579Q743 567 848 638Z", "#659a80") +
      at(
        459,
        602,
        rect(-8, -12, 202, 26, "#f2bb83") +
          rep(8, (i) => rect(i * 24, -97, 18, 100, "#fff1c8")) +
          path("M-15 -102L93 -153L203 -102Z", "#fff0c6"),
      ) +
      rect(0, 699, 1600, 205, grad("#ffedc6 #e5b083")) +
      rep(4, (i) =>
        at(
          [32, 231, 1373, 1581][i],
          731,
          rect(-61, -768, 122, 770, "#f4d0a8") +
            rep(6, (j) =>
              rect(-58 + 20 * j, -729, 12, 688, "#ca9375", 6, 0.6),
            ) +
            rect(-86, -64, 172, 67, "#ffdfb7", 8) +
            rect(-95, -30, 190, 32, "#ecc099", 5),
        ),
      ) +
      tree(-95, 369, forest, 1.02) +
      plant(241, 778, 1.31) +
      books(984, 761, 3, 1.1);
  }
  if (id === "journal") {
    a +=
      starfield() +
      moon(340, 234, 89, true) +
      mountains(637, 298, ["#563763", "#392b55"]) +
      grove(659, 100, "#32234c", 91) +
      water(631, "#bb6581 #493565 #231d3e", "#ffbd84") +
      rep(49, () => {
        let x = R(-20, 1630),
          y = R(0, 612);
        return lantern(x, y, R(0.045, 0.28));
      }) +
      lantern(176, 388, 1.07) +
      lantern(1314, 118, 0.76) +
      path("M970 716H1420Q1383 808 1213 806Q998 799 970 716", near) +
      line("M972 718H1417", "#f7aa70", 7) +
      pine(0, 900, 678, "#131730") +
      pine(1582, 904, 524, "#17152b");
  }
  if (id === "desk") {
    a +=
      rep(31, () =>
        at(
          R(0, 1810),
          -40,
          path(
            "M0 0L-441 803L-361 803L64 0Z",
            grad("#dfffff #ffffff00"),
            0.125,
          ),
        ),
      ) +
      rep(46, () =>
        at(
          R(0, 1600),
          R(0, 710),
          oval(0, 0, 29, 14, "#214566") + path("M21 0L42 -13V13Z", "#214566"),
          R(0.21, 0.91),
          -11,
          0.33,
        ),
      ) +
      rep(3, (i) =>
        at(
          i === 1 ? 322 : 1225 + i * 123,
          194 + i * 117,
          path(
            "M-68 0Q-52 -109 21 -61Q53 -48 66 0Q49 -10 33 1Q10 -7 -4 0Q-21 -7 -38 0Q-53 -7 -68 0",
            grad("#ffccd5 #dca1d7"),
            0.87,
          ) +
            rep(7, (j) =>
              line(
                "M" + (-45 + j * 14) + " 0q-22 36 0 71t-7 66",
                "#ffcfda",
                3,
                0.6,
              ),
            ) +
            glow(0, -21, 103, "#fae4ed", 0.4),
          R(0.39, 1),
        ),
      ) +
      rep(110, () => dot(R(0, 1600), R(0, 900), R(0.5, 4), "#d4ffff", 0.46)) +
      rep(24, () =>
        coral(
          pick([R(0, 247), R(1112, 1610)]),
          R(681, 963),
          pick(["#ce6585", "#ffb078", "#317483", "#bb5689"]),
          R(0.4, 1.37),
        ),
      ) +
      rep(32, (i) =>
        oval(
          i * 55,
          R(844, 940),
          R(53, 202),
          R(61, 118),
          pick(["#112b50", "#194264", "#163760"]),
        ),
      );
  }
  if (id === "seneca") {
    a +=
      moon(1039, 191, 92) +
      mountains(590, 451, ["#b76a5b", "#735167", "#fff3c6", "#ffc893"], true) +
      grove(682, 168, "#704151", 57) +
      water(640, "#fcb977 #693757", "#fff2ba") +
      tree(66, 810, autumn, 2.06) +
      tree(1558, 817, autumn, 2.12, true) +
      rep(31, (i) =>
        oval(
          i * 56,
          760 + Math.sin(i / 3) * 55,
          R(51, 91),
          R(46, 94),
          pick(["#844543", "#63354a", "#4d2d43"]),
        ),
      ) +
      rect(0, 767, 1600, 156, "#43253c") +
      rep(370, () =>
        leaf(R(0, 1600), R(795, 957), R(0.3, 1.7), R(-64, 64), pick(autumn)),
      );
  }
  return (
    a +
    oval(x, y + 3, 107 * size, 14 * size, "#221833", id === "desk" ? 0 : 0.28)
  );
}

const wrap = (w, h, view, content) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="' +
  w +
  '" height="' +
  h +
  '" viewBox="' +
  view +
  '"><defs>' +
  defs +
  "</defs>" +
  content +
  "</svg>";
const dir = "public/walls/";
fs.mkdirSync(dir, { recursive: true });
const catalog = {
  groups: ["Study rooms", "Fresh air", "Faraway places", "Dream worlds"],
  items: [],
};
sharp.concurrency(3);
for (const [
  i,
  [id, name, group, hue, tags, species, x, y, size, effect, sound, sky],
] of shots.entries()) {
  seed = 31242 + i * 2590;
  serial = 0;
  defs = "";
  let art = scene(id, sky, x, y, size);
  let back = wrap(5120, 2880, "0 0 1600 900", art);
  defs = "";
  let actor = friend(species);
  let prefix = dir + id;
  for (const motion of [true, false])
    fs.writeFileSync(
      prefix + (motion ? "-live" : "-still") + ".svg",
      wrap(640, 560, "-160 -260 320 280", (motion ? animations : "") + actor),
    );
  let thumb = wrap(800, 450, "0 0 1600 900", at(x, y, actor, size));
  const rendered = new Resvg(back, {
    font: { loadSystemFonts: false },
  }).render();
  const full = sharp(rendered.pixels, {
    raw: { width: 5120, height: 2880, channels: 4 },
  });
  let data = await full
    .clone()
    .webp({ quality: 96, smartSubsample: true, effort: 4 })
    .toBuffer();
  fs.writeFileSync(prefix + ".webp", data);
  const hash = createHash("sha256").update(data).digest("hex");
  let medium = await sharp(data)
    .resize(2880)
    .webp({ quality: 95 })
    .toFile(prefix + "-m.webp");
  await sharp(data)
    .resize(800)
    .composite([{ input: Buffer.from(thumb) }])
    .webp({ quality: 94 })
    .toFile(prefix + "-t.webp");
  catalog.items.push({
    id,
    name,
    group,
    hue,
    tags: [...new Set((tags + " " + species).split(" "))].join(" "),
    x,
    y,
    size,
    effect,
    sound,
    creator: "The Stoic",
    source: "walls/illustrate.mjs",
    license: "Original artwork",
    w: 5120,
    h: 2880,
    bytes: data.length,
    medium: medium.size,
    hash,
    starter: i < 4,
  });
  console.log(id, data.length);
}
fs.writeFileSync("src/wallpapers.json", JSON.stringify(catalog, null, 2));
