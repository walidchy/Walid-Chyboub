// One nervous system. Every thread is a fine fibre that winds around the core,
// leaves it in the bundle of a topic and winds around that topic in the same way;
// others join neighbouring topics or stay in the core. The core and the topics are
// therefore made of the same threads, in one colour, and light travels between
// them. When the core shows a form, its threads step aside and hold it like a shell.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K} from './pulse.mjs';
const {hypot,sin,cos,sqrt,PI,min,max}=Math;

export function generator(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const mix=(a,b,k)=>add(a,add(b,a,-1),k);
// Two directions across an axis.
const across=p=>{const u=unit(cross(p,Math.abs(p[1])<.9?[0,1,0]:[1,0,0]));return [u,cross(p,u)]};

// A uniform cubic B-spline through the guide points, resampled at equal steps.
function smooth(guide,seg){
    const g=[guide[0],guide[0],...guide,guide[guide.length-1],guide[guide.length-1]],fine=[];
    for(let i=0;i+3<g.length;i++)for(let j=0;j<5;j++){
        const t=j/5,a=(1-t)**3/6,b=(3*t**3-6*t*t+4)/6,c=(-3*t**3+3*t*t+3*t+1)/6,d=t**3/6;
        fine.push([0,1,2].map(k=>a*g[i][k]+b*g[i+1][k]+c*g[i+2][k]+d*g[i+3][k]));
    }
    fine.push(guide[guide.length-1]);
    const at=[0];
    for(let i=1;i<fine.length;i++)at.push(at[i-1]+hypot(...add(fine[i],fine[i-1],-1)));
    const out=new Float32Array((seg+1)*3),length=at[at.length-1];
    for(let i=0,k=0;i<=seg;i++){
        const s=length*i/seg;
        while(k<fine.length-2&&at[k+1]<s)k++;
        out.set(mix(fine[k],fine[k+1],min(1,(s-at[k])/((at[k+1]-at[k])||1))),i*3);
    }
    return {points:out,length};
}

// A thread laid around a ball like a line of longitude: from deep inside to the
// pole where it leaves. Every ball twists the same way, so they read as one kind.
function wind(rand,center,pole,radius,phase,turn){
    const [u,v]=across(pole),deep=rand()<.3,shell=deep?.34+rand()*.4:.8+rand()*.2,n=max(4,Math.ceil(turn/.42)),points=[];
    for(let i=0;i<=n;i++){
        const k=i/n,a=turn*(1-k)+.2*k,f=phase+a*.34,r=radius*(shell+(1-shell)*k*k)*(1+.03*sin(a*3+phase*5));
        points.push(add(add(center,pole,r*cos(a)),add(u.map(x=>x*cos(f)),v,sin(f)),r*sin(a)));
    }
    return points;
}

// Plan every thread. Coordinates are the core's own: y up, z toward the viewer.
export function weave({hubs,radii,counts,seg=60,seed=2027}){
    const rand=generator(seed),threads=[];
    const lay=(guide,region,kind)=>threads.push({...smooth(guide,seg),region,kind,seed:rand(),width:kind==='far'?1.5:.75+rand()**2*.85});
    hubs.forEach((hub,region)=>{
        const away=unit(hub),back=away.map(v=>-v),[u,v]=across(away),reach=hypot(...hub);
        // The bundle bows a little, away from the middle of the picture.
        const bow=unit(add(cross(away,[0,0,1]),[0,0,.5])).map(x=>x*(region%2?-1:1)*.16*reach/4);
        for(let i=0;i<counts.topic;i++){
            const phase=rand()*PI*2,waist=.05+rand()*.17,lean=add(u.map(x=>x*cos(phase)),v,sin(phase));
            const start=R*1.05,end=reach-radii[region]*1.05,path=[1/6,.5,5/6].map(k=>add(add(away.map(x=>x*(start+(end-start)*k)),lean,waist*(1.25-sin(k*PI)*.75)),bow,sin(k*PI)));
            lay([...wind(rand,[0,0,0],away,R*.97,phase,1.1+rand()**1.3*4.6),...path,...wind(rand,hub,back,radii[region],-phase+PI,1.2+rand()*3.6).reverse()],region,'topic');
        }
    });
    // Neighbours are joined around the outside.
    [[0,3],[3,1],[1,2],[2,4],[4,0]].forEach(([a,b])=>{
        const A=hubs[a],B=hubs[b],out=unit(add(A,B)),middle=add(mix(A,B,.5),out,.5+.12*hypot(...add(A,B,-1))),pa=unit(add(middle,A,-1)),pb=unit(add(middle,B,-1));
        for(let i=0;i<counts.across;i++){
            const phase=rand()*PI*2,j=()=>[(rand()-.5)*.3,(rand()-.5)*.3,(rand()-.5)*.5];
            lay([...wind(rand,A,pa,radii[a],phase,1+rand()*3),add(mix(add(A,pa,radii[a]*1.15),middle,.5),j(),.6),add(middle,j()),add(mix(middle,add(B,pb,radii[b]*1.15),.5),j(),.6),...wind(rand,B,pb,radii[b],phase,1+rand()*3).reverse()],a,'across');
        }
    });
    // Loose ones feel their way into the space around, like dendrites, and fade.
    [...hubs.map((h,i)=>[h,radii[i],i,counts.loose]),[[0,0,0],R,-1,counts.loose*1.6|0]].forEach(([center,radius,region,count])=>{
        const away=region<0?null:unit(center);
        for(let i=0;i<count;i++){
            let pole,tries=0;
            do{const y=1-2*rand(),a=rand()*PI*2,q=sqrt(1-y*y);pole=[cos(a)*q,y,sin(a)*q]}while(tries++<30&&(away?pole[0]*away[0]+pole[1]*away[1]+pole[2]*away[2]<-.1:hubs.some(h=>{const u=unit(h);return u[0]*pole[0]+u[1]*pole[1]+u[2]*pole[2]>.86})));
            const [u,v]=across(pole),curl=rand()*PI*2,side=add(u.map(x=>x*cos(curl)),v,sin(curl)),long=radius*(.55+rand()**1.6*1.7);
            lay([...wind(rand,center,pole,radius*.98,rand()*PI*2,1.2+rand()*2.6),...[.3,.62,1].map((k,n)=>add(add(center,pole,radius*1.04+long*k),side,long*(.05+k*k*.42)*(n%2?1:.8)))],region,'loose');
        }
    });
    // Some never leave the core.
    for(let i=0;i<counts.core;i++){
        const y=1-2*rand(),a=rand()*PI*2,q=sqrt(1-y*y);
        lay(wind(rand,[0,0,0],[cos(a)*q,y,sin(a)*q],R*.97,rand()*PI*2,4+rand()*4.5),-1,'core');
    }
    // A few long ones, far behind, give the space its depth.
    for(let i=0;i<counts.far;i++){
        const y=(rand()-.5)*9,z=-7-rand()*7,s=rand()<.5?1:-1;
        lay(Array.from({length:7},(_,k)=>[s*(-15+k*5),y+(rand()-.5)*2.6+sin(k*.9+i)*1.2,z+(rand()-.5)*2]),-1,'far');
    }
    // Shuffled, so that a lower tier can draw the first part of them.
    for(let i=threads.length-1;i>0;i--){const j=rand()*(i+1)|0;[threads[i],threads[j]]=[threads[j],threads[i]]}
    return threads;
}

// Points along the threads inside the core: where the particles rest between forms.
export function restingPoints(threads,n,seed=77){
    const rand=generator(seed),inside=[];
    for(const {points,kind} of threads)if(kind!=='far')for(let i=0;i<points.length;i+=3)if(hypot(points[i],points[i+1],points[i+2])<R)inside.push(points[i],points[i+1],points[i+2]);
    const out=new Float32Array(n*3);
    for(let i=0;i<n;i++){const j=(rand()*inside.length/3|0)*3;for(let k=0;k<3;k++)out[i*3+k]=(inside[j+k]||0)+(rand()-.5)*.03}
    return out;
}

const COUNTS={high:{topic:176,across:26,core:120,loose:34,far:30},medium:{topic:116,across:17,core:80,loose:22,far:20},low:{topic:68,across:10,core:46,loose:12,far:10}};
const SEG={high:64,medium:56,low:44},BEADS={high:3,medium:2,low:1},SHARE={high:1,medium:.66,low:.4};
const KIND={topic:0,across:1,core:2,far:3,loose:4};

// What moves every thread: breath, the voice, and the space a form takes.
const LIVE=`uniform float lead;
vec3 live(vec3 p,float seed,out float inner){float d=length(p);inner=1.-smoothstep(${(R*1.0).toFixed(2)},${(R*2).toFixed(2)},d);
  float shell=${R.toFixed(2)}*size*(.94+.08*fract(seed*37.)),r=d<${R.toFixed(2)}?mix(d*size,shell,obj):d+(size-1.)*${R.toFixed(2)}*inner;
  p*=r/max(d,1e-4)*(1.+inner*(band.x*.07+band.y*.05*sin(d*8.-t*9.)));
  p+=.022*sin(p.yzx*1.7+t*vec3(.5,.43,.57)+seed*6.)*(1.+band.x*1.5);
  vec3 e=touch.xyz*${(R*.92).toFixed(3)};float g=distance(p,e);return mix(p,e,touch.w*.2*exp(-g*g*2.6)*(1.-obj));}
// Light on its way: outward, inward, or both ways while nobody speaks.
float beam(float s,float seed){float h=fract(seed*91.7),way=fract(seed*13.3)<.5?1.:-1.,q=fract(flow*(.045+.075*h)+seed*7.);float e=(s-(way>0.?q:1.-q)*1.12+.06)*way;
  float on=smoothstep(0.,.12,h-.66+busy*.42+band.y*.6+abs(lead)*.2)*(1.-clamp(-lead*way,0.,1.));return on*(e>0.?exp(-e*e*11000.):exp(-e*e*520.)*.55+exp(-e*e*11000.)*.45);}`;

export function makeThreads(stage,{pulse,regions}){
    const tier=stage.tier,counts=COUNTS[tier]||COUNTS.medium,seg=SEG[tier]||SEG.medium;
    const hubs=regions.map(({center:[x,y,z]})=>[x/K,-y/K,-z/K]),radii=regions.map((_,i)=>(i===3?.27:.36)/K);
    const threads=weave({hubs,radii,counts,seg});
    const U={...pulse.uniforms,lead:{value:0},gain:{value:1}},root=new THREE.Group();
    // The core's units, turned to the axes of Orbit's world.
    root.scale.set(K,-K,-K);root.name='threads';stage.world.add(root);

    const n=threads.length*(seg+1)*2,at=new Float32Array(n*3),along=new Int8Array(n*4),run=new Uint16Array(n*2),kind=new Uint8Array(n*4),index=new Uint32Array(threads.length*seg*6);
    // How far a point is from every ball: between them the threads run close together.
    const balls=[[[0,0,0],R],...hubs.map((h,i)=>[h,radii[i]])],between=(x,y,z)=>{const d=min(...balls.map(([c,r])=>hypot(x-c[0],y-c[1],z-c[2])/r));return max(0,min(1,(d-1)*4))};
    let v=0,f=0;
    threads.forEach(({points,seed,region,kind:type,width})=>{
        for(let i=0;i<=seg;i++){
            const a=max(0,i-1)*3,b=min(seg,i+1)*3,T=unit([points[b]-points[a],points[b+1]-points[a+1],points[b+2]-points[a+2]]);
            const gap=type==='topic'?between(points[i*3],points[i*3+1],points[i*3+2])*100:0;
            for(let side=-1;side<2;side+=2,v++){
                at.set(points.subarray(i*3,i*3+3),v*3);
                along.set([T[0]*127,T[1]*127,T[2]*127,side*127],v*4);
                run.set([i/seg*65535,seed*65535],v*2);
                kind.set([region<0?5:region,KIND[type],width*100,gap],v*4);
            }
            if(i<seg){const o=v-2;index.set([o,o+2,o+1,o+1,o+2,o+3],f);f+=6}
        }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.BufferAttribute(at,3));g.setAttribute('along',new THREE.BufferAttribute(along,4,true));
    g.setAttribute('run',new THREE.BufferAttribute(run,2,true));g.setAttribute('kind',new THREE.BufferAttribute(kind,4));g.setIndex(new THREE.BufferAttribute(index,1));
    const mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({uniforms:U,...ADD,side:THREE.DoubleSide,vertexShader:HEAD+LIVE+`uniform float gain;attribute vec4 along,kind;attribute vec2 run;varying float s,x,w,seed,lum,calm;varying vec3 tint;
    void main(){s=run.x;seed=run.y;float inner;int r=int(kind.x+.5);float far=step(2.5,kind.y)*step(kind.y,3.5),loose=step(3.5,kind.y),join=step(.5,kind.y)*step(kind.y,1.5);
      vec3 p=far>.5?position+.12*sin(position.yzx*.3+t*.12+seed*9.):live(position,seed,inner);if(far>.5)inner=0.;
      vec3 T=along.xyz,N=normalize(p+1e-5);T=normalize(T-N*dot(T,N)*inner*obj*step(length(position),${R.toFixed(2)}));
      vec4 A=projectionMatrix*modelViewMatrix*vec4(p,1.),B=projectionMatrix*modelViewMatrix*vec4(p+T*.05,1.);
      vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view+1e-5);float F=(r<5?focus[r]:0.)*(1.-join*.65),near_=near(A)*(1.-far),depth=lensK/A.w;
      // Nearer threads are a little wider and brighter; those behind sink back.
      float z=(modelViewMatrix*vec4(p,1.)).z-(modelViewMatrix*vec4(0.,0.,0.,1.)).z,front=clamp(.5+z*.42,0.,1.);
      w=kind.z*.01*clamp(depth,.6,1.7)*(1.+F*.35+near_*.5);x=along.w*(w*.5+1.1);A=push(A,7.*(1.-far));A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;
      float rim=1.-abs(normalize(normalMatrix*N).z),W=far>.5?0.:waves(p);
      lum=gain*mix(.06,.33,front*front)*(1.+loose*.9)*(1.-join*.2)*(1.+(1.-inner)*.18)*(.45+.85*fract(seed*57.))*(1.-dim*(1.-F)*(r>4?.25:.74))*(1.+F*(.3-loose*.2)+near_*1.8+W*1.9+inner*(band.x*1.2+band.y*.8));
      lum*=mix(1.,.04+1.35*pow(rim,2.4),inner*obj*step(length(position),${(R*1.02).toFixed(3)}));
      lum*=1.-kind.w*.01*(.18+.42*F);
      if(far>.5)lum=.018+.02*fract(seed*57.);
      float grow=smoothstep(.3,1.,born)*1.12;lum*=smoothstep(0.,.05,s)*mix(smoothstep(1.,.93,s),smoothstep(1.,.45,s)*.85,loose)*smoothstep(grow,grow-.1,s)*step(.3,born);
      tint=mix(mix(vec3(.05,.17,.62),vec3(.3,.56,1.),front),vec3(.8,.9,1.),clamp(F*.36+near_*.4+W*.4+front*front*.22,0.,.85));tint=mix(tint,mood*1.1,.3*(1.-far));calm=inner*(1.-busy*.6)*(1.-min(1.,band.y*2.));}`,
    fragmentShader:HEAD+LIVE.replace(/vec3 live[\s\S]*?\(1\.-obj\)\);\}/,'')+`varying float s,x,w,seed,lum,calm;varying vec3 tint;void main(){float d=abs(x),line=clamp(w*.5+.55-d,0.,1.)*min(w,1.);float P=beam(s,seed)*(1.-.72*calm);
      gl_FragColor=vec4(tint*line*lum+(mix(tint,vec3(1.),.72)*line*1.25+tint*exp(-d*d*1.4)*.3)*P*min(1.,lum*7.),1.);}`}));
    mesh.frustumCulled=false;mesh.name='threads.lines';mesh.renderOrder=ORDER.scene;root.add(mesh);

    // Synapses: a point of light where a thread ends, and a few along its way.
    const beads=[],rand=generator(515);
    threads.forEach(({points,seed,region,kind:type})=>{
        if(type==='far')return;
        const ends=type==='core'?[]:type==='across'?[0,1]:[type==='loose'?.94:1];
        for(const s of [...ends,...Array.from({length:BEADS[tier]||2},()=>rand())]){
            const i=Math.round(s*seg)*3;beads.push([points[i],points[i+1],points[i+2],i/3/seg,seed,region<0?5:region,s===0||s>=.94?1:0]);
        }
    });
    const dot=new Float32Array(beads.length*3),data=new Float32Array(beads.length*4);
    beads.forEach((b,i)=>{dot.set(b.slice(0,3),i*3);data.set(b.slice(3),i*4)});
    const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(dot,3));pg.setAttribute('b',new THREE.BufferAttribute(data,4));
    const points=new THREE.Points(pg,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:HEAD+LIVE+`attribute vec4 b;varying vec3 c;
    void main(){float inner;vec3 p=live(position,b.y,inner);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=push(projectionMatrix*m,7.);int r=int(b.z+.5);float F=r<5?focus[r]:0.,h=fract(b.y*57.+b.x*3.),near_=near(gl_Position);
      float front=clamp(.5+(m.z-(modelViewMatrix*vec4(0.,0.,0.,1.)).z)*.42,0.,1.),P=beam(b.x,b.y),rim=1.-abs(normalize(normalMatrix*normalize(p+1e-5)).z);
      gl_PointSize=(1.3+h*h*1.9+b.w*.5+P*2.6+near_)*px*clamp(lensK/gl_Position.w,.6,1.7);
      float a=(.1+.5*front*front)*(.35+.65*h)*(.85+.15*sin(t*(.7+h)+b.y*40.))*(1.+F*1.2+near_*1.5)+P*1.5+waves(p)*.8;a*=(1.-dim*(1.-F)*.76)*mix(1.,.03+1.6*pow(rim,3.),inner*obj*step(length(position),${(R*1.02).toFixed(3)}));
      c=mix(mix(vec3(.24,.5,1.),mood,.3),vec3(1.),clamp(.25+P+F*.3,0.,.9))*a*smoothstep(.75,1.,born-(1.-b.x)*0.);}`,
    fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.5),1.);}'}));
    points.frustumCulled=false;points.name='threads.synapses';points.renderOrder=ORDER.scene;root.add(points);

    // The same nucleus lights the core and each topic, larger in the core.
    const nuclei=[[0,0,0,5,1.75],...hubs.map((h,i)=>[...h,i,radii[i]*1.5])],plane=new THREE.PlaneGeometry(2,2),ng=new THREE.InstancedBufferGeometry();
    ng.index=plane.index;ng.setAttribute('position',plane.attributes.position);
    ng.setAttribute('at',new THREE.InstancedBufferAttribute(new Float32Array(nuclei.flatMap(n=>n.slice(0,3))),3));
    ng.setAttribute('who',new THREE.InstancedBufferAttribute(new Float32Array(nuclei.flatMap(n=>n.slice(3))),2));
    const glow=new THREE.Mesh(ng,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:HEAD+`attribute vec3 at;attribute vec2 who;varying vec2 q;varying float a,core;void main(){q=position.xy;core=step(4.5,who.x);int r=int(who.x+.5);float F=r<5?focus[r]:0.;
      vec4 m=modelViewMatrix*vec4(at,1.);m.xy+=q*who.y*${K.toFixed(5)}*(1.+core*(band.x*.22+band.y*.1));gl_Position=projectionMatrix*m;a=(core>.5?(1.-obj)*(1.+band.x*1.4+busy*.4):(.5+F*1.1)*(1.-dim*(1.-F)*.7))*smoothstep(.2,.8,born)*(.93+.07*sin(t*.9+who.x*1.7));}`,
    fragmentShader:HEAD+`varying vec2 q;varying float a,core;void main(){float d=length(q),k=max(0.,1.-d);vec3 ice=mix(vec3(.12,.34,1.),mood,.4);gl_FragColor=vec4((ice*pow(k,3.)*.2+mix(ice,vec3(1.),.72)*(exp(-d*d*(core>.5?190.:150.))*.95+exp(-d*d*(core>.5?26.:40.))*.12))*a,1.);}`}));
    glow.frustumCulled=false;glow.name='threads.nuclei';glow.renderOrder=ORDER.scene;root.add(glow);

    // Fewer threads shine a little more, so that the mind keeps its presence.
    const setTier=next=>{const share=min(1,(SHARE[next]||SHARE.medium)/(SHARE[tier]||SHARE.medium));U.gain.value=sqrt(COUNTS.high.topic/(counts.topic*share));g.setDrawRange(0,Math.floor(threads.length*share)*seg*6);pg.setDrawRange(0,Math.floor(beads.length*share))};
    setTier(tier);
    return {
        threads,setTier,
        update(view){
            const {fx,dt}=view,goal=fx.mood.listening>.5?-1:fx.signal?1:0;
            U.lead.value+=(goal-U.lead.value)*(dt?1-Math.exp(-dt*3):1);
        }
    };
}
