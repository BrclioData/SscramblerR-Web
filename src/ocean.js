import { seedRandom } from './island-geometry.js';

const TAU = Math.PI * 2;

// A seamless, mipmapped height/crest field. Both wave scales reuse the same small texture.
function rippleTexture(T) {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x * TAU) / size,
        v = (y * TAU) / size;
      const bend = Math.sin(2 * u + v) + 0.48 * Math.sin(3 * u - 2 * v) + 0.31 * Math.sin(u + 4 * v);
      const swell = Math.sin(6 * v + u + 1.06 * bend);
      const ripple = Math.sin(13 * v - 2 * u + 2.13 * bend + 0.7 * swell);
      const cross = Math.sin(9 * v + 4 * u - 0.9 * bend);
      const patch = (Math.cos(3 * u - v) + Math.cos(u + 2 * v) + Math.sin(4 * u + v)) / 3;
      const crest = 0.5 * swell + 0.32 * ripple + 0.18 * cross;
      const idx = (y * size + x) * 4;
      data[idx] = Math.round(127.5 * (1 + crest));
      data[idx + 1] = Math.round(127.5 * (1 + patch));
      data[idx + 2] = Math.round(127.5 * (1 + 0.6 * ripple + 0.4 * swell));
      data[idx + 3] = 255;
    }
  }
  const texture = new T.DataTexture(data, size, size, T.RGBAFormat);
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.minFilter = T.LinearMipmapLinearFilter;
  texture.magFilter = T.LinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const waterVertex = `
  uniform float clock;
  varying vec3 worldPoint;
  void main() {
    vec3 p = position;
    float swell = sin(p.x*.42 + p.z*.63 + clock*.75);
    float cross = sin(p.z*.91 - p.x*.23 - clock*.51);
    p.y += .038*swell + .017*cross;
    vec4 world = modelMatrix * vec4(p, 1.);
    worldPoint = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const waterFragment = `
  uniform float clock;
  uniform sampler2D ripples;
  uniform vec3 houseLights, moonDirection;
  uniform vec3 deepColor, shelfColor, mistColor, foamColor, lampColor;
  varying vec3 worldPoint;

  float shoreDistance(vec2 p) {
    vec2 local = p / vec2(13.05, 8.07);
    float a = atan(local.y, local.x);
    float rim = 1. + .089*cos(3.*a+.5) + .059*sin(5.*a-.1) + .032*cos(9.*a+.65);
    return (length(local) - rim*(1.116+.012*sin(a*13.)+.015*sin(a*8.))) * length(vec2(13.05*cos(a), 8.07*sin(a)));
  }

  float hashCell(vec2 cell) {
    vec3 h = fract(vec3(cell.xyx)*.1031);
    h += dot(h, h.yzx + 33.33);
    return fract((h.x+h.y)*h.z);
  }

  // Broken, gently bowed highlights on individual wave faces. Row offsets hide repetition.
  float waveGlints(vec2 p, vec2 spacing, float seed) {
    vec2 uv = p/spacing;
    uv.x += hashCell(vec2(floor(uv.y),seed));
    vec2 cell = floor(uv);
    vec2 local = fract(uv) - .5;
    float variation = hashCell(cell+seed);
    local.x -= (hashCell(cell.yx+seed+18.)-.5)*.19;
    float extent = mix(.10,.36,variation);
    float taper = 1.-smoothstep(extent*.43,extent,abs(local.x));
    float curve = .09*(1.-min(1.,local.x*local.x/(extent*extent)));
    float center = (hashCell(cell+seed+64.)-.5)*.38 + curve + .018*sin(clock*.66+variation*26.);
    float pixel = clamp(fwidth(p.y/spacing.y),.009,.32);
    float thickness = .024 + .034*variation;
    float weight = (1.-smoothstep(thickness,thickness+pixel,abs(local.y-center))) * thickness/(thickness+pixel*.40);
    return weight*taper*smoothstep(.35,.80,variation);
  }

  // Project a window's virtual image onto the water and break it into ripple glints.
  float reflection(vec3 light, float width, float lengthwise) {
    vec2 toEye = cameraPosition.xz - light.xz;
    vec2 direction = normalize(toEye);
    vec2 center = light.xz + toEye * light.y / (max(.2, cameraPosition.y) + light.y);
    vec2 d = worldPoint.xz - center;
    vec2 ellipse = vec2(dot(d, vec2(direction.y, -direction.x))/width, dot(d, direction)/lengthwise);
    return exp(-dot(ellipse, ellipse));
  }

  void main() {
    vec2 p = worldPoint.xz;
    float radius = length(p);
    float distanceToShore = shoreDistance(p);
    vec4 wide = texture2D(ripples, p*.040 + vec2(clock*.003, -clock*.008));
    vec2 drift = vec2(wide.g*.038 + clock*.0045, wide.r*.028 + clock*.009);
    vec4 fine = texture2D(ripples, vec2(p.x*.061 + p.y*.009, p.y*.086 - p.x*.015) + drift);
    float facets = .60*wide.r + .40*fine.r;
    float shallows = 1.-smoothstep(.15, 5.8, distanceToShore + wide.g*.46);
    vec4 capillary = texture2D(ripples, vec2(p.x*.147 + p.y*.031, p.y*.235-p.x*.028) + drift*.51);
    vec3 toEye = normalize(cameraPosition - worldPoint);
    float surfaceHeight = .120*wide.r + .047*fine.r + .013*capillary.r;
    vec2 ddx = dFdx(p), ddy = dFdy(p);
    float area = ddx.x*ddy.y-ddx.y*ddy.x;
    float hx = dFdx(surfaceHeight), hy = dFdy(surfaceHeight);
    vec2 gradient = vec2(hx*ddy.y-hy*ddx.y, ddx.x*hy-ddy.x)/(sign(area)*max(abs(area),.000001));
    vec3 facetNormal = normalize(vec3(-gradient.x,1.,-gradient.y));
    vec3 reflectedSky = reflect(-toEye, facetNormal);
    float fresnel = .08 + .92*pow(1.-clamp(dot(toEye,facetNormal),0.,1.),3.);
    vec3 water = mix(deepColor, shelfColor, .77*shallows+.045*wide.g);
    float patches = texture2D(ripples, p*.014).g;
    water *= .73 + facets*.39 + patches*.24;
    float skyBand = smoothstep(-.08,.33, reflectedSky.y);
    water += vec3(.010,.048,.106)*fresnel*(.36+skyBand*.96);
    float horizon = smoothstep(42.,210.,radius);
    water = mix(water,mistColor,horizon*.84);
    float shallowVeins = pow(max(0.,1.-abs(fine.r*2.-1.)),12.)*.50 + pow(max(0.,1.-abs(capillary.r*2.-1.)),16.)*.30;
    water += shelfColor*shallowVeins*shallows*.21;
    water *= 1.-.24*exp(-max(0.,distanceToShore)*1.06);

    vec2 brush = vec2(p.x*.985 + p.y*.17, p.y*.985 - p.x*.17);
    float longMark = waveGlints(brush + vec2(.025,-.093)*clock, vec2(2.75,.52), 7.);
    float shortMark = waveGlints(brush + vec2(-.023,-.057)*clock, vec2(1.40,.30), 35.);
    float windZone = .20 + .80*smoothstep(.24,.78,wide.g*.64 + fine.g*.36);
    float wind = smoothstep(.66,.92,facets);
    float brushlight = (longMark*.073 + shortMark*.049)*windZone;
    water += foamColor*(brushlight + wind*.019)*(1.-horizon*.91);
    vec3 halfVector = normalize(toEye + moonDirection);
    float gloss = max(0.,dot(halfVector,facetNormal));
    float moonSpecular = pow(gloss,550.)*.52 + pow(gloss,1800.)*.56;
    float moonScatter = pow(gloss,58.)*(.025+.062*longMark);
    water += vec3(.35,.67,1.)*(moonSpecular*(.38+.62*capillary.g)+moonScatter)*(.35+.65*fresnel);

    vec4 flecks = texture2D(ripples, p*.185 + vec2(-.13,.21+clock*.003));
    float brokenEdge = distanceToShore + .15*sin(p.x*2.4+p.y*1.6+clock*.49)
                      + .20*(fine.g-.5) + .13*(flecks.r-.5);
    float wetRim = abs(brokenEdge - .20 - .24*wide.g);
    float wash = 1.-smoothstep(.028,.095+fwidth(brokenEdge)*.55,wetRim);
    float fringe = abs(brokenEdge - .73 - .54*fine.g - .14*sin(clock*.55+p.y));
    float second = 1.-smoothstep(.014,.065+fwidth(brokenEdge)*.45,fringe);
    float gaps = smoothstep(.31,.76,flecks.g*.76+fine.g*.24);
    float surf = wash*gaps*.83 + second*smoothstep(.46,.82,flecks.r)*gaps*.56;
    float spindrift = exp(-abs(brokenEdge-.25)*2.35)*smoothstep(.65,.90,flecks.r)*gaps;
    water = mix(water, foamColor, clamp(surf+spindrift*.26,0.,.78));

    float warmth = houseLights.x*reflection(vec3(-4.,4.35,3.65), 1.35, 4.0)
                 + houseLights.z*reflection(vec3(7.8,3.30,4.4), 1.12, 3.7)
                 + houseLights.y*reflection(vec3(4.,5.2,-3.), 1.05, 3.7)*.73
                 + reflection(vec3(-14.01,4.14,-2.65), .63, 4.1)*.76
                 + reflection(vec3(-8.0,2.0,6.1), .45, 2.3)*.56;
    float flicker = smoothstep(.58,.88,wide.b*.47+fine.r*.53);
    float gold = .018 + flicker*flicker*.27 + (longMark*.85 + shortMark*.76)*(.38+.62*wide.r);
    water = mix(water, lampColor, min(.81,warmth*gold));

    float alpha = 1.-smoothstep(185.,267.,radius);
    if(alpha<.006) discard;
    gl_FragColor = vec4(water, alpha);
    #include <colorspace_fragment>
  }
`;

// Concentric geometry keeps displacement fine near the island and inexpensive far out.
function waterGeometry(T) {
  const slices = 104,
    bands = 62;
  const points = [0, 0, 0],
    triangles = [];
  for (let j = 1; j <= bands; j++) {
    const t=j/bands;
    const radius = t<.68 ? 29*(t/.68)**1.15 : 29+245*((t-.68)/.32)**1.72;
    const offset = (j % 2) * 0.5;
    const row = 1 + (j - 1) * slices;
    for (let i = 0; i < slices; i++) {
      const angle = ((i + offset) * TAU) / slices;
      points.push(radius * Math.cos(angle), 0, radius * Math.sin(angle));
      const current = row + i,
        next = row + ((i + 1) % slices);
      if (j === 1) triangles.push(0, next, current);
      else {
        const prev = current - slices,
          prevNext = next - slices;
        triangles.push(prev, next, current, prev, prevNext, next);
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setIndex(triangles);
  geometry.computeBoundingSphere();
  return geometry;
}

function buildHeadlands(T) {
  const rng = seedRandom(72911);
  const vertices = [],
    colors = [],
    indices = [];
  const layers = [
    { count: 12, radius: 155, height: 9.8, offset: .24, color: '#345a80' },
    { count: 9, radius: 107, height: 5.2, offset: -.19, color: '#20486c' },
  ];
  for (const layer of layers) {
    for (let i = 0; i < layer.count; i++) {
      const angle = ((i + layer.offset + 0.12 * (rng() - 0.5)) * TAU) / layer.count;
      const radius = layer.radius + rng() * 4;
      const dx = Math.cos(angle),
        dz = Math.sin(angle);
      const width = layer.radius*(.19+rng()*.17),
        depth = layer.radius*(.036+rng()*.058);
      const amplitude = layer.height * (0.55 + rng() * 0.85);
      const phase = rng() * 6,
        tint = new T.Color(layer.color);
      const offset = vertices.length / 3;
      const columns = 75,
        rows = 7;
      for (let c = 0; c <= columns; c++) {
        const u = (c / columns - 0.5) * 2;
        const taper = Math.max(0, 1 - u * u);
        const crest =
          0.76 +
          0.23 * Math.sin(7 * u + phase) +
          0.19 * Math.sin(14.1 * u - phase) +
          0.10 * Math.sin(29 * u + phase) + .046*Math.sin(64.2*u+phase*.67);
        const spine = depth * 0.18 * Math.sin(u * 4 + phase);
        for (let j = 0; j <= rows; j++) {
          const v = (j / rows - 0.5) * 2;
          const across = v * Math.sqrt(taper) * depth + spine;
          const h = taper * (1 - v * v) * amplitude * (crest + (rng() - 0.5) * 0.14);
          vertices.push(
            dx * (radius + across) - dz * u * width,
            h - 0.14,
            dz * (radius + across) + dx * u * width,
          );
          const shade = 0.83 + 0.18 * (1 - Math.abs(v)) + 0.12 * (rng() - 0.5) + 0.14 * (v + 1) * 0.5;
          colors.push(tint.r * shade, tint.g * shade, tint.b * shade);
          if (c < columns && j < rows) {
            const a = offset + c * (rows + 1) + j,
              b = a + rows + 1;
            indices.push(a, a + 1, b, b, a + 1, b + 1);
          }
        }
      }
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  const material = new T.ShaderMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    forceSinglePass: true,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec3 ink;
      varying float visibility;
      void main() {
        vec4 world = modelMatrix*vec4(position,1.);
        float side = dot(normalize(world.xz), normalize(cameraPosition.xz));
        visibility = (1.-smoothstep(-.38,.23,side)) * smoothstep(-.20,.36,world.y);
        ink = color;
        gl_Position = projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: `
      varying vec3 ink;
      varying float visibility;
      void main() {
        if(visibility<.004) discard;
        gl_FragColor=vec4(ink,visibility*.80);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.name = 'Distant coastal hills';
  mesh.renderOrder = 1;
  return mesh;
}

function scatteredRocks(T) {
  const rng = seedRandom(41382);
  const clusters = [
    [-14.8, 4.9],
    [-12.8, 10.8],
    [2.8, 12.25],
    [15.5, -5.4],
    [6, -10.1],
    [-3, -12.5],
    [15.8, 5.7],
  ];
  const count = clusters.length * 3;
  const material = new T.MeshStandardMaterial({ roughness: 1, flatShading: true });
  const instances = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), material, count);
  const stone = new T.Object3D();
  const palette = ['#647a7b', '#536a6c', '#798c87', '#475d65'];
  let index = 0;
  for (const [x, z] of clusters) {
    for (let i = 0; i < 3; i++) {
      const size = i === 0 ? 0.43 + rng() * 0.23 : 0.14 + rng() * 0.22;
      stone.position.set(x + (rng() - 0.5) * 1.6, -0.07 + size * 0.12, z + (rng() - 0.5) * 1.15);
      stone.scale.set(size * 1.3, size * 0.75, size);
      stone.rotation.set(rng() * 0.3, rng() * TAU, rng() * 0.3);
      stone.updateMatrix();
      instances.setMatrixAt(index, stone.matrix);
      instances.setColorAt(index++, new T.Color(palette[Math.floor(rng() * palette.length)]));
    }
  }
  instances.name = 'Offshore skerries';
  instances.computeBoundingSphere();
  return instances;
}

export function createOcean(THREE) {
  const group = new THREE.Group();
  group.name = 'Sea and distant archipelago';
  const uniforms = {
    clock: { value: 0 },
    houseLights: { value: new THREE.Vector3(1, 1, 1) },
    moonDirection: {value:new THREE.Vector3(-.36,.19,-1).normalize()},
    ripples: { value: rippleTexture(THREE) },
    deepColor: { value: new THREE.Color('#0d2e4b') },
    shelfColor: { value: new THREE.Color('#2d8990') },
    mistColor: { value: new THREE.Color('#214868') },
    foamColor: { value: new THREE.Color('#b5dcdd') },
    lampColor: { value: new THREE.Color('#f1bd76') },
  };
  const water = new THREE.Mesh(
    waterGeometry(THREE),
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      transparent: true,
      depthWrite: false,
    }),
  );
  water.name = 'Moving seawater';
  water.position.y = -0.06;
  group.add(water, buildHeadlands(THREE), scatteredRocks(THREE));
  return {
    group,
    update(timeSeconds) {
      uniforms.clock.value = timeSeconds;
    },
    setMoonDirection(x,y,z) {
      uniforms.moonDirection.value.set(x,y,z).normalize();
    },
    setHouseLights(library, studio, cottage) {
      uniforms.houseLights.value.set(Number(library), Number(studio), Number(cottage));
    },
  };
}
