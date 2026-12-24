// Where a point of a rail stands: band 0 to 2 are the machined rings, 3 and 4 the
// inclined orbits. The 3D emblem (emblem-rings.mjs) places its rails with the same
// lines, so the two can fade into each other.
window.reactorRail = `
    mat2 turn(float a) {
        return mat2(cos(a),sin(a),-sin(a),cos(a));
    }
    vec3 rail(float band, float r, float u) {
        float progress = smoothstep(.06*band,.70+.06*band,power);
        float phase = spin*(.045+.012*band)*(mod(band,2.)==0.?1.:-1.);
        float a = 6.2831853*u+phase+band*1.7;
        vec3 p = vec3(cos(a)*r,sin(a)*r,0.);
        float tilt = band<3. ? .21+.19*band : 1.32;
        p.yz = turn(tilt+.09*sin((.14+.027*band)*t+band)+1.7*(1.-progress))*p.yz;
        p.xy = turn(.42-.44*band+(band==4.?1.68:0.)+.12*sin(.18*t+band))*p.xy;
        return p*(1.24-.24*progress)*(1.+approach*band*.075);
    }
    vec3 lean(vec3 p) {
        p.xz = turn(.32*pointer.x+.18*approach)*p.xz;
        p.yz = turn(-.26*pointer.y)*p.yz;
        return p;
    }`;
// Geometry is generated from vertex and instance IDs. No per-frame mesh uploads.
window.createReactor = (gl, link) => {
    const program = link(`#version 300 es
        precision highp float;
        uniform vec2 scale, center, pointer, wave;
        uniform float t, spin, power, approach, split, nodeIndex, size, density, charge;
        uniform highp int pass;
        out vec3 light;
        out vec2 uv;
        flat out int track;
        const float tau = 6.2831853;
        const vec3 cyan = vec3(.13,.76,1.);
        const vec3 violet = vec3(.45,.26,1.);
        ${window.reactorRail}
        float random(float i) { return fract(sin(i*31.7)*4375.17); }

        void main() {
            float id = float(gl_InstanceID);
            float v = float(gl_VertexID);
            vec3 p;
            float width = 1.;
            uv = vec2(0.);
            track = 0;
            if (pass == 0) {
                // Pairs of machined rails, interrupted inlays and broad inclined orbits.
                float band = floor(id/3.);
                float lane = mod(id,3.);
                float progress = smoothstep(.06*band,.70+.06*band,power);
                float u = floor(v*.5)/192.;
                float edge = mod(v,2.)*2.-1.;
                track = int(lane);
                float thick = lane==1. ? (band<3. ? .029 : .014) : .004;
                float r = .50+.155*band+(lane-1.)*(band<3. ? .044 : .024)+edge*max(thick,.8/size);
                float a = tau*u+spin*(.045+.012*band)*(mod(band,2.)==0.?1.:-1.)+band*1.7;
                p = rail(band,r,u);
                float pulse = pow(.5+.5*cos(tau*(u*2.-spin*.085+band*.23)),24.);
                light = mix(cyan,violet,.5+.46*sin(a+band))*(.51+.24*cos(a*3.)+pulse*1.9);
                light = mix(light,vec3(.73,.94,1.),pulse*.54);
                light *= progress*(lane==1. ? .82 : 1.32);
                uv = vec2(u,edge);
            } else if (pass == 1) {
                // A rotating, rippled spherical lattice surrounds the seed light.
                float z = 1.-2.*(id+.5)/density;
                float a = id*2.3999632;
                vec2 xy = vec2(cos(a),sin(a))*sqrt(1.-z*z);
                float wave = sin(z*23.+3.*a+t*.68)+.52*sin(z*41.-t);
                p = vec3(xy,z)*(.375+.024*wave);
                p.xy = turn(.24*t)*p.xy;
                p.xz = turn(.19*t)*p.xz;
                p *= smoothstep(0.,.6,power);
                light = mix(cyan,violet,.5+.49*sin(4.*z+a))*(.62+.33*wave);
                light *= smoothstep(0.,.32,power);
                width = 1.6+wave*.45;
            } else {
                // Each particle is a short train of fading samples along a moving orbit.
                float seed = random(id+1.);
                float a = tau*seed+spin*(.15+.32*random(id+7.))-v*.009;
                float hop = smoothstep(.7,1.,sin(t*.56+id));
                float r = .50+.15*mod(id,5.)+.15*hop;
                r += (1.-smoothstep(0.,.55,power))*seed*2.6;
                p = vec3(cos(a),sin(a),0.)*r;
                p.yz = turn(.34+.23*mod(id,5.))*p.yz;
                p.xy = turn(.38-.49*mod(id,4.))*p.xy;
                light = mix(cyan,violet,seed)*exp(-v*.52)*(1.+seed);
                width = 1.4+seed*2.5;
            }
            // The energy pulse (script.js) brightens and whitens whatever it crosses.
            float gap = (length(p)-wave.x)*11.;
            float crest = wave.y*exp(-gap*gap);
            light *= 1.+2.4*crest;
            light += crest*.35*vec3(.6,.88,1.)*max(light.r,max(light.g,light.b));
            p = lean(p);
            // Suppress the far rails behind the core and brighten near-facing edges.
            if (pass!=1) {
                float occlusion = smoothstep(.30,.45,length(p.xy));
                light *= mix(occlusion,1.,smoothstep(-.16,.05,p.z));
            }
            float perspective = 4./(4.-p.z);
            float zoom = (1.+.22*approach)*(1.-.73*split);
            vec2 origin = center+vec2(nodeIndex*.52*split,-.27*split*abs(nodeIndex));
            gl_Position = vec4(origin+scale*p.xy*perspective*zoom,0.,1.);
            gl_PointSize = max(1.,width*perspective*min(1.55,size/150.)*sqrt(zoom));
            light *= (.78+.63*p.z)*(1.+.22*charge);
        }`, `#version 300 es
        precision highp float;
        uniform highp int pass;
        uniform float fade;
        in vec3 light;
        in vec2 uv;
        flat in int track;
        out vec4 color;
        void main() {
            float mask = 1.;
            if (pass==0) {
                mask = 1.-smoothstep(.65,1.,abs(uv.y));
                // Continuous outer hairline, etched index and segmented inner conductor.
                if (track==1) {
                    float arc = fract(uv.x*8.);
                    float ticks = step(.69,fract(uv.x*96.));
                    mask *= arc<.06 ? .04 : mix(.26,1.,max(ticks,step(.6,uv.y)));
                }
                if (track==0 && fract(uv.x*3.)<.22) mask *= .08;
            } else {
                mask = 1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
            }
            color = vec4(light*fade*mask,1.);
        }`);
    const loc = {};
    function bind() {
        for (const key of ['scale','center','pointer','wave','t','spin','power','approach','split',
            'nodeIndex','size','density','charge','pass','fade']) loc[key] = gl.getUniformLocation(program,key);
    }
    const smooth = x => {
        x = Math.min(1,Math.max(0,x));
        return x*x*(3-2*x);
    };
    function draw(state, ratio) {
        if (state.emblem > .995) return;
        const {width,height,cx,cy,radius,time,journey,pull,spin,activation,budget} = state;
        const compact = width < 980 || budget < 600000;
        const count = compact ? 1152 : 2800;
        const split = smooth((journey-.18)/.48);
        gl.useProgram(program);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE);
        gl.uniform2f(loc.scale,2*radius/width,2*radius/height);
        gl.uniform2f(loc.center,cx*2/width-1,1-cy*2/height);
        gl.uniform2f(loc.pointer,state.x,state.y);
        gl.uniform2f(loc.wave,state.waveRadius||0,state.waveLevel||0);
        gl.uniform1f(loc.size,radius*ratio);
        gl.uniform1f(loc.t,time);
        gl.uniform1f(loc.spin,spin);
        gl.uniform1f(loc.power,activation);
        gl.uniform1f(loc.approach,state.approach);
        gl.uniform1f(loc.split,split);
        gl.uniform1f(loc.charge,pull);
        gl.uniform1f(loc.density,count);
        for (const index of [0,-1,1]) {
            if (index && !split) break;
            gl.uniform1f(loc.nodeIndex,index);
            // The 3D emblem draws the rails itself while it is there.
            gl.uniform1f(loc.fade,(index ? split : 1)*(1-smooth((journey-.52)/.37))*(1-(state.emblem||0)));
            gl.uniform1i(loc.pass,0);
            gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,386,15);
            gl.uniform1i(loc.pass,1);
            gl.drawArraysInstanced(gl.POINTS,0,1,count);
            gl.uniform1i(loc.pass,2);
            gl.drawArraysInstanced(gl.POINTS,0,compact ? 3 : 5,compact ? 68 : 144);
        }
        gl.disable(gl.BLEND);
    }
    return {draw, bind, dispose: () => gl.deleteProgram(program)};
};
