import {universe} from './galaxy.js';
import {survey} from './survey.js';
import {createSingularity} from './singularity.js';

// Generate each planet once. The renderer rotates its illuminated limb toward the
// accretion disk at the centre of the map.
function createPlanet(place) {
    // The look at each place of the index. A new project takes the next number, so that every other planet keeps its own.
    const index = [0,13,1,2,3,4,14,5,6,7,8,9,10,11,12][place] ?? place;
    const palette = [
        [87,214,232], [129,109,255], [46,226,198], [255,168,84], [251,104,65], [69,219,164],
        [229,105,218], [228,100,70], [86,143,242], [247,206,119], [62,216,197],
        [142,226,92], [85,169,255], [240,173,69], [150,122,255]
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
    return { kind:index, tint:tint.map(k=>k/255), surface, strip, rgb: tint.join(','), rings: [0,2,7].includes(index), spin: (.16+.05*(index%4))*(index===6 ? -1 : 1) };
}

// Compose a turning world on its own small canvas: the lit sphere, then the terrain
// strip blended over it in vertical slices with an arcsine mapping, so features
// speed up toward the centre of the disc and compress at the limb. The sphere's
// own alpha then trims the result, so the main canvas receives one plain image.
function turnSurface(planet, angle, turn) {
    const size = planet.detail?384:112, half = size/2, slices = planet.detail?64:14;
    const canvas = planet.turned ??= Object.assign(document.createElement('canvas'), {width:size, height:size});
    if(canvas.width!==size)canvas.width=canvas.height=size;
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

function paintPlanet(ctx, planet, x, y, radius, angle, picked, time = 0, refresh = true,offset=0,pitch=0,terrain=null) {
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
    planet.detail=radius>48;
    const globe=terrain?.draw(planet,angle,time*spin+offset,pitch,time,radius);
    if(globe)ctx.drawImage(globe,-1,-1,2,2);
    else if (strip && radius > 6) ctx.drawImage(refresh || !planet.turned ? turnSurface(planet,angle,time*spin+offset) : planet.turned,-1,-1,2,2);
    else {
        ctx.rotate(angle);
        ctx.drawImage(surface,-1,-1,2,2);
        ctx.rotate(-angle);
    }
    if (radius>39) survey(ctx,planet,radius,time,offset,pitch,angle);
    if (rings) belt(0);
    ctx.restore();
}

// The plotting plane is tilted toward the viewer, with perspective foreshortening.
// Planet buttons and orbit traces share this projection, including while dragging.
export function createChart(canvas, buttons, horizon, redraw) {
    const pen = canvas.getContext('2d');
    const tau = Math.PI*2;
    const planets = buttons.map((button,i) => ({...createPlanet(i), button, i}));
    const lanes = [.42,.71,1];
    // Keep the last planet away from the first when the sequence wraps.
    const laneIndex = i => i === planets.length-1 && i%3 === 0 ? 1 : i%3;
    const field=universe(redraw);
    const {dust,background}=field;
    let w,h,cx,cy,a,b,portrait,unit,left,top,width,height,narrow,compact;
    function resize(quality=1){
        const box=canvas.parentElement.getBoundingClientRect();
        left=box.left;top=box.top;
        width=window.innerWidth;height=window.innerHeight;
        w=box.width;h=box.height;
        narrow=width<=700 && !(height<=520 && width>=541);
        compact=w<800||h<385;
        portrait=w<h*1.18;
        const dpr=Math.min(devicePixelRatio,2,Math.sqrt(2800000/(width*height)))*quality;
        canvas.width=width*dpr;canvas.height=height*dpr;
        Object.assign(canvas.style,{width:width+'px',height:height+'px',left:-left+'px',top:-top+'px'});
        pen.setTransform(dpr,0,0,dpr,left*dpr,top*dpr);
        cx=w*.5;cy=h*.5;
        a=Math.max(72,Math.min(cx-(compact?26:80),cy*(compact?2.45:2.32)));
        b=Math.max(36,Math.min(cy-(compact?25:46),a*1.52));
        unit=Math.max(9,Math.min(40,a*(portrait?.116:.077),b*.155));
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
    const shadow = () => Math.min(unit*1.34, a*.104);
    const ratio = (tilt) => b*tilt/a;
    let singularity, frame = 0;
    let terrain,loading;
    function loadGlobe(){
        if(loading)return;
        const token=loading={};
        import('./terrain.js').then(({closeUp})=>{
            if(loading!==token)return;
            terrain=closeUp();
            canvas.dataset.surface=terrain?'webgl':'2d';
            redraw();
        }).catch(()=>{canvas.dataset.surface='2d'});
    }

    function hole(time, projection, yaw, strength, voice) {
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
        const roll=-.08+.055*Math.sin(time*.21)+(projection-.95)*.32+.24*Math.sin(yaw)*strength;
        singularity(pen,time+yaw*.5,roll,.07+.05*Math.sin(time*.63)+strength*.11+voice*.30,opening,strength);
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

    // Collision checks are in CSS pixels. Keep the selected name, then choose
    // the clearest side for every remaining name, hiding only crowded text.
    function labels(bodies,selected,zoom,shadowRadius){
        const occupied=[{x:cx,y:cy,w:shadowRadius*1.1,h:shadowRadius}];
        for(const b of bodies)occupied.push({x:b.sx,y:b.sy,w:b.r+1,h:b.r+1});
        for(const b of [...bodies].sort((x,y)=>Number(y.planet.i===selected)-Number(x.planet.i===selected))){
            const {button,i}=b.planet;
            const half=compact&&i!==selected?10:button.getAttribute('aria-label').length*3.7+10;
            const x=b.sx;
            const fits=y=>x-half>0&&x+half<w&&y>9&&y+10<h&&
                !occupied.some(k=>Math.abs(k.x-x)<k.w+half&&Math.abs(k.y-y)<k.h+10);
            let y=b.sy+b.r+23;
            const above=!fits(y);
            if(above)y=b.sy-b.r-23;
            const crowded=!fits(y);
            button.classList.toggle('above',crowded?b.sy>h-48:above);
            button.classList.toggle('obscured',crowded&&i!==selected);
            button.classList.toggle('clipped',x<0||x>w||b.sy<0||b.sy>h);
            if(!crowded||i===selected)occupied.push({x,y,w:half,h:10});
        }
    }
    function links(ids,bodies,time){
        if(!ids||ids.length<2)return;
        pen.save();
        pen.strokeStyle='#91ddff';pen.fillStyle='#daffff';pen.lineWidth=1.25;
        pen.globalCompositeOperation='lighter';
        for(let j=1;j<ids.length;j++){
            const p=bodies[ids[j-1]],q=bodies[ids[j]];
            const mx=(p.x+q.x)/2,my=(p.y+q.y)/2;
            const d=Math.hypot(mx-cx,my-cy)||1;
            const x=mx+56*(mx-cx)/d,y=my+56*(my-cy)/d;
            pen.globalAlpha=.66;pen.beginPath();pen.moveTo(p.x,p.y);
            pen.quadraticCurveTo(x,y,q.x,q.y);pen.stroke();
            for(let k=0;k<9;k++){
                const t=(time*.28+j*.24+1-k*.009)%1,u=1-t;
                pen.globalAlpha=1-k/9;pen.beginPath();
                pen.arc(u*u*p.x+2*t*u*x+t*t*q.x,u*u*p.y+2*t*u*y+t*t*q.y,2-k*.15,0,tau);pen.fill();
            }
        }
        pen.restore();
    }
    function render(state) {
        const {angle,tilt,selected,time,flight,focus,transfer,transit,progress,
            zoom,entrance,matching,hover,quality}=state;
        const reveal=state.neurons?Math.max(0,(entrance-.18)/.82):entrance;
        const eased=1-(1-reveal)**3;
        const inspect=state.hole;
        const close=Math.min(1,focus+inspect);
        const projection=Math.min(tilt,Math.max(.58,(cy-unit-17)/b*.92));
        const bodies=planets.map(planet=>{
            const {i}=planet;
            const p=point(angle+i*tau/planets.length+time*rate(i),lanes[laneIndex(i)],projection);
            const r=unit*p.scale*([.84,.86,1.05,.75,.77,.84,.62,.96,.69,.8][i]??.8);
            return {planet,...p,r};
        });
        const dest=bodies[selected];
        if(focus>.08&&quality>.6)loadGlobe();
        const from=transfer?bodies[transfer.from]:dest;
        const lerp=(a,b,t)=>a+(b-a)*t;
        const targetX=narrow?cx:w*.33,targetY=narrow?h*.39:cy;
        const fx=lerp(from.x,dest.x,progress),fy=lerp(from.y,dest.y,progress);
        const size=Math.min(w*(narrow?.255:.142),h*(narrow?.22:.327));
        const k=shadow(),holeSize=Math.min(w*(narrow?.138:.083),h*(narrow?.16:.227));
        const blend=focus*(1-transit*.98);
        const z=zoom*(.52+.48*eased);
        const worldScale=lerp(z,Math.max(w,h)*.72/dest.r,flight);
        const worldX=lerp(cx,targetX,close),worldY=lerp(cy,targetY,close);
        const pulse=Math.max(transit,Math.sin(flight*Math.PI),Math.sin(entrance*Math.PI));
        pen.clearRect(-left,-top,width,height);
        background(pen,width,height,cx,cy,time,angle,pulse);
        pen.save();
        pen.translate(worldX,worldY);
        const fieldScale=z*(1+.65*close+flight);
        pen.scale(fieldScale,fieldScale);pen.translate(-cx,-cy);
        pen.save();pen.translate(cx,cy);pen.rotate(-.13+.055*Math.sin(angle));
        pen.scale(a*.0026,b*projection*.00255);
        pen.rotate(.02*time+angle*.16);
        pen.globalCompositeOperation='lighter';
        pen.globalAlpha=(.94-.65*close)*eased;
        if(field.spiral){
            pen.drawImage(field.spiral,-672,-672);
            if(!canvas.dataset.galaxy)canvas.dataset.galaxy='ready';
        }
        pen.restore();
        const ring=k*2.2*(1+inspect*1.6);
        const drift=angle*.038+time*.004;
        pen.fillStyle='#dce7ff';
        for(let i=0;i<dust.length*(portrait?.56:1)*quality;i++){
            const [u,v,r,f]=dust[i];
            const x=(((u+drift*(.4+r*.6))%1+1)%1)*width-left;
            lensed(x,v*height-top,r*1.36,.32+r*.41+.16*Math.sin(f*50+time),ring);
        }
        pen.restore();
        const fade=Math.max(0,1-close*1.35)*(1-flight);
        if(fade>.005){
            pen.save();pen.translate(cx,cy);pen.scale(z,z);pen.translate(-cx,-cy);
            pen.globalAlpha=fade*eased;
            lanes.forEach((lane,i)=>trace(lane,projection,laneIndex(selected)===i));
            for(let i=0;i<310*quality;i++){
                const p=point(i*2.4+time*.025,.84+.042*Math.sin(i*i),projection);
                pen.fillStyle=i%6?'#cbdeff42':'#f5c3939c';pen.fillRect(p.x,p.y,1.3,1.3);
            }
            links(matching,bodies,time);
            const theta=angle+selected*tau/planets.length+time*rate(selected);
            let prev=dest;
            pen.strokeStyle='rgb('+dest.planet.rgb+')';pen.lineCap='round';
            for(let i=1;i<=45;i++){
                const p=point(theta-i*.016,lanes[laneIndex(selected)],projection);
                pen.globalAlpha=.84*(1-i/45)**2*fade*eased;
                pen.lineWidth=1+2*(1-i/45)*p.scale;
                pen.beginPath();pen.moveTo(prev.x,prev.y);pen.lineTo(p.x,p.y);pen.stroke();
                prev=p;
            }
            pen.restore();
        }
        const holeScale=z*(1+inspect*(holeSize/k-1))*(hover===-2?1.06:1);
        horizon.style.setProperty('--diameter',2*k*holeScale+12+'px');
        let drawn=false;
        function blackHole(){
            drawn=true;
            if(focus>=.995||flight>.4)return;
            pen.save();
            pen.translate(lerp(cx,targetX,inspect)-(fx-cx)*focus,lerp(cy,targetY,inspect)-(fy-cy)*focus);
            const scale=holeScale*(1-focus);
            pen.scale(scale,scale);pen.translate(-cx,-cy);
            hole(time,projection,angle,inspect+(hover===-2?.3:0),state.voice);
            pen.restore();
        }
        frame++;
        for(const b of bodies.sort((a,b)=>a.depth-b.depth)){
            if(!drawn&&b.depth>=0)blackHole();
            const {planet,x,y}=b,{button,i}=planet,picked=i===selected;
            const near=transfer?
                (picked?blend*progress:i===transfer.from?blend*(1-progress):0):picked?blend:0;
            const sx=lerp(cx+(x-cx)*z,targetX,near);
            const sy=lerp(cy+(y-cy)*z,targetY,near)-Math.sin(progress*Math.PI)*h*.12*near;
            b.sx=sx;b.sy=sy;
            const r=lerp(b.r*worldScale,size*zoom,near*(1-flight));
            b.r=r;
            const visible=transfer?(picked?progress:i===transfer.from?1-progress:0):picked?1-inspect:fade;
            const alpha=visible*(matching&&!matching.includes(i)&&hover!==i?.27:1)*Math.min(1,eased*1.32);
            if(alpha>.005){
                pen.save();pen.globalAlpha=alpha;
                paintPlanet(pen,planet,lerp(sx,cx,flight),lerp(sy,cy,flight),r,
                    Math.atan2(cy-y,cx-x),picked||hover===i||matching?.includes(i),time,
                    (frame+i)%4===0||close>.02||flight>0||quality===1&&frame===1,
                    near*state.spin,near*state.latitude,near>.12?terrain:null);
                // While Orbit speaks, light the selected atmosphere from its
                // measured voice envelope. Silent tours have no synthetic beat.
                if(picked&&state.voice>.01&&!flight){
                    pen.save();pen.globalCompositeOperation='lighter';
                    const glow=pen.createRadialGradient(sx,sy,r*.93,sx,sy,r*1.38);
                    glow.addColorStop(0,'rgba('+planet.rgb+',0)');
                    glow.addColorStop(.16,'rgb('+planet.rgb+')');
                    glow.addColorStop(1,'rgba('+planet.rgb+',0)');
                    pen.globalAlpha=state.voice*.64*alpha;
                    pen.fillStyle=glow;
                    pen.fillRect(sx-r*1.4,sy-r*1.4,r*2.8,r*2.8);
                    pen.restore();
                }
                if(picked&&fade>.01){
                    pen.strokeStyle='#ffcf94';pen.lineWidth=2;
                    for(const off of [0,Math.PI]){
                        pen.beginPath();pen.arc(sx,sy,r+7,off+time*.85,off+time*.85+.72);pen.stroke();
                    }
                }
                pen.restore();
            }
            button.style.transform='translate3d('+sx.toFixed(2)+'px,'+sy.toFixed(2)+'px,0)';
            const diameter=Math.round(2*r+13);
            if(planet.diameter!==diameter){
                planet.diameter=diameter;button.style.setProperty('--diameter',diameter+'px');
            }
        }
        if(!drawn)blackHole();
        if(state.neurons&&entrance<.79){
            const t=entrance/.79;
            pen.save();pen.translate(-left,-top);
            pen.fillStyle='#020615';pen.globalAlpha=1-Math.min(1,t*1.35);pen.fillRect(0,0,width,height);
            pen.globalCompositeOperation='lighter';
            state.neurons.forEach(([u,v,color],i)=>{
                const [x,y,r,s]=dust[i%dust.length];
                const k=Math.max(0,Math.min(1,(t-s*.14)*1.2));
                const p=k*k*(3-2*k),twist=.21*Math.sin(p*Math.PI);
                const sx=(lerp(u,x,p)-(v-.5)*twist)*width,sy=(lerp(v,y,p)+(u-.5)*twist)*height;
                pen.fillStyle=color;
                pen.globalAlpha=(1-p)*.12;pen.fillRect(sx-3,sy-3,7,7);
                pen.globalAlpha=(1-p)*.92;pen.fillRect(sx,sy,1.5+1.5*r,1.5+1.5*r);
            });
            pen.restore();
        }
        if(close<.1&&!flight)labels(bodies,selected,z,k*holeScale);
    }
    function release(){
        loading=null;terrain?.destroy();terrain=null;
        delete canvas.dataset.surface;
        canvas.width=canvas.height=1;
        for(const p of planets)p.turned=null;
    }
    return {resize,render,front,release};
}
