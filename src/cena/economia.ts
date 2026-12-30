// Desenho economico para placas de video de celular: a mesma cena, com contas mais baratas.
// O ruido (agua, marmore, madeira, reboco) sai de uma textura pronta em vez de ser calculado em cada ponto.
import * as T from 'three';

const N = 32;
const tRuido: { value: T.Data3DTexture | null } = { value: null };
function textura(): T.Data3DTexture {
  const d = new Uint8Array(N * N * N); let s = 20291;
  for (let i = 0; i < d.length; i++) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; d[i] = (s >>> 16) & 255; }
  const t = new T.Data3DTexture(d, N, N, N);
  t.format = T.RedFormat; t.type = T.UnsignedByteType; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

// O padrao GLSL so define smoothstep com a primeira borda menor. A cena usa as duas ordens: aqui a conta fica explicita.
const SUAVE = 'float sst(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}\n';
const trocar = (s: string): string => (/\bsmoothstep\(/.test(s) ? SUAVE + s.replace(/\bsmoothstep\(/g, 'sst(') : s);

/** Chame antes de compilar. Vale para todos os materiais abaixo de `raiz`. */
export function economizar(raiz: T.Object3D): void {
  tRuido.value ??= textura();
  raiz.traverse((o) => {
    const m = (o as T.Mesh).material as T.ShaderMaterial | undefined;
    if (!m?.isShaderMaterial || m.defines?.ECO) return;
    m.defines = { ...m.defines, ECO: 1 }; m.uniforms.tRuido = tRuido;
    m.vertexShader = trocar(m.vertexShader); m.fragmentShader = trocar(m.fragmentShader);
  });
}
