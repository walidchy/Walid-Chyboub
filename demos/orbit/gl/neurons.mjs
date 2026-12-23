// Neurons in three dimensions. Each one grows from a seed: a cell body drawn
// out toward its dendrites, dendrites that fork and taper, and axons in myelin
// that carry its signal to the next cell. Dendrites and axons are ribbons that
// face the viewer and are shaded as round tubes, so they stay smooth at any
// size; cell bodies are meshes. Both write depth: near cells cover far ones.
// A cell gathers a signal at its tips, fires when it reaches the body, and
// sends it on along its axon, jumping between the gaps in the myelin.
import {THREE,ORDER} from './stage.mjs';
const {cos,sin,sqrt,min,max,hypot,PI}=Math;

/* ---------- growth ---------- */
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const generator=seed=>()=>((seed=seed*16807%2147483647)/2147483647);
const loose=(rand,k)=>[(rand()-.5)*k,(rand()-.5)*k,(rand()-.5)*k];

// One cell, about one unit from its body to its farthest tip. A branch is a
// list of [point, radius, distance from the body].
export function growCell(rand,{arms=6,forks=3,body=.13}={}){
    const branches=[],reach=[];
    let longest=0;
    function extend(p,d,r0,r1,length,forksLeft,far){
        const steps=forksLeft===forks?8:6,curl=loose(rand,.9),points=[];
        for(let s=0;s<=steps;s++){
            const k=s/steps;
            // Thick where it leaves the body, then slender, with small swellings.
            const flare=forksLeft===forks?Math.exp(-k*6.5):0,knot=s&&s<steps?1+(rand()-.35)*.4:1;
            points.push([p,(r1+(r0-r1)*(forksLeft===forks?flare:1-k))*knot,far+length*k]);
            d=unit(add(add(d,curl,.16),loose(rand,.34)));
            p=add(p,d,length/steps);
        }
        longest=max(longest,far+length);
        branches.push(points);
        if(!forksLeft)return;
        const [end,r]=points[steps],n=rand()<.18?3:2,axis=unit(cross(d,loose(rand,1))),turn=rand()*PI;
        for(let i=0;i<n;i++){
            const a=turn+i/n*PI*2,open=.42+rand()*.3,side=unit(add(axis.map(v=>v*cos(a)),cross(d,axis),sin(a)));
            extend(end,unit(add(d,side,open)),r,r*(.42+rand()*.16),length*(.62+rand()*.28),forksLeft-1,far+length);
        }
        // A twig on the way.
        if(rand()<.75){
            const [q,w,l]=points[3+(rand()*2|0)];
            extend(q,unit(add(d,loose(rand,2.4))),w*.7,w*.25,length*.55,0,l);
        }
    }
    for(let i=0;i<arms;i++){
        const y=1-2*(i+.5)/arms,a=i*2.39996+rand()*.8,q=sqrt(1-y*y),d=unit(add([cos(a)*q,y,sin(a)*q],loose(rand,.5)));
        reach.push(d);
        extend(d.map(v=>v*body*.62),d,body*.62,body*(.13+rand()*.05),.27+rand()*.12,forks-1,0);
    }
    // Distances run from 0 at the body to 1 at the farthest tip.
    for(const b of branches)for(const q of b)q[2]/=longest;
    return {branches,reach,body};
}

/* ---------- geometry ---------- */
const array=(values,size)=>new THREE.BufferAttribute(new Float32Array(values),size);
// Two vertices per sample: the point, the direction there, and [side, radius, distance].
function ribbons(lines,extra){
    const p=[],d=[],s=[],index=[],more=[];
    lines.forEach((line,n)=>{
        const at=p.length/3;
        line.forEach(([q,r,l],i)=>{
            const a=line[max(0,i-1)][0],b=line[min(line.length-1,i+1)][0],t=unit(add(b,a,-1));
            for(const e of [-1,1]){p.push(...q);d.push(...t);s.push(e,r,l);if(extra)more.push(...extra[n])}
            if(i)index.push(at+i*2-2,at+i*2-1,at+i*2,at+i*2-1,at+i*2+1,at+i*2);
        });
    });
    return {p,d,s,index,more};
}
// The body bulges where dendrites leave it, so they grow out of it.
function bodyGeometry({reach,body},detail){
    const g=new THREE.IcosahedronGeometry(1,detail),{position}=g.attributes;
    for(let i=0;i<position.count;i++){
        const v=unit([position.getX(i),position.getY(i),position.getZ(i)]);
        let r=.86;
        for(const d of reach)r+=.62*Math.exp((v[0]*d[0]+v[1]*d[1]+v[2]*d[2]-1)*11);
        position.setXYZ(i,...v.map(k=>k*r*body));
    }
    // Icosahedra come unwelded: smooth normals follow from the shape itself.
    const normal=[],n=new THREE.Vector3(),grow=v=>{let r=.86;for(const d of reach)r+=.62*Math.exp((v[0]*d[0]+v[1]*d[1]+v[2]*d[2]-1)*11);return v.map(k=>k*r)};
    for(let i=0;i<position.count;i++){
        const v=unit([position.getX(i),position.getY(i),position.getZ(i)]),u=unit(cross(v,Math.abs(v[1])<.9?[0,1,0]:[1,0,0])),w=cross(v,u),e=.02;
        const a=grow(v),b=grow(unit(add(v,u,e))),c=grow(unit(add(v,w,e)));
        n.set(...cross(add(b,a,-1),add(c,a,-1))).normalize();
        if(n.x*v[0]+n.y*v[1]+n.z*v[2]<0)n.negate();
        normal.push(n.x,n.y,n.z);
    }
    g.setAttribute('normal',array(normal,3));
    return g;
}

/* ---------- shaders ---------- */
const COMMON=`
uniform float uTime,uFocal,uGrow,uGlow;uniform vec2 uView;uniform vec3 uMouse,uLight,uTones[6];uniform float uClock[6],uLit[6],uVeil[6];
attribute vec4 iPlace,iTurn,iCell;
varying vec3 vTone,vView;varying vec4 vState;varying float vVeil;
float sq(float x){return x*x;}
// The pointer lights the cells around it and parts their tips.
vec2 fromMouse(vec4 c){return (c.xy/c.w*.5+.5)*uView-uMouse.xy;}
float touch(vec2 d){return exp(-dot(d,d)/8000.)*uMouse.z;}
vec3 turn(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
// Where the cell is in its cycle: 0 gathers, .46 fires, then the axon carries it.
float cycle(int k){return fract(uClock[k]*iCell.z+iCell.y);}
void describe(vec3 view,float scale){
    int k=int(iCell.x+.5);
    vTone=uTones[k];vView=view;
    // Near cells are bright and clear; far ones sink into the dark.
    float depth=clamp(1.-(-view.z-uFar)*uFall,.1,1.35);
    vState=vec4(cycle(k),uLit[k]*iCell.w*depth,uGrow,scale);vVeil=uVeil[k]*min(1.,uGrow*1.4);
}`;
const LIGHT=`
varying vec3 vTone,vView;varying vec4 vState;varying float vVeil;uniform vec3 uLight;uniform float uGlow,uTime,uShine;
float sq(float x){return x*x;}
// Drawn twice: first what is solid, which hides what lies behind it, then the
// soft edges over everything, so they blend without a dark fringe.
float layer(float cover){
    #ifdef EDGE
    if(cover>.985||cover<.02)discard;return cover;
    #else
    if(cover<=.985)discard;return 1.;
    #endif
}
// A key light from the upper left, the light of the core, and a bright rim.
vec3 shade(vec3 n,float facing,float inner){
    vec3 toCore=uLight-vView;float near=1./(1.+dot(toCore,toCore)*1.1);
    float key=max(0.,dot(n,normalize(vec3(-.55,.62,.56)))),core=max(0.,dot(n,normalize(toCore)))*near;
    float rim=pow(1.-facing,2.4);
    vec3 pale=mix(vTone,vec3(.86,.94,1.),.45);
    return vTone*(.045+.4*key*key+inner)+vec3(.35,.62,1.)*core*uShine+pale*rim*(.55+.5*max(0.,n.y))+vec3(1.)*pow(key,22.)*.3;
}`;
const STRIP={
    vertex:`uniform float uFar,uFall,uPush;attribute vec3 aDir,aStrip;varying vec3 vSide,vFace;varying vec4 vTube;
    ${COMMON}
    void main(){
        float l=aStrip.z,scale=iPlace.w*uGrow;
        // The tips sway; the body holds still.
        vec3 p=position+.055*l*l*sin(uTime*vec3(.71,.6,.83)+iCell.y*vec3(41.,33.,27.)+position.yzx*4.);
        #ifdef AXON
        // Tracts keep to the glass of the core when it grows.
        vec4 view=modelViewMatrix*vec4(p+iPlace.xyz*uPush*(1.-l)*(1.-l),1.);
        #else
        vec4 view=modelViewMatrix*vec4(turn(iTurn,p)*scale+iPlace.xyz,1.);
        #endif
        float unit=length(modelViewMatrix[0].xyz)*scale,pixel=-view.z/uFocal;
        vec3 along=normalize(mat3(modelViewMatrix)*turn(iTurn,aDir)),face=normalize(-view.xyz),side=normalize(cross(along,face)+1e-5);
        // Finer than a pixel, a dendrite fades instead of breaking up.
        float radius=aStrip.y*unit,shown=max(radius,pixel*.5),edge=pixel*.9;
        describe(view.xyz,shown);
        view.xyz+=side*aStrip.x*(shown+edge);
        vSide=side;vFace=face;vTube=vec4(aStrip.x*(shown+edge)/shown,edge/shown,l,radius/shown);
        gl_Position=projectionMatrix*view;
        vec2 d=fromMouse(gl_Position);float near=touch(d);
        gl_Position.xy+=normalize(d+1e-4)*near*l*22./uView*gl_Position.w;vState.y*=1.+near*1.3;
    }`,
    fragment:`varying vec3 vSide,vFace;varying vec4 vTube;${LIGHT}
    void main(){
        float a=abs(vTube.x),cover=1.-smoothstep(1.-vTube.y*.6,1.+vTube.y,a),l=vTube.z,alpha=layer(cover*vTube.w);
        float h=sqrt(max(0.,1.-min(a,1.)*min(a,1.)));
        vec3 c=shade(normalize(vSide*vTube.x+vFace*h),h,.5*exp(-l*7.));
        // The signal runs in from the tips.
        float at=1.-vState.x/.44,s=exp(-sq((l-at)*(l>at?7.:16.)))*step(vState.x,.5);
        c+=mix(vTone,vec3(1.),.7)*s*(1.1+h)*uGlow;
        gl_FragColor=vec4(c*vState.y,alpha*vVeil);
    }`
};
const AXON={
    vertex:STRIP.vertex,
    fragment:`varying vec3 vSide,vFace;varying vec4 vTube;${LIGHT}
    void main(){
        float l=vTube.z;
        // Myelin in segments, with a bare gap between them where the signal jumps.
        float seg=fract(l*11.),gap=smoothstep(0.,.13,seg)*smoothstep(1.,.87,seg),wide=mix(.42,1.,sqrt(gap));
        float a=abs(vTube.x)/wide,cover=1.-smoothstep(1.-vTube.y*.6,1.+vTube.y,a),alpha=layer(cover*vTube.w*smoothstep(0.,.03,l));
        float h=sqrt(max(0.,1.-min(a,1.)*min(a,1.)));
        vec3 c=shade(normalize(vSide*vTube.x/wide+vFace*h),h,.02)*mix(1.5,1.,gap);
        float at=(vState.x-.44)/.56*1.12,s=exp(-sq((l-at)*(l<at?9.:26.)))*step(.44,vState.x);
        c+=mix(vTone,vec3(1.),.75)*s*(.35+2.6*(1.-gap)+h*.5)*uGlow+vTone*(1.-gap)*.35;
        gl_FragColor=vec4(c*vState.y,alpha*vVeil);
    }`
};
const BODY={
    vertex:`uniform float uFar,uFall,uBody;varying vec3 vOut,vCentre;varying float vRound;
    ${COMMON}
    void main(){
        float scale=iPlace.w*uGrow,fire=exp(-sq((cycle(int(iCell.x+.5))-.45)*15.));
        vec4 view=modelViewMatrix*vec4(turn(iTurn,position*(1.+fire*.07))*scale+iPlace.xyz,1.);
        vOut=normalize(mat3(modelViewMatrix)*turn(iTurn,normal));
        vCentre=(modelViewMatrix*vec4(iPlace.xyz,1.)).xyz;vRound=uBody*scale*length(modelViewMatrix[0].xyz);
        describe(view.xyz,scale);gl_Position=projectionMatrix*view;vState.y*=1.+touch(fromMouse(gl_Position))*1.3;
    }`,
    fragment:`varying vec3 vOut,vCentre;varying float vRound;${LIGHT}
    void main(){
        vec3 n=normalize(vOut),v=normalize(-vView);
        float facing=max(0.,dot(n,v)),alpha=layer(smoothstep(.0,.24,facing));
        // The nucleus shows through the membrane.
        float miss=length(cross(v,vCentre-vView))/vRound,core=smoothstep(.62,.12,miss),dot_=smoothstep(.2,.1,length(cross(v,vCentre+vec3(.12,.1,.2)*vRound-vView))/vRound);
        float fire=exp(-sq((vState.x-.45)*(vState.x>.45?9.:24.)));
        vec3 c=shade(n,facing,.16)+vTone*core*.55+mix(vTone,vec3(1.),.6)*dot_*.7;
        c+=mix(vTone,vec3(1.),.65)*fire*(1.3+core*2.2)*uGlow;
        gl_FragColor=vec4(c*vState.y,alpha*vVeil);
    }`
};

// Points along the dendrites of finished cells, for dust that gathers on them.
export function scatter(cells,count){
    const out=new Float32Array(count*3),p=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler(),rand=generator(61);
    for(let i=0;i<count;i++){
        const c=cells[rand()<.4?0:rand()*cells.length|0],branch=c.shape.branches[rand()*c.shape.branches.length|0],k=rand()*(branch.length-1.001),a=branch[k|0][0],b=branch[(k|0)+1][0],f=k%1;
        p.set(a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f).applyQuaternion(q.setFromEuler(e.set(...c.turn))).multiplyScalar(c.size);
        out.set([p.x+c.at[0],p.y+c.at[1],p.z+c.at[2]],i*3);
    }
    return out;
}

/* ---------- a tissue of cells ---------- */
// cells: {at, size, turn?, region, seed, rate, gain, kind}; axons: {from, to,
// bend?, cell, radius, anchor?}, where the anchor is the way out of the core
// for one that starts on its glass. `far` is the depth where cells have full brightness.
export function makeTissue(stage,{pulse,cells,axons=[],tones,kinds=4,seed=17,detail=3,forks=[3],arms=[5,8],order=ORDER.scene,far=null,fall=.45,shine=.7,name='neurons'}){
    const rand=generator(seed),root=new THREE.Group(),n=tones.length;
    root.name=name;
    const uniforms={uView:pulse.uniforms.view,uMouse:pulse.uniforms.mouse,uTime:stage.shared.uTime,uFocal:stage.shared.uFocal,uFar:far||stage.shared.uDolly,uFall:{value:fall},uGrow:{value:0},uGlow:{value:1},uShine:{value:shine},uPush:{value:0},uLight:{value:new THREE.Vector3()},
        uTones:{value:Array.from({length:6},(_,i)=>new THREE.Color(tones[min(i,n-1)]))},uClock:{value:new Float32Array(6)},uLit:{value:new Float32Array(6).fill(1)},uVeil:{value:new Float32Array(6).fill(1)}};
    const material=(source,extra={},defines={})=>[{},{EDGE:1}].map(pass=>new THREE.ShaderMaterial({uniforms:{...uniforms,...extra},defines:{...defines,...pass},vertexShader:source.vertex,fragmentShader:source.fragment,transparent:true,depthWrite:!pass.EDGE,side:THREE.DoubleSide}));
    const strip=material(STRIP),shapes=Array.from({length:kinds},(_,k)=>growCell(rand,{arms:arms[0]+(rand()*(arms[1]-arms[0]+1)|0),forks:forks[k%forks.length]}));
    const place=(geometry,own)=>{
        const at=[],turn=[],info=[],q=new THREE.Quaternion(),e=new THREE.Euler();
        for(const c of own){
            q.setFromEuler(e.set(...(c.turn||[rand()*6.28,rand()*6.28,rand()*6.28])));
            at.push(...c.at,c.size);turn.push(q.x,q.y,q.z,q.w);info.push(c.region,c.seed??rand(),c.rate??(.12+rand()*.1),c.gain??1);
        }
        const g=new THREE.InstancedBufferGeometry();
        g.setIndex(geometry.index);
        for(const key in geometry.attributes)g.setAttribute(key,geometry.attributes[key]);
        for(const [key,list] of [['iPlace',at],['iTurn',turn],['iCell',info]])g.setAttribute(key,new THREE.InstancedBufferAttribute(new Float32Array(list),4));
        g.instanceCount=own.length;
        return g;
    };
    const show=(geometry,passes,label)=>passes.forEach((pass,i)=>{const m=new THREE.Mesh(geometry,pass);m.name=name+'.'+label+(i?'.edge':'');m.frustumCulled=false;m.renderOrder=order+i*.1;root.add(m)});
    shapes.forEach((shape,k)=>{
        const own=cells.filter((c,i)=>(c.kind??i)%kinds===k);
        if(!own.length)return;
        own.forEach(c=>{c.shape=shape});
        const {p,d,s,index}=ribbons(shape.branches),g=new THREE.BufferGeometry();
        g.setAttribute('position',array(p,3));g.setAttribute('aDir',array(d,3));g.setAttribute('aStrip',array(s,3));g.setIndex(index);
        // The same seeds and turns for a cell's dendrites and its body.
        for(const c of own){c.turn??=[rand()*6.28,rand()*6.28,rand()*6.28];c.seed??=rand();c.rate??=.12+rand()*.1}
        show(place(g,own),strip,'dendrites');
        show(place(bodyGeometry(shape,detail),own),material(BODY,{uBody:{value:shape.body}}),'bodies');
    });
    if(axons.length){
        const lines=[],meta=[],push=[],SEG=26;
        for(const {from,to,bend=[0,0,0],cell,radius=.01,anchor=[0,0,0]} of axons){
            const line=[];
            for(let i=0;i<=SEG;i++){
                const k=i/SEG,b=4*k*(1-k),w=sin(k*9+cell.seed*20)*.018*b;
                line.push([[0,1,2].map(j=>from[j]+(to[j]-from[j])*k+bend[j]*b+w*(j-1)),radius*(1-.35*k),k]);
            }
            lines.push(line);meta.push([cell.region,cell.seed,cell.rate,(cell.gain??1)*.9]);push.push([...anchor,1]);
        }
        const {p,d,s,index,more}=ribbons(lines,meta),g=new THREE.BufferGeometry(),count=p.length/3;
        g.setAttribute('position',array(p,3));g.setAttribute('aDir',array(d,3));g.setAttribute('aStrip',array(s,3));g.setAttribute('iCell',array(more,4));
        const each=count/lines.length;
        g.setAttribute('iPlace',array(Array.from({length:count},(_,i)=>push[i/each|0]).flat(),4));g.setAttribute('iTurn',array(Array.from({length:count},()=>[0,0,0,1]).flat(),4));
        g.setIndex(index);
        show(g,material(AXON,{},{AXON:1}),'axons');
    }
    return {root,uniforms,cells};
}
