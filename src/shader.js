// One full-screen pass at 640x360 render pixels (S = 2 per game pixel). Everything visible is computed here per pixel, per frame.
// p = continuous game-pixel position (smooth light, sky, sea), PF = the game pixel it falls in, Q = render pixel for texture reads.
export const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1., 0., 1.); }`;

export const FRAG = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D uAlb, uEmi, uChr, uNrm;
uniform int uView;
uniform float uM;   // visible margin past the 320-px frame on each side (game px); the textures hold MX = 48  // 0 final, 1 light only (flat grey albedo), 2 normals
uniform float uT;
uniform vec4 uLv;   // lamp cone, wall lamps, crt/dial, lever(0..1)
uniform vec4 uOp;   // feet x, feet y, frame, facing
uniform vec4 uBit;  // centre x, centre y, glow, tilt(unused)
uniform int uRoom;  // 0 entry, 1 radio room, 2 guard room, 3 coast
uniform vec4 uPL[5]; uniform vec3 uPC[5];   // generic rooms: point lights (x, y, radius) and colour*intensity
uniform vec4 uCn;   // generic rooms: downward lamp cone (x, y, spread, intensity)
uniform vec4 uSt;   // radio room: needle offset, tuned, tape playing, slide on
out vec4 oc;
const float S = 2.;
ivec2 Q; vec2 PF;
vec3 NR = vec3(0.,0.,1.); float AO = 1.;   // this px's surface normal and open-ness (from uNrm)

const float BACK=0., OBJ=40./255., FLOOR=85./255., PUDDLE=170./255.;
const vec4 WIN = vec4(176.,40.,262.,60.);
const float HOR = 53.;
const vec4 SCOPE = vec4(73.,40.,95.,54.);
const vec4 DIAL = vec4(69.,63.,99.,68.);
const vec2 LAMP = vec2(136.,26.);
const vec2 WL1 = vec2(49.,45.), WL2 = vec2(272.,45.);
const vec3 AMBER = vec3(1.0,.62,.30), CYAN = vec3(.25,.88,.82), FACE = vec3(.459,.812,.80), CORAL = vec3(.89,.44,.37);
const vec3 DUSK = vec3(.78,.66,.86), PEACH = vec3(.95,.74,.62);

float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float sq(float x){ return x*x; }
bool inR(vec2 p, vec4 r){ return p.x>=r.x && p.x<=r.z && p.y>=r.y && p.y<=r.w; }

// Lighthouse sweep: s>0 beam to the right, c>0 facing the room.
float beamAng(){ return uT*.55; }
float roomFlash(){ return pow(max(cos(beamAng()),0.), 24.); }

vec3 sky(vec2 p){
  float a = beamAng(), s = sin(a), c = cos(a);
  vec2 lh = vec2(197., HOR-8.);
  vec3 col;
  if (p.y < HOR) {
    float k = (p.y-WIN.y)/(HOR-WIN.y);
    col = mix(vec3(.50,.44,.68), vec3(.78,.55,.69), smoothstep(.05,.7,k));
    col = mix(col, PEACH, smoothstep(.62,1.,k));
    float cl = vn(vec2(p.x*.045 + uT*.04, p.y*.42)) * vn(vec2(p.x*.11 - uT*.02, p.y*.9));
    col = mix(col, col*vec3(.80,.74,.92), smoothstep(.22,.42,cl));
    col += vec3(.06,.04,.05)*step(.35,cl)*step(cl,.37);
  } else {
    float k = (p.y-HOR)/(WIN.w-HOR);
    col = mix(vec3(.42,.38,.58), vec3(.20,.22,.36), smoothstep(0.,1.,k));
    float sh = sin(p.x*.9 + uT*1.6 + p.y*4.1) * vn(vec2(p.x*.12 + uT*.3, p.y*.8));
    col = mix(col, PEACH*.9, step(.55, sh) * (1.-k) * .8);
    col += vec3(.10,.08,.12) * step(.62, vn(vec2(p.x*.3 - uT*.5, p.y*1.7))) * (1.-k);
    float rb = abs(s) * exp(-abs(p.x-lh.x)*.02) * step(0., (p.x-lh.x)*sign(s));     // beam on water
    col += vec3(.20,.18,.14) * rb * step(.6, h21(vec2(floor(p.x*.5), p.y+floor(uT*6.))));
  }
  // islands: left with lighthouse, right with the radar dish (as on the title screen)
  float h1 = 2.6*(1.-sq((p.x-198.)/15.)), h2 = 2.2*(1.-sq((p.x-242.)/14.));
  float hm = max(h1, h2);
  if (p.y >= HOR - hm && p.y <= HOR) col = vec3(.24,.21,.34);
  if (abs(p.x - lh.x) < .5 && p.y > lh.y && p.y < HOR - 1.) col = vec3(.30,.27,.40) * (p.x < lh.x ? 1.15 : .9);
  if (abs(PF.x-244.)<=1. && PF.y>=HOR-5. && PF.y<=HOR-3. && !(PF.x==245. && PF.y==HOR-3.)) col = vec3(.28,.25,.38);
  if (PF.x==244. && PF.y==HOR-2.) col = vec3(.26,.23,.36);
  // lighthouse lamp + beam
  float dx = (p.x-lh.x)*sign(s);
  if (dx > 0. && abs(p.y-lh.y) < .55 + dx*.05) col += vec3(1.,.93,.80) * abs(s) * .55 * exp(-dx*.022);
  if (distance(p, lh) < .8) col = mix(col, vec3(1.,.95,.85), .4 + .6*max(c,0.));
  if (distance(p, lh) < 2.5) col += vec3(1.,.9,.7)*roomFlash()*.8;
  return col;
}

// Full-frame dusk sea for the exit shore (horizon lower than the radio-room window).
vec3 coastSky(vec2 p){
  const float HORC = 102.;
  float a = beamAng(), s = sin(a), c = cos(a);
  vec2 lh = vec2(236., HORC-22.);
  vec3 col;
  if (p.y < HORC) {
    float k = p.y / HORC;
    col = mix(vec3(.07,.09,.18), vec3(.28,.24,.42), smoothstep(.0,.62,k));
    col = mix(col, vec3(.72,.54,.62), smoothstep(.72,.96,k));
    col = mix(col, PEACH*.85, smoothstep(.90,1.,k));
    float cl = vn(vec2(p.x*.03 + uT*.03, p.y*.18)) * vn(vec2(p.x*.08 - uT*.015, p.y*.4));
    col = mix(col, col*vec3(.78,.76,.90), smoothstep(.28,.5,cl)*smoothstep(.85, .4, k));
    // a few early stars, high in the sky
    if (k < .45 && h21(vec2(Q)) > .9985) col += vec3(.85,.88,1.) * (.4 + .6*h21(p+9.));
  } else {
    float k = (p.y-HORC)/(180.-HORC);
    col = mix(vec3(.32,.30,.48), vec3(.11,.13,.22), smoothstep(0.,1.,k));
    float sh = sin(p.x*.5 + uT*1.3 + p.y*2.8) * vn(vec2(p.x*.08 + uT*.25, p.y*.5));
    col = mix(col, PEACH*.85, step(.45, sh) * (1.-k) * .7);
    col = mix(col, vec3(.55,.48,.58), (1.-k)*(.12 + .1*vn(vec2(p.x*.2, uT*.15))));
    float rb = abs(s) * exp(-abs(p.x-lh.x)*.012) * step(0., (p.x-lh.x)*sign(s));
    col += vec3(.45,.40,.28) * rb * (1.-k) * step(.5, h21(vec2(floor(p.x*.4), p.y+floor(uT*5.))));
  }
  // nearer skerry, mid island with the lighthouse, far right rock
  float h1 = 4.2*(1.-sq((p.x-188.)/18.)), h2 = 6.5*(1.-sq((p.x-236.)/16.)), h3 = 4.6*(1.-sq((p.x-284.)/17.));
  float hm = max(h1, max(h2, h3));
  if (p.y >= HORC - hm && p.y <= HORC) col = vec3(.18,.17,.28);
  // radio telescope on the far rock (as on the title art): a tilted dish facing the west sky on a squat braced mount
  vec3 tel = vec3(.20,.19,.30), face = vec3(.30,.28,.40), rim = mix(face, PEACH, .45);
  vec2 tb = vec2(284., HORC - 4.3);
  float ty = tb.y - p.y, hw = 3.4 - ty*.32;
  if (ty > -.5 && ty < 6.5 && abs(p.x - tb.x) < hw) col = (abs(fract(ty*.34) - .5) < .12) ? tel*.8 : tel;          // mount, with cross members
  if (abs(p.x - tb.x) < .7 && ty >= 6.5 && ty < 9.5) col = tel;                                                       // yoke
  vec2 ax = normalize(vec2(-.6, -.8)), pr = vec2(-ax.y, ax.x), dd = p - vec2(283., HORC - 14.5);
  float u = dot(dd, pr), v = dot(dd, ax);                                                                              // v along the dish axis
  float eo = sq(u/7.6) + sq(v/2.7), ei = sq(u/6.5) + sq((v - .7)/1.9);
  if (eo < 1.) col = ei < 1. ? (ei > .72 && u < 0. ? rim : face) : tel;                                               // back rim, then the bowl
  if (abs(u) < .32 && v > .5 && v < 5.6) col = tel;                                                                   // feed strut
  if (length(dd - ax*5.8) < .9) col = rim;                                                                            // feed horn
  // lighthouse tower
  if (abs(p.x-lh.x) <= 1. && p.y > lh.y && p.y < HORC - 1.) col = vec3(.28,.26,.36);
  if (abs(p.x-lh.x) <= 2. && p.y >= lh.y && p.y <= lh.y+2.) col = vec3(.32,.30,.40);
  float dx = (p.x-lh.x)*sign(s);
  if (dx > 0. && abs(p.y-lh.y) < .7 + dx*.04) col += vec3(1.,.93,.80) * abs(s) * .7 * exp(-dx*.016);
  if (distance(p, lh) < 1.2) col = mix(col, vec3(1.,.95,.85), .45 + .55*max(c,0.));
  if (distance(p, lh) < 5.) col += vec3(1.,.9,.7)*roomFlash()*.85;
  return col;
}

// Window light falls down-left through the room as a skewed shaft.
float shaft(vec2 p){
  float t = (p.y-WIN.y)/(174.-WIN.y);
  if (t < 0. || t > 1.) return 0.;
  float x0 = mix(WIN.x+2., 120., t), x1 = mix(WIN.z-2., 206., t), e = 2. + t*7.;
  return smoothstep(x0-e, x0+e, p.x) * smoothstep(x1+e, x1-e, p.x);
}
float cone(vec2 p){
  float hw = max((p.y-LAMP.y)*.46 + 3., .5);
  return smoothstep(hw, hw*.5, abs(p.x-LAMP.x)) * smoothstep(LAMP.y, LAMP.y+3., p.y);
}
float pl(vec2 p, vec2 l, float r, bool fl){ vec2 d = p-l; if (fl) d.y *= 2.4; float a = 1./(1.+dot(d,d)/(r*r)); return a*a; }
// Light is computed from the form: Lambert against the lamp's real direction (lamps hang hz game px in front of the wall).
float lam(vec2 p, vec2 l, float hz){ vec3 d = normalize(vec3(l - p, hz)); return .3 + .75*max(dot(NR, d), 0.); }
float pn(vec2 p, vec2 l, float r, bool fl){ return pl(p, l, r, fl) * lam(p, l, 12.); }
const vec3 WIN_DIR = vec3(.29,-.92,-.25);   // toward the embrasure: up and slightly back
float lamDir(vec3 d){ return .3 + .7*max(dot(NR, normalize(d)), 0.); }
float key(){ return 1. - .3*(1. - AO); }    // occlusion dims the key a little,
float fill(){ return 1. - .65*(1. - AO); }  // the fill a lot
float crtFlick(){ return .9 + .06*sin(uT*47.) + .04*sin(uT*13.) - .25*step(.985, h21(vec2(floor(uT*14.), 3.))); }

float coneG(vec2 p){
  float hw = max((p.y-uCn.y)*uCn.z + 2.5, .5);
  return smoothstep(hw, hw*.45, abs(p.x-uCn.x)) * smoothstep(uCn.y, uCn.y+3., p.y);
}
vec3 lightG(vec2 p, float typ){
  bool fl = typ > .3 && typ < .8;
  vec3 L = vec3(.12,.13,.21) * fill() * (.7 + .3*lamDir(vec3(0.,-1.,.6)));
  vec3 K = vec3(0.);
  for (int i = 0; i < 5; i++) K += uPC[i] * pn(p, uPL[i].xy, max(uPL[i].z, 1.), fl);
  if (uCn.w > 0.) K += AMBER * uCn.w * coneG(p) / (1. + sq((p.y-uCn.y)/60.)) * (fl ? 1.6 : .8) * lam(p, uCn.xy, 4.) * 1.25;
  K += FACE * pn(p, uBit.xy, 26., fl) * (.45 + uBit.z);
  return L + K * key();
}
vec3 light(vec2 p, float typ){
  if (uRoom != 1) return lightG(p, typ);
  bool fl = typ > .3 && typ < .8;
  float lamp = uLv.x, wall = uLv.y, crt = uLv.z * crtFlick();
  vec3 L = (vec3(.15,.16,.25) + AMBER*.10*wall + AMBER*.05*lamp) * fill() * (.7 + .3*lamDir(vec3(0.,-1.,.6)));
  float fsh = 1. + roomFlash()*1.4;
  float sh = shaft(p) * lamDir(WIN_DIR) * 1.35;
  vec3 K = vec3(0.);
  if (p.y < 18.) K += AMBER * lamp * pl(p, vec2(136.,8.), 70., false) * .5 + AMBER * wall * .12;
  if (fl) K += DUSK * sh * .95 * smoothstep(122.,140.,p.y) * fsh;
  else if (typ > .1) K += DUSK * sh * .38 * fsh;
  K += DUSK * pn(p, vec2(219.,50.), 36., fl) * .55 * fsh * (typ > .1 ? .6 : 1.);
  // hanging lamp: cone + soft spill
  float cn = cone(p) / (1. + sq((p.y-LAMP.y)/70.));
  float occl = (fl || p.y < 104.) ? 1. : (p.y > 127. ? .55 : .12);
  K += AMBER * lamp * (cn * (fl ? 1.9 : .75) * occl * lam(p, LAMP, 4.) * 1.25 + pn(p, LAMP, 52., fl) * .6);
  K += AMBER * wall * (pn(p, WL1, 40., fl) + pn(p, WL2, 40., fl)) * 1.25;
  K += AMBER * wall * (smoothstep(16.,0.,abs(p.x-WL1.x)-(p.y-WL1.y)*.35) * lam(p, WL1, 6.) + smoothstep(16.,0.,abs(p.x-WL2.x)-(p.y-WL2.y)*.35) * lam(p, WL2, 6.)) * step(WL1.y, p.y) * .3 * (fl ? .4 : 1.) / (1. + sq((p.y-WL1.y)/40.));
  K += CYAN * crt * pn(p, vec2(84.,47.), 24., fl) * .8;
  K += AMBER * uLv.z * pn(p, vec2(84.,70.), 14., fl) * .5;
  K += FACE * pn(p, uBit.xy, 26., fl) * (.45 + uBit.z);
  K += CORAL * pn(p, vec2(265.,64.), 6., fl) * step(.5, fract(uT*.7)) * .8;
  return L + K * key();
}

vec3 surf(vec2 p){
  ivec2 q = Q;
  vec4 al = texelFetch(uAlb, q, 0);
  if (al.a > .9) return uRoom == 3 ? coastSky(p) : sky(p);
  vec4 em = texelFetch(uEmi, q, 0);
  vec3 alb = uView == 1 ? vec3(.55) : al.rgb;
  if (uRoom != 1) {
    vec3 c = alb * light(p, al.a);
    c += vec3(.45,1.,.75) * em.r * .9;
    c += AMBER * em.g * 1.1;
    c += CORAL * em.b * (.75 + .25*sin(uT*1.7)) * 1.2;
    c += AMBER * em.a * .55;
    return c;
  }
  // fuse box lever (state-dependent, drawn here so the scene buffer stays static)
  float lv = mix(85., 71., uLv.w);
  if (p.x >= 52.75 && p.x <= 54.25 && p.y >= min(lv,78.) && p.y <= max(lv,78.)) alb = vec3(.62,.66,.68) * (p.x < 53.?1.25:p.x < 53.5?1.05:.8);
  if (p.x >= 51.75 && p.x <= 55.25 && abs(p.y-lv) <= 1.1) alb = vec3(.75,.22,.18) * (p.y < lv - .6 ? 1.3 : p.y > lv + .6 ? .7 : 1.);
  // dial needle
  if (abs(p.x - (DIAL.x + uSt.x + (uSt.y > .5 ? 0. : sin(uT*.4)*1.2))) < .26 && p.y >= DIAL.y - .25 && p.y <= DIAL.w + .25) { alb = vec3(.55,.12,.10); em.a = 0.; }
  if (uSt.z > .5) {   // tape running: reel spokes turn
    for (int i = 0; i < 2; i++) {
      vec2 c = i == 0 ? vec2(126.,85.) : vec2(143.,85.);
      vec2 d = p - c; float r = length(d);
      if (r > 1.5 && r < 4.5 && fract((atan(d.y, d.x) + uT*(i == 0 ? 3. : 4.)) / 2.0944) < .16) alb = vec3(.06,.06,.08);
    }
  }
  vec3 col = alb * light(p, al.a);
  float crt = uLv.z * crtFlick();
  col += AMBER * em.g * max(uLv.x, uLv.y) * 1.1;
  col += AMBER * em.a * uLv.z * .9;
  col += CORAL * em.b * (.25 + .75*step(.5, fract(uT*.7)));
  if (em.r > .5) {   // oscilloscope glass
    vec2 s = p - SCOPE.xy;
    float w = 7. + sin(s.x*.55 + uT*5.) * 3.2 * (.7 + .3*sin(uT*.9)) + sin(s.x*1.7 - uT*9.)*.6;
    float tr = smoothstep(1.1, .2, abs(s.y - w));
    float grid = (mod(s.x,6.)<.5 || mod(s.y,5.)<.5) ? .12 : 0.;
    col = mix(vec3(.02,.05,.06) + DUSK*.05*step(s.x+s.y*1.5, 9.)*step(5., s.x+s.y*1.5), vec3(0.), crt)
        + CYAN * crt * (tr*1.1 + grid + .10 + .05*sin(p.y*3.14159 + uT*30.));
  }
  return col;
}

// Character atlas lookup. Alpha flags (see chars.js): 255 surface, 230 BIT glass, 200 BIT face, 180 amber, 160 cyan gear.
// h = render pixel; the atlas is painted at S x as well.
vec4 chr(vec2 h){
  vec4 res = vec4(0.);
  vec2 o = h - floor((uOp.xy - vec2(16., 59.)) * S + .5);
  if (o.x >= 0. && o.x < 32.*S && o.y >= 0. && o.y < 60.*S) {
    float lx = uOp.w > 0. ? o.x : 32.*S - 1. - o.x;
    vec4 c = texelFetch(uChr, ivec2(int(uOp.z)*int(32.*S) + int(lx), int(o.y)), 0);
    if (c.a > .5) res = c;
  }
  vec2 b = h - floor((uBit.xy - vec2(18.,19.)) * S + .5);
  if (b.x >= 0. && b.x < 37.*S && b.y >= 0. && b.y < 41.*S) {
    float bx = uOp.w > 0. ? b.x : 37.*S - 1. - b.x;
    vec4 c = texelFetch(uChr, ivec2(int(160.*S) + int(bx), int(b.y)), 0);
    if (c.a > .5) res = c;
  }
  return res;
}

float motes(vec2 p, float sp){
  vec2 q = p + vec2(uT*1.3*sp, -uT*2.2*sp + sin(uT*.35 + p.x*.04)*2.5);
  vec2 c = floor(q/5.), f = q - c*5.;
  float h = h21(c);
  vec2 pp = vec2(h21(c+3.1), h21(c+7.7))*5.;
  return step(.90, h) * smoothstep(.62, .3, length(f-pp)) * max(0., .3 + .7*sin(uT*2.5 + h*40.));
}

float bayer(ivec2 q){
  int i = (q.x & 3) + (q.y & 3)*4;
  float m[16] = float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  return m[i]/16. - .47;
}

void main(){
  vec2 hp = vec2(floor(gl_FragCoord.x) - uM*S, 180.*S - 1. - floor(gl_FragCoord.y));   // render px, x 0 = game x 0
  Q = ivec2(hp) + ivec2(int(48.*S), 0); PF = floor(hp / S);
  vec2 p = (hp + .5) / S - .5;
  ivec2 q = Q;
  float typ = texelFetch(uAlb, q, 0).a;
  vec4 nr4 = texelFetch(uNrm, q, 0); NR = normalize(nr4.rgb * 2. - 1.); AO = nr4.a;
  if (uView == 2) { oc = vec4(nr4.rgb * vec3(1.,1.,1.) * AO, 1.); return; }
  vec4 ch = chr(hp);
  if (ch.a > 0.) { NR = vec3(0.,0.,1.); AO = 1.; }
  vec3 col;
  // BIT's screen is drawn flat: exact #75CFCC face on dark glass, never graded, dithered or bloomed.
  if (ch.a > .76 && ch.a < .95) {
    vec3 g = ch.a > .84 ? ch.rgb * (1. + uBit.z * .9) : FACE;
    oc = vec4(g, 1.); return;
  }
  if (ch.a > 0.) {
    vec4 nr = chr(hp + vec2(1.,0.)), nu = chr(hp + vec2(0.,-1.)), nl = chr(hp + vec2(-1.,0.)), nr2 = chr(hp + vec2(2.,0.));
    float rim = (nr.a == 0. ? .7 : nr2.a == 0. ? .3 : 0.) + (nu.a == 0. ? .45 : 0.) + (nl.a == 0. ? .25 : 0.);
    vec3 rl = uRoom == 1 ? DUSK * (.25 + shaft(p)*.6) * (1. + roomFlash()) + AMBER * uLv.x * cone(p) * .5 + FACE * .18
             : uRoom == 3 ? DUSK * (.35 + roomFlash()*.5) + AMBER * pl(p, vec2(40.,108.), 48., false) * 1.2 + FACE * .18
                         : vec3(.22,.22,.34) + AMBER * uCn.w * coneG(p) * .5 + FACE * .18 + uPC[0] * pl(p, uPL[0].xy, uPL[0].z, false) * 1.5;
    if (ch.a < .66) col = vec3(.31,.82,.86) * 1.15;
    else if (ch.a < .75) col = AMBER * 1.2;
    else col = ch.rgb * (light(p, OBJ) * 1.15 + vec3(.10,.10,.13)) + ch.rgb * rl * rim * 1.1;
  } else if (abs(typ - PUDDLE) < .05) {
    // standing water catches the dusk: soft sky gradient, wobbling, no hard edges
    float v = clamp((p.y - 143.)/16., 0., 1.);
    float wob = vn(vec2(p.x*.25 + uT*.6, p.y*1.3));
    vec3 refl = mix(PEACH*.85, vec3(.46,.40,.64), smoothstep(.15,.9,v)) * (.8 + .35*wob) * (1. + roomFlash()*.8);
    NR = vec3(0.,-.86,.5);
    vec3 base = (uView == 1 ? vec3(.55) : texelFetch(uAlb, q, 0).rgb) * light(p, FLOOR);
    float k = texelFetch(uEmi, q, 0).a;
    col = mix(base, refl*.6 + base*.3, .7*k);
    float td = fract(uT/3.1), dr = length((p - vec2(214.,150.)) / vec2(1.,.32));
    col += (DUSK*.35 + AMBER*.25*uLv.x) * step(abs(dr - td*16.), .55) * (1.-td) * k;
  } else {
    col = surf(p);
  }
  // contact shadows under the operator and BIT
  if (typ > .3 && ch.a == 0.) {
    vec2 d = (p - vec2(uOp.x + 1., uOp.y + 1.)) / vec2(10., 2.6);
    col *= mix(1., .45, smoothstep(1., .2, dot(d,d)));
    vec2 e = (p - vec2(uBit.x, uOp.y - 3.)) / vec2(7., 1.8);
    col *= mix(1., .75, smoothstep(1., .2, dot(e,e)));
  }
  // volumetrics: window shaft and lamp cone, with drifting dust
  if (uRoom != 1) {
    float cg = uCn.w > 0. ? coneG(p) * step(p.y, uCn.y + 60.) / (1. + sq((p.y-uCn.y)/40.)) : 0.;
    col += AMBER * uCn.w * cg * (.09 + .05*vn(p*.15 - vec2(0., uT*.3)));
    col += AMBER * uCn.w * cg * motes(p + 37., .6) * .5;
    col += (uPC[0] + uPC[1]) * motes(p + 91., .4) * .25;
  } else {
  float s = shaft(p) * step(WIN.w + 1., p.y);
  float fsh = 1. + roomFlash()*2.;
  col += DUSK * s * (.07 + .05*vn(p*.12 + vec2(uT*.25, 0.))) * fsh;
  col += DUSK * s * motes(p, 1.) * .35 * fsh;
  float cn = cone(p) * step(p.y, 104.) / (1. + sq((p.y-LAMP.y)/50.));
  col += AMBER * uLv.x * cn * (.10 + .06*vn(p*.15 - vec2(0., uT*.3)));
  col += AMBER * uLv.x * cn * motes(p + 37., .6) * .5;
  if (uSt.w > .5 && p.x > 189. && p.x < 214.) {   // projector beam to the slide
    float t = (p.x - 189.) / 25., y0 = mix(95., 69., t), y1 = mix(97., 95., t);
    float b = smoothstep(y0 - 1., y0 + 1., p.y) * smoothstep(y1 + 1., y1 - 1., p.y);
    col += vec3(1.,.86,.62) * b * (.05 + motes(p + 13., .5) * .4) * uLv.z;
  }
  }
  // depth haze: walls and ceiling sit behind a thin layer of lit, dusty air
  if (uRoom != 3 && abs(typ - BACK) < .05 && ch.a == 0.) col = mix(col, (uRoom == 1 ? DUSK*.32 + AMBER*uLv.x*.10 : vec3(.16,.15,.22) + AMBER*uCn.w*.08), .10);
  // grade: soft shoulder, lifted navy shadows, vignette
  col = col * (1. + col/5.) / (1. + col);
  col = col * 1.25 + vec3(.010,.014,.030);
  vec2 v = (p - vec2(160.,90.)) / vec2(200. + uM,130.);
  col *= 1. - dot(v,v)*.28;
  // ordered dither into a reduced colour ramp (the pixel-art finish)
  float L = 26.;
  col = floor(col*L + bayer(q) + .5) / L;
  oc = vec4(clamp(col, 0., 1.), 1.);
}`;
