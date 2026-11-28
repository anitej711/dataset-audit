// Stylised drawings of six well-known match balls (our own sketches, not official artwork), built from simple sphere
// geometry: patterns are laid out on a unit sphere, turned to a viewing angle and projected. Everything is computed
// once when the home chunk loads, so no ball artwork ships in the bundle.

type V3 = [number, number, number];

const R = 100; // drawing radius; the ball is centred on (0, 0)

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => mul(a, 1 / Math.hypot(a[0], a[1], a[2]));

/** Points along the shorter great-circle arc from a to b (both on the unit sphere). */
function arc(a: V3, b: V3, steps = 8): V3[] {
  return Array.from({ length: steps + 1 }, (_, i) => norm(add(mul(a, 1 - i / steps), mul(b, i / steps))));
}

/** Two unit vectors at right angles to each other and to n: a frame for drawing around the point n. */
function frame(n: V3): [V3, V3] {
  const helper: V3 = Math.abs(n[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm(cross(n, helper));
  return [u, cross(n, u)];
}

/** A small circle of angular radius r around n, from angle t0 to t1 (radians). */
function ring(n: V3, r: number, t0 = 0, t1 = Math.PI * 2, steps = 40): V3[] {
  const [u, w] = frame(n);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = t0 + ((t1 - t0) * i) / steps;
    return add(mul(n, Math.cos(r)), add(mul(u, Math.sin(r) * Math.cos(t)), mul(w, Math.sin(r) * Math.sin(t))));
  });
}

/** Rotation about x, then y, then z (radians). */
function turn(ax: number, ay: number, az: number) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  return ([x, y, z]: V3): V3 => {
    const y1 = y * cx - z * sx;
    const z1 = y * sx + z * cx;
    const x2 = x * cy + z1 * sy;
    const z2 = -x * sy + z1 * cy;
    return [x2 * cz - y1 * sz, x2 * sz + y1 * cz, z2];
  };
}

const f1 = (n: number) => (Math.round(n * 10) / 10).toString();

/** Filled shape: points on the far side are pushed onto the rim, so a shape that wraps round the ball is cut off there. */
function fillPath(pts: V3[]): string {
  return (
    pts
      .map(([x, y, z], i) => {
        const k = z >= 0 ? 1 : 1 / Math.max(1e-6, Math.hypot(x, y));
        return `${i ? "L" : "M"}${f1(x * k * R)} ${f1(-y * k * R)}`;
      })
      .join("") + "Z"
  );
}

/** Line: only the parts on the near side are drawn. */
function strokePath(pts: V3[]): string {
  let d = "";
  let on = false;
  for (const [x, y, z] of pts) {
    if (z < 0) {
      on = false;
      continue;
    }
    d += `${on ? "L" : "M"}${f1(x * R)} ${f1(-y * R)}`;
    on = true;
  }
  return d;
}

export interface Shape {
  d: string;
  fill?: string;
  stroke?: string;
  width?: number;
}
export interface BallDesign {
  key: string;
  name: string;
  /** Short note on when it was used (shown under the drawing). */
  when: string;
  maker: "Adidas" | "Nike";
  shapes: Shape[];
}

/* -------------------------------------------------------------- the classic 32-panel layout */

const PHI = (1 + Math.sqrt(5)) / 2;
const ICO: V3[] = [
  [0, 1, PHI], [0, -1, PHI], [0, 1, -PHI], [0, -1, -PHI],
  [1, PHI, 0], [-1, PHI, 0], [1, -PHI, 0], [-1, -PHI, 0],
  [PHI, 0, 1], [-PHI, 0, 1], [PHI, 0, -1], [-PHI, 0, -1],
];
/** Each icosahedron vertex's five neighbours, in order around it. */
const NEIGH: number[][] = ICO.map((v, i) => {
  const n = norm(v);
  const [u, w] = frame(n);
  return ICO.map((_, j) => j)
    .filter((j) => j !== i && Math.abs(dot(sub(ICO[j]!, v), sub(ICO[j]!, v)) - 4) < 1e-6)
    .sort((a, b) => {
      const da = sub(ICO[a]!, v);
      const db = sub(ICO[b]!, v);
      return Math.atan2(dot(da, w), dot(da, u)) - Math.atan2(dot(db, w), dot(db, u));
    });
});
/** The point a third of the way from vertex i to vertex j: a corner of pentagon i. */
const third = (i: number, j: number) => norm(add(ICO[i]!, mul(sub(ICO[j]!, ICO[i]!), 1 / 3)));

const PENTAGONS: V3[][] = ICO.map((_, i) => NEIGH[i]!.map((j) => third(i, j)));
const SEAMS: V3[][] = [
  ...PENTAGONS.flatMap((p) => p.map((a, k) => arc(a, p[(k + 1) % 5]!, 6))),
  ...ICO.flatMap((_, i) => NEIGH[i]!.filter((j) => j > i).map((j) => arc(third(i, j), third(j, i), 6))),
];

/* -------------------------------------------------------------- the six balls */

function telstar(): BallDesign {
  const t = turn(0.35, 0.5, 0.1);
  return {
    key: "telstar",
    name: "Adidas Telstar",
    when: "1970 World Cup",
    maker: "Adidas",
    shapes: [
      ...PENTAGONS.map((p) => ({ d: fillPath(p.map(t)), fill: "#15171c" })),
      ...SEAMS.map((s) => ({ d: strokePath(s.map(t)), stroke: "#8d939e", width: 1.1 })),
    ],
  };
}

function tango(): BallDesign {
  const t = turn(-0.4, 0.25, 0.3);
  const shapes: Shape[] = SEAMS.map((s) => ({ d: strokePath(s.map(t)), stroke: "#c9ced6", width: 0.9 }));
  // Twelve circles, each broken where it crosses the seams that run out from its pentagon.
  ICO.forEach((v, i) => {
    const n = norm(v);
    const [u, w] = frame(n);
    const angles = NEIGH[i]!.map((j) => {
      const d = sub(ICO[j]!, v);
      return Math.atan2(dot(d, w), dot(d, u));
    });
    angles.forEach((a, k) => {
      let b = angles[(k + 1) % 5]!;
      if (b < a) b += Math.PI * 2;
      const gap = 0.13;
      shapes.push({ d: strokePath(ring(n, 0.43, a + gap, b - gap, 14).map(t)), stroke: "#15171c", width: 11 });
    });
  });
  return { key: "tango", name: "Adidas Tango", when: "1978 World Cup", maker: "Adidas", shapes };
}

function aerow(): BallDesign {
  const t = turn(0.5, -0.3, 0.55);
  const view = (p: V3) => p; // the ring is laid out facing the viewer, not turned with the panels
  const axis = norm([-0.5, 0.78, 0.38]);
  const band = (r0: number, r1: number) => [...ring(axis, r0, 0, Math.PI * 2, 90), ...ring(axis, r1, 0, Math.PI * 2, 90).reverse()];
  return {
    key: "aerow",
    name: "Nike Total 90 Aerow",
    when: "2004",
    maker: "Nike",
    shapes: [
      ...SEAMS.map((s) => ({ d: strokePath(s.map(t)), stroke: "#cfd3da", width: 0.9 })),
      { d: fillPath(band(1.4, 1.74).map(view)), fill: "#17223b" },
      { d: strokePath(ring(axis, 1.33, 0, Math.PI * 2, 90).map(view)), stroke: "#e0a526", width: 3.2 },
      { d: strokePath(ring(axis, 1.81, 0, Math.PI * 2, 90).map(view)), stroke: "#e0a526", width: 3.2 },
    ],
  };
}

function jabulani(): BallDesign {
  const t = turn(Math.PI / 4 + 0.22, -0.5, 0.3); // turns one triangle (round [1, 1, 1]) to face the viewer
  const colours = ["#e4002b", "#ff8200", "#ffcd00", "#3aaa35", "#0072ce", "#6c2c91", "#15171c"];
  const shapes: Shape[] = [];
  const centres: V3[] = [norm([1, 1, 1]), norm([1, -1, -1]), norm([-1, 1, -1]), norm([-1, -1, 1])];
  centres.forEach((c, g) => {
    const [u, w] = frame(c);
    // Each of the four triangles is three sides of three parallel stripes in different colours.
    for (let stripe = 0; stripe < 3; stripe++) {
      const r = 0.78 - stripe * 0.09;
      const corner = (k: number) => {
        const a = (k * 2 * Math.PI) / 3 + g * 0.7;
        return norm(add(mul(c, Math.cos(r)), add(mul(u, Math.sin(r) * Math.cos(a)), mul(w, Math.sin(r) * Math.sin(a)))));
      };
      for (let k = 0; k < 3; k++) {
        const a = corner(k);
        const b = corner(k + 1);
        // Bow each side inwards a little, through a point pulled towards the centre.
        const mid = norm(add(mul(norm(add(a, b)), 0.8), mul(c, 0.2)));
        shapes.push({
          d: strokePath([...arc(a, mid, 10), ...arc(mid, b, 10).slice(1)].map(t)),
          stroke: colours[(g * 2 + k * 3 + stripe) % colours.length],
          width: stripe === 0 ? 6 : 4,
        });
      }
    }
  });
  return { key: "jabulani", name: "Adidas Jabulani", when: "2010 World Cup", maker: "Adidas", shapes };
}

function brazuca(): BallDesign {
  const t = turn(0.45, 0.65, 0.15);
  const colours = ["#f58220", "#00a651", "#0072bc", "#15171c"];
  const shapes: Shape[] = [];
  const corners: V3[] = [];
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) corners.push(norm([x, y, z]));
  let e = 0;
  corners.forEach((a, i) =>
    corners.forEach((b, j) => {
      if (j <= i || Math.abs(dot(a, b) - 1 / 3) > 1e-6) return; // the 12 cube edges
      // A wavy seam along each edge, as on the six propeller-shaped panels.
      const axis = norm(cross(a, b));
      const seam = arc(a, b, 24).map((p, k) => norm(add(p, mul(axis, 0.16 * Math.sin((k / 24) * Math.PI * 2)))));
      const ribbon = seam.map((p) => norm(add(p, mul(axis, 0.09))));
      shapes.push({ d: strokePath(ribbon.map(t)), stroke: colours[e % colours.length], width: 13 });
      shapes.push({ d: strokePath(seam.map(t)), stroke: "#15171c", width: 1.6 });
      e++;
    }),
  );
  return { key: "brazuca", name: "Adidas Brazuca", when: "2014 World Cup", maker: "Adidas", shapes };
}

function flight(): BallDesign {
  const t = turn(-0.3, 0.4, 0.9);
  const a1 = norm([0.3, 1, 0.2]);
  const a2 = norm([1, -0.2, 0.5]);
  const shapes: Shape[] = [];
  // Fine grooves round one axis.
  for (const r of [0.35, 0.6, 0.85, 1.1, 2.05, 2.3, 2.55, 2.8]) {
    shapes.push({ d: strokePath(ring(a1, r, 0, Math.PI * 2, 60).map(t)), stroke: "#c3c9d3", width: 1.2 });
  }
  // Bold part-bands in deep blue and pink.
  const band = (axis: V3, r0: number, r1: number, t0: number, t1: number) => [
    ...ring(axis, r0, t0, t1, 40),
    ...ring(axis, r1, t0, t1, 40).reverse(),
  ];
  shapes.push({ d: fillPath(band(a1, 1.42, 1.72, 0, Math.PI * 2).map(t)), fill: "#1e2a78" });
  shapes.push({ d: fillPath(band(a2, 1.25, 1.4, 0.3, 3.6).map(t)), fill: "#ff3d7f" });
  shapes.push({ d: fillPath(band(a2, 1.75, 1.88, 2.4, 5.6).map(t)), fill: "#ff3d7f" });
  return { key: "flight", name: "Nike Flight", when: "2020", maker: "Nike", shapes };
}

export const BALLS: BallDesign[] = [telstar(), tango(), aerow(), jabulani(), brazuca(), flight()];
export const BALL_R = R;
