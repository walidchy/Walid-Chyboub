// A single small WebGL2 pass for close approaches. Reconstruct the front
// hemisphere from the view ray, then sample in body space so continents
// follow axial spin while illumination stays fixed in the observer's frame.
const vertex=`#version 300 es
out vec2 uv;
void main(){
    vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
    uv=p*2.-1.;
    gl_Position=vec4(uv,0.,1.);
}`;
const fragment=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 pixel;
uniform vec3 tint;
uniform int world;
uniform float elapsed;
uniform float spin;
uniform float pitch;
uniform float light;
float hash(vec3 p) {
    p=fract(p*.1031);
    p+=dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
float noise(vec3 x) {
    vec3 p=floor(x), f=fract(x);
    f=f*f*(3.-2.*f);
    vec3 d=vec3(0.,1.,0.);
    return mix(mix(mix(hash(p),hash(p+d.yxx),f.x),
                   mix(hash(p+d.xyx),hash(p+d.yyx),f.x),f.y),
               mix(mix(hash(p+d.xxy),hash(p+d.yxy),f.x),
                   mix(hash(p+d.xyy),hash(p+1.),f.x),f.y),f.z);
}
float terrain(vec3 p) {
    float n=0.,weight=.5;
    for(int i=0;i<5;i++) {
        n+=weight*noise(p);
        p=mat3(.0,.8,.6,-.8,.36,-.48,-.6,-.48,.64)*p*2.11+3.1;
        weight*=.52;
    }
    return n;
}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
    vec2 screen=vec2(uv.x,-uv.y);
    float radius=dot(screen,screen);
    if(radius>1.)discard;
    vec3 n=vec3(screen,sqrt(1.-radius)),p=n;
    p.yz=rot(pitch)*p.yz;
    p.xz=rot(spin)*p.xz;
    vec3 sun=normalize(vec3(cos(light),sin(light),.46));
    float day=max(0.,dot(n,sun));
    float rim=pow(1.-n.z,2.75);
    vec3 pos=p*4.+float(world)*8.63;
    float f=terrain(pos);
    float detail=noise(pos*48.);
    vec3 col=tint;
    float cloud=0.;
    bool gas=world==0 || world==2 || world==5 || world==7;
    if(gas){
        float band=sin(97.*p.y+f*7.);
        float filament=terrain(pos*vec3(.6,10.,.6)+vec3(f*2.,f*1.7,elapsed*.048));
        col=mix(tint*.18,mix(tint,vec3(1.),.71),smoothstep(.22,.85,filament+band*.08));
        col+=tint*.12*sin(p.y*264.+f*13.);
    }else{
        float coast=smoothstep(.44,.5,f);
        vec3 land=mix(tint*.37,tint*1.5,smoothstep(.28,.85,f+detail*.13));
        vec3 sea=tint*.22;
        if(world==4 || world==9){
            sea=vec3(.008,.20,.36)+vec3(.02,.3,.32)*f;
            land=mix(vec3(.04,.34,.17),vec3(.8,.76,.51),smoothstep(.44,.82,f));
        }
        col=mix(sea,land,coast);
        float spec=pow(max(0.,dot(reflect(-sun,n),vec3(0,0,1))),32.);
        col+=vec3(.7,.86,1.)*spec*(1.-coast)*.72;
        vec3 wind=p;wind.xz=rot(elapsed*.046)*wind.xz;
        cloud=smoothstep(.5,.78,terrain(wind*6.+f*.67));
        col=mix(col,vec3(.88,.93,1.),cloud*.7);
        if(world==3||world==6)col+=vec3(1.,.28,.07)*pow(abs(sin(f*11.)),21.)*.42;
    }
    vec3 sky=mix(tint,vec3(1.),.33);
    vec3 lit=col*(.09+1.27*pow(day,.77))+.015+sky*rim*(.16+1.6*day);
    lit+=tint*pow(1.-n.z,1.85)*.22;
    if(world==0||world==1||world==3||world==9){
        float cities=smoothstep(.74,.96,detail)*smoothstep(.38,.67,f);
        lit+=sky*cities*(1.-day)*1.05;
    }
    pixel=vec4(lit,1.-smoothstep(.991,1.,radius));
}`;

export function closeUp(){
    const canvas=document.createElement('canvas');
    const forced=new URLSearchParams(location.search).get('mapRenderer');
    if(forced==='2d')return null;
    const gl=canvas.getContext('webgl2',{alpha:true,premultipliedAlpha:false,
        antialias:false,depth:false,failIfMajorPerformanceCaveat:forced!=='webgl'});
    if(!gl)return null;
    const destroy=()=>gl.getExtension('WEBGL_lose_context')?.loseContext();
    const info=gl.getExtension('WEBGL_debug_renderer_info');
    if(forced!=='webgl'&&info&&/llvmpipe|swiftshader|software/i.test(gl.getParameter(info.UNMASKED_RENDERER_WEBGL))){
        destroy();return null;
    }
    const program=gl.createProgram();
    for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const shader=gl.createShader(type);
        gl.shaderSource(shader,source);gl.compileShader(shader);
        gl.attachShader(program,shader);gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)){destroy();return null}
    gl.useProgram(program);
    const u=Object.fromEntries(['spin','pitch','tint','light','elapsed','world'].map(name=>[name,gl.getUniformLocation(program,name)]));
    return {
        draw(planet,angle,turn,pitch,time,r){
            if(gl.isContextLost())return null;
            if(!canvas.dataset.sized){
                const size=Math.min(768,Math.max(384,Math.round(r*3*devicePixelRatio)));
                canvas.width=canvas.height=size;
                canvas.dataset.sized='1';gl.viewport(0,0,size,size);
            }
            gl.uniform1i(u.world,planet.kind);
            gl.uniform1f(u.light,angle);gl.uniform1f(u.spin,turn);
            gl.uniform1f(u.pitch,pitch);gl.uniform1f(u.elapsed,time);
            gl.uniform3fv(u.tint,planet.tint);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawArrays(gl.TRIANGLES,0,3);
            return canvas;
        },
        destroy
    };
}
