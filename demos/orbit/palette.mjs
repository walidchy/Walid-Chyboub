// Orbit's shared look: one colour per topic, in the order of the topic list,
// and glows drawn from cached sprites so that each costs a single drawImage.
// The brief's palette: Skills turquoise, Experience violet and
// Education gold as given. Projects is a lighter electric blue than the core's
// #198cff so the cluster stays apart from the nucleus. Contact is a vivid
// magenta that keeps clear of the AI windows' pink and Experience's violet: in
// OKLab's colour plane, which additive glows leave intact, no two tones are
// closer than 0.147 (the previous palette's closest pair was 0.128).
export const tones=['#2f9bff','#31f7aa','#925cff','#ffb451','#f53dff'];
// The AI projects belong to Projects; their windows wear this pink.
export const ai='#ff4fa3';

const sprites=new Map();
// A soft radial falloff in one colour. Colours are seven-character hex strings.
export function sprite(color){
    let s=sprites.get(color);
    if(s)return s;
    s=document.createElement('canvas');
    s.width=s.height=128;
    const g=s.getContext('2d');
    const grad=g.createRadialGradient(64,64,0,64,64,64);
    grad.addColorStop(0,color);
    grad.addColorStop(.2,color+'65');
    grad.addColorStop(1,color+'00');
    g.fillStyle=grad;
    g.fillRect(0,0,128,128);
    sprites.set(color,s);
    return s;
}

export function glow(c,x,y,r,color,alpha=1){
    if(alpha<=.004||!(r>0))return;
    c.globalAlpha=alpha>1?1:alpha;
    c.drawImage(sprite(color),x-r,y-r,r*2,r*2);
}
