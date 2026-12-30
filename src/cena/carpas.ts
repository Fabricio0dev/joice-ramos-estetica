// Carpas: nadam em volta do caule no fundo da agua e, depois, logo abaixo da superficie ao redor da flor.
import * as T from 'three';
import { RUIDO } from './glsl';
import { luz } from './petalas';

function corpo(): T.BufferGeometry {
  const p: number[] = [], uv: number[] = [], idx: number[] = []; const M = 30, N = 14;
  const raio = (s: number) => 0.135 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, s * 0.93 + 0.035), 0.60)), 0.82) + 0.012;
  for (let i = 0; i <= M; i++) for (let j = 0; j <= N; j++) { const s = i / M, a = (j / N) * Math.PI * 2, r = raio(s); p.push(Math.sin(a) * r * 0.86, Math.cos(a) * r * (Math.cos(a) > 0 ? 1.12 : 0.92), 0.5 - s); uv.push(s, 0); }
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  // nadadeiras: folhas finas; uv.y = 1 marca o tecido translucido
  const folha = (o: number[], d: number[], l: number[], c: number, w: number) => { const n = p.length / 3, K = 7; for (let i = 0; i <= K; i++) for (const e of [-1, 1]) { const t = i / K, h = w * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.12)) * (0.6 + 0.8 * t); for (let k = 0; k < 3; k++) p.push(o[k] + d[k] * c * t + l[k] * h * e * (e > 0 ? 1 : 0.35)); uv.push(Math.min(1.35, 0.5 - p[p.length - 1]), 1); } for (let i = 0; i < K; i++) { const a = n + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } };
  folha([0, 0.02, -0.46], [0, 0.42, -0.9], [0, 0.8, 0.45], 0.36, 0.085); folha([0, -0.01, -0.46], [0, -0.36, -0.93], [0, -0.8, 0.45], 0.33, 0.08);
  for (const s of [-1, 1]) { folha([s * 0.09, -0.05, 0.24], [s * 0.88, -0.12, -0.46], [s * -0.35, 0.05, -0.93], 0.25, 0.085); folha([s * 0.06, -0.08, -0.08], [s * 0.7, -0.2, -0.68], [s * -0.5, 0, -0.86], 0.15, 0.05); }
  folha([0, 0.12, 0.10], [0, 0.18, -0.98], [0, 1, 0.1], 0.34, 0.075);
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

export class Carpas {
  readonly grupo = new T.Group();
  private u: { uTempo: { value: number }; uAgua: { value: T.Color }; uMistura: { value: number }; uAlfa: { value: number } };
  constructor() {
    this.u = { uTempo: { value: 0 }, uAgua: { value: new T.Color('#3d1010') }, uMistura: { value: 0.2 }, uAlfa: { value: 1 } };
    const g = corpo();
    [[1.0, 0.0, 1], [0.82, 2.35, 7], [0.66, 4.3, 13]].forEach(([tam, fase, semente]) => {
      const m = new T.Mesh(g, new T.ShaderMaterial({
        side: T.DoubleSide, transparent: true, uniforms: { ...luz, ...this.u, uSem: { value: semente } },
        vertexShader: 'uniform float uTempo,uSem; varying vec3 vL,vN,vP; varying vec2 vU; void main(){vL=position;vU=uv;vec3 p=position;float s=uv.x,a=.012+.13*s*s;float f=uTempo*4.2+uSem-s*4.6;p.x+=a*sin(f);if(uv.y>.5)p.y+=.02*sin(uTempo*3.+position.x*9.+uSem);vec3 n=normal;float k=a*4.6*cos(f);n=normalize(vec3(n.x,n.y,n.z-n.x*k));vN=normalize(mat3(modelMatrix)*n);vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
        fragmentShader: `uniform vec3 uLuz,uAmbiente,uAgua; uniform float uMistura,uAlfa,uSem; varying vec3 vL,vN,vP; varying vec2 vU; ${RUIDO}
          void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; vec3 V=normalize(cameraPosition-vP); float m=fbm(vec3(vL.x*3.,vL.z*4.2,uSem)); vec3 branco=vec3(.96,.90,.83), lar=vec3(.91,.24,.05); vec3 c=mix(branco,lar,smoothstep(.47,.53,m+.10*smoothstep(.05,.14,vL.y)));
            float al=1.; if(vU.y>.5){ c=mix(c,branco,.35); float r=abs(sin((vL.x+vL.y*1.3)*90.)); c*=.86+.14*r; al=.72; } else { vec2 q=vec2(atan(vL.x,vL.y)*5.5,vL.z*24.); q.x+=.5*mod(floor(q.y),2.); float e=length(vec2(fract(q.x)-.5,fract(q.y)-.2)); c*=1.-.13*smoothstep(.38,.56,e)*smoothstep(.34,.2,vL.z); float olho=length(vec2(vL.z-.405,vL.y-.028)); c=mix(c,vec3(.03),smoothstep(.022,.016,olho)); }
            float d=pow(dot(n,normalize(uLuz))*.5+.5,1.35), fr=pow(1.-clamp(dot(n,V),0.,1.),2.6); vec3 h=normalize(normalize(uLuz)+V); c=c*(uAmbiente*.55+d)+vec3(1.,.62,.35)*fr*.30+vec3(1.)*pow(clamp(dot(n,h),0.,1.),40.)*.35;
            c=mix(c,uAgua,uMistura); al*=uAlfa; gl_FragColor=vec4(c,al); }`,
      }));
      m.userData = { tam, fase }; m.frustumCulled = false; this.grupo.add(m);
    });
  }
  /** fundo: em volta do caule, na altura yc. superficie: rente a agua, em torno da flor. */
  atualizar(tempo: number, superficie: number, yc: number, alfa: number, agua: T.Color): void {
    this.grupo.visible = alfa > 0.01; if (!this.grupo.visible) return;
    this.u.uTempo.value = tempo; this.u.uAlfa.value = alfa; this.u.uAgua.value.copy(agua); this.u.uMistura.value = superficie > 0.5 ? 0.26 : 0.10;
    this.grupo.children.forEach((c, i) => {
      const { tam, fase } = c.userData as { tam: number; fase: number }, a = tempo * (0.27 + 0.05 * i) * (i === 1 ? -1 : 1) + fase;
      const ponto = (x: number): [number, number, number] => superficie > 0.5
        ? [Math.sin(x) * (2.15 + 0.35 * i) + 0.75, 0.0, Math.cos(x) * (2.15 + 0.30 * i) + 0.25]
        : [Math.sin(x) * (1.25 + 0.42 * i) + 0.35, yc + Math.sin(x * 2 + i * 2) * 0.35 + (i - 1) * 0.95, Math.cos(x) * (1.0 + 0.25 * i) + 0.5];
      const p = ponto(a), q = ponto(a + (i === 1 ? -0.04 : 0.04)); c.position.set(...p); c.lookAt(...q); c.scale.setScalar(tam * (superficie > 0.5 ? 1.05 : 1.5)); if (superficie > 0.5) c.scale.y *= 0.35;
    });
  }
}
