// The reactor around the 3D emblem: the rails and orbits of reactor.js, in the
// same places, drawn at the screen's own density with real depth. Three machined
// rings carry engraved scales, plates and an arc of light; two inclined orbits
// carry comets; a lattice of light surrounds the mark and dust circles between
// the rings. Each energy pulse lights and lifts what it crosses. Everything adds
// to the page, and everything is placed in the vertex shaders. The canvas does not
// smooth edges: each fragment works out how much of its pixel it covers.
import * as THREE from './vendor/three/three.module.min.js';

const COUNT = {segments:288, lattice:5200, dust:2600, comets:46, tail:26};

// Placement comes from reactor.js. One unit there is the reactor's radius.
const PLACE = `
uniform float t,spin,power,approach,charge,px;
uniform vec2 pointer,wave;
const vec3 cyan=vec3(.13,.76,1.),violet=vec3(.45,.26,1.);
${window.reactorRail}
float hash(float n){return fract(sin(n*31.7)*4375.17);}
// How strongly the pulse shines on a point, and how it turns what it crosses white.
float crest(vec3 p){float g=(length(p)-wave.x)*11.;return wave.y*exp(-g*g);}
vec3 lit(vec3 c,vec3 p){float k=crest(p);return c*(1.+2.4*k)+k*.35*vec3(.6,.88,1.)*max(c.r,max(c.g,c.b));}
// The far side sinks back, and what passes behind the mark goes out.
float depth(vec3 p){return mix(smoothstep(.3,.45,length(p.xy)),1.,smoothstep(-.16,.05,p.z))*(.74+.66*p.z)*(1.+.22*charge);}
`;
// How much of its pixel a point covers, `wide` pixels across.
const COVER = `varying float wide;float covered(){vec2 e=min(vec2(1.),.5+(.5-abs(gl_PointCoord-.5))*wide);return e.x*e.y;}`;

// `piece` is the mark's picture and its place (emblem-scene.mjs). All of this is drawn over it: the rails and the comets
// go out where they pass behind the mark, the dust never comes near it, and the lattice reads what it hides.
export function makeRings(glow, unit, piece) {
    const group = new THREE.Group();
    group.scale.setScalar(1/unit);
    const uniforms = {...piece, t:{value:0}, spin:{value:0}, power:{value:1}, approach:{value:0}, charge:{value:0}, px:{value:1}, pointer:{value:new THREE.Vector2()}, wave:{value:new THREE.Vector2()}};
    const material = (vertexShader, fragmentShader, extra) => new THREE.ShaderMaterial({...glow, side:THREE.DoubleSide, uniforms, vertexShader:PLACE+vertexShader, fragmentShader, ...extra});
    const add = (object, order) => { object.frustumCulled = false; object.renderOrder = order; group.add(object); return object; };
    const attribute = (geometry, name, size, data) => geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(data), size));

    // Rails: a ribbon for each lane of each band, and a wide soft one behind the
    // inlays for their glow. at: position along (0 to 1), side; who: band, lane.
    const at = [], who = [], index = [], n = COUNT.segments;
    for (let band = 0; band < 5; band++) for (const lane of [3,0,1,2]) {
        const base = at.length/2;
        for (let i = 0; i <= n; i++) for (const side of [-1,1]) { at.push(i/n,side); who.push(band,lane); }
        for (let i = 0; i < n; i++) { const o = base+i*2; index.push(o,o+2,o+1,o+1,o+2,o+3); }
    }
    const ribbon = new THREE.BufferGeometry();
    attribute(ribbon,'position',3,new Array(at.length/2*3).fill(0));
    attribute(ribbon,'at',2,at); attribute(ribbon,'who',2,who);
    ribbon.setIndex(index);
    add(new THREE.Mesh(ribbon, material(`attribute vec2 at,who;varying vec2 q;varying float lane,band,shine,flow;varying vec3 tint;
        void main(){band=who.x;lane=who.y;float main_=step(band,2.5),u=at.x;
          // Never thinner than a pixel and a half, so a hairline does not break up.
          float thick=lane>2.5?mix(.05,.075,main_):lane==1.?mix(.014,.031,main_):.0042,r=.5+.155*band+(lane>2.5?0.:lane-1.)*mix(.024,.044,main_);
          vec3 p=rail(band,r+at.y*max(thick,px*.75),u);float a=6.2831853*u+band;
          tint=mix(cyan,violet,.5+.46*sin(a+band+spin*.05));
          // Light runs along every rail, and where it leans toward the lamp it glints.
          flow=band*.23-spin*(.052+.013*band)*(mod(band,2.)==0.?1.:-1.);
          vec3 l=lean(p);shine=pow(max(0.,dot(normalize(l),normalize(vec3(-.55,.66,.42)))),26.);
          tint=lit(tint,p)*depth(l)*smoothstep(.06*band,.7+.06*band,power);
          q=vec2(u,at.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(l,1.);}`,
        `varying vec2 q;varying float lane,band,shine,flow;varying vec3 tint;
        float hash(float n){return fract(sin(n*31.7)*4375.17);}
        void main(){float B=floor(band+.5),arc=fract(q.x+flow),e=abs(q.y),w=fwidth(q.y),edge=(1.-smoothstep(1.-w*1.5,1.,e))*min(1.,.5+(1.-e)/w),tail=pow(arc,9.),lead=min(arc,1.-arc),head=exp(-lead*lead*26000.);vec3 c=vec3(0.);
          if(lane>2.5)c=tint*exp(-e*e*4.5)*(1.-e)*(.085+.34*tail+.3*shine);
          else if(lane>.5&&lane<1.5&&B<2.5){
            // An engraved inlay: a scale along its inner edge, plates here and there.
            float count=120.+24.*B,n=q.x*count,cell=floor(n),f=abs(fract(n)-.5),fw=fwidth(n);
            float major=step(mod(cell,5.),.5),tall=mix(-.35,.25,major),tick=smoothstep(.13+fw,.13,f)*step(-.82,q.y)*step(q.y,tall);
            float block=floor(q.x*11.+B*.4),plate=step(.6,hash(block+B*7.))*step(.24,hash(cell*1.7+B*3.))*smoothstep(.4+fw,.4,f)*step(.36,q.y)*step(q.y,.8);
            float line=smoothstep(w*1.6,0.,abs(e-.93));
            c=tint*(.07+tick*(.5+.55*major)+plate*.55+line*.75);c+=mix(tint,vec3(.8,.96,1.),.6)*(tail*.95+shine*1.15)*(.35+.65*line+.5*tick);
          }else if(lane>.5&&lane<1.5){
            float dash=smoothstep(.36,.3,abs(fract(q.x*90.)-.5));c=tint*(.2+.5*dash)*(1.-smoothstep(.5,1.,e))+mix(tint,vec3(1.),.6)*(pow(arc,22.)*1.7+shine)*(1.-e*e);
          }else{
            // Hairlines, broken where the ring opens.
            float open_=lane<.5?step(.2,fract(q.x*3.+B*.17)):1.;c=(tint*(.85+.3*sin(q.x*18.85))+vec3(.75,.95,1.)*(shine*1.5+tail*.7))*mix(.1,1.,open_)*(1.-smoothstep(.55,1.,e));
          }
          if(lane>2.5)c+=mix(tint,vec3(.8,.97,1.),.5)*exp(-lead*lead*2600.)*exp(-e*e*6.)*(1.-e)*1.1;else c+=vec3(.85,.98,1.)*head*(lane>.5&&lane<1.5?.55+.45*step(.36,q.y):1.)*length(tint)*(1.-e*e*.6);
          c*=edge;gl_FragColor=vec4(c,min(1.,max(c.r,max(c.g,c.b))));}`)), 1);

    // The lattice: points on a rippling sphere around the mark, nearest brightest.
    const many = (size, count) => { const g = new THREE.BufferGeometry(); attribute(g,'position',3,new Array(count*3).fill(0)); attribute(g,'id',1,Array.from({length:count},(_,i) => i)); return g; };
    add(new THREE.Points(many(1,COUNT.lattice), material(`attribute float id;varying vec3 c;varying float soft,wide,behind;
        void main(){float z=1.-2.*(id+.5)/${COUNT.lattice}.,a=id*2.3999632,h=hash(id);vec2 xy=vec2(cos(a),sin(a))*sqrt(1.-z*z);
          float ripple=sin(z*23.+3.*a+t*.68)+.52*sin(z*41.-t);vec3 p=vec3(xy,z)*(.375+.024*ripple+crestlift(z,a));
          p.xy=turn(.24*t)*p.xy;p.xz=turn(.19*t)*p.xz;p*=smoothstep(0.,.6,power);
          vec3 k=mix(cyan,violet,.5+.49*sin(4.*z+a*.02+p.x*3.))*(.5+.3*ripple)*(.55+.9*h*h);k=lit(k,p);p=lean(p);
          float twinkle=.75+.25*sin(t*(1.+h*2.)+id);c=k*smoothstep(0.,.32,power)*(.45+1.3*smoothstep(-.4,.4,p.z))*twinkle*(1.+.3*charge);
          // Points that pass in front of the mark leave it clear to read.
          c*=mix(1.,.08+.92*smoothstep(.13,.3,length(p.xy*vec2(1.,1.5))),smoothstep(-.02,.06,p.z));
          soft=h;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=wide=max(1.2,(1.1+1.5*h*h+ripple*.35)*.0056/px*(1.+p.z*.3));behind=step(p.z,0.);}`.replace('crestlift(z,a)','.02*wave.y*exp(-sq((.38-wave.x)*8.))').replace('attribute float id;','attribute float id;float sq(float x){return x*x;}'),
        `uniform sampler2D uMark;uniform vec4 uPlace;varying vec3 c;varying float soft,behind;${COVER}
        void main(){float d=length(gl_PointCoord-.5)*2.,k=max(0.,1.-d);k=mix(k*k,k*k*k+.25*k,soft);vec3 l=c*k*1.25*covered();
          if(behind>.5)l*=1.-texture2D(uMark,(gl_FragCoord.xy-uPlace.xy)/uPlace.zw).a;gl_FragColor=vec4(l,min(1.,max(l.r,max(l.g,l.b))));}`)), 1);

    // Dust: a thin turning disc between the rings. It drifts slowly inward, and
    // the pulse carries it out again.
    add(new THREE.Points(many(1,COUNT.dust), material(`attribute float id;varying vec3 c;varying float wide;
        void main(){float s=hash(id+1.),h=hash(id+9.),k=fract(h-t*(.006+.01*s)),r=mix(.42,1.42,pow(k,.8)),a=6.2831853*hash(id+4.)+spin*(.34-.17*k)+(1.-k)*3.2;
          float push=wave.y*exp(-pow((r-wave.x)*7.,2.));r+=push*.05;vec3 p=vec3(cos(a)*r,sin(a)*r,(hash(id+13.)-.5)*(.05+.09*r));
          p.yz=turn(.5+.1*sin(t*.12))*p.yz;p.xy=turn(-.2)*p.xy;p*=1.+(1.-smoothstep(0.,.55,power))*s*1.6;
          vec3 l=lean(p);float near=smoothstep(-.9,.9,l.z);c=mix(cyan,violet,smoothstep(-.7,.8,l.x-l.y))*(.12+s*s*.62)*smoothstep(0.,.1,k)*smoothstep(1.,.78,k)*(.35+near)*(1.+3.*push)*power*(.7+.3*sin(t*(1.+2.*s)+id));
          c=mix(c,vec3(length(c))*vec3(.9,1.,1.1),step(.965,s));
          gl_Position=projectionMatrix*modelViewMatrix*vec4(l,1.);gl_PointSize=wide=max(1.1,(.8+2.2*s*s*s+push*1.5)*.0056/px*(1.+l.z*.35));}`,
        `varying vec3 c;${COVER}void main(){float d=length(gl_PointCoord-.5)*2.;vec3 l=c*pow(max(0.,1.-d),1.7)*1.5*covered();gl_FragColor=vec4(l,min(1.,max(l.r,max(l.g,l.b))));}`)), 1);

    // Comets: heads of light on their own orbits, each with a tail that thins out.
    const cat = [], cwho = [], cindex = [], m = COUNT.tail;
    for (let i = 0; i < COUNT.comets; i++) {
        const base = cat.length/2;
        for (let j = 0; j <= m; j++) for (const side of [-1,1]) { cat.push(j/m,side); cwho.push(i); }
        for (let j = 0; j < m; j++) { const o = base+j*2; cindex.push(o,o+2,o+1,o+1,o+2,o+3); }
    }
    const tails = new THREE.BufferGeometry();
    attribute(tails,'position',3,new Array(cat.length/2*3).fill(0)); attribute(tails,'at',2,cat); attribute(tails,'id',1,cwho);
    tails.setIndex(cindex);
    const way = `vec3 way(float k){float s=hash(id+1.),band=mod(id,5.),far=.1+.3*hash(id+3.),a=s+spin*(.024+.05*hash(id+7.))-k*far*.55;
          float r=.5+.155*band+(hash(id+5.)-.5)*.1+.13*smoothstep(.7,1.,sin(t*.56+id))+(1.-smoothstep(0.,.55,power))*s*2.6;return rail(band,r,a);}`;
    add(new THREE.Mesh(tails, material(`attribute vec2 at;attribute float id;varying vec2 q;varying vec3 c;
        ${way}
        void main(){float k=at.x,s=hash(id+1.);vec3 p=lean(way(k)),o=lean(way(k+.02));
          vec4 A=modelViewMatrix*vec4(p,1.),B=modelViewMatrix*vec4(o,1.);vec2 d=normalize(B.xy-A.xy+1e-6);
          float w=max(px*1.2,.0058*(1.-k)*(.4+s))*length(modelViewMatrix[0].xyz);A.xy+=vec2(-d.y,d.x)*at.y*w;
          q=vec2(k,at.y);c=lit(mix(mix(cyan,violet,s),vec3(.85,.97,1.),exp(-k*9.)),p)*depth(p)*(.35+s);gl_Position=projectionMatrix*A;}`,
        `varying vec2 q;varying vec3 c;void main(){float e=q.y*q.y;vec3 l=c*min(1.,.5+(1.-abs(q.y))/fwidth(q.y))*exp(-e*3.)*pow(1.-q.x,2.4)*smoothstep(0.,.03,q.x)*1.05*(1.-smoothstep(.7,1.,abs(q.y)));gl_FragColor=vec4(l,min(1.,max(l.r,max(l.g,l.b))));}`)), 1);

    add(new THREE.Points(many(1,COUNT.comets), material(`attribute float id;varying vec3 c;
        ${way}
        void main(){float s=hash(id+1.);vec3 p=lean(way(0.));c=lit(mix(mix(cyan,violet,s),vec3(1.),.55),p)*depth(p)*(.4+s);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);gl_PointSize=max(3.,(.026+.03*s)/px*(1.+p.z*.3));}`,
        `varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;vec3 l=c*(exp(-d*d*42.)*1.5+pow(max(0.,1.-d),3.)*.4);gl_FragColor=vec4(l,min(1.,max(l.r,max(l.g,l.b))));}`)), 1);

    return {
        group,
        update(state, ratio) {
            uniforms.t.value = state.time;
            uniforms.spin.value = state.spin;
            uniforms.power.value = state.activation;
            uniforms.approach.value = state.approach;
            uniforms.charge.value = state.pull || 0;
            uniforms.pointer.value.set(state.x,state.y);
            uniforms.wave.value.set(state.waveRadius || 0, state.waveLevel || 0);
            // One device pixel as a share of the reactor's radius.
            uniforms.px.value = 1/(state.radius*ratio);
        }
    };
}
