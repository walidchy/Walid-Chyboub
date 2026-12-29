// The homepage's stars, its station and its meteors on the graphics card. Stroked one by one on a 2D canvas, they
// took a weak phone longer than the rest of the page together. script.js still draws them that way until this is
// ready, and on a computer without a graphics card, where it is the quicker one.
import {hardware} from './gpu.mjs';
import {createPen} from './pen.mjs';

export function createStarlight(canvas) {
    if (!hardware()) return null;
    const TILE = 256;
    const quad = 'vec2 corner = vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;';
    const place = 'gl_Position = vec4((spot/size*2.-1.)*vec2(1.,-1.),0.,1.);';
    // The share of a pixel, x away from the middle of a line, that lies within `reach` of it: thin lines stay even.
    const covered = 'float covered(float x, float reach) { return max(0.,min(x+.5,reach)-max(x-.5,-reach)); }';
    const sources = {
        // The same sum as drawStars() in script.js: a star is a short stroke with round ends.
        stars: [`layout(location=0) in vec4 star;
            uniform vec4 view, sky;
            uniform vec3 look;
            uniform vec2 size;
            out vec2 at;
            flat out vec3 shape;
            void main() {
                float depth = 1.-fract(star.z+sky.x);
                vec2 d = star.xy*view.xy*vec2(1.17,1.35)/depth;
                float r2 = dot(d,d), lens = sky.y/max(r2,1.);
                vec2 p = vec2(d.x-d.y*lens,d.y+d.x*lens);
                gl_Position = vec4(2.,2.,2.,1.);
                if (abs(d.x)>view.x*.64 || abs(d.y)>view.y*.75 || r2<sky.z || (sky.w>.45 && view.w+p.y>view.y*.72)) return;
                vec2 along = p*(.21*look.x+.045*lens)+vec2(.2,0.);
                float run = length(along);
                shape = vec3(vec2(run,.45+star.w*star.w*1.26)*.5*look.z,
                    look.y*(1.-.7*sky.w)*min(1.,star.w*(.91-depth*.61)+look.x*.48));
                ${quad}
                at = corner*(shape.y+1.+vec2(shape.x,0.));
                vec2 u = along/run, spot = (view.zw+p+along*.5)*look.z+u*at.x+vec2(-u.y,u.x)*at.y;
                ${place}
            }`, `in vec2 at;
            flat in vec3 shape;
            ${covered}
            void main() {
                vec2 q = abs(at);
                float thin = covered(q.y,shape.y)*covered(q.x,shape.x+shape.y*.6);
                float wide = clamp(.5+shape.y*.95-length(vec2(max(0.,q.x-shape.x),q.y)),0.,1.);
                color = vec4(.8627,.902,1.,1.)*shape.z*mix(thin,wide,smoothstep(.6,1.,shape.y));
            }`, ['view','sky','look','size']],
        // Triangles of the station's picture (pen.js), in one colour or along a gradient.
        paint: [`layout(location=0) in vec2 spot;
            layout(location=1) in vec3 slope;
            layout(location=2) in vec4 tint;
            out vec2 along;
            flat out float kind;
            flat out vec4 ink;
            void main() {
                along = slope.xy;
                kind = slope.z;
                ink = tint;
                gl_Position = vec4(spot/${TILE/2}.-1.,0.,1.);
            }`, `in vec2 along;
            flat in float kind;
            flat in vec4 ink;
            uniform sampler2D ramps;
            void main() {
                color = ink;
                if (kind >= 0.) color = texture(ramps,vec2(kind >= 8. ? length(along) : along.x,(mod(kind,8.)+.5)/8.));
                color.rgb *= color.a;
            }`, []],
        station: [`uniform vec4 box;
            uniform vec2 size;
            out vec2 at;
            void main() {
                ${quad}
                at = corner*.5+.5;
                vec2 spot = box.xy+corner*box.zw;
                ${place}
            }`, `in vec2 at;
            uniform sampler2D picture;
            uniform float strength;
            void main() { color = texture(picture,at,-.5)*strength; }`, ['box','size','strength']],
        // From white through pale blue to nothing, as wide as a line of the 2D canvas.
        meteor: [`uniform vec4 line;
            uniform vec2 look;
            uniform vec2 size;
            out vec2 at;
            void main() {
                vec2 along = line.zw-line.xy, u = normalize(along);
                ${quad}
                at = corner*vec2(length(along)*.5+look.y+1.,look.y+1.);
                vec2 spot = (line.xy+line.zw)*.5+u*at.x+vec2(-u.y,u.x)*at.y;
                ${place}
                at.x += length(along)*.5;
            }`, `in vec2 at;
            uniform vec4 line;
            uniform vec2 look;
            ${covered}
            void main() {
                float run = length(line.zw-line.xy), t = clamp(at.x/run,0.,1.);
                vec4 c = t<.13 ? mix(vec4(1.),vec4(.5804,.7608,1.,.5882),t/.13) : mix(vec4(.5804,.7608,1.,.5882),vec4(.3608,.6392,1.,0.),(t-.13)/.87);
                float ends = clamp(at.x+look.y*.7854+.5,0.,1.)*clamp(run-at.x+look.y*.7854+.5,0.,1.);
                color = vec4(c.rgb*c.a,c.a)*covered(at.y,look.y)*ends*look.x;
            }`, ['line','look','size']]
    };
    const gl = canvas.getContext('webgl2',{antialias:false,depth:false});
    if (!gl) return null;
    let programs, pen, field, held, painted, polling, density = 1, ready = false;

    function start() {
        const head = '#version 300 es\nprecision highp float;\n';
        const parallel = gl.getExtension('KHR_parallel_shader_compile');
        programs = {};
        for (const [name,[vertex,fragment]] of Object.entries(sources)) {
            const program = programs[name] = gl.createProgram();
            for (const [type,source] of [[gl.VERTEX_SHADER,head+vertex],[gl.FRAGMENT_SHADER,head+'out vec4 color;\n'+fragment]]) {
                const shader = gl.createShader(type);
                gl.shaderSource(shader,source);
                gl.compileShader(shader);
                gl.attachShader(program,shader);
                gl.deleteShader(shader);
            }
            gl.linkProgram(program);
        }
        const list = Object.values(programs), due = performance.now()+1500;
        // Asked too early, a program's state holds up the page until the graphics card has built it. The 2D canvas
        // draws until then, so there is no hurry.
        (function finish() {
            if (gl.isContextLost()) return;
            if (parallel ? list.some(program => !gl.getProgramParameter(program,parallel.COMPLETION_STATUS_KHR)) : performance.now() < due) {
                polling = requestAnimationFrame(finish);
                return;
            }
            if (!list.every(program => gl.getProgramParameter(program,gl.LINK_STATUS))) {
                console.warn('Drawing the stars on a 2D canvas',list.map(program => gl.getProgramInfoLog(program)).join(''));
                return;
            }
            prepare();
            ready = true;
            canvas.hidden = false;
        })();
    }
    const places = new Map();
    function prepare() {
        for (const [name,[,,uniforms]] of Object.entries(sources)) places.set(name,Object.fromEntries(uniforms.map(key => [key,gl.getUniformLocation(programs[name],key)])));
        pen = createPen(gl,programs.paint,TILE);
        field = {shape:gl.createVertexArray(),buffer:gl.createBuffer()};
        held = 0;
        painted = NaN;
        gl.bindVertexArray(field.shape);
        gl.bindBuffer(gl.ARRAY_BUFFER,field.buffer);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
        gl.vertexAttribDivisor(0,1);
        gl.bindVertexArray(null);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.clearColor(0,0,0,0);
    }
    function use(name) {
        gl.useProgram(programs[name]);
        const at = places.get(name);
        gl.uniform2f(at.size,canvas.width,canvas.height);
        return at;
    }
    function scatter(stars,count,{width,height,cx,cy,travel,pull,hole,ground,warp,strength}) {
        const at = use('stars');
        gl.bindVertexArray(field.shape);
        if (held !== stars.length) {
            held = stars.length;
            gl.bindBuffer(gl.ARRAY_BUFFER,field.buffer);
            gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(stars.flat()),gl.STATIC_DRAW);
        }
        gl.uniform4f(at.view,width,height,cx,cy);
        gl.uniform4f(at.sky,travel%1,pull,hole*hole,ground);
        gl.uniform3f(at.look,warp,strength,density);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,count);
        gl.bindVertexArray(null);
    }
    function stamp({x,y,radius,strength}) {
        const at = use('station'), reach = habitat.reach(radius)*density;
        gl.bindTexture(gl.TEXTURE_2D,pen.picture);
        gl.uniform4f(at.box,x*density,y*density,reach,reach);
        gl.uniform1f(at.strength,strength);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    function streak({x,y,u,v,width,strength}) {
        const at = use('meteor');
        gl.uniform4f(at.line,x*density,y*density,u*density,v*density);
        gl.uniform2f(at.look,strength,width*density/2);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    canvas.addEventListener('webglcontextlost',event => {
        event.preventDefault();
        cancelAnimationFrame(polling);
        ready = false;
        // Its last picture may stay on the screen, and the 2D canvas is about to draw the same stars.
        canvas.hidden = true;
    });
    canvas.addEventListener('webglcontextrestored',start);
    start();
    return {
        get ready() { return ready; },
        // One picture of the sky's small things. Lengths are in CSS pixels, measured from the upper left.
        draw({stars,count,station,meteors,density:grain,...view}) {
            const width = Math.floor(view.width*grain), height = Math.floor(view.height*grain);
            if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
            density = grain;
            // The station first: on a phone's graphics card, leaving the canvas and coming back costs a copy of it.
            if (station && habitat.due(painted,station.time,station.radius)) {
                painted = station.time;
                habitat.paint(pen.context,station.time);
                pen.finish();
            }
            gl.viewport(0,0,canvas.width,canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            scatter(stars,count,view);
            if (station) stamp(station);
            for (const meteor of meteors) streak(meteor);
        }
    };
}
