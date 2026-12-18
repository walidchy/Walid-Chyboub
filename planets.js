// Generate each planet once. The renderer rotates its illuminated limb toward the star.
function createPlanet(index) {
    const palette = [
        [129,109,255], [42,196,251], [255,168,84], [251,104,65], [69,219,164],
        [229,105,218], [199,180,141], [86,143,242], [247,206,119]
    ];
    const tint = palette[index];
    const surface = document.createElement('canvas');
    surface.width = surface.height = 224;
    const ctx = surface.getContext('2d');
    const size = surface.width;
    const pixels = ctx.createImageData(size,size);
    const clouds = new Float32Array(256*256);
    let seed = 1234 + index*47;
    for (let i=0; i<clouds.length; i++) {
        seed = seed*16807 % 2147483647;
        clouds[i] = seed/2147483647;
    }
    const at = (x,y) => clouds[(x&255)+((y&255)<<8)];
    const mix = (a,b,t) => a+(b-a)*t;
    const smooth = t => t*t*(3-2*t);
    function noise(u,v) {
        const i = Math.floor(u), j = Math.floor(v);
        const x = smooth(u-i), y = smooth(v-j);
        return mix(mix(at(i,j),at(i+1,j),x),mix(at(i,j+1),at(i+1,j+1),x),y);
    }
    function fractal(x,y) {
        return noise(x,y)*.5+noise(2*x,2*y)*.28+noise(5*x,5*y)*.15+noise(13*x,13*y)*.07;
    }

    const gas = [0,2,5,7].includes(index);
    for (let y=0; y<size; y++) {
        for (let x=0; x<size; x++) {
            const nx = 2*(x+.5)/size-1, ny = 2*(y+.5)/size-1;
            const r2 = nx*nx+ny*ny;
            if (r2>1) continue;
            const nz = Math.sqrt(1-r2);
            const u = Math.atan2(nx,nz), v = Math.asin(ny);
            const f = fractal(u*3,v*4);
            const terrain = gas ? fractal(u+f,v*23+f*2.8) : fractal(u*6+f*3,v*6-f*2);
            const haze = Math.max(0,terrain-.55)*2;
            const day = Math.max(0,.86*nx+.48*nz-.05*ny);
            const rim = Math.pow(1-nz,2.7);
            const offset = (y*size+x)*4;
            for (let k=0; k<3; k++) {
                const land = mix(tint[k],254,haze)*(.24+1.52*terrain);
                const light = land*day + (tint[k]*.85+160)*rim*(.26+day);
                pixels.data[offset+k] = 6+k*6+tint[k]*.055+light+day**6*53;
            }
            pixels.data[offset+3] = Math.min(255,(1-r2)*size*100);
        }
    }
    ctx.putImageData(pixels,0,0);
    return { surface, rgb: tint.join(','), rings: [0,2,7].includes(index) };
}

function paintPlanet(ctx, planet, x, y, radius, angle, picked) {
    const { surface, rgb, rings } = planet;
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(radius,radius);
    const glow = ctx.createRadialGradient(0,0,.95,0,0,2.05);
    glow.addColorStop(0, 'rgba('+rgb+',.5)');
    glow.addColorStop(.16, 'rgba('+rgb+','+(picked ? .24 : .08)+')');
    glow.addColorStop(1, 'rgba('+rgb+',0)');
    ctx.fillStyle = glow;
    ctx.fillRect(-2.1,-2.1,4.2,4.2);
    function belt(start) {
        ctx.save();
        ctx.rotate(-.35);
        for (const [r,w,alpha] of [[1.37,.15,.48],[1.52,.045,.8],[1.64,.022,.75],[1.74,.04,.25]]) {
            ctx.strokeStyle = 'rgba('+rgb+','+alpha+')';
            ctx.lineWidth = w;
            ctx.beginPath();
            ctx.ellipse(0,0,r,.26*r,0,start,start+Math.PI);
            ctx.stroke();
        }
        ctx.restore();
    }
    if (rings) belt(Math.PI);
    ctx.rotate(angle);
    ctx.drawImage(surface,-1,-1,2,2);
    ctx.rotate(-angle);
    if (rings) belt(0);
    ctx.restore();
}
