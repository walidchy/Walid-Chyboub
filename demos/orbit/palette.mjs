// Orbit's shared look: one colour per topic, in the order of the topic list,
// and glows drawn from cached sprites so that each costs a single drawImage.
export const tones=['#4dc3ff','#ff4a6e','#36f2a8','#9a6bff','#ffae42','#ff5fd2'];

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
