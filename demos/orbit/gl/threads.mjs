// The core is a field: fine lines rise through its heart, arch over and return,
// shell inside shell, and light runs along them. It never holds still: every line
// turns at its own pace, the two poles wind against each other and let go, loops
// lift off the surface and fall back, and what Orbit says leaves the heart in
// shells and makes the lines sound like strings. When the core has something to
// show, the same threads leave the field, head first, and are wound on the lines of
// a figure (figures.mjs). The topics are small figures wound from threads of their
// own: when they are called they come out one after another, each on its own link
// (links.mjs), and fold back in afterwards.
//
// Where the threads of the core can lie is kept in a texture, a row for each thread
// and a step in each column, so that a change of figure is only another set of rows.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,ADD,R,K,ECHO} from './pulse.mjs';
import {ACT,BUILDERS,still,wind} from './figures.mjs';
import {smooth} from '../motion.mjs';
const {hypot,sin,cos,sqrt,PI,min,max}=Math;

export function generator(seed){return ()=>((seed=seed*16807%2147483647)/2147483647)}
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const unit=a=>{const l=hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
const mix=(a,b,k)=>add(a,add(b,a,-1),k);

// A uniform cubic B-spline through the guide points, resampled at equal steps.
function trace(guide,seg){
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

// One line of the field: out of the heart, over the shell and back in at the other
// pole. A low bend hugs the sphere, a high one draws a ring.
function arch(rand,radius,bend,sway){
    const turn=rand()*PI*2,twist=.9+rand()*.5,wave=rand()*6,points=[];
    for(let i=0;i<=26;i++){
        const a=.05+(PI-.1)*i/26,r=radius*sin(a)**bend,f=turn+twist*(a-PI/2)+sway*sin(a*3+wave);
        points.push([r*sin(a)*cos(f),r*cos(a),r*sin(a)*sin(f)]);
    }
    return points;
}

// Plan the lines of the field. Coordinates are the core's own: y up, z toward the viewer.
export function weave({counts,seg=60,seed=2027}){
    const rand=generator(seed),threads=[];
    const lay=(guide,kind,width)=>threads.push({...trace(guide,seg),kind,seed:rand(),width});
    // Three nested shells: a close outer one, a loose middle and a bright knot.
    for(let i=0;i<counts.core;i++){
        const k=rand(),radius=R*(k<.5?.9+rand()*.1:k<.82?.52+rand()*.3:.2+rand()*.22);
        lay(arch(rand,radius,k<.5?.34+rand()*.2:.6+rand()*.5,.05+rand()*.12),'core',.7+rand()**2*.8);
    }
    // Some lines never come back: they leave at the poles and fade in space.
    for(let i=0;i<counts.loose;i++){
        const up=rand()<.5?1:-1,turn=rand()*PI*2,wide=.25+rand()*.75,long=R*(1.25+rand()**1.8*1.15),points=[];
        for(let j=0;j<=9;j++){const k=j/9,a=wide*k**1.3*1.5,r=long*k;points.push([r*sin(a)*cos(turn+k*1.4),up*r*cos(a),r*sin(a)*sin(turn+k*1.4)])}
        lay(points,'loose',.7+rand()*.5);
    }
    // A few long ones, far behind, give the space its depth.
    for(let i=0;i<counts.far;i++){
        const y=(rand()-.5)*9,z=-7-rand()*7,s=rand()<.5?1:-1;
        lay(Array.from({length:7},(_,k)=>[s*(-15+k*5),y+(rand()-.5)*2.6+sin(k*.9+i)*1.2,z+(rand()-.5)*2]),'far',1.5);
    }
    // Shuffled, so that a lower tier can draw the first part of them.
    for(let i=threads.length-1;i>0;i--){const j=rand()*(i+1)|0;[threads[i],threads[j]]=[threads[j],threads[i]]}
    return threads;
}

// Threads by tier: in the field, leaving it, in each topic, and far behind.
const COUNTS={high:{core:360,loose:58,topic:46,far:24},medium:{core:240,loose:38,topic:36,far:16},low:{core:130,loose:20,topic:24,far:8}};
const SEG={high:64,medium:52,low:40},BEADS={high:3,medium:2,low:1},SHARE={high:1,medium:.66,low:.4};
// While the core shows a figure, one thread in KEEP stays in the field behind it. STAYS marks its row. GROUP is how
// many threads are paired at a time when one figure follows another.
const KEEP=5,STAYS=9,GROUP=45,TOPIC=.31/K;

// The axis of a field leans to the right and a little away, and it does so for the
// visitor, whichever way the scene is turned: its two lobes always show side by side.
const LEAN=[.951,.309,.97,.242],n4=k=>k.toFixed(4);
const TILT=`vec3 spin(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s);}
vec3 lean(vec3 p){p.xy=vec2(p.x*${LEAN[0]}-p.y*${LEAN[1]},p.x*${LEAN[1]}+p.y*${LEAN[0]});return vec3(p.x,p.y*${LEAN[2]}+p.z*${LEAN[3]},p.z*${LEAN[2]}-p.y*${LEAN[3]});}`;
// What Orbit says runs out from the heart in shells, as loud as it was when it left; what it hears runs in.
const VOICE=`uniform float slide,mean,echo[${ECHO}];
float heard(float d){float k=clamp(d*${n4(1/(R*1.1))},0.,1.),i=clamp(mix(k,1.-k,step(lead,-.02))*${ECHO}.-slide,0.,${ECHO-1.01});int a=int(i);return mix(echo[a],echo[a+1],fract(i));}
// A syllable stands out from what is said around it.
float word(float d){return clamp((heard(d)-mean)*2.6,0.,1.);}`;
// Light on its way along a line: outward, inward, or both ways while nobody speaks.
const BEAM=`float beam(float s,float seed){float h=fract(seed*91.7),way=fract(seed*13.3)<.5?1.:-1.,q=fract(flow*(.045+.075*h)+seed*7.);float e=(s-(way>0.?q:1.-q)*1.12+.06)*way;
  float on=smoothstep(0.,.12,h-.62+busy*.42+band.y*.22+abs(lead)*.08)*(1.-clamp(-lead*way,0.,1.));return on*(e>0.?exp(-e*e*11000.):exp(-e*e*520.)*.55+exp(-e*e*11000.)*.45);}`;
const LEAD='uniform float lead;';
// Where a step of a thread of the core stands: in the field, on a figure, or on its way.
const place=(seg,rows)=>`uniform float beat,age,lag,ill,twist,rise,fall,grown,from_,to_;uniform vec2 bearing,sway;uniform highp sampler2D ways;
${LEAD}
${VOICE}
${TILT}
${ACT}
vec2 roll(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(p.x*c-p.y*s,p.x*s+p.y*c);}
vec3 field(vec3 p,float s,float own,float loose,out float inner){
  float d=length(p),h=fract(own*71.3),big=fract(own*91.);inner=1.-smoothstep(${n4(R)},${n4(R*2)},d);
  // Every line has its own pace, so the shells slide over one another. twist winds the poles against each other.
  // Turned by hand, the whole field spins about its own axis, and its outer shells trail behind and swing past.
  p=lean(spin(p,flow*(.05+.085*h)+twist*clamp(p.y*${n4(1/R)},-1.3,1.3)+bearing.x-lag*min(d*d*${n4(1/(R*R))},1.6)));p.xy=roll(p.xy,sway.x);p.yz=roll(p.yz,sway.y);
  // Now and then a loop lifts off the surface and falls back, a few of them far, and a loud word makes others leap.
  float q=fract(t*(.03+.036*h)+own*19.),bow=exp(-sq((s-.5-.34*(fract(own*43.)-.5))*4.6))*(1.-loose);
  float up=bow*((q<.26?sq(sin(q*12.083)):0.)*(.08+.62*big*big*big)*rise+step(.74,fract(own*53.))*heard(1.4)*.3);
  p*=(d<${n4(R)}?size:1.+(size-1.)*${n4(R)}/max(d,1e-3))*(1.+up+inner*(band.x*.03+heard(d)*.085));
  p+=.014*sin(p.yzx*1.7+t*vec3(.5,.43,.57)+own*6.);
  // A voice that passes makes the line sound: it swings across, not along.
  p+=normalize(cross(p,vec3(.31,.9,.3))+1e-4)*sin(s*(20.+16.*h)-t*(8.+7.*h)+own*50.)*sin(3.1416*s)*(.004+heard(d)*.05);
  vec3 e=touch.xyz*${n4(R*.92)}*size;float g=distance(p,e);return spin(mix(p,e,touch.w*.2*exp(-g*g*2.6)),-bearing.x);}
// How the thread of a row moves in one of the sets of ways.
vec4 mover(float set,int row){return texelFetch(ways,ivec2(${seg+1},row+int(set+.5)*${rows}),0);}
// A place on a thread, u of the way along it, and its light.
vec4 lie(float set,int row,float u,float own,float loose,out float inner){
  float x=clamp(u,0.,1.)*${seg}.;int i=min(int(x),${seg-1}),j=row+int(set+.5)*${rows};
  vec4 q=mix(texelFetch(ways,ivec2(i,j),0),texelFetch(ways,ivec2(i+1,j),0),x-float(i)),m=mover(set,row);
  // The lines that stay in the field while the others draw go on turning behind the figure, dim and a little wider.
  if(m.x>${STAYS-.5}){vec3 p=field(q.xyz,u,own,loose,inner);return vec4(p*(1.+.2*obj),1.-.68*obj);}
  inner=1.;q=act(q,m);
  // The threads of a stroke lie side by side. A few hang loose around it, and all of them spread as the voice passes.
  float h=fract(own*17.),free=step(.8,h),w=own*44.+u*free*5.+t*(.2+own*.5);
  return vec4((bm*vec4(q.xyz+(.002+.007*h+free*(.008+.14*(h-.8))+heard(length(q.xyz))*(.008+.03*free))*vec3(cos(w),sin(w),sin(w*1.3+own*40.)),1.)).xyz*size,q.w*(1.-.45*free));}
// A thread changes its way as it would be pulled: its head leaves first and the rest follows it, out of where it lay
// and onto the new line. Between the two it goes on in the direction it had and arrives in the one it will have.
// e is the way to a neighbouring step, for the direction; form is 1 on a figure and mid is 1 halfway.
void run(int row,float s,float e,float own,float loose,out vec4 p,out vec3 ahead,out float inner,out float form,out float mid){
  bool left=mover(from_,row).x>${STAYS-.5},right=mover(to_,row).x>${STAYS-.5};
  float k=left&&right?1.:clamp((morph-.36*fract(own*29.3))*1.5625,0.,1.);k=k*k*(3.-2.*k);mid=4.*k*(1.-k);
  float u=s+2.*k,v=clamp(u-1.,0.,1.),skip;bool there=u>=2.,between=u>1.&&!there;form=mix(left?0.:1.,right?0.:1.,v);
  float set=there?to_:from_,a=there?u-2.:min(u,1.);
  p=lie(set,row,a,own,loose,inner);ahead=lie(set,row,between?1.-${n4(1/seg)}:a+e,own,loose,skip).xyz;
  if(between){
    vec4 b=lie(to_,row,0.,own,loose,skip),c=p;vec3 A=normalize(p.xyz-ahead+1e-6),B=normalize(lie(to_,row,${n4(1/seg)},own,loose,skip).xyz-b.xyz+1e-6);
    float far=(distance(c.xyz,b.xyz)+.5)*1.25,o=v+e;inner=mix(inner,skip,v);
    p=mix(c,b,v*v*(3.-2.*v));p.xyz+=far*v*(1.-v)*(A*(1.-v)-B*v);ahead=mix(c,b,o*o*(3.-2.*o)).xyz+far*o*(1.-o)*(A*(1.-o)-B*o);}}
// Before there is a core: a streak that falls in on a spiral, faster and faster.
vec3 falling(float s,float own,out float u){float h=fract(own*71.3),go=clamp(fall*1.3-.3*fract(own*29.3),0.,1.);u=clamp(go*go*go*1.05-(1.-s)*(.02+.13*go),0.,1.);
  float r=(1.-u)*(4.5+6.*h),a=own*44.+2.1/(r*.32+.24);return lean(vec3(r*cos(a),(fract(own*13.)-.5)*(.3+r*.3),r*sin(a)));}`;

// The triangles of n ribbons, each of seg steps with a point on either side.
function ribbons(n,seg){
    const index=new Uint32Array(n*seg*6);
    for(let line=0,f=0;line<n;line++)for(let i=0;i<seg;i++,f+=6){const o=(line*(seg+1)+i)*2;index.set([o,o+2,o+1,o+1,o+2,o+3],f)}
    return new THREE.BufferAttribute(index,1);
}
const attribute=(g,name,array,size,normalized=false)=>g.setAttribute(name,new THREE.BufferAttribute(array,size,normalized));

export function makeThreads(stage,{pulse,regions}){
    const tier=stage.tier,counts=COUNTS[tier]||COUNTS.medium,seg=SEG[tier]||SEG.medium,row=seg+2,step=n4(1/seg);
    const threads=weave({counts,seg}),core=threads.filter(({kind})=>kind!=='far'),far=threads.filter(({kind})=>kind==='far');
    const out=new Float32Array(regions.length),head=HEAD+place(seg,core.length);
    // Three sets of ways: the field, and two that take turns holding the figure that is being reached. Half of the
    // lines run up through the heart and half of them down, so that they leave it on both sides.
    const room=core.length*row*4,ways=new THREE.DataTexture(new Float32Array(room*3),row,core.length*3,THREE.RGBAFormat,THREE.FloatType);
    core.forEach(({points},j)=>{
        for(let i=0;i<=seg;i++){const k=(j%2?seg-i:i)*3;ways.image.data.set([points[k],points[k+1],points[k+2],1],(j*row+i)*4)}
        ways.image.data[(j*row+seg+1)*4]=STAYS;
    });
    ways.needsUpdate=true;
    const U={...pulse.uniforms,gain:{value:1},out_:{value:out},seat:{value:regions.map(()=>new THREE.Vector3())},ways:{value:ways},from_:{value:0},to_:{value:0}},root=new THREE.Group();
    // The core's units, turned to the axes of Orbit's world.
    root.scale.set(K,-K,-K);root.name='threads';stage.world.add(root);
    const show=(object,name)=>{object.frustumCulled=false;object.name='threads.'+name;object.renderOrder=ORDER.scene;root.add(object);return object};

    /* ---------- the core ---------- */
    const n=core.length*(seg+1)*2,cell=new Uint16Array(n*2),mine=new Uint16Array(n*2),flag=new Uint8Array(n*4),lines=new THREE.BufferGeometry();
    let v=0;
    core.forEach(({seed,kind,width},j)=>{
        for(let i=0;i<=seg;i++)for(let side=0;side<2;side++,v++){cell.set([i,j],v*2);mine.set([seed*65535,width*20000],v*2);flag.set([kind==='loose'?1:0,side,0,0],v*4)}
    });
    attribute(lines,'cell',cell,2);attribute(lines,'mine',mine,2,true);attribute(lines,'flag',flag,4);lines.setIndex(ribbons(core.length,seg));
    show(new THREE.Mesh(lines,new THREE.ShaderMaterial({uniforms:U,...ADD,side:THREE.DoubleSide,vertexShader:head+`uniform float gain;attribute vec2 cell,mine;attribute vec4 flag;varying float s,x,w,seed,lum,calm,soft;varying vec3 tint;
    void main(){bool last=cell.x>${seg}.-.5;float e=last?-${step}:${step},own=mine.x,loose=flag.x,side=flag.y*2.-1.;s=cell.x/${seg}.;seed=own;
      float inner=1.,form=0.,mid=0.,seen=1.,tip=0.;vec4 lit;vec3 p,ahead;
      if(grown<=0.){float u,skip;p=falling(s,own,u);ahead=falling(s+e,own,skip);seen=smoothstep(.0,.3,fall)*smoothstep(1.,.97,u)*(1.05+4.8*u);}
      else{
        run(int(cell.y+.5),s,e,own,loose,lit,ahead,inner,form,mid);p=lit.xyz;
        // On its way a thread is faint, and its head is bright.
        tip=exp(-sq((1.-s)*7.))*mid*2.4;seen=lit.w*(1.-.45*mid);
        // Ignited, the lines shoot out of the heart from both of their ends and meet on the far side.
        if(grown<1.){float open=clamp(grown*1.45-.45*fract(own*29.3),0.,1.);open=1.-(1.-open)*(1.-open)*(1.-open);float way=mix(1.-abs(2.*s-1.),s,loose),to=open*1.1;
          seen=smoothstep(to,to-.1,way);tip=exp(-sq((way-to)*14.))*(1.-open)*3.;p*=.8+.2*open;ahead*=.8+.2*open;}}
      vec4 A=projectionMatrix*modelViewMatrix*vec4(p,1.),B=projectionMatrix*modelViewMatrix*vec4(ahead,1.);
      vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view+1e-5)*(last?-1.:1.);float near_=near(A),depth=lensK/A.w;
      vec3 at=(modelViewMatrix*vec4(p,1.)).xyz,heart=modelViewMatrix[3].xyz;
      // Nearer lines are a little wider and brighter; those behind sink back.
      float z=at.z-heart.z,front=clamp(.5+z*.42,0.,1.);
      // A thread is a fibre of glass. It takes light on its side and never on its end: from the heart, and from a
      // window up on the left whose reflection slides along it as the core turns.
      vec3 T3=normalize(mat3(modelViewMatrix)*(ahead-p)+1e-6),V3=normalize(-at),H3=heart-at;float away=length(H3)/length(modelViewMatrix[0].xyz)*.2;
      vec2 on=vec2(dot(T3,normalize(H3+1e-5)),dot(T3,vec3(-.52,.72,.46))),flat_=sqrt(max(vec2(0.),1.-on*on));float eye=dot(T3,V3),turned=sqrt(max(0.,1.-eye*eye));
      vec2 shine=pow(max(vec2(0.),flat_*turned-on*eye),vec2(9.,42.));float fibre=.42+.6*flat_.x/(.55+away*away*6.)+shine.x*.35+shine.y*1.5;
      // The picture is sharp a little in front of the heart. What is nearer or farther softens, as through a lens.
      soft=smoothstep(.3,1.25,abs(z*${n4(1/K)}/size-.42)/${n4(R*.92)})*(1.-form*.8);float thin=mine.y*3.277*clamp(depth,.6,1.7)*(1.+near_*.5+form*.3);
      w=thin+soft*2.4;x=side*(w*.5+1.1);A=push(A,7.);A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;
      float len=length(p),deep=len/(size*${n4(R)}),rim=1.-abs(normalize(normalMatrix*normalize(p+1e-5)).z),W=waves(p),loud=word(len/size);
      // In the field a line is as bright as its place in it, and the word that passes lights it. On a figure all lines count alike.
      float inField=mix(.05,.34,front*front)*(1.+near_*1.8+W*1.9+inner*(mean*.2+loud*1.2)+beat*exp(-sq((deep-age*1.25)*3.2))*1.9)*fibre*mix(1.,.6+.75*rim,step(.86,deep))*(1.-dim*.25);
      float onFigure=.095*mix(.45,1.25,clamp(.5+z*${n4(.55/K)},0.,1.))*(1.+near_*1.4+W*1.4+loud*.9+mean*.1)*(.7+.35*fibre);
      float ends=mix(mix(smoothstep(0.,.07,s)*smoothstep(1.,.93,s),smoothstep(0.,.06,s)*smoothstep(1.,.3,s)*.75,loose),smoothstep(0.,.04,s)*smoothstep(1.,.96,s),form);
      lum=gain*mix(inField,onFigure,form)*(.5+.8*fract(own*57.))*mix(1.,thin/w*1.5,soft)*(seen+tip)*ends;
      // Ice in front, deep blue behind, white where it is active.
      tint=mix(mix(vec3(.035,.13,.5),vec3(.24,.55,1.),front),vec3(.72,.93,1.),clamp(near_*.4+W*.4+front*front*.2+shine.y*.5+loud*.35+tip*.5+form*.22+(1.-smoothstep(.1,.5,deep))*.25,0.,.85));
      tint=mix(tint,mood*1.1,.24);tint=mix(tint,mood*(tint.r+tint.g+tint.b)*.42,ill*.8);calm=inner*(1.-busy*.6)*(1.-min(1.,band.y*2.))*(1.-form*.5);}`,
    fragmentShader:HEAD+LEAD+BEAM+`varying float s,x,w,seed,lum,calm,soft;varying vec3 tint;void main(){float d=abs(x),line=mix(clamp(w*.5+.55-d,0.,1.)*min(w,1.),exp(-d*d/(w*w*.16+.12)),soft);float P=beam(s,seed)*(1.-.62*calm);
      gl_FragColor=vec4(tint*line*lum+(mix(tint,vec3(1.),.72)*line*1.25+tint*exp(-d*d*1.4)*.3)*P*min(1.,lum*7.),1.);}`})),'lines');

    // Sparks: points of light along the same lines.
    const beads=[],rand=generator(515),dots=new THREE.BufferGeometry();
    core.forEach(({seed,kind},j)=>{for(let b=0;b<(BEADS[tier]||2);b++)beads.push([Math.round((.08+rand()*.84)*(seg-1)),j,seed,kind==='loose'?1:0])});
    attribute(dots,'b',new Float32Array(beads.flat()),4);
    const sparks=show(new THREE.Points(dots,new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:head+BEAM+`attribute vec4 b;varying vec3 c;
    void main(){float s=b.x/${seg}.,inner,form,mid;vec4 p;vec3 skip;run(int(b.y+.5),s,${step},b.z,b.w,p,skip,inner,form,mid);
      vec4 m=modelViewMatrix*vec4(p.xyz,1.);gl_Position=push(projectionMatrix*m,7.);float h=fract(b.z*57.+b.x*.09),near_=near(gl_Position);
      float front=clamp(.5+(m.z-modelViewMatrix[3].z)*.42,0.,1.),P=beam(s,b.z),loud=word(length(p.xyz)/size);
      gl_PointSize=(1.2+h*h*1.8+P*2.6+near_+loud*1.2+mid*1.4)*px*clamp(lensK/gl_Position.w,.6,1.7);
      float a=(.08+.5*front*front)*(.35+.65*h)*(.85+.15*sin(t*(.7+h)+b.z*40.))*(1.+near_*1.5+loud*2.)*mix(1.,p.w*.3,form)+P*1.4+waves(p.xyz)*.8+mid*.5;a*=1.-dim*.3;
      c=mix(mix(mix(vec3(.07,.24,.8),vec3(.24,.6,1.),front),mood,.25),vec3(1.),clamp(.2+P+loud*.4+mid*.3,0.,.9))*a*smoothstep(.75,1.,born)*step(1e-5,grown);}`,
    fragmentShader:'varying vec3 c;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*pow(max(0.,1.-d),1.5),1.);}'})),'sparks');

    /* ---------- the topics, and the long lines far behind ---------- */
    // Each topic is its figure, wound small from threads of its own.
    const outer=far.map(thread=>({...thread,topic:-1}));
    BUILDERS.forEach((build,topic)=>{
        const made=wind(still(build()),counts.topic,seg,{fibres:2,seed:31+topic}),line=Array.from({length:counts.topic},(_,j)=>Array.from({length:seg+1},(_,i)=>[...made.subarray((j*row+i)*4,(j*row+i)*4+3)]));
        const size=TOPIC*1.02/max(...line.flat().map(p=>hypot(...p)));
        for(const points of line)outer.push({points:Float32Array.from(points.flat(),k=>k*size),topic,seed:rand(),width:.7+rand()*.4});
    });
    const m=outer.length*(seg+1)*2,at=new Float32Array(m*3),along=new Int8Array(m*4),where=new Uint16Array(m*2),kind=new Uint8Array(m*4),others=new THREE.BufferGeometry();
    v=0;
    for(const {points,seed,topic,width} of outer)for(let i=0;i<=seg;i++){
        const a=max(0,i-1)*3,b=min(seg,i+1)*3,T=unit([points[b]-points[a],points[b+1]-points[a+1],points[b+2]-points[a+2]]);
        for(let side=-1;side<2;side+=2,v++){
            at.set(points.subarray(i*3,i*3+3),v*3);along.set([T[0]*127,T[1]*127,T[2]*127,side*127],v*4);
            where.set([i/seg*65535,seed*65535],v*2);kind.set([topic+1,width*100,0,0],v*4);
        }
    }
    attribute(others,'position',at,3);attribute(others,'along',along,4,true);attribute(others,'where',where,2,true);attribute(others,'kind',kind,4);others.setIndex(ribbons(outer.length,seg));
    const topics=show(new THREE.Mesh(others,new THREE.ShaderMaterial({uniforms:U,...ADD,side:THREE.DoubleSide,vertexShader:HEAD+TILT+`uniform float gain,out_[5];uniform vec2 bearing;uniform vec3 seat[5];attribute vec4 along,kind;attribute vec2 where;varying float s,x,w,seed,lum;varying vec3 tint;
    // A topic turns as it comes out, and then only sways, so that its figure is always read.
    vec3 live(vec3 p,int r,float o){return seat[r]+spin(p,sin(t*.45+float(r)*1.7)*.6+(1.-o)*6.-bearing.x)*(.2+.8*o);}
    void main(){s=where.x;seed=where.y;int r=max(0,int(kind.x-.5));bool far=kind.x<.5;vec3 T=along.xyz,p,ahead;float o=1.,F=0.;
      if(far){p=position+.12*sin(position.yzx*.3+t*.12+seed*9.);ahead=p+T*.05;}
      else{o=out_[r];F=focus[r];if(o<.01){gl_Position=vec4(2.,2.,2.,1.);return;}p=live(position,r,o);ahead=live(position+T*.05,r,o);}
      vec4 A=projectionMatrix*modelViewMatrix*vec4(p,1.),B=projectionMatrix*modelViewMatrix*vec4(ahead,1.);vec2 d=normalize((B.xy/B.w-A.xy/A.w)*view+1e-5);
      float near_=far?0.:near(A),front=far?0.:clamp(.5+((modelViewMatrix*vec4(p,1.)).z-(modelViewMatrix*vec4(seat[r],1.)).z)*1.6,0.,1.);
      w=kind.y*.01*clamp(lensK/A.w,.6,1.7)*(1.+F*.35+near_*.5);x=along.w*(w*.5+1.1);if(!far)A=push(A,7.);A.xy+=vec2(-d.y,d.x)*x*2./view*A.w;gl_Position=A;
      lum=(far?.009+.012*fract(seed*57.):gain*mix(.16,.85,front)*(.7+.6*fract(seed*57.))*(.9+F*1.1+near_*1.2)*o*o)*smoothstep(0.,.07,s)*smoothstep(1.,.93,s)*smoothstep(.3,1.,born);
      tint=mix(mix(vec3(.035,.13,.5),vec3(.24,.55,1.),front),vec3(.72,.93,1.),clamp(F*.4+near_*.4+front*.35,0.,.85));tint=mix(tint,mood*1.1,far?0.:.24);}`,
    fragmentShader:HEAD+LEAD+BEAM+`varying float s,x,w,seed,lum;varying vec3 tint;void main(){float d=abs(x),line=clamp(w*.5+.55-d,0.,1.)*min(w,1.);gl_FragColor=vec4(tint*line*lum+mix(tint,vec3(1.),.72)*line*beam(s,seed)*.6*min(1.,lum*5.),1.);}`})),'topics');

    /* ---------- the heart ---------- */
    // It gathers what falls in before there is a core, lights the field, and stays lit in the figures that are built around it.
    show(new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:U,...ADD,vertexShader:HEAD+`uniform float beat,fall,heart,flash;varying vec2 q;varying float a;void main(){q=position.xy;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);
      m.xy+=q*1.9*${K.toFixed(5)}*(size+band.x*.22+band.y*.1+flash*1.3);gl_Position=projectionMatrix*m;
      a=heart*(1.+band.x*.5+busy*.35+beat*.5)*smoothstep(.2,.8,born)*(.93+.07*sin(t*.9))+fall*fall*fall*fall*(1.-smoothstep(.35,.6,born))*.9+flash*1.5;}`,
    fragmentShader:HEAD+`varying vec2 q;varying float a;void main(){float d=length(q),k=max(0.,1.-d);vec3 ice=mix(vec3(.12,.34,1.),mood,.4);
      gl_FragColor=vec4((mix(vec3(.05,.2,.85),ice,smoothstep(.0,.6,k))*pow(k,2.6)*.2+mix(ice,vec3(.8,.95,1.),.8)*exp(-d*d*1300.)*2.2+mix(ice,vec3(.45,.8,1.),.5)*(exp(-d*13.)*.42+exp(-abs(q.y)*90.)*exp(-abs(q.x)*4.5)*.1))*a,1.);}`})),'heart');

    // Fewer lines shine a little more, so that the mind keeps its presence.
    const setTier=next=>{
        const share=min(1,(SHARE[next]||SHARE.medium)/(SHARE[tier]||SHARE.medium));
        U.gain.value=sqrt(COUNTS.high.core/(counts.core*share));lines.setDrawRange(0,Math.floor(core.length*share)*seg*6);dots.setDrawRange(0,Math.floor(beads.length*share));
    };
    setTier(tier);
    const world=new THREE.Vector3(),drawing=core.map((_,j)=>j).filter(j=>j%KEEP);
    // The side of the figure that a step of a thread is on. The iris is written in angles already.
    const bearing=(rows,j,i)=>{const o=(j*row+i)*4;return rows[(j*row+seg+1)*4]===1?rows[o]%(PI*2):(Math.atan2(rows[o+1],rows[o])+PI*2)%(PI*2)};
    return {
        setTier,out,
        // How many threads draw a figure, and the rows of one for them.
        drawing:drawing.length,
        wind(strokes,options){
            const rows=ways.image.data.slice(0,room),made=wind(strokes,drawing.length,seg,options);
            drawing.forEach((j,i)=>rows.set(made.subarray(i*row*4,(i+1)*row*4),j*row*4));
            return rows;
        },
        // Send the threads to a figure, or back to the field. Only the one being left and the one being reached are ever needed.
        send(rows){
            const last=U.to_.value,set=rows?last===1?2:1:0;
            U.from_.value=last;U.to_.value=set;U.morph.value=0;
            if(!rows)return;
            const all=ways.image.data,held=all.subarray(last*room,(last+1)*room),into=all.subarray(set*room,(set+1)*room);
            into.set(rows);
            // From one figure to the next a thread goes where its head already points to from the middle, so the lines slide
            // over instead of crossing. They are paired group by group: any part of the threads has to draw the whole figure.
            if(last)for(let from=0;from<drawing.length;from+=GROUP){
                const group=drawing.slice(from,from+GROUP),leave=[...group].sort((a,b)=>bearing(held,a,seg)-bearing(held,b,seg)),come=[...group].sort((a,b)=>bearing(rows,a,0)-bearing(rows,b,0));
                leave.forEach((j,i)=>into.set(rows.subarray(come[i]*row*4,(come[i]+1)*row*4),j*row*4));
            }
            ways.needsUpdate=true;
        },
        // Where a topic floats now, in the units of another group, and how large it is.
        place(i,group){return group.worldToLocal(root.localToWorld(world.copy(U.seat.value[i])))},
        radius:i=>TOPIC*(.25+.75*out[i]),
        update(view){
            regions.forEach(({out:o,seat:[x,y,z]},i)=>{out[i]=smooth(o);U.seat.value[i].set(x/K,-y/K,-z/K)});
            topics.visible=sparks.visible=view.reach>0;
        },
        dispose(){ways.dispose()}
    };
}
