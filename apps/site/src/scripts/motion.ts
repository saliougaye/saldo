/** True when the visitor asked for less motion. The scripts of the landing page then skip their motion. */
export const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
