// Procedural sky. All coordinates are relative to the apparent radius of the reactor.
// Submit the shader work early, but reveal the canvas only after HTML has painted.
startSky();
function startSky() {
    const canvas = document.querySelector('#cosmos');
    let gl;
    try {
        gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    } catch (error) {
        console.warn('Using static sky', error);
        return;
    }
    const fallback = enabled => document.documentElement.classList.toggle('static-sky',enabled);
    if (!gl) {
        fallback(true);
        return;
    }

    const vertex = `#version 300 es
        void main() {
            vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
            gl_Position = vec4(p * 2. - 1., 0., 1.);
        }`;
    const fragment = `#version 300 es
        precision highp float;
        out vec4 color;
        uniform vec2 resolution, pointer, center;
        uniform float t, journey, radius, pull, activation, selection, approach;

        float hash(vec2 p) {
            vec3 h = fract(p.xyx * .1031);
            h += dot(h, h.yzx + 33.33);
            return fract((h.x + h.y) * h.z);
        }

        float noise(vec2 p) {
            vec2 i = floor(p), f = fract(p);
            f = f*f*(3.-2.*f);
            return mix(mix(hash(i), hash(i+vec2(1,0)), f.x),
                       mix(hash(i+vec2(0,1)), hash(i+1.), f.x), f.y);
        }

        float cloud(vec2 p) {
            float f = 0., amplitude = .55;
            for (int i=0; i<4; i++) {
                f += noise(p)*amplitude;
                p = mat2(1.7,1.2,-1.2,1.7)*p+7.3;
                amplitude *= .51;
            }
            return f;
        }

        const vec3 amber = vec3(1.,.33,.086);
        const vec3 blue = vec3(.18,.47,1.);
        const vec3 pearl = vec3(1.,.9,.76);

        vec3 reactor(vec2 uv, vec3 sky) {
            float split = smoothstep(.18,.66,journey);
            float zoom = (1.+.22*approach)*(1.-.73*split);
            vec2 q = (uv-center)*resolution/radius;
            float glow = activation*(.90+.055*sin(1.45*t)+.14*pull);
            vec3 c = sky*(.14+.36*activation);
            for(int i=-1;i<=1;i++){
                if(i!=0 && split==0.) continue;
                vec2 offset = vec2(.26*float(i),-.135*abs(float(i)))*split;
                vec2 p = (q-offset*resolution/radius)/zoom;
                float r = length(p);
                vec3 tint = mix(vec3(.04,.61,1.),vec3(.36,.12,1.),smoothstep(-.48,.62,p.x-p.y));
                float rim = abs(r-.38);
                float shell = .26*exp(-rim*13.)+.031/(.035+rim);
                vec3 energy = tint*(shell+.15*exp(-r*r)+.115*exp(-abs(p.y)*110.)*exp(-abs(p.x)*.76))*glow;
                energy += vec3(.42,.91,1.)*(.0015+.012*glow)/(.0007+r*r);
                c += energy*(i==0?1.:split);
            }
            float path = abs(q.y+.135*abs(q.x)*resolution.y/(.26*resolution.x));
            c += vec3(.13,.52,1.)*split*exp(-path*64.)*(1.-smoothstep(0.,.28,abs(uv.x-center.x)));
            return c;
        }

        // Low morning light on a tidal plain, then a pass over broken ice.
        vec3 surfaceView(vec2 uv, float fog, float ice) {
            float aspect=resolution.x/resolution.y;
            float horizonY=.24+pointer.y*.018;
            float y=uv.y-horizonY;
            float x=(uv.x-.56-pointer.x*.025)*aspect;
            float sunX=-.09*aspect;
            float d=length(vec2(x-sunX,y-.022));
            vec3 sun=mix(vec3(1.,.56,.27),vec3(.45,.83,1.),ice);
            vec3 air=mix(vec3(.32,.48,.56),vec3(.11,.32,.5),ice);
            vec3 sky=vec3(.012,.022,.047)+air*exp(-max(y,0.)*5.)*(.51+fog);
            sky+=sun*(.026/(.014+d)+.58*exp(-d*9.));
            sky+=vec3(3.)*(1.-smoothstep(.012,.016,d));
            float azimuth=x+journey*.13;
            for(int i=0;i<3;i++){
                float f=float(i);
                float ridge=cloud(vec2(azimuth*(4.+f*2.),f*7.1));
                float peak=(.025+.31*ice)*pow(ridge,2.)*(1.-.18*f)-.012*f;
                float high=peak+.009*(2.-f);
                float rim=smoothstep(high-.018,high,y);
                vec3 rock=air*(.38-.13*f+ridge*.2)+sun*rim*ice*.56;
                sky=mix(sky,rock,1.-smoothstep(high-.002,high+.001,y));
            }
            if(y<0.){
                float depth=max(.004,-y);
                vec2 sea=vec2(x/depth,1./depth);
                float ripples=noise(sea*vec2(.8,2.6)+vec2(t*.4,t*.67));
                float swell=noise(sea*vec2(.43,.92)-vec2(.08*t,.42*t));
                float reflection=exp(-abs(x-sunX+(ripples-.5)*depth*2.)/(.02+.33*depth));
                float glitter=pow(max(.01,1.2*ripples+.7*swell),4.);
                vec3 water=air*(.09+.68*swell*swell+.18*ripples);
                water+=sun*reflection*(.4+1.36*glitter);
                vec3 snow=air*(.32+.62*swell+.41*ripples);
                sky=mix(water,snow,ice)*exp(-4.5*depth);
            }
            return sky*(.38+.53*smoothstep(.04,.62,uv.x))*(1.-.58*smoothstep(.58,.92,uv.y));
        }

        vec3 planet(vec2 uv, vec3 sky, vec3 tint) {
            float finale = smoothstep(5.,6.,journey);
            vec2 origin = mix(vec2(.79,.55+.14*sin(3.14*journey+.9)),vec2(.48,-1.65),finale);
            vec2 p = (uv-origin-pointer*.024)*resolution/min(resolution.y,resolution.x);
            float size = .39+.065*sin(journey*3.);
            if(resolution.x < resolution.y) {
                p = (uv-mix(vec2(.81,.72),vec2(.42,-1.35),finale)-pointer*.024)
                    *resolution/resolution.x;
                size = .47;
            }
            p /= mix(size,1.83,finale);
            float r = length(p);
            vec3 normal = vec3(p,sqrt(max(0.,1.-r*r)));
            vec3 sun = normalize(mix(vec3(-.6,.9,-.52),vec3(-.25,1.,-.68),finale));
            float dawn = max(0.,dot(normal,sun));
            float rim = exp(-abs(1.-r)*92.);
            float bloom = exp(-abs(1.-r)*9.)*dawn;
            vec3 air = tint*(4.*rim+1.5*bloom)*dawn;
            air += vec3(.72,.88,1.)*pow(dawn,3.)*exp(-abs(1.-r)*380.)*4.;
            // Tilted belts pass in front of the third world's near hemisphere.
            float beltWeight = max(0.,1.-abs(journey-3.)*1.5);
            if(beltWeight>0.){
                float band=p.y-.31*p.x;
                float orbit=length(vec2(p.x,band*6.8));
                float dust=noise(vec2(orbit*110.,t*.03));
                float rings=smoothstep(1.26,1.29,orbit)*(1.-smoothstep(2.15,2.5,orbit));
                rings*=.08+.92*abs(sin(orbit*14.))*(.24+dust);
                if(r>1. || band<0.) air+=pearl*rings*beltWeight*.6;
            }
            if(r>=1.) return sky+air;
            vec2 terrain = vec2(atan(normal.x,normal.z)+t*.043,asin(normal.y));
            float swirls = cloud(terrain*vec2(2.,9.)+journey*3.);
            float surface = cloud(terrain*vec2(4.,27.)+swirls*3.);
            vec3 land = (.08+surface*surface*1.9)*tint*dawn;
            return vec3(.008,.009,.03)+air+land;
        }

        void main() {
            vec2 uv = gl_FragCoord.xy/resolution;
            vec2 p = (uv-center)*resolution/radius;
            float warp = smoothstep(0.,.95,journey);
            float exitLight = smoothstep(.45,.90,journey);
            vec2 rays = p*(1.-(1.-warp)*.84/max(1.,dot(p,p)));
            float n = cloud(rays*.54+vec2(.025*t,.23*journey));
            float fog = cloud(rays*.83+n*1.8);
            vec3 sky = vec3(.009,.011,.034)+vec3(.108,.188,.42)*pow(fog,3.)
                       *(.56+1.6*smoothstep(.1,2.,abs(p.x)));
            sky += vec3(.3,.12,.26)*pow(n,4.);
            vec3 c = vec3(0.);
            if(exitLight<1.) {
                c = reactor(uv,sky);
            }
            if(exitLight>0.) {
                vec3 tint = mix(vec3(.47,.4,1.),vec3(.04,.81,1.),smoothstep(1.,2.,journey));
                tint = mix(tint,amber,smoothstep(2.,3.,journey));
                tint = mix(tint,blue,smoothstep(3.,4.,journey));
                vec3 space = (sky*.43 + tint*pow(fog,3.)*.46)*(1.-.5*smoothstep(5.,6.,journey));
                vec3 world = planet(uv,space,tint);
                float dim = smoothstep(3.,4.,journey)*(1.-smoothstep(5.,6.,journey));
                world *= mix(.36,1.,smoothstep(.18,.73,uv.x)+smoothstep(5.,6.,journey)*.4);
                float landing=smoothstep(.46,.99,journey)*(1.-smoothstep(2.02,2.82,journey));
                if(landing>0.){
                    float ice=smoothstep(1.,2.,journey);
                    vec3 ground=surfaceView(uv,fog,ice);
                    world=mix(world,ground+world*.24*smoothstep(.36,.65,uv.y),landing);
                }
                // Light behind the card under the pointer, in its colour. The row holds five.
                float focus = selection*max(0.,1.-abs(journey-1.));
                vec3 accent = mix(vec3(.08,.63,1.),vec3(1.,.5,.1),smoothstep(1.,2.,focus));
                accent = mix(accent,vec3(.52,.21,1.),smoothstep(2.,3.,focus));
                accent = mix(accent,vec3(.1,1.,.66),smoothstep(3.,4.,focus));
                accent = mix(accent,vec3(1.,.42,.2),smoothstep(4.,5.,focus));
                world += accent*.24*min(focus,1.)*exp(-5.*length(uv-vec2(focus/6.,.77)));
                c = mix(c,mix(world,space*.46,dim),exitLight);
            }
            c = 1.-exp(-c);
            c += (hash(gl_FragCoord.xy)-.5)*.021;
            color = vec4(c,1.);
        }`;

    function compile(type, src) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, src);
        gl.compileShader(shader);
        return shader;
    }

    function link(vs, fs) {
        const result = gl.createProgram();
        try {
            for (const [type, source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
                const shader = compile(type,source);
                gl.attachShader(result,shader);
                gl.deleteShader(shader);
            }
            gl.linkProgram(result);
            return result;
        } catch (error) {
            gl.deleteProgram(result);
            throw error;
        }
    }

    let program, core, polling, ready = false;
    const heroPainted = new Promise(resolve => {
        window.addEventListener('orbit:hero-painted', resolve, {once:true});
    });
    const uniforms = {};
    function initialize() {
        const parallel = gl.getExtension('KHR_parallel_shader_compile');
        const intro = document.getElementById('startup');
        const pending = [];
        function submit(vs, fs) {
            const result = link(vs, fs);
            pending.push(result);
            return result;
        }
        function failed(error) {
            pending.forEach(result => gl.deleteProgram(result));
            program = core = null;
            fallback(true);
            console.warn('Using static sky',error);
        }
        function finish() {
            if (gl.isContextLost()) return;
            try {
                checkPrograms();
            } catch (error) {
                failed(error);
            }
        }
        function checkPrograms() {
            // Without KHR, LINK_STATUS can stall the main thread until the GPU finishes.
            const wait = parallel
                ? pending.some(result => !gl.getProgramParameter(result,parallel.COMPLETION_STATUS_KHR))
                : !intro.hidden;
            if (wait) {
                polling = requestAnimationFrame(finish);
                return;
            }
            for (const result of pending) {
                if (!gl.getProgramParameter(result,gl.LINK_STATUS)) {
                    const logs = gl.getAttachedShaders(result).map(shader => gl.getShaderInfoLog(shader));
                    throw new Error([gl.getProgramInfoLog(result), ...logs].filter(Boolean).join('\n'));
                }
            }
            core.bind();
            for (const key of ['resolution','pointer','center','t','journey','radius','pull','activation','selection','approach']) {
                uniforms[key] = gl.getUniformLocation(program,key);
            }
            ready = true;
            window.dispatchEvent(new Event('orbit:ready'));
        }
        try {
            program = submit(vertex,fragment);
            core = window.createReactor(gl,submit);
            const submitted = program;
            heroPainted.then(() => {
                if (submitted === program && !gl.isContextLost()) polling = requestAnimationFrame(finish);
            });
        } catch (error) {
            failed(error);
        }
    }
    initialize();
    window.addEventListener('pagehide', event => {
        if (!event.persisted && program) {
            cancelAnimationFrame(polling);
            ready = false;
            core.dispose();
            gl.deleteProgram(program);
            program = null;
        }
    });
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        cancelAnimationFrame(polling);
        ready = false;
        window.dispatchEvent(new Event('orbit:lost'));
        canvas.style.visibility = 'hidden';
        fallback(true);
    });
    canvas.addEventListener('webglcontextrestored', () => {
        initialize();
    });

    // Keep the shader workload bounded on high-density phones and large displays.
    window.drawCosmos = state => {
        const { width, height, x, y, cx, cy, radius, time, journey, pull, budget } = state;
        if (!ready || gl.isContextLost()) return;
        gl.useProgram(program);
        gl.uniform1f(uniforms.activation,state.activation);
        gl.uniform1f(uniforms.selection,state.selection);
        gl.uniform1f(uniforms.approach,state.approach);
        const ratio = Math.min(1.75,devicePixelRatio, Math.sqrt(budget / (width * height)));
        const w = Math.round(width * ratio), h = Math.round(height * ratio);
        if (canvas.width !== w || canvas.height !== h) {
            canvas.width = w;
            canvas.height = h;
        }
        gl.viewport(0, 0, w, h);
        gl.uniform2f(uniforms.resolution, w, h);
        gl.uniform2f(uniforms.pointer, x, y);
        gl.uniform2f(uniforms.center, cx / width, 1 - cy / height);
        gl.uniform1f(uniforms.radius, radius * ratio);
        gl.uniform1f(uniforms.t, time);
        gl.uniform1f(uniforms.journey, state.sky);
        gl.uniform1f(uniforms.pull, pull);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (journey < .89 && state.heroVisible) core.draw(state,ratio);
        if (canvas.style.visibility !== 'visible') {
            canvas.style.visibility = 'visible';
            fallback(false);
        }
    };
}
