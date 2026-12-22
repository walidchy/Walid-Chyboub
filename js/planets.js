import {createSingularity} from './singularity.js';

// Generate each planet once. The renderer rotates its illuminated limb toward the
// accretion disk at the centre of the map.
function createPlanet(index) {
    const palette = [
        [129,109,255], [42,196,251], [255,168,84], [251,104,65], [69,219,164],
        [229,105,218], [199,180,141], [86,143,242], [247,206,119], [62,216,197]
    ];
    const tint = palette[index % palette.length];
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

    // A seamless longitude strip of the same terrain. It scrolls across the lit
    // sphere in slices, so each world visibly turns on its axis.
    const strip = document.createElement('canvas');
    strip.width = 256;
    strip.height = 64;
    const band = strip.getContext('2d');
    const detail = band.createImageData(128,64);
    const span = Math.PI*2;
    const sample = (u,v) => gas ? fractal(u*.5+fractal(u*.5,v*4),v*23) : fractal(u+fractal(u*.5,v*4)*3,v*6);
    for (let y=0; y<64; y++) {
        const v = Math.asin((y+.5)/32-1);
        for (let x=0; x<128; x++) {
            const u = x/128*span, w = x/128;
            const value = sample(u,v)*(1-w)+sample(u-span,v)*w;
            const offset = (y*128+x)*4;
            for (let k=0; k<3; k++) detail.data[offset+k] = Math.max(0,Math.min(255,128+(value-.5)*300+(tint[k]-128)*.18));
            detail.data[offset+3] = 255;
        }
    }
    band.putImageData(detail,0,0);
    band.putImageData(detail,128,0);
    return { surface, strip, rgb: tint.join(','), rings: [0,2,7].includes(index), spin: (.16+.05*(index%4))*(index===6 ? -1 : 1) };
}

// Compose a turning world on its own small canvas: the lit sphere, then the terrain
// strip blended over it in vertical slices with an arcsine mapping, so features
// speed up toward the centre of the disc and compress at the limb. The sphere's
// own alpha then trims the result, so the main canvas receives one plain image.
function turnSurface(planet, angle, turn) {
    const size = 112, half = size/2, slices = 14;
    const canvas = planet.turned ??= Object.assign(document.createElement('canvas'), {width:size, height:size});
    const ctx = canvas.getContext('2d');
    ctx.setTransform(half,0,0,half,half,half);
    ctx.globalCompositeOperation = 'copy';
    ctx.globalAlpha = 1;
    ctx.rotate(angle);
    ctx.drawImage(planet.surface,-1,-1,2,2);
    ctx.rotate(-angle);
    ctx.globalCompositeOperation = 'overlay';
    ctx.globalAlpha = .62;
    const shift = ((turn/(Math.PI*2))%1+1)%1*128;
    for (let i=0; i<slices; i++) {
        const x0 = -1+2*i/slices, x1 = x0+2/slices;
        const from = (Math.asin(x0)+Math.PI/2)/(Math.PI*2)*128;
        const to = (Math.asin(Math.min(1,x1))+Math.PI/2)/(Math.PI*2)*128;
        ctx.drawImage(planet.strip,(from+shift)%128,0,Math.max(.5,to-from),64,x0,-1,x1-x0+.004,2);
    }
    ctx.globalCompositeOperation = 'destination-in';
    ctx.globalAlpha = 1;
    ctx.rotate(angle);
    ctx.drawImage(planet.surface,-1,-1,2,2);
    return canvas;
}

function paintPlanet(ctx, planet, x, y, radius, angle, picked, time = 0, refresh = true) {
    const { surface, strip, rgb, rings, spin } = planet;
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
    if (strip && radius > 6) ctx.drawImage(refresh || !planet.turned ? turnSurface(planet,angle,time*spin) : planet.turned,-1,-1,2,2);
    else {
        ctx.rotate(angle);
        ctx.drawImage(surface,-1,-1,2,2);
        ctx.rotate(-angle);
    }
    if (rings) belt(0);
    ctx.restore();
}

// The plotting plane is tilted toward the viewer, with perspective foreshortening.
// Planet buttons and orbit traces share this projection, including while dragging.
export function createChart(canvas, buttons) {
    const pen = canvas.getContext('2d');
    const tau = Math.PI*2;
    const planets = buttons.map((button,i) => ({...createPlanet(i), button, i}));
    const lanes = [.42,.71,1];
    // Keep the last planet away from the first when the sequence wraps.
    const laneIndex = i => i === planets.length-1 && i%3 === 0 ? 1 : i%3;
    const dust = Array.from({length: 880}, () =>
        [Math.random(), Math.random(), Math.random(), Math.random()]);
    let w,h,cx,cy,a,b,portrait,unit;

    // Build distant dust in spiral arms once. Each size shares the same
    // texture, with slow differential rotation against the nearer planets.
    const spiral = document.createElement('canvas');
    spiral.width=spiral.height=960;
    const sky=spiral.getContext('2d');
    sky.translate(480,480);
    sky.globalCompositeOperation='lighter';
    let seed=291;
    const rand=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let i=0;i<10500;i++){
        const d=.065+.9*rand()**1.4;
        const flare=i<420;
        const azimuth=i%3*tau/3+Math.log(d)*2.65+(rand()+rand()+rand()-1.5)*.72;
        const x=d*Math.cos(azimuth)*480,y=d*Math.sin(azimuth)*480;
        const tone=d<.31?'#ffbc7b':i%3?'#6388ff':'#ae74ff';
        sky.globalAlpha=(1-d)*(flare?.094:.8)*rand();
        if(flare){
            const k=14+d*64*rand();
            const g=sky.createRadialGradient(x,y,0,x,y,k);
            g.addColorStop(0,tone);g.addColorStop(1,tone+'00');
            sky.fillStyle=g;sky.fillRect(x-k,y-k,k*2,k*2);
        }else{
            sky.fillStyle=i%4?tone:'#fff4d4';
            const size=.4+rand()*1.8;
            sky.fillRect(x,y,size,size);
        }
    }

    function resize() {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        portrait = w<h*1.18;
        const ratio = Math.min(devicePixelRatio,2,Math.sqrt(2800000/(w*h)));
        canvas.width = w*ratio;
        canvas.height = h*ratio;
        pen.setTransform(ratio,0,0,ratio,0,0);
        cx = w/2;
        cy = h/2;
        a = Math.min(cx-(portrait ? 39 : 94),cy*2.1);
        b = Math.min(cy-(portrait ? 44 : 56),a*1.48);
        unit = Math.max(9, Math.min(36, a*(portrait ? .112 : .079),b*.15));
    }

    function point(angle,lane,tilt) {
        const depth = Math.sin(angle)*lane;
        const scale = 1/(1-.103*depth);
        const x = a*Math.cos(angle)*lane*scale;
        const y = b*depth*scale*tilt;
        return { x:cx+x, y:cy+y, scale, depth };
    }

    // Shadow radius of the black hole. Its accretion disk reaches about 4.5 radii,
    // which keeps it inside the innermost orbit on every layout.
    const shadow = () => Math.min(unit*1.24, a*.092);
    const ratio = (tilt) => b*tilt/a;
    let singularity, frame = 0;

    function hole(time, projection) {
        // Bake the disk on first use rather than while the page loads.
        singularity ??= createSingularity();
        const k = shadow();
        pen.save();
        pen.translate(cx,cy);
        // A cool halo of lensed starlight sits behind the disk.
        const halo = pen.createRadialGradient(0,0,k,0,0,k*7);
        halo.addColorStop(0,'#3a6dff2e');
        halo.addColorStop(.35,'#ff8a3c14');
        halo.addColorStop(1,'#00000000');
        pen.fillStyle = halo;
        pen.fillRect(-k*7,-k*7,k*14,k*14);
        pen.scale(k,k);
        const opening = Math.max(0,Math.min(.3,(ratio(projection)-.135)*.55));
        // The disk precesses in the viewing plane as the camera tilts.
        const roll=-.08+.055*Math.sin(time*.21)+(projection-.95)*.32;
        singularity(pen,time,roll,.07+.05*Math.sin(time*.63),opening);
        pen.restore();
    }

    // Point-lens images of a background star: the primary is pushed outward and a
    // faint secondary appears on the opposite side, forming an Einstein ring.
    function lensed(x, y, r, alpha, ring) {
        const dx = x-cx, dy = y-cy;
        const d = Math.hypot(dx,dy) || .01;
        if (d > ring*7) {
            pen.globalAlpha = alpha;
            pen.fillRect(x,y,r,r);
            return;
        }
        const root = Math.sqrt(d*d+4*ring*ring);
        const near = (d+root)/2, far = (root-d)/2;
        const u = d/ring;
        const gain = Math.min(3.2,(u*u+2)/(u*Math.sqrt(u*u+4)));
        pen.globalAlpha = Math.min(1,alpha*gain);
        const s = r*Math.min(1.8,Math.sqrt(gain));
        pen.fillRect(cx+dx/d*near,cy+dy/d*near,s,s);
        if (far > ring*.42) {
            pen.globalAlpha = Math.min(1,alpha*gain*.55);
            pen.fillRect(cx-dx/d*far,cy-dy/d*far,s*.8,s*.8);
        }
    }

    // Keplerian rates: inner worlds complete an orbit faster than outer ones.
    const rate = i => .05/Math.pow(lanes[laneIndex(i)],1.5);
    // The chart angle that brings planet i toward the viewer at this time. Outer
    // worlds stop a little to the side so they clear the controls below the chart.
    function front(i, time) {
        return Math.PI/2-.7*lanes[laneIndex(i)]-i*tau/planets.length-time*rate(i);
    }

    function trace(lane,tilt,highlight) {
        pen.strokeStyle = highlight ? '#ffcba365' : '#b5c9ff40';
        pen.lineWidth = 1;
        pen.beginPath();
        for (let i=0;i<=196;i++) {
            const p = point(i/196*tau,lane,tilt);
            pen.lineTo(p.x,p.y);
        }
        pen.stroke();
    }

    function render({angle, tilt, selected, time, flight}) {
        pen.clearRect(0,0,w,h);
        const projection = Math.min(tilt, (cy-unit-18)/b*.9);
        const bodies = planets.map(planet => {
            const {i} = planet;
            return {planet, ...point(angle+i*tau/planets.length+time*rate(i),lanes[laneIndex(i)],projection)};
        });
        const destination = bodies[selected];
        const size = 1+flight*9;
        const offsetX = (cx-destination.x)*flight+destination.x*(1-size);
        const offsetY = (cy-destination.y)*flight+destination.y*(1-size);
        pen.save();
        pen.translate(offsetX, offsetY);
        pen.scale(size,size);
        // Project a narrow rotating galaxy into the same plane as the disk.
        pen.save();
        pen.translate(cx,cy);
        pen.rotate(-.105+.045*Math.sin(angle));
        pen.scale(a*.00255,b*projection*.0024);
        pen.rotate(.018*time+angle*.12);
        pen.globalCompositeOperation='lighter';
        pen.globalAlpha=.86;
        pen.drawImage(spiral,-480,-480);
        pen.restore();
        // Background stars drift with the camera, so they slide through the lens.
        const ring = shadow()*2.3;
        const drift = angle*.035+time*.0035;
        pen.fillStyle = 'rgb(207,222,255)';
        const stars=portrait?500:dust.length;
        for (let i=0;i<stars;i++) {
            const [u,v,r,f]=dust[i];
            const x = ((u+drift*(.4+r*.6))%1+1)%1*w;
            lensed(x,v*h,r*1.35,.4+r*.32+.16*Math.sin(f*50+time),ring);
        }
        pen.globalAlpha = 1;
        lanes.forEach((lane,i) => trace(lane,projection,laneIndex(selected)===i));
        for (let i=0; i<(portrait?210:350); i++) {
            const p = point(i*2.4+time*.025,.84+.042*Math.sin(i*i),projection);
            pen.fillStyle = i%6 ? '#cbdeff42' : '#f5c3939c';
            pen.fillRect(p.x,p.y,1.3,1.3);
        }
        // A pair of satellites traces the plane around the black hole.
        for (const [lane,phase] of [[.56,time*.42],[.91,Math.PI-time*.18]]) {
            for (let i=0;i<44;i++) {
                const p = point(phase-i*.012*Math.sign(.5-lane),lane,projection);
                pen.fillStyle = 'rgba(191,224,255,'+(1-i/44)*.72+')';
                pen.beginPath();
                pen.arc(p.x,p.y,i===0?2:1-i/48,0,tau);
                pen.fill();
            }
        }
        // A short fading trail follows the chosen world's actual orbital path.
        if(!flight){
            const theta=angle+selected*tau/planets.length+time*rate(selected);
            const lane=lanes[laneIndex(selected)];
            const tint=destination.planet.rgb;
            let prev=destination;
            pen.save();
            pen.lineCap='round';
            pen.globalCompositeOperation='lighter';
            pen.strokeStyle='rgb('+tint+')';
            for(let i=1;i<=60;i++){
                const p=point(theta-i*.014,lane,projection);
                pen.globalAlpha=.72*(1-i/60)**2;
                pen.lineWidth=1+2*(1-i/60)*p.scale;
                pen.beginPath();pen.moveTo(prev.x,prev.y);pen.lineTo(p.x,p.y);pen.stroke();
                prev=p;
            }
            pen.restore();
        }
        // Worlds on the far side pass behind the disk; near-side worlds cross in front.
        bodies.sort((a,b) => a.depth-b.depth);
        let drawnHole = false;
        // Surfaces turn slowly, so each world recomposes on every fourth frame, staggered.
        frame++;
        for (const {x,y,scale,depth,planet} of bodies) {
            if (!drawnHole && depth >= 0) {
                hole(time,projection);
                drawnHole = true;
            }
            const {button,i} = planet;
            const r = unit*scale*([.84,.86,1.05,.75,.77,.84,.62,.96,.69,.8][i] ?? .8);
            paintPlanet(pen,planet,x,y,r,Math.atan2(cy-y,cx-x),i===selected,time,(frame+i)%4===0 || flight>0);
            if (i===selected && !flight) {
                pen.strokeStyle = '#ffbd85';
                pen.lineWidth = 2;
                for(let side=0; side<2; side++) {
                    const theta = time*.85+side*Math.PI;
                    pen.beginPath();
                    pen.arc(x,y,r+7,theta,theta+.66);
                    pen.stroke();
                }
            }
            button.style.transform = 'translate3d('+x.toFixed(2)+'px,'+y.toFixed(2)+'px,0)';
            const diameter=Math.round(2*r+13);
            if(planet.diameter!==diameter){
                planet.diameter=diameter;
                button.style.setProperty('--diameter', diameter+'px');
            }
        }
        if (!drawnHole) hole(time,projection);
        pen.restore();
        if (flight > 0) {
            const glow = Math.sin(flight*Math.PI);
            pen.lineWidth = 1;
            for (const [u,v,r,f] of dust) {
                const dx = (u-.5)*w, dy = (v-.5)*h;
                const z = .3+(r+flight*1.6)%1;
                pen.strokeStyle = 'rgba(210,225,255,'+f*glow*.87+')';
                pen.beginPath();
                pen.moveTo(cx+dx*z,cy+dy*z);
                pen.lineTo(cx+dx*(z+glow*.22),cy+dy*(z+glow*.22));
                pen.stroke();
            }
        }
    }

    return {resize,render,front};
}
