// The point of light that closing AI Mode leaves at the core: once the network
// has fallen in, the point flares and goes out. Both renderers draw the same
// sprite in CSS pixels, so it keeps its size however small the scene has become.
export const POINT_RADIUS=72;
// From the centre outward: white hot, the core's own ice, then a faint blue halo.
const STOPS=[[0,'rgba(244,249,255,1)'],[.04,'rgba(226,239,255,.9)'],[.12,'rgba(116,172,255,.42)'],[.35,'rgba(45,112,255,.12)'],[1,'rgba(45,112,255,0)']];
// Brightness from 0 to 1 as closing runs from 1 (open) to 0 (closed): it
// rises over the last 30% of the collapse, peaks at 15% and is gone at the end.
export function pointLevel(collapse){
    const x=(.3-collapse)/.3;
    return x>0&&x<1?4*x*(1-x):0;
}
let sprite=null;
export function pointSprite(){
    if(sprite)return sprite;
    const size=256,h=size/2;
    sprite=document.createElement('canvas');
    sprite.width=sprite.height=size;
    const c=sprite.getContext('2d');
    const g=c.createRadialGradient(h,h,0,h,h,h);
    for(const [at,color] of STOPS)g.addColorStop(at,color);
    c.fillStyle=g;
    c.fillRect(0,0,size,size);
    return sprite;
}
