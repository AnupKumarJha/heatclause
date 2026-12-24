/* Feeds rows to calc_wbgt() of Argonne's wbgt.c (version 1.1), which is not part of this repository.
 * Reads: year month day hour minute gmt_offset averaging lat lon solar pressure air rh wind wind_height dT urban
 * Writes: status globe natural_wet_bulb wbgt. Built by crosscheck-wbgt.mjs. */
#include <stdio.h>

int calc_wbgt();

int main(void) {
  int y, mo, d, h, mi, g, a, u, st;
  float lat, lon, s, p, t, r, v, z, dT, es, Tg, Tn, Tp, W;
  while (scanf("%d %d %d %d %d %d %d %f %f %f %f %f %f %f %f %f %d", &y, &mo, &d, &h, &mi, &g, &a, &lat, &lon, &s, &p,
               &t, &r, &v, &z, &dT, &u) == 17) {
    st = calc_wbgt(y, mo, d, h, mi, g, a, lat, lon, s, p, t, r, v, z, dT, u, &es, &Tg, &Tn, &Tp, &W);
    printf("%d %.4f %.4f %.4f\n", st, Tg, Tn, W);
  }
  return 0;
}
