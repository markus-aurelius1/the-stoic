import { renderHidden } from "./renderVisibility.ts";
// All backdrops in one WebGL2 renderer. Every particle's place is a function of
// time and a fixed seed, worked out on the graphics card, so there is no
// per-flake JavaScript, nothing drifts apart, and frame N always looks the same.
import { random } from "./seed.ts";

// count is per million CSS pixels. Speeds are CSS pixels a second.
type Particle = {
  name: string;
  count: number;
  near: number;
  size: [number, number];
  fall: [number, number];
  wind: number;
  gust: number;
  sway: number;
  bank: number;
  stretch?: number;
  lamp?: number;
  dim?: number;
  twinkle?: number;
  settle?: boolean;
};
export const scenes = {
  snowfall: {
    name: "Snowfall",
    count: 420,
    near: 11,
    size: [0.75, 3.1],
    fall: [16, 60],
    wind: 5,
    gust: 16,
    sway: 9,
    bank: 1,
    settle: true,
  },
  first: {
    name: "First snow",
    count: 58,
    near: 9,
    size: [1.1, 3.8],
    fall: [11, 30],
    wind: 2,
    gust: 8,
    sway: 16,
    bank: 0.35,
    settle: true,
  },
  wind: {
    name: "North wind",
    count: 640,
    near: 12,
    size: [0.65, 2.3],
    fall: [52, 150],
    wind: 190,
    gust: 60,
    sway: 5,
    stretch: 3.4,
    bank: 1.25,
    settle: true,
  },
  lamp: {
    name: "Lamplight",
    count: 900,
    near: 10,
    size: [0.75, 2.9],
    fall: [14, 46],
    wind: 4,
    gust: 12,
    sway: 9,
    lamp: 1,
    bank: 0.7,
    settle: true,
  },
  rain: {
    name: "Night rain",
    count: 210,
    near: 0,
    size: [0.5, 0.95],
    fall: [620, 1150],
    wind: 46,
    gust: 10,
    sway: 0,
    stretch: 30,
    dim: 0.42,
    bank: 0,
  },
  stars: {
    name: "Stars",
    count: 230,
    near: 0,
    size: [0.45, 1.35],
    fall: [0, 0],
    wind: 0.9,
    gust: 0,
    sway: 0,
    twinkle: 1,
    bank: 0,
  },
  plain: { name: "Plain", count: 0, bank: 0 },
} satisfies Record<string, Particle | { name: string; count: 0; bank: number }>;
export type Scene = keyof typeof scenes;
export function isScene(id: string): id is Scene {
  return Object.hasOwn(scenes, id);
}
export type Look = {
  scene: Scene;
  horizon?: number;
  flake: string;
  shade: string;
  snow?: string;
  air?: string;
  light: string;
  glow: number;
  amount?: number;
  progress?: number;
  still: boolean;
  speed?: number;
  quality?: "Adaptive" | "Battery saver" | "High";
  thumb?: boolean;
};

const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 a;   // x, y, depth, phase
layout(location=2) in vec4 b;   // sway rate, brightness, near flag, spare
uniform vec2 view; uniform float time, dpr;
uniform vec4 move;              // wind, gust, sway, stretch
uniform vec4 span;              // size min/max, fall min/max
uniform vec3 extra;             // lamp, twinkle, dim
out vec2 uv; out float alpha; out float soft; out float along;
void main(){
  float near=b.z, z=a.z*a.z*a.z;
  float size=mix(span.x,span.y,z), fall=mix(span.z,span.w,mix(a.z,z,.5));
  if(near>.5){ size=mix(7.,21.,a.z*a.z); fall=span.w*mix(1.15,1.7,a.z); }
  float drift=mix(.35,1.,a.z)*(near>.5?1.5:1.);
  float gust=move.y*(sin(time*.13+a.z)/.13*.35+sin(time*.047)/.047*.5)*.35;
  float pad=60.+size*move.w;
  vec2 box=view+2.*pad;
  float swayed=move.z*drift*(sin(time*(.25+b.x*.5)+a.w*6.283)+.4*sin(time*(.7+b.x)+a.w*17.));
  vec2 p=mod(vec2(a.x*box.x+(move.x*time+gust)*drift+swayed,a.y*box.y+fall*time),box)-pad;
  // Shelter the reading axis and let wider, closer flakes move through it.
  float axis=smoothstep(.12,.46,abs(p.x/view.x-.5));
  float quiet=mix(.46,1.,axis);
  vec2 dir=normalize(vec2(move.x*drift,fall+.001));
  vec2 half_=vec2(size,size*max(1.,move.w*mix(.7,1.2,b.y)))+1./dpr;
  vec2 o=corner*half_;
  vec2 q=move.w>1.?p+vec2(o.x*dir.y+o.y*dir.x,o.y*dir.y-o.x*dir.x):p+o;
  uv=corner; along=corner.y;
  soft=near>.5?1.:mix(.32,.65,b.y);
  alpha=near>.5?mix(.06,.15,b.y):mix(.16,1.,mix(b.y*b.y,z,.5));
  alpha*=quiet*mix(1.,extra.z,step(.001,extra.z));
  if(extra.y>.5) alpha*=mix(.35,1.,a.z*a.z)*(.78+.22*sin(time*(.35+b.x*.9)+a.w*6.283));
  if(extra.x>.5){
    vec2 l=(p-vec2(view.x*.5,-view.y*.16))/view.y;
    float cone=exp(-pow(l.x/(.2+l.y*.42),2.)*1.7);
    alpha*=.035+1.25*cone*exp(-l.y*.85);
  }
  vec2 c=q/view*2.-1.;
  gl_Position=vec4(c.x,-c.y,0,1);
}`;
const fragment = `#version 300 es
precision highp float;
in vec2 uv; in float alpha; in float soft; in float along;
uniform vec3 flake; uniform vec4 move;
out vec4 color;
void main(){
  float d=length(uv), k;
  if(move.w>1.) k=(1.-smoothstep(.1,1.,abs(uv.x)))*(1.-smoothstep(0.,1.,abs(along)));
  else if(soft>=1.) k=exp(-d*d*2.6)*(1.-smoothstep(.7,1.,d));
  else k=1.-smoothstep(1.-soft,1.,d);
  float v=k*min(alpha,1.);
  color=vec4(flake*v,v);
}`;
const cover = `#version 300 es
layout(location=0) in vec2 corner; void main(){gl_Position=vec4(corner,0,1);}`;
// The glow of the lamp and the settled snow. Dithered, because eight-bit
// black-to-grey ramps band badly on OLED panels.
const ground = `#version 300 es
precision highp float;
uniform vec2 view; uniform float dpr, bank, lamp, glow; uniform vec3 snow, shade, air; uniform vec4 light,horizon;
out vec4 color;
float h1(float n){return fract(sin(n)*43758.5453);}
float h2(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h1(i),h1(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+1.),f.x),f.y);}
float ridge(float x,float s){return n1(x*1.15+s)*.66+n1(x*2.7+s*2.)*.27+n1(x*7.+s*3.)*.07;}
// Height of the drifted surface: broad swells, then lumps, then crust.
float drift(vec2 p){
  p+=vec2(9.,5.)*n2(p*.021);
  return n2(p*vec2(.008,.017))*1.9+n2(p*vec2(.027,.04)+7.)*.5+n2(p*vec2(.085,.11)+19.)*.13+n2(p*.27+31.)*.045;
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,view.y*dpr-gl_FragCoord.y)/dpr;
  float dither=(h2(gl_FragCoord.xy)-.5)/255.;
  vec4 c=horizon*smoothstep(.667,1.,p.y/view.y);
  if(lamp>.5){
    vec2 l=(p-vec2(view.x*.5,-view.y*.16))/view.y;
    float cone=exp(-pow(l.x/(.2+l.y*.42),2.)*1.7)*exp(-l.y*1.25)*glow;
    c+=vec4(light.rgb*cone,cone*light.a);
  }
  if(bank>.5){
    float up=view.y-p.y, x=p.x/900.;
    if(up<bank*1.7) for(int i=0;i<3;i++){
      float back=float(2-i)*.5;
      float top=bank*(mix(.2,.62,back)+mix(.92,.86,back)*ridge(x*mix(1.5,1.05,back)+back*7.4,7.+back*22.));
      float depth=top-up;
      float body=smoothstep(-.8,.8,depth);
      if(depth<-30.) continue;
      // The slope is seen at a shallow angle, so it squeezes toward the crest.
      float away=pow(max(depth,0.)/bank,.72)*bank*2.1;
      vec2 q=vec2(p.x+back*430.,away+back*90.), step1=vec2(2.2,-1.5);
      float slope=(drift(q+step1)-drift(q-step1))*3.1;
      float crest=exp(-max(depth,0.)/3.2), under=exp(-max(depth,0.)/(bank*.55));
      float grain=h2(floor(p*dpr/1.25)+back*9.);
      float shine=step(.9975,grain)*(.35+.5*under);
      float lit=.6+clamp(slope,-.7,.7)*.5*mix(1.,.6,back)+.3*crest+.16*under+(grain-.5)*.05;
      lit*=.84+.16*n1(x*1.9+31.+back*5.);
      if(lamp>.5) lit*=.3+1.*exp(-pow((p.x/view.x-.5)*2.6,2.));
      lit=clamp(lit,0.,1.);
      // Shadow keeps the colour of the sky. Far drifts sit back in the haze.
      vec3 tone=lit<.5?mix(shade*.8,shade,lit*2.):mix(shade,snow,lit*2.-1.);
      tone=mix(mix(tone,snow,shine*step(.35,lit)),air,back*.62);
      // The nearer drift throws a soft shadow on the one behind it.
      if(i>0) c.rgb*=mix(1.,.86,exp(-max(-depth,0.)/9.)*(1.-body));
      c=mix(c,vec4(tone,1.),body);
    }
  }
  color=vec4(c.rgb+dither*c.a,c.a);
}`;

export const program = (gl: WebGL2RenderingContext, v: string, f: string) => {
  const p = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, v],
    [gl.FRAGMENT_SHADER, f],
  ] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, source);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      throw Error(gl.getShaderInfoLog(s) ?? undefined);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS))
    throw Error(gl.getProgramInfoLog(p) ?? undefined);
  const seen: Record<string, WebGLUniformLocation | null> = {};
  return {
    use: () => gl.useProgram(p),
    at: (n: string) => (seen[n] ??= gl.getUniformLocation(p, n)),
  };
};
const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [
    number,
    number,
    number,
  ];

/**
 * draw(options) sets the look; options: scene id, flake/shade/light colours as
 * #rrggbb, amount 0 to 1 (Light, Medium, Heavy), progress 0 to 1 (how deep the
 * bank is), still (one composed frame, no loop), thumb (a denser miniature). Returns undefined when WebGL2 is missing,
 * and the page simply shows its plain ground colour.
 */
export function createSnow(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext("webgl2", {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  const MAX = 2600,
    data = new Float32Array(MAX * 8),
    next = random(20260);
  for (let i = 0; i < data.length; i++) data[i] = next();
  let flakes: ReturnType<typeof program>,
    floor: ReturnType<typeof program>,
    clock: WebGLUniformLocation | null,
    quad: WebGLVertexArrayObject,
    look: Look,
    frame = 0,
    ratio = 1,
    quality = 1,
    slow = 0,
    last = 0,
    time = 40,
    dead = false,
    marked = -1;
  const setup = () => {
    flakes = program(gl, vertex, fragment);
    floor = program(gl, cover, ground);
    clock = flakes.at("time");
    quad = gl.createVertexArray();
    gl.bindVertexArray(quad);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
    marked = -1;
    for (const i of [1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 1) * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  };
  let density = 1,
    dirty = true,
    particles = 0,
    hasFloor = false,
    width = 0,
    height = 0;
  // Only time changes between frames. The other uniforms survive program switches.
  const render = () => {
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (particles) {
      flakes.use();
      gl.uniform1f(clock, time);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, particles);
    }
    if (hasFloor) {
      floor.use();
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  };
  const paint = () => {
    if (!look || dead) return;
    const s: Particle | typeof scenes.plain =
        scenes[look.scene] || scenes.plain,
      // The gallery mounts inside a dialog before showModal runs.
      w = canvas.clientWidth || (look.thumb ? 130 : 0),
      h = canvas.clientHeight || (look.thumb ? 81 : 0);
    if (!w || !h) return;
    density = devicePixelRatio;
    dirty = false;
    width = w;
    height = h;
    particles = 0;
    hasFloor = false;
    ratio = look.thumb
      ? 3
      : Math.min(devicePixelRatio || 1, 2) * (quality < 0.6 ? 0.75 : 1);
    const W = Math.round(w * ratio),
      H = Math.round(h * ratio);
    if (canvas.width !== W || canvas.height !== H) {
      canvas.width = W;
      canvas.height = H;
    }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0);
    gl.bindVertexArray(quad);
    const bank = s.bank
      ? s.bank *
        (look.thumb ? h * 0.2 : h * 0.085 + h * 0.055 * (look.progress ?? 0))
      : 0;
    const flake = rgb(look.flake),
      amount = look.thumb ? 11 : 0.45 + 0.9 * (look.amount ?? 0.6);
    if ("near" in s && s.count) {
      const area = (w * h) / 1e6,
        n = Math.min(MAX, Math.round(s.count * area * amount * quality));
      const near = look.thumb
        ? 0
        : Math.min(n, Math.round((s.near * area + (s.near ? 3 : 0)) * amount));
      // The particles never change, only how many are large and near.
      if (near !== marked) {
        for (let i = 0; i < MAX; i++) data[i * 8 + 6] = i < near ? 1 : 0;
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
        marked = near;
      }
      flakes.use();
      gl.uniform2f(flakes.at("view"), w, h);
      gl.uniform1f(flakes.at("dpr"), ratio);
      gl.uniform4f(flakes.at("move"), s.wind, s.gust, s.sway, s.stretch || 0);
      gl.uniform4f(flakes.at("span"), ...s.size, ...s.fall);
      gl.uniform3f(
        flakes.at("extra"),
        s.lamp || 0,
        s.twinkle || 0,
        look.thumb ? 0 : s.dim || 0,
      );
      gl.uniform3f(flakes.at("flake"), ...flake);
      particles = n;
    }
    const hour = look.horizon ?? 0;
    const tint =
      hour >= 4 && hour < 6
        ? [0.28, 0.54, 0.84]
        : hour >= 6 && hour < 8
          ? [1, 0.79, 0.38]
          : hour >= 17 && hour < 20
            ? [1, 0.38, 0.12]
            : null;
    if ("near" in s && (bank || s.lamp || tint)) {
      floor.use();
      gl.uniform2f(floor.at("view"), w, h);
      gl.uniform1f(floor.at("dpr"), ratio);
      gl.uniform1f(floor.at("bank"), bank);
      const opacity = tint ? 0.055 : 0;
      gl.uniform4f(
        floor.at("horizon"),
        ...((tint || [0, 0, 0]).map((x) => x * opacity) as [
          number,
          number,
          number,
        ]),
        opacity,
      );
      gl.uniform1f(floor.at("lamp"), s.lamp || 0);
      gl.uniform1f(floor.at("glow"), look.glow ?? 0.16);
      gl.uniform3f(floor.at("snow"), ...rgb(look.snow || look.flake));
      gl.uniform3f(floor.at("shade"), ...rgb(look.shade));
      gl.uniform3f(floor.at("air"), ...rgb(look.air || "#0f0f0f"));
      gl.uniform4f(floor.at("light"), ...rgb(look.light || look.flake), 0);
      hasFloor = true;
    }
    render();
  };
  const loop = (now: number) => {
    frame = requestAnimationFrame(loop);
    const gap = now - last;
    if (
      gap <
      (look.quality === "High" ? 0 : look.quality === "Battery saver" ? 31 : 12)
    )
      return;
    last = now;
    if (gap < 250) {
      time += (gap / 1000) * (look.speed ?? 1);
      // Two seconds of slow frames thins the snow, once or twice, for good.
      slow = gap > 24 ? slow + gap : Math.max(0, slow - gap * 2);
      if (look.quality === "Adaptive" && slow > 2000 && quality > 0.4) {
        dirty = true;
        quality -= 0.25;
        slow = 0;
      }
    }
    if (dirty || density !== devicePixelRatio) paint();
    else render();
  };
  const run = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    if (dead || !look || renderHidden()) return;
    dirty = true;
    paint();
    if (!look.still && !renderHidden() && look.scene !== "plain") {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  };
  const watch = new ResizeObserver(() => {
    if (
      look &&
      !dead &&
      !renderHidden() &&
      (width !== canvas.clientWidth || height !== canvas.clientHeight)
    ) {
      dirty = true;
      if (!frame) paint();
    }
  });
  const lost = (e: Event) => {
    e.preventDefault();
    cancelAnimationFrame(frame);
    frame = 0;
    dead = true;
  };
  const back = () => {
    try {
      setup();
      dead = false;
      run();
    } catch {
      dead = true;
    }
  };
  try {
    setup();
  } catch {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return;
  }
  watch.observe(canvas);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", back);
  document.addEventListener("visibilitychange", run);
  document.addEventListener("stoic-visibility", run);
  return {
    draw(options: Look) {
      if (look?.quality !== options.quality)
        quality = options.quality === "Battery saver" ? 0.5 : 1;
      const restart =
        !look ||
        options.scene !== look.scene ||
        !!options.still !== !!look.still;
      dirty = true;
      look = options;
      if (restart || !frame) run();
    },
    destroy() {
      dead = true;
      cancelAnimationFrame(frame);
      watch.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", back);
      document.removeEventListener("visibilitychange", run);
      document.removeEventListener("stoic-visibility", run);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
