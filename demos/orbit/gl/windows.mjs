// The projects' windows: the project's own screen behind a sheet of glass, with its
// name at the foot. For a list they open one after another and stand round the
// core at even distances, as large as the free part of the screen allows, so
// that none covers another. An answer about one
// project brings out two: its first screen on the left, under the sign the core
// shows for it, and a second one on the right. Until a screen has loaded, its
// window shows a small drawing of what the project does.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,K} from './pulse.mjs';
import {ramp,settle} from '../motion.mjs';

// The texture, and how far the plane reaches past the glass for its glow.
const W=768,H=534,WIDTH=1.06,PAD=.07;
// Drawn over the threads, on dark glass, so that every title stays readable.
const BEFORE=ORDER.scene+.1;

// Line drawings by project, in the order of the list.
const ART={
    graph(c,x,y,w,h){
        const P=[[.08,.5],[.3,.15],[.3,.8],[.55,.42],[.78,.12],[.9,.66],[.6,.88]];
        for(const [a,b] of [[0,1],[0,2],[1,3],[2,3],[3,4],[3,5],[2,6],[6,5]]){c.beginPath();c.moveTo(x+P[a][0]*w,y+P[a][1]*h);c.lineTo(x+P[b][0]*w,y+P[b][1]*h);c.stroke()}
        P.forEach(([a,b],i)=>{c.beginPath();c.arc(x+a*w,y+b*h,i===3?15:9,0,7);c.fill()});
    },
    alert(c,x,y,w,h){
        c.beginPath();
        for(let i=0;i<=60;i++){const k=i/60;c.lineTo(x+k*w,y+(.72-.1*Math.sin(k*17)-.6*Math.exp(-(((k-.66)*16)**2)))*h)}
        c.stroke();c.beginPath();c.arc(x+.66*w,y+.12*h,17,0,7);c.stroke();
    },
    pages(c,x,y,w,h){for(let i=2;i>=0;i--){const a=x+w*.2+i*80,b=y+i*14;c.clearRect(a,b,170,h-30);c.strokeRect(a,b,170,h-30);if(!i)for(let k=0;k<7;k++)c.fillRect(a+18,b+24+k*24,60+(k*37%70),6)}},
    plan(c,x,y,w,h){for(let i=0;i<28;i++){const a=x+(i%7)*w/7,b=y+(i/7|0)*h/4;c.strokeRect(a+4,b+4,w/7-10,h/4-10);if([3,8,9,12,17,23].includes(i))c.fillRect(a+10,b+10,w/7-22,h/4-22)}},
    route(c,x,y,w,h){
        c.beginPath();c.moveTo(x+.06*w,y+.84*h);c.bezierCurveTo(x+.36*w,y+.9*h,x+.3*w,y+.1*h,x+.56*w,y+.3*h);c.bezierCurveTo(x+.76*w,y+.46*h,x+.7*w,y+.86*h,x+.94*w,y+.2*h);c.stroke();
        for(const [a,b] of [[.06,.84],[.56,.3],[.94,.2]]){c.beginPath();c.arc(x+a*w,y+b*h,14,0,7);c.fill()}
    },
    play(c,x,y,w,h){for(let i=0;i<4;i++)c.strokeRect(x+i*w/4+4,y+6,w/4-12,h-12);c.beginPath();c.moveTo(x+w*.34,y+h*.3);c.lineTo(x+w*.34,y+h*.7);c.lineTo(x+w*.43,y+h*.5);c.fill()},
    lock(c,x,y,w,h){const m=x+w/2;c.strokeRect(m-60,y+h*.42,120,h*.5);c.beginPath();c.arc(m,y+h*.42,42,Math.PI,0);c.stroke();c.beginPath();c.arc(m,y+h*.64,11,0,7);c.fill()},
    shelf(c,x,y,w,h){for(let i=0;i<15;i++){const b=h*(.5+(i*37%40)/100);c[i%4===1?'fillRect':'strokeRect'](x+i*w/15+3,y+h-b,w/15-7,b)}c.fillRect(x,y+h,w,4)}
};
// The way round the core is an ellipse walked at an even pace: turns[] gives the angle
// after each share of it. Counted by angle, the windows would crowd at its two ends.
const STEPS=96,turns=new Float32Array(STEPS+1);
let shaped='';
function walk(A,B){
    if(shaped===(shaped=A.toFixed(2)+B.toFixed(2)))return;
    const at=[0],N=720;
    for(let i=1;i<=N;i++){const a=(i-.5)/N*Math.PI*2;at.push(at[i-1]+Math.hypot(A*Math.sin(a),B*Math.cos(a)))}
    for(let i=0,k=0;i<=STEPS;i++){const s=at[N]*i/STEPS;while(k<N-1&&at[k+1]<s)k++;turns[i]=(k+(s-at[k])/(at[k+1]-at[k]))/N*Math.PI*2}
}
// The angle after this share of the way, from the top and to the right.
const after=share=>{const x=(((share+.75)%1)+1)%1*STEPS,i=Math.min(STEPS-1,x|0);return turns[i]+(turns[i+1]-turns[i])*(x-i)};
const PICK=['graph','alert','pages','plan','route','route','play','lock','shelf','pages'];

export function makePanels({projects,tone,U,parent}){
    const plane=new THREE.PlaneGeometry(WIDTH*(1+PAD*2),WIDTH*(H/W+PAD*2)),ink=new THREE.Color(tone);
    function makeWindow(i){
        const canvas=document.createElement('canvas');
        canvas.width=W;canvas.height=H;
        const map=new THREE.CanvasTexture(canvas);
        map.anisotropy=4;map.colorSpace=THREE.SRGBColorSpace;
        const material=new THREE.ShaderMaterial({uniforms:{...U,map:{value:map},show:{value:0},side:{value:new THREE.Vector2(1,0)},hot:{value:0},warm:{value:0},ink:{value:ink},id:{value:i}},transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
            vertexShader:HEAD+'uniform float id;varying vec2 q;void main(){q=position.xy/vec2('+WIDTH+','+(WIDTH*H/W).toFixed(4)+')+.5;vec3 p=position;p.z+=sin(uv.x*3.14159)*.05+.01*sin(t*1.4+id);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
            // The window opens where it stands. The light that came along its link runs round the frame both ways and
            // meets itself on the far side, and the screen comes up behind it. A screen is a little dim until it
            // matters, and white pages never glare.
            fragmentShader:HEAD+`uniform sampler2D map;uniform float show,hot,warm;uniform vec2 side;uniform vec3 ink;varying vec2 q;void main(){vec2 c=(q-.5)*vec2(1.438,1.),e=abs(c)-vec2(.669,.45);
              float d=.05-length(max(e,0.))-min(max(e.x,e.y),0.),w=fwidth(d),in_=smoothstep(-w,w,d);
              float round_=abs(atan(side.x*c.y-side.y*c.x,dot(side,c)))/3.14159-smoothstep(.26,.78,show)*1.04,drawn=smoothstep(.008,-.008,round_),spark=exp(-sq(round_*(round_>0.?60.:9.)))*smoothstep(.24,.32,show)*smoothstep(.86,.72,show);
              float edge=smoothstep(.45,1.,show)*2.3-1.05+dot(side,c),up=smoothstep(-.02,.22,edge),scan=exp(-sq(edge*13.))*smoothstep(.45,.55,show)*step(show,.999);
              vec4 m=texture2D(map,q);float lum=dot(m.rgb,vec3(.3,.6,.1));vec3 screen=mix(mix(ink*lum,m.rgb,.86)*(.8-.3*lum),m.rgb*(1.-.32*lum),hot);
              float line=smoothstep(w*1.5,w*.3,abs(d-w*.8))*.5,glow=exp(-abs(d)*(d<0.?52.:40.))*(d<0.?.16:.07),sweep=exp(-sq((fract(t*.07+q.x*.22+id_)*2.6-1.5+q.y-q.x*.35)*9.))*.055;
              vec3 rim=mix(ink,vec3(1.,.74,.36),warm),white=mix(rim,vec3(1.,.95,.88),.65);vec3 color=mix(vec3(.004,.012,.034),screen,m.a)*in_*up+rim*((line+glow)*(.75+hot*.5+warm*.8)*drawn+sweep*in_*up)+white*(spark*(line*2.6+glow*2.2)+scan*in_*.16);
              gl_FragColor=vec4(color,in_*.97*up);}`.replace('id_',(i*.137%1).toFixed(3))});
        const mesh=new THREE.Mesh(plane,material);
        mesh.userData.i=i;mesh.visible=false;mesh.name='window.'+i;mesh.renderOrder=BEFORE;parent.add(mesh);
        return {i,canvas,map,material,mesh,at:new THREE.Vector3(),tail:new THREE.Vector3(),scale:1,show:0,hot:0,fresh:0,src:null};
    }
    // The screen fills the window, or the drawing that stands in for it, and darkens
    // toward its foot for the name. In a list the windows are small, so their names are larger.
    function paint(item){
        const {title,art,image,large}=item,c=item.canvas.getContext('2d'),color='#'+ink.getHexString(THREE.SRGBColorSpace),size=large?40:74;
        if(!title)return;
        c.clearRect(0,0,W,H);
        if(image){const tall=Math.min(image.naturalHeight,image.naturalWidth*H/W),wide=tall*W/H;c.drawImage(image,(image.naturalWidth-wide)/2,0,wide,tall,0,0,W,H)}
        else{c.strokeStyle=c.fillStyle=color;c.lineWidth=5;c.lineJoin='round';c.globalAlpha=.8;ART[art](c,60,70,W-120,H-size*1.7-110);c.globalAlpha=1}
        const foot=c.createLinearGradient(0,H-size*3.1,0,H);
        foot.addColorStop(0,'rgba(3,8,20,0)');foot.addColorStop(.55,'rgba(3,8,20,.86)');foot.addColorStop(1,'rgba(3,8,20,.97)');
        c.fillStyle=foot;c.fillRect(0,H-size*3.1,W,size*3.1);
        c.fillStyle='#f3f8ff';c.textBaseline='alphabetic';
        c.font=`600 ${size}px "Space Grotesk",sans-serif`;
        c.fillText(title,large?30:40,H-(large?30:42),W-80);
        item.map.needsUpdate=true;
    }
    function load(item,src,title,art){
        if(item.src===src)return;
        const image=new Image();
        Object.assign(item,{src,title,art,image:null});paint(item);
        image.src=src;
        image.decode().then(()=>{if(item.src===src){item.image=image;paint(item)}},()=>{});
    }
    const enlarge=(item,large)=>{if(item.large!==large){item.large=large;paint(item)}};
    const items=projects.map((_,i)=>makeWindow(i)),second=makeWindow(projects.length);
    second.second=true;
    const every=[...items,second],ray=new THREE.Raycaster(),mouse=new THREE.Vector2();
    const go=new THREE.Vector3(),facing=new THREE.Quaternion(),tilt=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0);
    let turn=0,on=false,one=-1,list=[],hover=-1,wait=0;
    const loadAll=()=>items.forEach((item,i)=>load(item,projects[i].screens[0],projects[i].title,PICK[i%PICK.length]));
    return {
        items:every,
        open(value){on=value},
        // Which windows come out, in order, and the one an answer is about.
        cast(which,mine=-1){
            // One that is out already and stays glides to its new place.
            for(const o of every)o.stays=o.show>.5&&(o.second?mine>=0&&mine===one:which.includes(o.i)||o.i===mine);
            list=which;one=mine;
            if(which.length)loadAll();
            if(mine>=0){
                const {screens,caption}=projects[mine],art=PICK[mine%PICK.length];
                load(items[mine],screens[0],projects[mine].title,art);load(second,screens[1],caption,art);
            }
            items.forEach((item,i)=>enlarge(item,i===mine));enlarge(second,true);
        },
        hover(i){hover=i},
        update(view,camera,world){
            const {dt,cam}=view,still=view.paused||view.calm,k=r=>still?1:1-Math.exp(-dt*r),narrow=view.W<=920;
            // What is free round the core, in its own units: up to the answer, the header and the question bar.
            const unit=cam.scale*cam.zoom*K*1.04*Math.max(view.size,1),n=Math.max(list.length,1);
            const across=Math.min(narrow?view.W-cam.cx-8:view.room,cam.cx-(narrow?8:view.left))/unit,down=Math.min(cam.cy-(narrow?100:78),(narrow?view.H*.42:view.H-136)-cam.cy)/unit;
            // A pair stands beside the core, as large as the room next to the answer allows, or next to the figures of the briefing.
            const beside=(view.room/unit-1.74)/2.22,room=Math.min(1,Math.max(.45,view.left>25?Math.min(beside,((cam.cx-view.left)/unit-1.78)/2.45):beside));
            let wide=1.3,A=3,B=1.8;
            for(let i=0;i<3;i++){
                A=Math.max(2.2,Math.min(4.4,across-wide*.54));B=Math.max(1.45,Math.min(2.3,down-wide*.38));
                const round=Math.PI*(3*(A+B)-Math.sqrt((3*A+B)*(A+3*B)));
                wide=Math.max(.92,Math.min(n<5?1.9:1.5,round/n/1.19));
            }
            walk(A,B);
            // The screens load soon after the entrance, before anyone asks.
            if(wait<1.5&&view.reach>=1&&(wait+=dt)>=1.5&&!navigator.connection?.saveData)loadAll();
            turn+=still||hover>=0||one>=0?0:dt*.011;
            world.getWorldQuaternion(facing).invert().multiply(camera.quaternion);
            for(const o of every){
                const place=o.second?-1:list.indexOf(o.i),mine=o.second?one>=0:o.i===one,called=on&&(mine?!(o.second&&narrow):one<0&&place>=0);
                const a=after(Math.max(place,0)/n+turn),front=Math.sin(a);
                // On its way out a window follows its moment in the answer.
                const piece=mine?Number(!!o.second):place,due=called?view.pieces[piece]||0:0;
                o.show=still?Number(due>0):due>o.show?due:called&&(due>0||o.stays)?o.show:Math.max(0,o.show-dt/.6);
                o.fresh=called?view.fresh[piece]||0:0;
                o.mesh.visible=o.show>.02;
                if(!o.mesh.visible){o.at.set(0,0,0);continue}
                const out=settle(ramp(.25,1,o.show)),side=o.second?1:-1,lit=mine||o.i===hover&&!o.second||o.second&&hover===o.i;
                // Up to four stand beside the core, left and right in turn, and leave its picture free.
                if(!mine&&n<5&&!narrow){const s=place%2?1:-1,rows=Math.ceil((n-(place%2))/2);go.set(s*Math.max(2,Math.min(2.45+wide*.5,across-wide*.52)),((rows-1)/2-(place>>1))*wide*.8+.04,.3)}
                else if(!mine)go.set(Math.cos(a)*A,front*-B,front*.45+.2);
                else if(narrow)go.set(0,-2.35,1.2);
                else{const half=WIDTH*1.15*room;go.set(side*Math.max(1.76+1.14*room,Math.min(2.5+half,across-half)),.04,.4)}
                still||o.show<.1?o.at.copy(go):o.at.lerp(go,k(7));
                o.tail.copy(o.at).multiplyScalar(mine?(narrow?.76:.62):.86);
                o.scale+=((mine?(narrow?2.7:2.3*room):wide/WIDTH*(lit?1.12:1))-o.scale)*k(8);
                o.hot+=((lit?1:0)-o.hot)*k(8);
                o.mesh.position.copy(o.at);o.mesh.scale.setScalar(o.scale*(.88+.12*out));o.material.uniforms.side.value.set(-o.at.x,-o.at.y).normalize();
                o.mesh.quaternion.copy(facing).multiply(tilt.setFromAxisAngle(Y,(mine?(narrow?0:-side*.4):-Math.cos(a)*.24)+(1-out)*.5*(go.x<0?1:-1)));
                o.material.uniforms.show.value=o.show;o.material.uniforms.hot.value=o.hot;o.material.uniforms.warm.value=o.fresh;
                o.mesh.renderOrder=BEFORE+.1+(mine?.5:front*.03);
            }
        },
        // The window under a point of the screen, in CSS pixels, or -1.
        pick(x,y,view,camera){
            if(!on)return -1;
            mouse.set(x/view.W*2-1,1-y/view.H*2);ray.setFromCamera(mouse,camera);
            const hit=ray.intersectObjects(every.filter(o=>o.show>.5).map(o=>o.mesh))[0]?.object.userData.i??-1;
            return hit===second.i?one:hit;
        },
        dispose(){for(const o of every)o.map.dispose()}
    };
}
