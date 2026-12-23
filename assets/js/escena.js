// Vitrina 3D del hero: luz horneada en Blender, three.js solo mueve la cámara. La monta vitrina.js.
import * as T from './vendor/three.js';

const NIVEL = { alto: { dpr: 1.5, tex: '', reflejo: .5, fondo: 1 }, medio: { dpr: 1.25, tex: '_m', reflejo: .3, fondo: .7 }, bajo: { dpr: 1, tex: '_m', reflejo: 0, fondo: 0 } };
const suave = (t) => (t < .5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2) * .35 + (t * t * (3 - 2 * t)) * .65;

export async function monta(o) {
  const t0 = performance.now(), { dat, puntos, raiz } = o;
  let cfg = { ...NIVEL[o.nivel] || NIVEL.medio, nombre: o.nivel };
  const r = new T.WebGLRenderer({ canvas: o.canvas, antialias: true, powerPreference: 'high-performance' });
  r.toneMapping = T.AgXToneMapping; r.toneMappingExposure = 1; r.info.autoReset = false;
  const esc = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .05, 40), sala3 = new T.Group(), tienda = new T.Group(), tramo = Object.fromEntries(dat.orden.map((k) => [k, new T.Group()]));
  esc.background = new T.Color(0x070504); esc.add(sala3); sala3.add(tienda, ...Object.values(tramo));

  /* carga: primero geometría + luz ligera de todo; la luz fina llega por estación */
  let hechos = 0; const total = dat.orden.length + 10, paso = (x) => { o.avance(++hechos / total); return x; };
  const tl = new T.TextureLoader();
  const tex = async (u, srgb = true) => { const t = await tl.loadAsync(u); if (srgb) t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; return t; };
  const grupos = ['room', 'centro', 'fondoa', 'fondob', 'fondoc', ...dat.orden];
  const gl = new T.GLTFLoader().setMeshoptDecoder(T.MeshoptDecoder);
  const nombres = [...new Set(puntos.map((d) => d.i))];
  const [glb, hdr, hdrG, piso, luces, joyas] = await Promise.all([
    gl.loadAsync(o.E + 'joyeria.glb').then(paso),
    new T.HDRLoader().loadAsync(o.E + 'entorno_web.hdr').then(paso),
    new T.HDRLoader().loadAsync(o.E + 'entorno_girls.hdr').then(paso),
    tex(o.E + 'piso_room.webp').then(paso),
    Promise.all(grupos.map((g) => tex(`${o.E}luz_${g}_m.webp`).then(paso))),
    Promise.all(['l77', 'l78', 'l80', ...nombres.filter((i) => dat.info[i]).map((i) => ({ cadena: 'c', pulsera: 'p' }[dat.info[i]] || 'p') + i)].map(async (n) => [n, await tex(`${o.P}${n}.webp`)])).then(paso),
  ]);
  const tD = performance.now();
  const pm = new T.PMREMGenerator(r), entorno = (h) => { h.mapping = T.EquirectangularReflectionMapping; const t = pm.fromEquirectangular(h).texture; h.dispose(); return t; };
  esc.environment = entorno(hdr); const envG = entorno(hdrG); pm.dispose();
  const joya = Object.fromEntries(joyas);

  /* luz focal del producto elegido: se calcula sobre la luz horneada, sin luces dinámicas */
  const foco = { fp: { value: new T.Vector3(0, -9, 0) }, fi: { value: 0 } };
  const conFoco = (m, vel, sat = 1) => {
    m.defines = { ...m.defines, SAT: sat.toFixed(2) };
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, foco);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform vec3 fp;uniform float fi;')
        .replace('#include <map_fragment>', `#include <map_fragment>
          ${vel ? '' : 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.3,.59,.11))),diffuseColor.rgb,SAT);'}
          float fd=distance(vW,fp);diffuseColor.rgb*=1.+fi*vec3(1.,.9,.74)*${vel ? '1.5' : '.5'}*exp(-fd*fd*22.);`);
    };
    return m;
  };
  const luz = {};
  grupos.forEach((g, i) => { luz[g] = conFoco(new T.MeshBasicMaterial({ map: luces[i], toneMapped: false }), true); });
  const STD = (c, ro, me, x = {}) => new T.MeshStandardMaterial({ color: c, roughness: ro, metalness: me, ...x });
  const L = (a) => new T.Color().setRGB(...a);
  const mat = {
    metal: STD(L([.83, .56, .22]), .24, 1, { envMapIntensity: 2.4 }), lacquer: STD(L([.006, .005, .005]), .14, 0, { envMapIntensity: 1.1 }),
    ribbon: STD(L([.78, .5, .14]), .4, .3), letra: STD(L([.83, .56, .22]), .3, 1, { emissive: L([1, .62, .24]), emissiveIntensity: .45 }),
    glass: STD(0x000000, .04, 0, { transparent: true, blending: T.AdditiveBlending, depthWrite: false, envMapIntensity: .22 }),
    led: new T.MeshBasicMaterial({ color: 0xffe3b8, toneMapped: false }), spot: new T.MeshBasicMaterial({ color: 0xfff3df, toneMapped: false }), ledf: new T.MeshBasicMaterial({ color: 0xffd9a0, toneMapped: false }), day: new T.MeshBasicMaterial({ color: 0xfff1dc, toneMapped: false }),
  };
  mat.vidrioG = mat.glass.clone(); mat.vidrioG.envMapIntensity = .04;      // sobre marfil el reflejo se lee como mancha
  mat.metalG = mat.metal.clone(); mat.metalG.envMap = envG; mat.metalG.envMapIntensity = 1.7;
  /* mármol: veteado horneado + reflejo de la sala dibujado aparte, pequeño y desenfocado */
  const espejo = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 0 });
  const uP = { tR: { value: espejo.texture }, res: { value: new T.Vector2(1, 1) }, kR: { value: 1 } };
  mat.floor = new T.MeshBasicMaterial({ map: piso, toneMapped: false });
  mat.floor.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uP);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;uniform sampler2D tR;uniform vec2 res;uniform float kR;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec2 su=gl_FragCoord.xy/res;vec3 rf=vec3(0.);float pt=0.;
        for(int i=-5;i<=5;i++){float w=exp(-float(i*i)*.09);rf+=w*textureLod(tR,su+vec2(0.,float(i)*.011),2.2).rgb;pt+=w;}
        float co=normalize(cameraPosition-vW).y;
        diffuseColor.rgb=diffuseColor.rgb*vec3(.26,.19,.13)+rf/pt*kR*mix(.10,.75,pow(1.-co,4.));`);
  };
  const prods = {}, tri = { n: 0 };
  esc.updateMatrixWorld();
  const mallas = []; glb.scene.updateMatrixWorld(true);
  glb.scene.traverse((m) => { if (m.isMesh) mallas.push(m); });
  for (const m of mallas) {
    let n = m; while (n && !/^(bake|metal|lacquer|floor|glass|glow|letra|prod)_/.test(n.name)) n = n.parent;
    if (!n) continue;
    const [k, g] = n.name.split('_'), mn = m.material?.name || '';
    tri.n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
    m.geometry.applyMatrix4?.call; m.updateMatrixWorld();
    if (k === 'prod') {
      const id = n.name, img = mn.replace(/\.\d+$/, ''), t = joya[img];
      if (!t) { console.warn('sin textura', id, mn); continue; }
      if (img[0] === 'c') t.wrapS = T.MirroredRepeatWrapping;
      m.material = conFoco(new T.MeshBasicMaterial({ map: t, transparent: img[0] !== 'l', depthWrite: img[0] === 'l', side: T.DoubleSide, toneMapped: false }), false, img[0] === 'l' ? 1 : 1.3);
      const c = new T.Box3().setFromObject(m), eje = new T.Group(); c.getCenter(eje.position);
      eje.attach(m); tramo[g].add(eje);
      const d = puntos.find((x) => x.n === id); prods[id] = d;
      Object.assign(d, { eje, base: eje.position.clone(), caja: c, k: 0, ancho: Math.max(c.max.x - c.min.x, c.max.z - c.min.z) });
      continue;
    }
    m.material = k === 'bake' ? luz[g] : k === 'metal' && g === 'girls' && mn !== 'ribbon' ? mat.metalG : k === 'glass' && g === 'girls' ? mat.vidrioG : mat[k === 'glow' ? mn.replace(/\.\d+$/, '') : mn === 'ribbon' ? 'ribbon' : k] || mat.led;
    m.renderOrder = k === 'glass' ? 5 : 0;
    m.userData.k = k; m.matrixAutoUpdate = false;
    (tramo[g] || tienda).attach(m); m.updateMatrix();
  }
  const reflejo = new T.Group(); reflejo.scale.y = -1;
  sala3.traverse((m) => { if (m.isMesh && ['bake', 'glow'].includes(m.userData.k)) { const c = new T.Mesh(m.geometry, m.material); c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); reflejo.add(c); } });
  for (const d of puntos) if (d.eje) { const m = d.eje.children[0], c = new T.Mesh(m.geometry, m.material); m.updateWorldMatrix(true, false); c.matrixAutoUpdate = false; c.matrix.copy(m.matrixWorld); reflejo.add(c); }
  reflejo.visible = false;
  esc.add(reflejo);

  /* lo lejano (tienda, puesto y tramos del otro lado) se dibuja aparte y se desenfoca al acercarse: foco en la joya, como con una cámara real */
  const lejano = new T.WebGLRenderTarget(8, 8, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, samples: 4 });
  const uF = { tF: { value: lejano.texture }, rad: { value: 0 }, asp: { value: 1 }, alto: { value: 1 } };
  const telon = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: uF, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,1.,1.);}',
    fragmentShader: `varying vec2 vU;uniform sampler2D tF;uniform float rad,asp,alto;
      void main(){vec3 c=vec3(0.);if(rad*alto<.75)c=textureLod(tF,vU,0.).rgb;else{float l=max(0.,log2(rad*alto*.42));
        for(int i=0;i<20;i++){float f=float(i),q=sqrt((f+.5)/20.)*rad,a=f*2.39996;c+=textureLod(tF,vU+vec2(cos(a)/asp,sin(a))*q,l).rgb;}c/=20.;}
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  telon.frustumCulled = false; telon.renderOrder = -10; esc.add(telon);

  /* cámara: orbita la isla mirando al centro. s = metros a lo largo del anillo (sin tope: da la vuelta), d = distancia a la vitrina */
  const { R: RAD, orden } = dat, est = {}, campos = ['s', 'd', 'z', 'mz', 'fov', 'sube', 'lado'];
  const vuelta = 2 * Math.PI * RAD, dif = (a, b) => { const x = (a - b) % vuelta; return x > vuelta / 2 ? x - vuelta : x < -vuelta / 2 ? x + vuelta : x; };
  const junto = (id, s) => s + dif(est[id].s, s);     // la copia de esa sección más próxima a s
  function encuadra() {
    const lejos = Math.min(1.5, Math.max(0, 1.25 - cam.aspect) * 1.6), rad = T.MathUtils.degToRad;
    for (const [k, c] of Object.entries(dat.camaras)) {
      const th = Math.tan(rad(c.fov) / 2), h = k === 'home';
      const v = cam.aspect > 1.78 ? th * 9 / 16 : th / Math.max(cam.aspect, h ? 1.1 : 1.05);
      est[k] = { s: c.s, d: c.d + (h ? 0 : lejos), z: c.z, mz: c.mz, fov: T.MathUtils.radToDeg(2 * Math.atan(v)), sube: h ? (cam.aspect > 1.9 ? -.07 : cam.aspect > 1.2 ? 0 : -.17) : cam.aspect > 1 ? .045 : -.02, lado: h && cam.aspect > 1.2 ? -.2 : 0 };
    }
  }
  const pose = {}, meta = {}, raton = { x: 0, y: 0, sx: 0, sy: 0 };
  let viaje = null, despierto = 60, ultima = 0;
  const cerca = (s) => orden.reduce((m, k) => (Math.abs(dif(est[k].s, s)) < Math.abs(dif(est[m].s, s)) ? k : m));
  function talla() {
    const w = raiz.clientWidth, h = raiz.clientHeight, b = uP.res.value;
    r.setPixelRatio(Math.min(devicePixelRatio, cfg.dpr)); r.setSize(w, h, false); r.getDrawingBufferSize(b);
    if (cfg.reflejo) espejo.setSize(Math.round(b.x * cfg.reflejo), Math.round(b.y * cfg.reflejo));
    if (cfg.fondo) lejano.setSize(Math.round(b.x * cfg.fondo), Math.round(b.y * cfg.fondo));
    cam.aspect = w / h; uF.asp.value = w / h; uF.alto.value = lejano.height; encuadra();
    if (!viaje) { const id = o.sala(), s = meta.s; Object.assign(meta, est[id]); if (s !== undefined) meta.s = id === 'home' ? s : junto(id, s); Object.assign(pose, meta); }
    despierta();
  }
  function aplica() { uP.kR.value = cfg.reflejo ? 1 : 0; telon.visible = !!cfg.fondo; talla(); }
  const despierta = () => { despierto = 40; };
  const finas = new Set();
  async function afina(g) {
    if (cfg.tex || finas.has(g) || !luz[g]) return;
    finas.add(g);
    const t = await tex(`${o.E}luz_${g}.webp`); r.initTexture(t);
    const v = luz[g].map; luz[g].map = t; v.dispose(); despierta();
  }
  function camina(id) {
    const b = { ...est[id], s: id === 'home' ? junto(cerca(meta.s), meta.s) : junto(id, meta.s) };
    afina(id); viaje?.fin();
    if (o.calma.matches) return new Promise((ok) => { o.canvas.style.opacity = 0; setTimeout(() => { salta(id); o.canvas.style.opacity = ''; ok(); }, 260); });
    const a = { ...meta }, ds = Math.abs(a.s - b.s), dd = Math.abs(a.d - b.d);
    return new Promise((ok) => {
      viaje = { id, a, b, t: 0, dur: Math.min(4.4, 1.25 + ds * .17 + dd * .12), aire: dd > 2 ? 0 : Math.min(.7, Math.max(0, ds - 1) * .10), fin: ok }; despierta();
    });
  }
  function salta(id) { viaje?.fin(); viaje = null; Object.assign(meta, est[id]); Object.assign(pose, meta); afina(id); despierta(); }

  /* puntero: pasar por encima, tocar y arrastrar de lado */
  const ray = new T.Raycaster(), pt = new T.Vector2(), caja = new T.Box3(), hit = new T.Vector3();
  function rayo(e) {
    const b = o.canvas.getBoundingClientRect();
    pt.set((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2);
    ray.setFromCamera(pt, cam);
  }
  function bajo(e) {
    if (viaje) return null;
    rayo(e);
    let mejor = null, dm = 9;
    for (const d of puntos) if (d.sid === o.sala() && d.eje) {
      caja.copy(d.caja).expandByScalar(.02);
      if (ray.ray.intersectBox(caja, hit)) { const x = ray.ray.distanceToPoint(d.base) / d.caja.getSize(hit).length(); if (x < dm) { dm = x; mejor = d; } }
    }
    return mejor;
  }
  function seccion(e) {                              // qué tramo del mostrador hay bajo el puntero
    if (viaje) return null;
    rayo(e);
    const { origin: q, direction: v } = ray.ray, A = v.x * v.x + v.z * v.z, B = q.x * v.x + q.z * v.z, C = q.x * q.x + q.z * q.z - RAD * RAD;
    const D = B * B - A * C; if (D < 0) return null;
    const t = (-B - Math.sqrt(D)) / A, x = q.x + v.x * t, z = q.z + v.z * t, y = q.y + v.y * t, s = Math.atan2(x, z) * RAD;
    if (y < 0 || y > 2.92) return null;
    const id = cerca(s); return id === o.sala() ? null : id;
  }
  const pan = { x0: null, s0: 0, movio: false, v: 0, x: 0, t: 0 };
  const metros = () => 2 * meta.d * Math.tan(T.MathUtils.degToRad(pose.fov) / 2) * cam.aspect / raiz.clientWidth;
  o.canvas.addEventListener('pointerdown', (e) => { if (e.button) return; Object.assign(pan, { x0: e.clientX, s0: meta.s, movio: false, v: 0, x: e.clientX, t: e.timeStamp }); });
  addEventListener('pointermove', (e) => {
    if (pan.x0 === null || viaje) return;
    const dx = e.clientX - pan.x0;
    if (!pan.movio && Math.abs(dx) > 8) { pan.movio = true; o.muestra(null); raiz.classList.add('is-arrastra'); }
    if (!pan.movio) return;
    const dt = Math.max(1, e.timeStamp - pan.t); pan.v = pan.v * .6 + (e.clientX - pan.x) / dt * .4; pan.x = e.clientX; pan.t = e.timeStamp;
    const casa = o.sala() === 'home'; meta.s = pan.s0 - dx * metros() * (casa ? .6 : 1);
    if (!casa) { const id = cerca(meta.s); if (id !== o.sala()) { afina(id); o.cruza(id); } }
    despierta();
  });
  const suelta = () => {
    if (pan.x0 === null) return;
    pan.x0 = null; raiz.classList.remove('is-arrastra');
    if (!pan.movio || viaje) return;
    const m = meta.s - pan.v * 220 * metros();
    if (o.sala() === 'home') meta.s = m;
    else {
      const i0 = orden.indexOf(cerca(pan.s0)), av = m - pan.s0;      // con un tercio de tramo basta para pasar al siguiente
      let id = cerca(m);
      if (!o.tactil && Math.abs(av) > .35 && orden.indexOf(id) === i0) id = orden[(i0 + Math.sign(av) + orden.length) % orden.length];
      if (id !== o.sala()) o.cruza(id);
      const c = junto(id, m); meta.s = o.tactil ? T.MathUtils.clamp(m, c - .8, c + .8) : c; meta.d = est[id].d;
    }
    despierta();
  };
  addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
  if (!o.tactil) {
    o.canvas.addEventListener('pointermove', (e) => {
      const b = o.canvas.getBoundingClientRect(); raton.x = (e.clientX - b.left) / b.width * 2 - 1; raton.y = (e.clientY - b.top) / b.height * 2 - 1; despierta();
      if (pan.movio && pan.x0 !== null) return;
      const d = bajo(e), s = d ? null : seccion(e); raiz.classList.toggle('is-sobre', !!(d || s)); o.muestra(d); o.senala(s);
    });
    o.canvas.addEventListener('pointerleave', () => { raton.x = raton.y = 0; o.muestra(null); o.senala(null); despierta(); });
  }
  o.canvas.addEventListener('click', (e) => {
    if (pan.movio) return;
    const d = bajo(e); if (d) return o.tactil ? o.muestra(d) : o.abre(d);
    if (o.tactil && o.activo()) return o.muestra(null);
    const s = seccion(e); if (s) o.ir(s);
  });
  o.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); vivo = false; r.setAnimationLoop(null); o.rinde(); });

  /* bucle: solo dibuja cuando algo cambia, y baja de nivel si el equipo no llega */
  const med = { cuadros: [], carga: 0, pasadas: 0 }; let lentos = 0, cuenta = 0, dia = false;
  const eu = new T.Euler(0, 0, 0, 'YXZ'), p2 = new T.Vector3(), der = new T.Vector3();
  function cuadro(ahora) {
    const crudo = ahora - ultima; ultima = ahora;
    if (despierto <= 0 && !viaje) { cuenta = 0; return; }
    const dt = Math.min(.05, crudo / 1000); despierto--;
    if (++cuenta > 5 && crudo < 500) { med.cuadros.push(crudo); if (med.cuadros.length > 4000) med.cuadros.shift(); lentos = T.MathUtils.lerp(lentos, crudo, .04); }
    if (lentos > 30 && cuenta > 50 && !q_fijo) { const s = { alto: 'medio', medio: 'bajo' }[cfg.nombre]; lentos = 16; cuenta = 0; if (s) { cfg = { ...NIVEL[s], nombre: s }; aplica(); } else { vivo = false; r.setAnimationLoop(null); o.rinde(); return; } }
    if (viaje) {
      viaje.t = Math.min(1, viaje.t + dt / viaje.dur);
      const s = suave(viaje.t);
      for (const c of campos) meta[c] = T.MathUtils.lerp(viaje.a[c], viaje.b[c], s);
      meta.d += Math.sin(Math.PI * s) * viaje.aire; despierto = 60;
      med.pasadas = 0;
      if (viaje.t === 1) { const f = viaje.fin; viaje = null; f(); }
    }
    const k = 1 - Math.exp(-dt * (pan.x0 !== null && pan.movio ? 16 : 7));
    for (const c of campos) pose[c] += (meta[c] - pose[c]) * k;
    if (Math.abs(meta.s - pose.s) > .002) despierta();
    /* la piel clara entra solo cuando la cámara ya está frente a Pulsman Girls */
    const ya = (!viaje || viaje.id === 'girls') && o.sala() === 'girls' && Math.abs(dif(pose.s, est.girls.s)) < .3 && pose.d - est.girls.d < .4;
    if (ya !== dia) { dia = ya; o.dia(ya); }
    const kr = 1 - Math.exp(-dt * 3.5), m = o.calma.matches ? 0 : 1;
    raton.sx += (raton.x * m - raton.sx) * kr; raton.sy += (raton.y * m - raton.sy) * kr;
    const an = pose.s / RAD, rc = RAD + pose.d;
    der.set(Math.cos(an), 0, -Math.sin(an));
    cam.position.set(rc * Math.sin(an), pose.z - raton.sy * .035, rc * Math.cos(an)).addScaledVector(der, raton.sx * .07);
    cam.quaternion.setFromEuler(eu.set(Math.atan2(pose.mz - pose.z, pose.d + .1) - raton.sy * .012, an - raton.sx * .026, 0));
    cam.fov = pose.fov;
    const W = raiz.clientWidth, H = raiz.clientHeight; cam.setViewOffset(W, H, W * pose.lado, H * pose.sube, W, H); cam.updateMatrixWorld();
    uF.rad.value = .0085 * T.MathUtils.smoothstep(4.6 - pose.d, 0, 2.1);
    const ac = o.activo();
    for (const d of puntos) if (d.eje && (d.sid === o.sala() || d.k > .001)) {
      const v = d === ac ? 1 : 0; d.k += (v - d.k) * (1 - Math.exp(-dt * 8)); if (Math.abs(v - d.k) > .002) despierta();
      p2.copy(cam.position).sub(d.base).setY(0).normalize();
      d.eje.position.copy(d.base).addScaledVector(p2, d.k * .045); d.eje.position.y += d.k * .022;
      p2.copy(d.base).project(cam); d.sx = (p2.x + 1) / 2 * W; d.sy = (1 - p2.y) / 2 * H;
      p2.copy(der).multiplyScalar(d.ancho / 2).add(d.base).project(cam); d.r = Math.abs((p2.x + 1) / 2 * W - d.sx);
      d.b.style.left = d.sx + 'px'; d.b.style.top = d.sy + 'px';
    }
    if (ac?.eje) { foco.fp.value.lerp(ac.eje.position, foco.fi.value < .05 ? 1 : .2); o.fichaEn(ac); }
    foco.fi.value += ((ac ? 1 : 0) - foco.fi.value) * (1 - Math.exp(-dt * 6));
    dibuja();
  }
  function pasa(destino, ver) {
    const lejos = ver === 'lejos', todo = ver === 'sala' && !cfg.fondo;
    sala3.visible = ver !== 'reflejo'; reflejo.visible = ver === 'reflejo'; telon.visible = ver === 'sala' && !!cfg.fondo;
    tienda.visible = lejos || todo;
    for (const k of orden) tramo[k].visible = todo || (Math.abs(dif(pose.s, est[k].s)) < dat.paso * 1.5) !== lejos;   // el cambio de capa ocurre fuera de cuadro
    if (destino) uP.res.value.set(destino.width, destino.height); else r.getDrawingBufferSize(uP.res.value);
    r.setRenderTarget(destino); r.render(esc, cam); med.llamadas += r.info.render.calls; med.tris += r.info.render.triangles; r.info.reset();
  }
  let par = false;                                   // en equipos medios el reflejo se refresca un cuadro sí y otro no
  function dibuja() {
    med.llamadas = med.tris = 0;
    if (cfg.reflejo && (cfg.nombre === 'alto' || (par = !par)) && (viaje || o.sala() === 'home' || pan.x0 !== null || med.pasadas++ < 3)) pasa(espejo, 'reflejo');      // de cerca el piso apenas asoma, y desenfocado
    if (cfg.fondo) pasa(lejano, 'lejos');
    pasa(null, 'sala');
  }
  const q_fijo = new URLSearchParams(location.search).has('fijo');
  aplica(); new ResizeObserver(talla).observe(raiz);
  let enPantalla = true, vivo = true;                // fuera de pantalla o con la pestaña oculta no se dibuja nada
  const pausa = () => { if (!vivo) return; r.setAnimationLoop(document.hidden || !enPantalla ? null : cuadro); ultima = performance.now(); cuenta = 0; despierta(); };
  const tG = performance.now(); await r.compileAsync(esc, cam); const tC = performance.now(); dibuja(); r.getContext().finish();
  med.carga = Math.round(performance.now() - t0); Object.assign(med, { descarga: Math.round(tD - t0), arma: Math.round(tG - tD), compila: Math.round(tC - tG), primer: Math.round(performance.now() - tC) }); med.triangulos = Math.round(tri.n);
  document.addEventListener('visibilitychange', pausa);
  new IntersectionObserver(([e]) => { enPantalla = e.isIntersecting; pausa(); }).observe(raiz);
  pausa();
  (window.requestIdleCallback || setTimeout)(async () => { for (const g of ['pulseras', 'cadenas', 'girls', 'centro', 'fondoa', 'fondoc', 'ice', 'regalos', 'exclusivas', 'ofertas', 'fondob', 'room']) await afina(g); });
  if (new URLSearchParams(location.search).has('modo')) window.__visor = { med, r, pose, info: () => ({ nivel: cfg.nombre, dpr: r.getPixelRatio(), texturas: r.info.memory.textures, ...med, cuadros: undefined }) };
  return { camina, salta, despierta };
}
