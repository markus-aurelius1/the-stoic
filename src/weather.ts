import { renderHidden } from "./renderVisibility.ts";
// A single image pass and instanced, analytic sprites. Coordinates and masks
// are in the source photograph's space, including when cropped on a phone.
import { program } from "./snow.ts";
import { random } from "./seed.ts";
import { seasons, type Landscape } from "./seasons.ts";
import type { Atmosphere } from "./model.ts";

const common = `
precision highp float;
precision highp int;
uniform vec2 view, crop;
uniform float time, strength;
uniform int season, room;
vec2 source(vec2 p){return .5+(p-.5)*crop;}
float box(vec2 p,vec4 b,float f){
 vec2 d=min(p-b.xy,b.zw-p);
 return smoothstep(0.,f,min(d.x,d.y));
}
float pane(vec2 p){
 if(room==1) return box(p,vec4(.184,.132,.958,.762),.009)*(1.-box(p,vec4(.818,.51,.95,.8),.03));
 if(room==2) return box(p,vec4(.08,.15,.99,.9),.085);
 if(room==3) return box(p,vec4(.18,.04,.85,.68),.1);
 if(room==4) return box(p,vec4(.081,.035,.924,.794-.067*p.x),.028)*(1.-box(p,vec4(.82,.55,.96,.8),.025));
 if(room==5) return max(box(p,vec4(.025,-.02,.185,.61),.02),box(p,vec4(.244,.15,.31,.62),.012));
 return 1.;
}
`;
const screen = `#version 300 es
layout(location=0) in vec2 vertex;
out vec2 uv;
void main(){uv=vec2(vertex.x,-vertex.y)*.5+.5;gl_Position=vec4(vertex,0.,1.);}`;
const atmosphere =
  `#version 300 es
` +
  common +
  `
in vec2 uv;
uniform sampler2D photo, field;
uniform vec4 water, trees;
uniform vec2 sun;
uniform float exposure, flash;
uniform vec4 light;
out vec4 color;
void main(){
 vec2 p=source(uv), q=p;
 float t=time, mask=pane(p);
 // Seamless multi-scale wind field. The green channel carries fine turbulence.
 vec2 wind=texture(field,p*vec2(.81,.55)-vec2(t*.009,t*.002)).rg-.5;
 vec2 cloud=texture(field,p*vec2(.32,.57)-vec2(.006*t,0.)).rg;
 // A second, slower layer sits behind the gusts. Keep interiors clear.
 float shelf=1.-smoothstep(.025,.28,abs(p.y-.52+.08*cloud.g+.034*wind.r));
 float mist=(.61*cloud.r+.29*cloud.g+.24*shelf*cloud.r)*mask;
 float breeze=box(p,trees,.095)*strength;
 q+=wind*vec2(.0028,.0016)*breeze*(.68+.32*sin(t*.84+p.y*7.));
 float surface=box(p,water,.026), glint=0.;
 if(surface>0.){
   float z=p.y-water.y;
   vec2 coord=vec2(p.x*1.85,log(1.+z*8.)*3.4);
   vec2 waves=texture(field,coord+vec2(.019*t,.036*t)).rg-.5;
   waves+=texture(field,coord*1.74-vec2(.034*t,.019*t)).gr*.65-.325;
   q+=waves*vec2(.001,.006)*surface*strength*(.19+z*2.);
   float trail=1.-smoothstep(.015,.22+z*.36,abs(p.x-sun.x+waves.x*.08));
   glint=smoothstep(.32,.66,waves.y)*surface*(.105+trail*.29)*strength;
 }
 vec3 c=texture(photo,q).rgb;
 vec3 warmth=vec3(1.,.84,.61);
 float beam=max(0.,1.-length((p-sun)*vec2(1.4,1.)));
 float shafts=texture(field,vec2((p.x-sun.x)/(.95+p.y-sun.y)*1.6+t*.008,.4)).g;
 if(season==0){
   c=mix(c,vec3(.74,.83,.96),mist*strength*.15);
   float rim=max(abs(p.x-.5)*2.,abs(p.y-.5)*2.);
   if(room==1)rim=max(abs(p.x-.571)*2.57,abs(p.y-.448)*3.12);
   c+=vec3(.65,.81,1.)*smoothstep(.77,1.,rim+wind.g*.19)*mask*.16*strength;
 }else if(season==3){
   c=mix(c,vec3(.5,.61,.69),mist*(.14+.15*(1.-p.y))*strength);
   c+=flash*vec3(.65,.79,1.)*mask*(1.-p.y);
 }else{
   if(season==1)warmth=vec3(1.,.86,.82);
   if(season==4)warmth=vec3(1.,.58,.24);
   c*=1.+(wind.x*.075+wind.y*.042)*breeze;
   float rays=smoothstep(.36,.89,shafts+wind.r*.19)*beam*beam;
   c+=warmth*(mist*.047+beam*beam*.052+rays*.13*mask)*strength;
   // Sun filtered through the canopy, with longer amber shadows in autumn.
   float dapple=smoothstep(.28,.75,cloud.g+wind.y*.43);
   c*=1.+(dapple-.5)*breeze*(season==4?.105:.065);
 }
 c+=glint*warmth;
 if(room==1 || room==4 || room==5){
   float pool=max(0.,1.-length((p-sun)*vec2(3.9,4.)));
   c+=vec3(1.,.56,.19)*pool*pool*(.045+.008*sin(t*1.15)+.006*sin(t*2.34))*strength;
 }
 vec3 base=c;
 c+=light.x*(base*vec3(.03,-.01,-.06)+vec3(.075,.066,.055)*(1.-p.y));
 c+=light.y*(base*vec3(.09,.06,.01)+.019);
 c+=light.z*(base*vec3(.04,-.19,-.31)+vec3(.21,.088,.032)*beam);
 c+=light.w*(base*vec3(-.66,-.55,-.36)+vec3(.008,.016,.048));
 color=vec4(c*exposure,1.);
}`;

const vertex =
  `#version 300 es
` +
  common +
  `
layout(location=0) in vec2 corner;
layout(location=1) in vec4 a;
layout(location=2) in vec4 b;
uniform int pass;
uniform vec4 water;
out vec2 uv, point;
out vec4 style;
void main(){
 float depth=a.z*a.z, phase=a.w*6.283, t=time;
 float spin=t*(.5+b.x)+phase, angle=0., opacity=.25+.64*depth;
 float wind=sin(t*.207+a.z*2.)*31.+sin(t*.091)*43.;
 float eddy=sin(t*.39+phase+a.x*6.)*sin(t*.117+a.y*8.);
 wind+=eddy*(7.+depth*14.);
 float fall=0., slide=0., cycle=0.;
 vec2 size=vec2(1.);
 if(pass==1){
   // Glass beads cling, grow, then slip. Far more beads stay put than run.
   cycle=fract(t*(.021+.019*b.w)+a.w);
   fall=smoothstep(.61,1.,cycle)*b.x*b.x*190.;
   slide=sin(fall*.064+b.z)*2.1;
   size=vec2(1.,1.19+cycle*.36)*(.95+depth*4.7)*(.5+cycle);
   opacity=.74*smoothstep(0.,.15,cycle)*(1.-smoothstep(.89,1.,cycle));
 }else if(pass==2){
   cycle=fract(t*(.63+.57*b.x)+a.w);
   size=vec2(1.,.24)*(.4+cycle)*(4.+depth*21.);
   opacity=(1.-cycle)*.45;
 }else if(season==0){
   size=vec2(.84+depth*2.3+pow(a.z,36.)*7.);
   fall=t*(12.+depth*48.)+eddy*(5.+depth*9.);
   slide=t*5.+wind+sin(spin*.63)*(6.+b.z*12.);
   opacity=(.26+.63*b.y)*(1.-.8*pow(a.z,36.));
 }else if(season==3){
   size=vec2(.47+depth*.75,4.+depth*19.);
   fall=t*(470.+depth*715.);
   slide=t*45.+wind;
   angle=-.052-.022*sin(t*.21)+.012*eddy;
   opacity=.105+.26*depth;
 }else if(season==2 || (room==5 && b.w>.29)){
   size=vec2(.78+depth*2.6);
   slide=t*5.+wind*.46+sin(spin*.53)*13.;
   fall=-t*(2.+depth*10.)+cos(spin*.61)*11.;
   opacity=(.27+.23*sin(spin))*(.4+.6*depth);
 }else{
   bool leaf=season==4;
   float phase2=t*(.83+b.x*.47)+phase;
   fall=t*(leaf?23.+depth*49.:13.+depth*27.)+sin(phase2*1.43)*9.;
   slide=t*(leaf?24.:14.)+wind+sin(phase2)*(16.+depth*36.)+sin(spin*.59)*17.;
   angle=sin(phase2)*1.45+spin*(b.y-.5)*1.6+.36*eddy;
   opacity*=.68+.32*abs(cos(spin*.91));
   size=vec2(.23+.71*abs(cos(spin*.91)),1.)*(leaf?3.6+depth*12.:2.4+depth*6.8);
 }
 vec2 bounds=view+100.;
 vec2 pos=mod(a.xy*bounds+vec2(slide*(.45+.64*a.z),fall),bounds)-50.;
 point=source(pos/view);
 if(pass==2) opacity*=box(point,water,.02);
 else if(room!=5 || b.w<=.29) opacity*=pane(point);
 if(room==5 && b.w<=.29)size*=.55;
 if(room==4 && pass==0)opacity*=.54;
 uv=corner;
 style=vec4(opacity,b.y,depth,room==5 && b.w>.29?1.:0.);
 float s=sin(angle),c=cos(angle);
 vec2 xy=(pos+mat2(c,s,-s,c)*(corner*size))/view*2.-1.;
 gl_Position=vec4(xy.x,-xy.y,0.,1.);
}`;
const fragment = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv, point;
in vec4 style;
uniform int season, pass;
uniform sampler2D photo;
uniform float exposure;
out vec4 color;
void main(){
 vec2 u=uv;
 float r=length(u),a=style.x;
 vec3 c=vec3(.95,.97,1.);
 if(pass==1){
   if(r>1.)discard;
   vec3 lens=texture(photo,point-u*(.009+.01*r)).rgb*exposure;
   lens+=vec3(.12,.2,.29)*smoothstep(.56,1.,r)*max(0.,u.y);
   float reflection=exp(-45.*dot(u+vec2(.26,.46),u+vec2(.26,.46)));
   c=lens*.69+vec3(.66,.81,.95)*(reflection+.55*smoothstep(.58,.94,r)*max(u.y,0.));
   a*=1.-smoothstep(.82,1.,r);
 }else if(pass==2){
   a*=1.-smoothstep(.02,.18,abs(r-.76));
 }else if(season==0){
   a*=mix(1.-smoothstep(.38,1.,r),exp(-r*r*4.),smoothstep(.6,1.,style.z));
 }else if(season==3){
   a*=(1.-smoothstep(.03,1.,abs(u.x)))*(1.-u.y*u.y)*(.84+.16*u.y);
 }else if(season==2 || style.w>.5){
   a*=exp(-r*r*3.9);
   c=mix(vec3(1.,.77,.36),vec3(1.,.98,.83),style.y);
   a*=.8+.2*smoothstep(.08,.5,r);
 }else{
   float x=abs(u.x+.13*sin(u.y*3.));
   float edge;
   if(season==1){
     edge=length(vec2(x*(1.36+.4*u.y),u.y+.23*exp(-x*9.)));
     c=mix(vec3(1.,.64,.72),vec3(1.,.975,.94),clamp(style.y*.71-u.y*.36,0.,1.));
   }else{
     float blade=sin(clamp((u.y+.96)*1.84,0.,3.14159))*(.74+.12*sin(17.*u.y+style.y));
     edge=1.+x-max(blade,.048*step(.55,u.y));
     c=mix(vec3(.65,.17,.045),vec3(1.,.72,.17),style.y);
     c*=.78+.19*step(0.,u.x)+.21*exp(-x*23.)+.08*sin(u.y*20.+x*8.);
   }
   // The near plane goes slightly out of focus. The far plane stays crisp.
   float soft=smoothstep(.76,1.,style.z);
   a*=(1.-smoothstep(.84-soft*.26,1.02+soft*.15,edge))*(1.-soft*.32);
   c*=1.+.1*u.x-.055*u.y;
 }
 color=vec4(c,a);
}`;

type Settings = {
  grade: number[];
  air: Atmosphere;
  intensity: number;
  still: boolean;
};
function setup(
  gl: WebGL2RenderingContext,
  image: HTMLImageElement,
  scene: Landscape,
) {
  const sky = program(gl, screen, atmosphere),
    weather = program(gl, vertex, fragment);
  const rng = random(3214),
    max = 5400;
  function buffer(values: Float32Array) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
  }
  buffer(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]));
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  buffer(Float32Array.from({ length: max * 8 }, rng));
  for (const n of [1, 2]) {
    gl.enableVertexAttribArray(n);
    gl.vertexAttribPointer(n, 4, gl.FLOAT, false, 32, (n - 1) * 16);
    gl.vertexAttribDivisor(n, 1);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  // Periodic value noise sampled through hardware bilinear filtering.
  const noise = new Uint8Array(256 * 256 * 2);
  for (const [ch, dim] of [14, 59].entries()) {
    const values = Float32Array.from({ length: dim * dim }, rng);
    const at = (x: number, y: number) => values[(x % dim) + (y % dim) * dim];
    const smooth = (a: number) => a * a * (3 - 2 * a);
    for (let n = 0; n < 65536; n++) {
      const x = ((n % 256) * dim) / 256,
        y = ((n >> 8) * dim) / 256,
        i = Math.floor(x),
        j = Math.floor(y),
        u = smooth(x - i),
        v = smooth(y - j);
      noise[2 * n + ch] =
        255 *
        ((1 - v) * (at(i, j) * (1 - u) + at(i + 1, j) * u) +
          v * (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u));
    }
  }
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RG8,
    256,
    256,
    0,
    gl.RG,
    gl.UNSIGNED_BYTE,
    noise,
  );
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  if (gl.getError() !== gl.NO_ERROR) throw Error("Texture unavailable");
  const index = seasons.indexOf(scene.season);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  for (const p of [sky, weather]) {
    p.use();
    gl.uniform1i(p.at("season"), index);
    gl.uniform1i(p.at("room"), scene.room ?? 0);
    gl.uniform4fv(p.at("water"), scene.water ?? [2, 2, 2, 2]);
  }
  sky.use();
  gl.uniform1i(sky.at("field"), 1);
  gl.uniform4fv(sky.at("trees"), scene.trees ?? [2, 2, 2, 2]);
  gl.uniform2fv(sky.at("sun"), scene.sun);
  let count = 0,
    area = 0;
  return {
    resize(
      w: number,
      h: number,
      ratio: number,
      { air, intensity, grade }: Settings,
    ) {
      const W = Math.round(w * ratio),
        H = Math.round(h * ratio);
      if (gl.canvas.width !== W || gl.canvas.height !== H) {
        gl.canvas.width = W;
        gl.canvas.height = H;
      }
      gl.viewport(0, 0, W, H);
      const aspect = w / h / (image.naturalWidth / image.naturalHeight);
      for (const p of [sky, weather]) {
        p.use();
        gl.uniform2f(p.at("view"), w, h);
        gl.uniform2f(
          p.at("crop"),
          Math.min(1, aspect),
          Math.min(1, 1 / aspect),
        );
        gl.uniform1f(p.at("strength"), intensity);
        gl.uniform1f(p.at("exposure"), air.brightness / 100);
      }
      sky.use();
      gl.uniform4fv(sky.at("light"), grade);
      area = Math.max(0.35, (w * h) / 1e6) * intensity;
      count = Math.min(
        max,
        Math.ceil(
          [365, 56, 74, 740, 32][index] *
            area *
            (scene.kind === "Minimal" ? 0.56 : 1),
        ),
      );
    },
    draw(t: number, flash: number) {
      gl.disable(gl.BLEND);
      sky.use();
      gl.uniform1f(sky.at("time"), t);
      gl.uniform1f(sky.at("flash"), flash);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.enable(gl.BLEND);
      weather.use();
      gl.uniform1f(weather.at("time"), t);
      gl.uniform1i(weather.at("pass"), 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
      if (index === 3 && (scene.room === 4 || scene.water)) {
        gl.uniform1i(weather.at("pass"), scene.room === 4 ? 1 : 2);
        gl.drawArraysInstanced(
          gl.TRIANGLE_STRIP,
          0,
          4,
          Math.min(max, Math.round(area * (scene.room === 4 ? 310 : 125))),
        );
      }
    },
  };
}

export function createWeather(
  canvas: HTMLCanvasElement,
  image: HTMLImageElement,
  scene: Landscape,
  initial: Settings,
  fallback: (visible: boolean) => void,
) {
  const gl = canvas.getContext("webgl2", {
    alpha: false,
    antialias: false,
    powerPreference: "low-power",
  });
  if (!gl) return;
  let settings = initial,
    renderer: ReturnType<typeof setup> | undefined,
    frame = 0,
    last = 0,
    time = 11,
    slow = 0,
    samples = 0,
    budget = 8400000,
    dirty = true,
    dpr = 0;
  let nextStorm = 42;
  function paint() {
    if (!renderer || renderHidden()) return;
    const { air, still } = settings;
    const economy = air.quality === "Battery saver";
    if (dirty || dpr !== devicePixelRatio) {
      dpr = devicePixelRatio;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      // Limit physical pixels, not CSS size. Moving to a smaller monitor
      // restores native sharpness automatically, even after an expensive scene.
      const limit =
        still || air.quality === "High" ? 8400000 : economy ? 1900000 : budget;
      const ratio = Math.min(2, dpr, Math.sqrt(limit / (w * h)));
      renderer.resize(w, h, ratio, settings);
      dirty = false;
    }
    if (time > nextStorm + 2) nextStorm = time + 34 + Math.random() * 51;
    const flash =
      air.lightning && !still
        ? 0.145 * Math.exp(-7 * (time - nextStorm) ** 2)
        : 0;
    renderer.draw(time, flash);
  }
  function loop(now: number) {
    if (!renderer || renderHidden()) return;
    frame = requestAnimationFrame(loop);
    const gap = now - last;
    const adaptive = settings.air.quality === "Adaptive";
    const economyFrame = settings.air.quality === "Battery saver";
    if (gap < (settings.air.quality === "High" ? 0 : economyFrame ? 31 : 12))
      return;
    last = now;
    time += (Math.min(100, gap) * settings.air.speed) / 100000;
    // Average over a real interval. Alternating 16/33 ms frames used to
    // cancel out the slow counter, leaving overloaded 4K views at full cost.
    if (adaptive && gap > 0 && gap < 210) {
      slow += gap;
      samples++;
      if (slow >= 850 && samples >= 10) {
        const mean = slow / samples;
        const pixels = canvas.width * canvas.height;
        if (mean > 22 && pixels > 2100000 && budget > 2100000) {
          budget = Math.max(
            2100000,
            Math.round(pixels * Math.max(0.56, 18 / mean)),
          );
          dirty = true;
        }
        samples = slow = 0;
      }
    }
    paint();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function run() {
    stop();
    dirty = true;
    if (!renderer || renderHidden()) return;
    paint();
    if (!settings.still) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }
  function lost(event: Event) {
    event.preventDefault();
    stop();
    renderer = undefined;
    fallback(true);
  }
  function start() {
    try {
      renderer = setup(gl!, image, scene);
      run();
      fallback(false);
    } catch (e) {
      console.warn("Showing still scenery", e);
      renderer = undefined;
      fallback(true);
    }
  }
  const watch = new ResizeObserver(() => {
    samples = slow = 0;
    dirty = true;
    if (!frame) paint();
  });
  watch.observe(canvas);
  document.addEventListener("visibilitychange", run);
  document.addEventListener("stoic-visibility", run);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", start);
  start();
  return {
    update(next: Settings) {
      if (settings.air.quality !== next.air.quality) {
        budget = 8400000;
        samples = slow = 0;
      }
      settings = next;
      run();
    },
    destroy() {
      stop();
      watch.disconnect();
      document.removeEventListener("visibilitychange", run);
      document.removeEventListener("stoic-visibility", run);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", start);
      renderer = undefined;
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
