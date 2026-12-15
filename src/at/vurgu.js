import * as THREE from 'three'

// Seçili yapıyı vücut üzerinde parlatma.
// Bütün malzemeler aynı ayarları paylaşır: seçilen yapının merkezine yakın yüzeyler
// sıcak bir renge boyanır. Sadece seçilen yapının katmanındaki ağlar parlar.
export const VURGU = {
  uVurguMerkez: { value: new THREE.Vector3() },
  uVurguYaricap: { value: 0.08 },
  uVurguGuc: { value: 0 },
  uVurguRenk: { value: new THREE.Color('#ffcf6e') },
  uVurguKatman: { value: -1 },
}

export function vurguEkle(malzeme, katmanSirasi, { hayalet = false } = {}) {
  const onceki = malzeme.onBeforeCompile
  const katman = { value: katmanSirasi }
  malzeme.onBeforeCompile = (shader, renderer) => {
    onceki.call(malzeme, shader, renderer)
    Object.assign(shader.uniforms, VURGU, { uKatman: katman })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVurguDunya;')
      // "transformed" iskelet hareketinden (skinning) sonraki konum; dünya koordinatına çeviriyoruz
      .replace('#include <project_vertex>', '#include <project_vertex>\nvVurguDunya = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vVurguDunya;
        uniform vec3 uVurguMerkez;
        uniform float uVurguYaricap;
        uniform float uVurguGuc;
        uniform vec3 uVurguRenk;
        uniform float uVurguKatman;
        uniform float uKatman;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `float vurgu = (1.0 - smoothstep(uVurguYaricap * 0.5, uVurguYaricap, distance(vVurguDunya, uVurguMerkez)))
          * uVurguGuc * step(abs(uKatman - uVurguKatman), 0.5);
        outgoingLight = mix(outgoingLight, uVurguRenk * 1.5, vurgu * 0.85);
        ${hayalet ? 'diffuseColor.a = max(diffuseColor.a, vurgu * 0.6);' : ''}
        #include <opaque_fragment>`,
      )
  }
  const oncekiAnahtar = malzeme.customProgramCacheKey.bind(malzeme)
  malzeme.customProgramCacheKey = () => oncekiAnahtar() + (hayalet ? '|vurgu-h' : '|vurgu')
  malzeme.needsUpdate = true
}

// Tek bir ağın tamamını parlatmak için (ör. bir tendon şeridi): yarıçapı çok büyük tutmak yerine
// ağın kendi emissive değerini kullanırız
export function agiParlat(ag, evet) {
  const m = ag.material
  if (!m.userData.asilEmissive) m.userData.asilEmissive = m.emissive.clone()
  m.emissive.copy(evet ? VURGU.uVurguRenk.value : m.userData.asilEmissive)
  m.emissiveIntensity = evet ? 0.6 : 1
}
