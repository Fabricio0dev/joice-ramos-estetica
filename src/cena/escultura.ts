// Malhas de marmore: lidas de .bin comprimido, com normais e sombra de contato ja calculadas.
import * as T from 'three';
import { RUIDO } from './glsl';
import { luz } from './petalas';

export async function baixar(url: string): Promise<ArrayBuffer> {
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new Error(`Modelo nao carregado: ${url} (${r.status})`);
  if (typeof DecompressionStream === 'function') return new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  // iPhone com iOS 15 e navegadores antigos nao descompactam sozinhos.
  const { gunzipSync } = await import('three/examples/jsm/libs/fflate.module.js');
  return gunzipSync(new Uint8Array(await r.arrayBuffer())).slice().buffer;
}

export async function malha(url: string): Promise<T.BufferGeometry> {
  const buf = await baixar(url), dv = new DataView(buf), b = new Uint8Array(buf);
  const nv = dv.getUint32(0, true), nt = dv.getUint32(4, true);
  const lo = [8, 12, 16].map((o) => dv.getFloat32(o, true)), tam = [20, 24, 28].map((o) => dv.getFloat32(o, true));
  let o = 32;
  const u16 = (n: number) => { const s = new Uint16Array(n); for (let i = 0; i < n; i++) s[i] = b[o + i] | (b[o + n + i] << 8); o += n * 2; return s; };
  const dq = u16(nv * 3), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), ao = new Float32Array(nv);
  for (let e = 0; e < 3; e++) { let c = 0; for (let i = 0; i < nv; i++) { c = (c + dq[e * nv + i]) & 65535; pos[i * 3 + e] = lo[e] + (c / 8191) * tam[e]; } }
  const oc = new Int8Array(buf, o, nv * 2); o += nv * 2;
  for (let i = 0; i < nv; i++) {
    let x = oc[i] / 127, y = oc[nv + i] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) { const x0 = x; x = (1 - Math.abs(y)) * (x0 >= 0 ? 1 : -1); y = (1 - Math.abs(x0)) * (y >= 0 ? 1 : -1); }
    const l = Math.hypot(x, y, z); nor[i * 3] = x / l; nor[i * 3 + 1] = y / l; nor[i * 3 + 2] = z / l;
  }
  for (let i = 0; i < nv; i++) ao[i] = b[o + i] / 255;
  o += nv;
  const zz = u16(nt * 3), idx = new Uint16Array(nt * 3); let a = 0;
  for (let i = 0; i < idx.length; i++) { a += (zz[i] >> 1) ^ -(zz[i] & 1); idx[i] = a; }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('aAo', new T.BufferAttribute(ao, 1));
  g.setIndex(new T.BufferAttribute(idx, 1));
  return g;
}

export function marmore(escala = 1): T.ShaderMaterial {
  return new T.ShaderMaterial({
    uniforms: { ...luz, uFoco: { value: new T.Vector4(0, 0, 0, 0) }, uRebote: { value: new T.Color('#ff8a4a') }, uEsc: { value: escala }, uCorte: { value: -99 }, uTempo: { value: 0 } },
    vertexShader: `attribute float aAo; varying vec3 vN,vP,vL; varying float vA; void main(){vL=position;vA=aAo;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: /* glsl */ `
      uniform vec3 uLuz,uAmbiente,uRebote; uniform vec4 uFoco; uniform float uEsc,uCorte,uTempo; varying vec3 vN,vP,vL; varying float vA; ${RUIDO}
      void main(){
        vec3 p=vL*uEsc; float borda=vL.y*uEsc-uCorte+.16*(fbm(p*3.2)-.5); if(borda>0.) discard;
        #ifdef ECO
        vec3 q=p*1.15+vec3(ruido(p*1.3),ruido(p*1.3+9.),ruido(p*1.3+21.))*1.3;
        #else
        vec3 q=p*1.15+vec3(fbm(p*1.3),fbm(p*1.3+9.),fbm(p*1.3+21.))*1.5;
        #endif
        float v1=abs(fbm(q*1.5+2.)-.5)*2., v2=abs(fbm(q*3.1+13.)-.5)*2.;
        float veio=smoothstep(.085,.0,v1), fino=smoothstep(.05,.0,v2)*.5;
        vec3 alb=mix(vec3(.93,.905,.885),vec3(.84,.815,.80),smoothstep(.35,.75,fbm(p*.9+4.)));
        alb=mix(alb,vec3(.66,.47,.29),veio*.55); alb=mix(alb,vec3(.55,.50,.48),fino*.32);
        vec3 n=normalize(vN), V=normalize(cameraPosition-vP), L=normalize(uLuz); float nl=dot(n,L);
        float ao=mix(.22,1.,pow(vA,1.35)); float dif=pow(clamp(nl*.62+.38,0.,1.),1.55);
        vec3 c=alb*(uAmbiente*(.36+.22*n.y)+dif*vec3(.80,.755,.71))*ao;
        c+=alb*uRebote*(.24*clamp(-n.y*.5+.5,0.,1.)+.26*pow(1.-clamp(dot(n,V),0.,1.),2.2))*ao;
        c+=alb*vec3(1.,.45,.25)*pow(clamp(.30-abs(nl),0.,1.),1.2)*.22*ao; // luz que atravessa a pedra na sombra
        vec3 R=reflect(-V,n); float jan=smoothstep(.86,.97,dot(R,normalize(vec3(.6,.62,.5))))+.45*smoothstep(.90,.98,dot(R,normalize(vec3(-.75,.25,.6))));
        float fr=.04+.5*pow(1.-clamp(dot(n,V),0.,1.),5.); c+=(jan*.36+.05)*(fr+.10)*ao;
        float d=distance(vL,uFoco.xyz); float al=smoothstep(.42,.0,d)*uFoco.w; float an=smoothstep(.05,.0,abs(d-.12-.34*fract(uTempo*.32)))*(1.-fract(uTempo*.32))*uFoco.w;
        c=mix(c,c*vec3(1.16,.92,.76)+vec3(.20,.075,.02),al*.85)+vec3(1.,.55,.25)*an*.38;
        c+=vec3(1.,.5,.2)*smoothstep(-.09,.0,borda)*1.1;
        gl_FragColor=vec4(c,1.);
      }`,
  });
}
