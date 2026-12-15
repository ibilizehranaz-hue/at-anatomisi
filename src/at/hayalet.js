import * as THREE from 'three'

// "Hayalet" (röntgen) malzemesi: gövdenin içini görmek için.
// Yüzeye dik bakılan yerler neredeyse saydam, kenarlar daha belirgin (fresnel etkisi);
// böylece atın siluetini görürken içindeki noktalar ve kemikler kapanmaz.
export function hayaletMalzemesi(renk) {
  const m = new THREE.MeshStandardMaterial({
    color: renk,
    emissive: renk,
    emissiveIntensity: 0.35,
    roughness: 0.7,
    metalness: 0,
    transparent: true,
    depthWrite: false, // arkadaki nesneleri gizlemesin
  })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      /* glsl */ `
      float kenar = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
      diffuseColor.a *= mix(0.05, 0.6, pow(kenar, 1.8));
      #include <opaque_fragment>`,
    )
  }
  m.customProgramCacheKey = () => 'hayalet'
  return m
}
