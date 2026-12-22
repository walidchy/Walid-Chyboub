// The four categories and their project links are readable without JavaScript.
function initializeSkills(skills) {
    const choices = document.createElement('div');
    choices.className = 'choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Technical skills');
    const panels = [...skills.querySelectorAll('h4')].map((heading, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'micro';
        button.textContent = heading.textContent;
        const list = heading.nextElementSibling;
        const example = list.nextElementSibling;
        list.id = 'tools-' + index;
        example.id = 'example-' + index;
        button.setAttribute('aria-controls', list.id + ' ' + example.id);
        list.replaceChildren(...list.textContent.split(', ').map(name => {
            const tag = document.createElement('span');
            tag.textContent = name;
            return tag;
        }));
        heading.remove();
        choices.append(button);
        button.addEventListener('click', () => select(index));
        return { button, list, example };
    });

    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    canvas.tabIndex = 0;
    canvas.setAttribute('role', 'button');
    canvas.setAttribute('aria-label', 'Next skill category. Use left or right arrow to rotate the hologram.');
    const hint = document.createElement('span');
    hint.className = 'orbit-hint micro';
    hint.textContent = 'Drag to rotate · Tap to switch';
    skills.querySelector('h3').after(canvas, hint, choices);
    skills.classList.add('interactive');
    let selected = 0;
    function select(index) {
        selected = index;
        panels.forEach(({button, list, example}, i) => {
            button.setAttribute('aria-pressed', i === index);
            list.hidden = example.hidden = i !== index;
        });
        schedule();
    }
    select(0);

    // Draw the instrument on the site's existing animation clock. Units are
    // projected from 3D onto a 960 × 540 sensor, with +Z toward the viewer.
    const pen = canvas.getContext('2d');
    if (!pen) { canvas.remove(); return; }
    const {sin, cos, PI} = Math;
    const tau = 2*PI;
    const palette = ['105,216,255', '255,166,90', '175,150,255', '98,245,196'];
    const rings = [
        { radius: 186, slope: 1.06, roll: -.68, speed: .48 },
        { radius: 214, slope: .58, roll: .85, speed: -.29 },
        { radius: 304, slope: 1.25, roll: -.29, speed: .27 },
        { radius: 380, slope: 1.33, roll: -.29, speed: -.16 }
    ];
    const dots = [];
    for (let j=-23;j<=23;j++) {
        const latitude = PI*j/48;
        const count = Math.round(96*cos(latitude));
        for (let k=0;k<count;k++) {
            const longitude = tau*k/count;
            const band = sin(4*longitude + 2*sin(6*latitude)) + cos(9*latitude - longitude);
            const r = 142 + 4*band;
            dots.push([r*cos(latitude)*cos(longitude), r*sin(latitude),
                r*cos(latitude)*sin(longitude), band > .35]);
        }
    }

    let spin = 0, pitch = 0, drag = null, inertia = 0, previousTime = 0;
    const clamp = n => Math.max(-1, Math.min(1,n));
    function rotate(dx,dy) {
        spin += dx;
        pitch = clamp(pitch + dy);
        schedule();
    }
    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button !== 0) return;
        canvas.setPointerCapture(e.pointerId);
        drag = {x:e.clientX, y:e.clientY, last:e.timeStamp, distance:0};
        inertia = 0;
    });
    canvas.addEventListener('pointermove', e => {
        if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        const angle = dx * 6 / canvas.clientWidth;
        inertia = 4*clamp(250*angle / Math.max(8,e.timeStamp-drag.last));
        drag.distance += Math.abs(dx)+Math.abs(dy);
        drag.x=e.clientX; drag.y=e.clientY; drag.last=e.timeStamp;
        rotate(angle,dy*4/canvas.clientWidth);
    });
    canvas.addEventListener('pointerup', e => {
        if (!drag || !canvas.hasPointerCapture(e.pointerId)) return;
        if (drag.distance < 5) select((selected+1)%panels.length);
        if (e.timeStamp-drag.last > 90) inertia = 0;
        drag = null;
    });
    canvas.addEventListener('lostpointercapture', () => { drag = null; });
    canvas.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            select((selected+1)%panels.length);
        } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();
            rotate(e.key === 'ArrowRight' ? .42 : -.42,0);
        }
    });

    function glow(x,y,r,rgb,strength) {
        const light = pen.createRadialGradient(x,y,0,x,y,r);
        light.addColorStop(0, 'rgba('+rgb+','+strength+')');
        light.addColorStop(.32, 'rgba('+rgb+','+strength*.34+')');
        light.addColorStop(1, 'rgba('+rgb+',0)');
        pen.fillStyle = light;
        pen.fillRect(x-r,y-r,r*2,r*2);
    }

    window.drawSkills = (time, x, y) => {
        const dt = Math.min(.08,time-previousTime);
        previousTime = time;
        if (paused) inertia = 0;
        if (!drag) {
            spin += inertia*dt;
            inertia *= Math.exp(-3.4*dt);
        }
        const rgb = palette[selected];
        const ink = a => 'rgba('+rgb+','+a+')';
        const yaw = spin+time*.27+x*.34+selected*.9;
        const tilt = pitch+.2+y*.18;
        const c=cos(yaw), s=sin(yaw), cp=cos(tilt), sp=sin(tilt);
        pen.clearRect(0,0,960,540);
        pen.save();
        pen.translate(480,270);
        glow(0,0,270,rgb,.25);

        // Project each side separately so orbit traces pass behind the core.
        function orbit({radius,slope,roll,speed}, index, near) {
            const a = slope + .09*sin(time*.4+index) + pitch*(index<2?.38:.11);
            const b = roll + (index<2 ? .5*sin(yaw+index) : .08*sin(yaw));
            const ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b);
            const phase = time*speed+spin+index*1.37;
            function project(angle,r=radius) {
                const u=r*cos(angle), v=r*sin(angle);
                const scale=1450/(1450-v*sa);
                return [(u*cb-v*ca*sb)*scale,(u*sb+v*ca*cb)*scale];
            }
            pen.strokeStyle = ink(near?.58:.24);
            pen.lineWidth = 1.35;
            pen.beginPath();
            for(let j=0;j<=96;j++) pen.lineTo(...project((near?0:PI)+j*PI/96));
            pen.stroke();
            pen.beginPath();
            for(let j=0;j<144;j++){
                const angle = phase + j*tau/144;
                if ((sin(angle)>0)!==near) continue;
                if(index===1 || index===3) {
                    pen.moveTo(...project(angle,radius+3));
                    pen.lineTo(...project(angle,radius+(j%6?7:14)));
                }
            }
            pen.stroke();
            pen.beginPath();
            for(let j=0;j<6;j++) {
                for(let k=0;k<18;k++) {
                    const angle=phase+j*tau/6+k*.017;
                    if((sin(angle)>0)!==near) continue;
                    pen.moveTo(...project(angle,radius-6));
                    pen.lineTo(...project(angle+.018,radius-6));
                }
            }
            pen.lineWidth = index===1 ? 5 : 2.5;
            pen.strokeStyle = index===1 ? (near?'#ffc187':'#ffb88055') : ink(near?.97:.44);
            pen.stroke();
            if((sin(phase)>0)===near) {
                const [u,v] = project(phase);
                glow(u,v,23,index%2?'255,174,90':rgb,1);
                pen.fillStyle='white';
                pen.beginPath(); pen.arc(u,v,near?4.4:3,0,tau); pen.fill();
            }
        }
        rings.forEach((ring,i)=>orbit(ring,i,false));
        const shell = pen.createRadialGradient(0,0,0,0,0,148);
        shell.addColorStop(0,'#030f1e');
        shell.addColorStop(.85,'#030918f5');
        shell.addColorStop(1,ink(.45));
        pen.fillStyle = shell;
        pen.beginPath(); pen.arc(0,0,148,0,tau); pen.fill();
        const sweep = 129*sin(time*.86+selected);
        pen.fillStyle = 'rgb('+rgb+')';
        for (const [u,v,w,bright] of dots) {
            const depth = u*s+w*c;
            const z = depth*cp+v*sp;
            const scale = 980/(980-z);
            const X = (u*c-w*s)*scale, Y=(v*cp-depth*sp)*scale;
            const intensity = Math.max(0,1-Math.abs(Y-sweep)/23);
            pen.globalAlpha = Math.min(1,(bright?.63:.28)*(z>0?1:.32)+intensity*.72);
            const size = (bright?3:1.7)*scale + intensity;
            pen.fillRect(X,Y,size,size);
        }
        pen.globalAlpha=1;
        const radius = Math.sqrt(144**2-sweep**2);
        pen.beginPath();
        pen.ellipse(0,sweep,radius,5,0,0,tau);
        pen.strokeStyle=ink(.8); pen.lineWidth=1.6; pen.stroke();
        glow(0,0,97,rgb,.9);
        glow(0,0,34,'230,252,255',1);
        pen.fillStyle='#fff';
        pen.beginPath(); pen.arc(0,0,9+1.5*sin(2*time),0,tau); pen.fill();
        rings.forEach((ring,i)=>orbit(ring,i,true));
        pen.restore();
    };
}
{
    const skills = document.getElementById('skills');
    if (!('IntersectionObserver' in window) || location.hash === '#about') {
        initializeSkills(skills);
    } else {
        const nearby = new IntersectionObserver(entries => {
            if (!entries.some(entry => entry.isIntersecting)) return;
            nearby.disconnect();
            initializeSkills(skills);
        }, {rootMargin:'100% 0px'});
        nearby.observe(skills);
    }
}
