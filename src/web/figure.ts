/**
 * The standing person: loose shirt and trousers, a wound head cloth, no helmet, tools or face. The outline is a list of points in
 * hundredths of the person's height, x to the right and y up from the feet, so that the same points can be laid on the
 * ground as a shadow.
 */
const OUTLINE: [number, number][] = [
  [0.2, 100],
  [4.2, 99.6],
  [7.2, 97.6],
  [8.4, 94.6],
  [8, 91.6],
  [6.4, 89.4],
  [5.8, 87],
  [4.6, 84.8],
  [4.4, 83.6],
  [8.6, 82.4],
  [12.8, 80.8],
  [15.2, 77.6],
  [16.6, 71],
  [17.6, 63],
  [18.4, 55],
  [18.8, 48],
  [19.2, 43],
  [18.4, 39.6],
  [16.2, 39.4],
  [15.2, 43],
  [14.9, 48],
  [14.4, 54],
  [13.7, 58.5],
  [13.5, 50],
  [13.8, 41.8],
  [11.8, 41],
  [11.6, 30],
  [10.8, 16],
  [10.2, 5],
  [12.8, 2.2],
  [13.2, 0.3],
  [11.6, 0],
  [3.8, 0],
  [3.2, 3],
  [2.8, 16],
  [1.6, 30],
  [0.5, 37],
  [-0.8, 37],
  [-2.4, 30],
  [-4.2, 16],
  [-5, 3],
  [-5.8, 0],
  [-13.6, 0],
  [-15, 0.5],
  [-14.2, 2.4],
  [-11.6, 5],
  [-12, 16],
  [-12.4, 30],
  [-12.3, 41],
  [-14.2, 41.8],
  [-13.9, 50],
  [-14.2, 58.5],
  [-15, 54],
  [-15.7, 48],
  [-16.2, 43],
  [-17.2, 39.2],
  [-19.2, 39.6],
  [-20, 43],
  [-19.7, 48],
  [-19.1, 55],
  [-18.1, 63],
  [-17, 71],
  [-15.6, 77.6],
  [-13, 80.8],
  [-9.6, 82.2],
  [-7.6, 83],
  [-7.9, 86],
  [-7.4, 89.2],
  [-8, 92],
  [-7.8, 95.6],
  [-6, 98.4],
  [-3, 99.8],
];

/** Closed curve through the points, as extra points between them. */
function smooth(points: [number, number][], steps = 4): [number, number][] {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n] as [number, number];
  return points.flatMap((_, i) => {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    return Array.from({ length: steps }, (_, k): [number, number] => {
      const t = k / steps;
      const mix = (j: 0 | 1) =>
        0.5 *
        (2 * b[j] +
          (c[j] - a[j]) * t +
          (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
          (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      return [mix(0), mix(1)];
    });
  });
}
const BODY = smooth(OUTLINE);
/** Height of the person drawn, in metres. */
export const PERSON_M = 1.6;

const path = (points: [number, number][]) =>
  `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')}Z`;

export const standing = (x: number, ground: number, height: number): string =>
  path(BODY.map(([u, y]) => [x + (u * height) / 100, ground - (Math.max(0, y) * height) / 100]));

/**
 * The person's shadow on the ground, seen from the side the noon sun shines from. The body is treated as an outline
 * turned to face the sun, so that its shadow keeps a width when the sun is due east or west. A shadow under a metre long
 * would look like a second person lying down, so it is drawn as a pool of shade of the same reach.
 *
 * @param mirror -1 south of the equator, where the picture looks north but still runs from morning on the left
 */
export function lying(
  x: number,
  ground: number,
  height: number,
  sun: { elevation: number; azimuth: number },
  mirror: 1 | -1,
): string {
  const rad = Math.PI / 180;
  const reach = 1 / Math.tan(Math.max(sun.elevation, 1) * rad);
  const [sin, toward] = [Math.sin(sun.azimuth * rad), -mirror * Math.cos(sun.azimuth * rad)];
  // The ground is seen at a slant, so depth is drawn at about a third of its length.
  const slant = 0.35;
  if (PERSON_M * reach < 1) {
    const [far, wide] = [(height * reach) / 2, height * 0.21];
    const [cx, cy] = [x + far * sin, ground + slant * far * toward];
    const [rx, ry] = [wide + far * Math.abs(sin), slant * (wide + far * Math.abs(toward))];
    return path(
      Array.from({ length: 48 }, (_, i) => {
        const a = (i * Math.PI) / 24;
        return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
      }),
    );
  }
  return path(
    BODY.map(([u, y]) => {
      const [across, along] = [(u * height) / 100, (Math.max(0, y) * height * reach) / 100];
      return [x + along * sin + across * toward, ground + slant * (along * toward + across * -sin)];
    }),
  );
}

/**
 * How far to the side of the person the sun is drawn. High up it stands over them; low down it would hide behind them, so
 * it moves to the side it shines from, which is the left in the morning.
 *
 * @param up height of the sun's centre over the ground
 * @param radius of the sun
 */
export function sunAside(up: number, height: number, radius: number, azimuth: number): number {
  const clear = height + 2 * radius;
  const share = Math.max(0, Math.min(1, (clear - up) / radius));
  const side = Math.sin((azimuth * Math.PI) / 180) >= 0 ? -1 : 1;
  return side * share * (radius + height * 0.26);
}

/** How far the dark hangs down for a given sun: all the way at night, almost nothing when the sun is overhead. */
export function curtain(elevation: number): number {
  if (elevation <= 0) return 1;
  const reach = 1 / Math.tan((elevation * Math.PI) / 180);
  return reach / (reach + 1);
}
