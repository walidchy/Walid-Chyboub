// What the core becomes. Its threads leave the field and are wound on the lines of a figure, many
// fine fibres to a line, so everything it shows is drawn by the same light. The topics are built,
// not illustrated: a hypercube that turns through itself for Projects, screens in depth for the
// platform and a circle of members for the association of Experience, the rings of an armillary
// sphere for Education and a wave that spreads for Contact. Technologies and projects are the
// outlines of their own signs.
//
// A stroke is {points, closed, weight, move}. weight is how many threads it deserves for its
// length, and move tells the shader how the stroke goes on moving (act() below).
import {contours} from '../pictures.mjs';
const {PI,sin,cos,exp,hypot,min,max}=Math,TAU=PI*2,STILL=[0,0,0,0];

const stroke=(points,closed=true,weight=1,move=STILL)=>({points,closed,weight,move});
const circle=(place,n=96,weight=1,move=STILL)=>stroke(Array.from({length:n},(_,i)=>place(i/n*TAU)),true,weight,move);
// A rectangle with round corners, on a plane that place() stands in space.
function frame(w,h,r,place,weight=1,move=STILL){
    const points=[];
    for(const [x,y,from] of [[w-r,h-r,0],[r-w,h-r,1],[r-w,r-h,2],[w-r,r-h,3]])for(let i=0;i<=6;i++){const a=(from+i/6)*PI/2;points.push(place(x+r*cos(a),y+r*sin(a)))}
    return stroke(points,true,weight,move);
}

/* Projects: a hypercube. One line runs along all of its 32 edges and comes back to where it began. */
function hypercube(){
    const left=Array.from({length:16},()=>new Set([0,1,2,3])),path=[0],way=[];
    while(path.length){
        const at=path.at(-1),[axis]=left[at];
        if(axis===undefined){way.push(path.pop());continue}
        const to=at^1<<axis;left[at].delete(axis);left[to].delete(axis);path.push(to);
    }
    return [stroke(way.slice(1).map(v=>[0,1,2,3].map(axis=>v>>axis&1?1:-1)),true,1,[2,0,0,0])];
}
/* Experience, Canzi Tech: one platform and the shops that run on it, screens one behind another. */
function screens(){
    const out=[];
    [[-.34,.3,-.62,.55],[.02,0,0,.8],[.36,-.3,.62,1.1]].forEach(([dx,dy,z,weight],n)=>{
        const move=[6,n*2.1,[.12,.4,1][n],0],at=(x,y,d=0)=>[x+dx,y+dy,z+d],line=(points,w=weight*.8)=>out.push(stroke(points.map(([x,y])=>at(x,y,.01)),false,w,move));
        out.push(frame(1.02,.64,.07,at,weight*1.5,move));
        line([[-1.02,.44],[1.02,.44]]);
        for(const x of [-.9,-.81,-.72])out.push(circle(a=>at(x+.024*cos(a),.54+.024*sin(a)),14,weight*.8,move));
        if(n<2){for(let i=0;i<6;i++){const x=-.68+(i%3)*.5,y=.2-(i/3|0)*.46;out.push(frame(.2,.17,.03,(u,v)=>at(x+u,y+v,.02),weight*.8,move))}line([[.68,.3],[.68,-.5]])}
        else{
            // The one in front shows how its shops are doing.
            line([[-.86,-.34],[-.62,-.12],[-.4,-.22],[-.14,.1],[.12,-.02],[.36,.24]],weight*1.3);line([[-.86,-.48],[.36,-.48]]);
            [.3,.52,.4,.66].forEach((tall,i)=>out.push(frame(.045,tall/2,.02,(u,v)=>at(.56+i*.12+u,-.48+tall/2+v,.02),weight*.7,move)));
        }
    });
    return out;
}
/* Experience, OGEC: an association. Its members stand in a circle, each tied to the middle and to the next. */
function members(){
    const out=[],flat=(x,z,y=0)=>[x,y-.18,z];
    out.push(circle(a=>flat(1.32*cos(a),1.32*sin(a)),120,.8),circle(a=>flat(.42*cos(a),.42*sin(a)),48,1.3),circle(a=>flat(.3*cos(a),.3*sin(a),.02),40,.9));
    for(let i=0;i<8;i++){
        const a=(i+.5)/8*TAU,x=1.32*cos(a),z=1.32*sin(a),lead=i%3===1,tall=lead?.42:.24;
        for(const r of lead?[.17,.115]:[.13])out.push(circle(b=>flat(x+r*cos(b),z+r*sin(b),tall),30,1.2,[7,i/8,.55,0]));
        out.push(stroke([flat(x,z),flat(x,z,tall)],false,.9));
        out.push(stroke(Array.from({length:22},(_,k)=>{const u=k/21,r=.42+(1.32-.13-.42)*u;return [...flat(r*cos(a),r*sin(a),sin(u*PI)*.34+tall*u),u]}),false,1.05,[7,i/8,1,0]));
    }
    return out;
}
/* Education: an armillary sphere. Graduated rings that turn inside one another around a small globe. */
function armillary(){
    const out=[],ring=(r,weight,move)=>out.push(circle(a=>[r*cos(a),r*sin(a),0],120,weight,move));
    // The band is marked in degrees: a tick for each step, a long one for every third.
    const band=[3,.1,.9,1.42];
    for(let i=0;i<48;i++){const a=i/48*TAU,r=i%3?1.52:1.47;out.push(stroke([[r*cos(a),r*sin(a),0],[1.57*cos(a),1.57*sin(a),0]],false,.4,band))}
    ring(1.6,1.2,band);ring(1.44,.6,band);
    ring(1.33,1.2,[3,-.31,.35,.12]);ring(1.27,.6,[3,-.31,.35,.12]);
    ring(1.08,1.2,[3,.47,-.8,.75]);ring(1.02,.6,[3,.47,-.8,.75]);
    ring(.8,1.2,[3,-.72,1.25,-.5]);
    for(const tilt of [0,1.05,2.1])ring(.3,.9,[3,.9,tilt,0]);
    out.push(stroke([[0,-1.78,0],[0,-.3,0]],false,1.1,[8,0,0,0]),stroke([[0,.3,0],[0,1.78,0]],false,1.1,[8,0,0,0]));
    return out;
}
/* Contact: a word dropped in still water. */
const signal=()=>Array.from({length:12},(_,i)=>{const r=.16+i*.125;return circle(a=>[r*cos(a),0,r*sin(a)],72+i*4,1.25-i*.045,[4,r,0,0])});

/* The mark of a technology or a project, or a number: its outline cut in sheets of glass, one behind another. */
export function picture(what){
    const word=!!what.text,size=word?min(1.5,.62+what.text.length*.2):1.36,depth=word?.12:.27,out=[];
    for(const points of contours(what))for(const [z,weight] of [[1,1.7],[.35,.6],[-.3,.5],[-1,.45]])out.push(stroke(points.map(([x,y])=>[x*size,y*size,z*depth]),true,weight,[5,z,word?2.4:1.8,0]));
    return out;
}
/* Listening: the threads stand round an opening, as the fibres of an iris do, seven in ten of them each on its own. */
function iris(n){
    const fibres=n*.7|0;
    const out=[[0,14],[1,12]].map(([u,weight])=>stroke(Array.from({length:97},(_,i)=>[i/96*TAU,u,.5]),false,weight,[1,.5,1,0]));
    for(let i=0;i<fibres;i++){const a=i/fibres*TAU,own=(i*.618)%1;out.push(stroke(Array.from({length:12},(_,k)=>[a,k/11,own]),false,1,[1,own,0,0]))}
    return out;
}

// In the order of the topics. Skills opens on its first technology, and Experience holds one figure for each internship.
export const BUILDERS=[hypercube,()=>picture({icon:'react'}),screens,armillary,signal],SECOND=members,LISTEN=iris;

// A figure that holds still, for a topic that floats outside: each stroke where act() would have it, and the wave
// tilted toward the visitor.
const turned=(x,y,a)=>[cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y];
export const still=strokes=>strokes.map(({points,closed,weight,move:[kind,a,b,c]})=>({closed,weight,move:STILL,points:points.map(([x,y,z,w])=>{
    if(kind===2){[x,w]=turned(x,w,.5);[z,w]=turned(z,w,.35);const near=1.95/(3.1-w);return [x*near,y*near,z*near]}
    if(kind===3){[y,z]=turned(y,z,b);[z,x]=turned(z,x,c+a);return [x,y,z]}
    if(kind===4)return [x*1.12,.27*sin(a*7.4)*exp(-a*.9)+z*-.5,z*.9];
    return [x,y,z];
})}));

// Wind n threads of seg steps on the strokes. Each stroke has its share by length and weight, and the threads
// on it begin at even distances, about as many side by side everywhere: any part of them still draws the
// whole figure. Gives a row of steps for each thread, x y z and a fourth number, and its movement at the end.
// With too few threads for all of the strokes, the largest ones have to say it: most is how many are kept.
export function wind(strokes,n,seg,{fibres=7,seed=99,most=max(1,n/3|0)}={}){
    const rand=()=>((seed=seed*16807%2147483647)/2147483647),width=seg+2,out=new Float32Array(n*width*4);
    const lines=strokes.map(({points,closed,weight,move})=>{
        const way=closed?[...points,points[0]]:points,at=[0];
        for(let i=1;i<way.length;i++)at.push(at[i-1]+hypot(...way[i].map((v,k)=>v-way[i-1][k])));
        return {way,at,closed,weight,move,length:at.at(-1)};
    });
    if(lines.length>most){const least=lines.map(line=>line.length*line.weight).sort((a,b)=>b-a)[most-1];for(let i=lines.length-1;i>=0&&lines.length>most;i--)if(lines[i].length*lines[i].weight<=least)lines.splice(i,1)}
    const total=lines.reduce((sum,{length,weight})=>sum+length*weight,0),cover=fibres*total/n;
    // Whole threads for every stroke: at least one, and what is left goes where the most is missing.
    const share=lines.map(({length,weight})=>length*weight/total*n),count=share.map(k=>max(1,Math.floor(k)));
    let spare=n-count.reduce((a,b)=>a+b,0);
    const order=share.map((k,i)=>[k-count[i],i]).sort((a,b)=>b[0]-a[0]);
    for(let i=0;spare>0;i=(i+1)%order.length,spare--)count[order[i][1]]++;
    while(spare<0){const i=count.indexOf(max(...count));count[i]--;spare++}
    const rows=Array.from({length:n},(_,i)=>i);
    for(let i=n-1;i>0;i--){const j=rand()*(i+1)|0;[rows[i],rows[j]]=[rows[j],rows[i]]}
    let next=0;
    lines.forEach((line,l)=>{
        const {way,at,closed,length,weight,move}=line,piece=min(length,max(length*.12,cover/weight));
        for(let k=0;k<count[l]&&next<n;k++){
            const row=rows[next++]*width*4,start=closed?((k+rand()*.6)/count[l])*length:count[l]>1?k/(count[l]-1)*(length-piece):0;
            for(let i=0,s=0;i<=seg;i++){
                let d=start+piece*i/seg;if(closed)d%=length;
                if(!i||d<at[s]){s=0;while(s<way.length-2&&at[s+1]<d)s++}else while(s<way.length-2&&at[s+1]<d)s++;
                const u=(d-at[s])/((at[s+1]-at[s])||1),a=way[s],b=way[s+1];
                for(let c=0;c<4;c++)out[row+i*4+c]=c<a.length?a[c]+(b[c]-a[c])*u:1;
            }
            out.set(move,row+(seg+1)*4);
        }
    });
    return out;
}

// How a stroke goes on moving, by the first number of its movement, and how bright it is there: xyz and light.
// q is a step of its line and m its movement.
export const ACT=`uniform float level;
vec3 about(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 tip(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec4 act(vec4 q,vec4 m){int k=int(m.x+.5);vec3 p=q.xyz;float d=length(p);
// The iris: angle, place between the opening and the rim, and a number of its own. The opening follows what is heard.
// A fibre stands alone, so it is brighter than the two rings, where many threads lie together.
if(k==1){float r=mix(.36+.5*level,1.5,q.y)*(1.+.02*sin(t*1.3+q.z*40.)),a=q.x+(.42*sin(q.y*2.6)+.05*sin(t*.7+q.z*9.))*(q.z-.15)+t*.05,in_=1.-q.y;
  return vec4(r*cos(a),r*sin(a),.62*in_*in_-.3+(1.-m.z)*.1*sin(q.y*9.-t*4.+q.z*20.)*(.25+level),mix(1.3+in_*(1.1+level*1.4),.6+in_*(.9+level),m.z));}
// The hypercube turns in the planes of its fourth direction, so it passes through itself without an end. What is nearer in that direction is brighter.
if(k==2){vec4 h=q;h.xw=turn(h.xw,t*.46);h.yz=turn(h.yz,t*.31);h.zw=turn(h.zw,t*.17);return vec4(h.xyz*(1.95/(3.1-h.w)),.8+.42*h.w);}
// A ring that turns about its own diameter, leaning.
if(k==3)return vec4(about(tip(about(p,t*m.y),m.z),m.w+t*m.y*.35),1.);
// Circles on water: a wave runs outward for ever, and what is said travels over it.
if(k==4){float r=m.y,w=r*7.4-t*3.6,e=exp(-r*.9);p.y=.27*sin(w)*e+.12*heard(r)*sin(r*16.-t*9.);p.xz*=1.12;float up=max(0.,sin(w));return vec4(p,.4+1.3*up*up+heard(r)*1.4);}
// A sign in sheets of glass, the front one brightest; words need more light to be read. The voice parts the sheets, and now and then a light reads across.
if(k==5){float near_=.5+.5*m.y,s=fract(t*.13)*6.-3.-p.x-p.y*.4;p.z*=1.+.3*sin(t*.9)+heard(d)*1.1;return vec4(p*(1.+band.x*.04),(.17+near_*near_*near_*1.15+exp(-s*s*9.)*.7*(.3+near_))*m.z);}
// Screens float, each at its own pace, and those behind are dim.
if(k==6){p.y+=.045*sin(t*.8+m.y);p.x+=.03*cos(t*.55+m.y*1.7);p.z*=1.+.07*sin(t*.5);return vec4(p*1.08,.42+m.z);}
// Members and their ties: what is shared leaves the middle and reaches each of them in turn.
if(k==7){p.y+=.05*sin(t*1.1+m.y*6.2832)*q.w;float e=fract(t*.32+m.y*2.6)*1.7-q.w;return vec4(p*1.1,.85+(e>0.?exp(-e*6.):exp(-e*e*900.))*2.8*m.z);}
return vec4(p,1.);}`;
