// Taps on the scene send rings of light out from where they land, in CSS
// pixels on screen. Both renderers draw them from these numbers.
export const MAX_TAPS=3,TAP_LIFE=1.2;
// A ring starts at 420 px a second and slows as it ages.
export const RING_SPEED=420,RING_SLOWING=.3;
export const tapRadius=age=>RING_SPEED*age*(1-age*RING_SLOWING);
// A ring holds its brightness for the first 30% of its life, then fades.
export const tapFade=age=>{const x=Math.min(1,Math.max(0,(age/TAP_LIFE-.3)/.7));return 1-x*x*(3-2*x)};
