// Procedural sky. All coordinates are relative to the apparent radius of the lens.
(() => {
    const canvas = document.querySelector('#cosmos');
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) return;

    const vertex = `#version 300 es
        void main() {
            vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
            gl_Position = vec4(p * 2. - 1., 0., 1.);
        }`;
    const fragment = `#version 300 es
        precision highp float;
        out vec4 color;
        uniform vec2 resolution, pointer, center;
        uniform float t, journey, radius, pull;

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
            for (int i=0; i<5; i++) {
                f += noise(p)*amplitude;
                p = mat2(1.7,1.2,-1.2,1.7)*p+7.3;
                amplitude *= .51;
            }
            return f;
        }

        const vec3 amber = vec3(1.,.33,.086);
        const vec3 blue = vec3(.18,.47,1.);
        const vec3 pearl = vec3(1.,.9,.76);

        vec3 horizon(vec2 p, vec3 sky) {
            float angle = .18+.055*sin(.35*t)+pointer.x*.115+pull*.22;
            p = mat2(cos(angle),-sin(angle),sin(angle),cos(angle))*p;
            float r = length(p), a = atan(p.y,p.x);
            float edge = abs(r-1.);
            float bend = .235*exp(-p.x*p.x*.68);
            float band = p.y + bend;
            float slope = .123+.026*sin(t*.44)+.038*pointer.y;
            float radial = length(vec2(p.x,band/slope));
            vec3 hue = mix(amber,blue,smoothstep(-.75,2.7,p.x));
            float spin = cloud(p*vec2(3.,4.)+vec2(3.*r-t,t*.25));
            float ring = noise(vec2(r*90.+spin*2.,sin(a)*3.+t));
            vec3 light = hue*(.09/(edge+.034)+.28*spin)*exp(-1.45*edge)*(.42+spin+.45*ring);
            light += pearl*.013/(edge+.003);
            light += hue*.085*exp(-abs(band)*3.);

            // Wrap the far side of the gas disk around the circular silhouette.
            float arc = r-1.05;
            float filament = noise(vec2(arc*88.+sin(a*6.+t),sin(a)*3.-t));
            light += hue*(.4+filament)*exp(-abs(arc)*13.)*max(.0,p.y);

            float streak = noise(vec2(radial*39.+.88*sin(a*4.+t),sin(a)*2.+t*.42));
            float gas = cloud(vec2(radial*4.-t*.37,sin(a)*4.+t*.56));
            float disc = exp(-abs(band)*6.)*(.27+gas*gas*3.)*(.38+.94*streak);
            disc *= smoothstep(.82,1.15,radial)*exp(-max(0.,radial-1.)*.52);
            float core = exp(-abs(band)*48.)*(.7+gas)*exp(-abs(p.x)*.4);
            vec3 disk = hue*disc*2.5+pearl*(core*3.+pow(disc,3.)*.45);
            float silhouette = smoothstep(.975,1.,r);
            float front = 1.-smoothstep(-.16,.02,p.y);
            vec3 scene = (sky+light)*silhouette+disk*max(silhouette,front);
            float pulse = fract(.68*t);
            float echo = exp(-abs(edge-pulse*.62)*98.)*(1.-pulse);
            return scene + pull*hue*(.37*exp(-edge*4.)+.68*echo*silhouette);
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
            float exitLight = smoothstep(.27,.90,journey);
            float n = cloud(p*.54+vec2(.025*t,.23*journey));
            float fog = cloud(p*.83+n*1.8);
            vec3 sky = vec3(.009,.011,.034)+vec3(.108,.188,.42)*pow(fog,3.)
                       *(.56+1.6*smoothstep(.1,2.,abs(p.x)));
            sky += vec3(.3,.12,.26)*pow(n,4.);
            vec3 c = vec3(0.);
            if(exitLight<1.) {
                c = horizon(p/(1.+warp*8.),sky);
                c *= 1.-.75*smoothstep(.21,.48,.5-uv.y);
            }
            if(exitLight>0.) {
                vec3 tint = mix(vec3(.47,.4,1.),vec3(.04,.81,1.),smoothstep(1.,2.,journey));
                tint = mix(tint,amber,smoothstep(2.,3.,journey));
                tint = mix(tint,blue,smoothstep(3.,4.,journey));
                vec3 space = (sky*.43 + tint*pow(fog,3.)*.46)*(1.-.5*smoothstep(5.,6.,journey));
                vec3 world = planet(uv,space,tint);
                float dim = smoothstep(3.,4.,journey)*(1.-smoothstep(5.,6.,journey));
                world *= mix(.36,1.,smoothstep(.18,.73,uv.x)+smoothstep(5.,6.,journey)*.4);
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
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(gl.getShaderInfoLog(shader));
        }
        return shader;
    }

    function createProgram() {
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, vertex));
        gl.attachShader(program, compile(gl.FRAGMENT_SHADER, fragment));
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
            throw new Error(gl.getProgramInfoLog(program));
        }
        gl.useProgram(program);
        const uniform = name => gl.getUniformLocation(program, name);
        const locations = ['resolution','pointer','center','t','journey','radius','pull'];
        return Object.fromEntries(locations.map(name => [name, uniform(name)]));
    }

    let uniforms = createProgram();
    canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault();
        canvas.style.visibility = 'hidden';
    });
    canvas.addEventListener('webglcontextrestored', () => {
        uniforms = createProgram();
        window.dispatchEvent(new Event('resize'));
    });

    // Keep the shader workload bounded on high-density phones and large displays.
    window.drawCosmos = ({ width, height, x, y, cx, cy, radius, time, journey, pull, budget }) => {
        if (gl.isContextLost()) return;
        const ratio = Math.min(devicePixelRatio, Math.sqrt(budget / (width * height)));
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
        gl.uniform1f(uniforms.journey, journey);
        gl.uniform1f(uniforms.pull, pull);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        canvas.style.visibility = 'visible';
    };
})();
