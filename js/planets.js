// Generate each planet once. The renderer rotates its illuminated limb toward the star.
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

// The plotting plane is tilted toward the viewer, with perspective foreshortening.
// Planet buttons and orbit traces share this projection, including while dragging.
function createChart(canvas, buttons) {
    const pen = canvas.getContext('2d');
    const tau = Math.PI*2;
    const planets = buttons.map((button,i) => ({...createPlanet(i), button, i}));
    const lanes = [.42,.71,1];
    // Keep the last planet away from the first when the sequence wraps.
    const laneIndex = i => i === planets.length-1 && i%3 === 0 ? 1 : i%3;
    const dust = Array.from({length: 880}, () =>
        [Math.random(), Math.random(), Math.random(), Math.random()]);
    let w,h,cx,cy,a,b,portrait,unit;

    function resize() {
        w = canvas.clientWidth;
        h = canvas.clientHeight;
        portrait = w<h*1.18;
        const ratio = Math.min(devicePixelRatio,2);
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

    function star(time) {
        const r = unit*1.22;
        const glow = pen.createRadialGradient(cx,cy,0,cx,cy,r*5);
        for (const [p,c] of [[0,'#ffffff'],[.12,'#fff8df'],[.16,'#ffcc87'],[.2,'#ff833ba6'],
            [.26,'#ff752b50'],[.52,'#f5421d1c'],[1,'#e63e0300']]) glow.addColorStop(p,c);
        pen.fillStyle = glow;
        pen.fillRect(cx-r*5,cy-r*5,r*10,r*10);
        pen.save();
        pen.translate(cx,cy);
        pen.rotate(-.08);
        const flare = pen.createLinearGradient(-r*6,0,r*6,0);
        flare.addColorStop(0,'#ff793000');
        flare.addColorStop(.5,'#fff9cf');
        flare.addColorStop(1,'#ffa26400');
        pen.fillStyle = flare;
        pen.fillRect(-6*r,-.6,r*12,1.2);
        pen.strokeStyle = '#ffc17f66';
        pen.lineWidth = .8;
        for (let i=0; i<128; i++) {
            const v = i*2.4+time*.05;
            const len = r*(1+.12*Math.sin(time*1.2+i*5)+.26*Math.cos(time+i*i));
            pen.beginPath();
            pen.moveTo(Math.cos(v)*r*.63,Math.sin(v)*r*.63);
            pen.lineTo(Math.cos(v)*len,Math.sin(v)*len);
            pen.stroke();
        }
        pen.restore();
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
            return {planet, ...point(angle+i*tau/planets.length,lanes[laneIndex(i)],projection)};
        });
        const destination = bodies[selected];
        const size = 1+flight*9;
        const offsetX = (cx-destination.x)*flight+destination.x*(1-size);
        const offsetY = (cy-destination.y)*flight+destination.y*(1-size);
        pen.save();
        pen.translate(offsetX, offsetY);
        pen.scale(size,size);
        for (const [u,v,r,f] of dust) {
            pen.fillStyle = 'rgba(207,222,255,'+(.4+r*.32+.16*Math.sin(f*50+time))+')';
            pen.fillRect(u*w,v*h,r*1.35,r*1.35);
        }
        lanes.forEach((lane,i) => trace(lane,projection,laneIndex(selected)===i));
        for (let i=0; i<350; i++) {
            const p = point(i*2.4+time*.025,.84+.042*Math.sin(i*i),projection);
            pen.fillStyle = i%6 ? '#cbdeff42' : '#f5c3939c';
            pen.fillRect(p.x,p.y,1.3,1.3);
        }
        // A pair of satellites traces the plane around the central star.
        for (const [lane,phase] of [[.28,time*.61],[.91,Math.PI-time*.18]]) {
            for (let i=0;i<44;i++) {
                const p = point(phase-i*.012*Math.sign(.5-lane),lane,projection);
                pen.fillStyle = 'rgba(191,224,255,'+(1-i/44)*.72+')';
                pen.beginPath();
                pen.arc(p.x,p.y,i===0?2:1-i/48,0,tau);
                pen.fill();
            }
        }
        star(time);
        bodies.sort((a,b) => a.depth-b.depth);
        for (const {x,y,scale,planet} of bodies) {
            const {button,i} = planet;
            const r = unit*scale*([.84,.86,1.05,.75,.77,.84,.62,.96,.69,.8][i] ?? .8);
            paintPlanet(pen,planet,x,y,r,Math.atan2(cy-y,cx-x),i===selected);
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
            button.style.setProperty('--diameter', Math.round(2*r+13)+'px');
        }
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

    return {resize,render};
}
