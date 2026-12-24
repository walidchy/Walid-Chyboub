// The projects' windows: dark glass with the project's own screen on it. For a
// list they leave the core one after another and circle it. An answer about one
// project brings out two: its first screen on the left, under the sign the core
// shows for it, and a second one on the right. Until a screen has loaded, its
// window shows a small drawing of what the project does.
import {THREE,ORDER} from './stage.mjs';
import {HEAD,K} from './pulse.mjs';
import {path,ramp,settle} from '../motion.mjs';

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
const PICK=['graph','alert','pages','plan','route','route','play','lock','shelf','pages'];

export function makePanels({projects,tone,U,parent}){
    const plane=new THREE.PlaneGeometry(WIDTH*(1+PAD*2),WIDTH*(H/W+PAD*2)),ink=new THREE.Color(tone);
    function makeWindow(i){
        const canvas=document.createElement('canvas');
        canvas.width=W;canvas.height=H;
        const map=new THREE.CanvasTexture(canvas);
        map.anisotropy=4;map.colorSpace=THREE.SRGBColorSpace;
        const material=new THREE.ShaderMaterial({uniforms:{...U,map:{value:map},show:{value:0},hot:{value:0},warm:{value:0},ink:{value:ink},id:{value:i}},transparent:true,depthWrite:false,premultipliedAlpha:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneMinusSrcAlphaFactor,
            vertexShader:HEAD+'uniform float id;varying vec2 q;void main(){q=position.xy/vec2('+WIDTH+','+(WIDTH*H/W).toFixed(4)+')+.5;vec3 p=position;p.z+=sin(uv.x*3.14159)*.05+.01*sin(t*1.4+id);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
            // The window opens from the top behind a line of light. Its screen is
            // a little cool and dim until it matters, and white pages never glare.
            fragmentShader:HEAD+`uniform sampler2D map;uniform float show,hot,warm;uniform vec3 ink;varying vec2 q;void main(){float cut=1.-q.y;if(cut>show*1.1)discard;vec4 m=texture2D(map,q);vec2 e=(.5-abs(q-.5))*vec2(1.438,1.);float d=e.x<0.&&e.y<0.?-length(e):min(e.x,e.y),w=fwidth(d),in_=smoothstep(-w,w,d);
              float lum=dot(m.rgb,vec3(.3,.6,.1));vec3 screen=mix(mix(ink*lum,m.rgb,.7)*(.62-.22*lum),m.rgb*(.9-.36*lum),hot);
              float line=smoothstep(w*1.6,w*.4,abs(d-w)),glow=exp(-abs(d)*(d<0.?44.:26.))*(d<0.?.3:.16),sweep=exp(-sq((fract(t*.16+q.x*.1+id_)*1.8-.4-cut)*13.))*.1,birth=exp(-sq((cut-show*1.06)*58.))*step(show,.995);
              vec3 rim=mix(ink,vec3(1.,.74,.36),warm);vec3 c=mix(vec3(.004,.012,.034),screen*(.95+.05*sin(q.y*520.)),m.a)*in_+rim*((line*.85+glow)*(.72+hot*.3+warm*.3)+sweep*in_)+mix(rim,vec3(1.,.8,.5),.6)*birth*1.5*in_;gl_FragColor=vec4(c*smoothstep(0.,.05,show),in_*.97*smoothstep(0.,.05,show));}`.replace('id_',(i*.137%1).toFixed(3))});
        const mesh=new THREE.Mesh(plane,material);
        mesh.userData.i=i;mesh.visible=false;mesh.name='window.'+i;mesh.renderOrder=BEFORE;parent.add(mesh);
        return {i,canvas,map,material,mesh,at:new THREE.Vector3(),tail:new THREE.Vector3(),scale:1,show:0,hot:0,fresh:0,src:null};
    }
    // Title bar, then the screen, or the drawing that stands in for it. In a
    // list the windows are small, so their titles are larger.
    function paint(item){
        const {title,art,image,large}=item,c=item.canvas.getContext('2d'),color='#'+ink.getHexString(THREE.SRGBColorSpace),BAR=large?54:112;
        if(!title)return;
        c.clearRect(0,0,W,H);
        if(image)c.drawImage(image,0,0,image.naturalWidth,image.naturalWidth*(H-BAR)/W,0,BAR,W,H-BAR);
        else{c.strokeStyle=c.fillStyle=color;c.lineWidth=5;c.lineJoin='round';c.globalAlpha=.8;ART[art](c,60,BAR+70,W-120,H-BAR-140);c.globalAlpha=1}
        c.fillStyle='#071833';c.fillRect(0,0,W,BAR);
        c.fillStyle=color;for(let d=0;d<3;d++){c.globalAlpha=.9-d*.25;c.beginPath();c.arc(W-26-d*24,BAR/2,6,0,7);if(large)c.fill()}
        c.globalAlpha=1;c.fillStyle='#f3f8ff';c.textBaseline='middle';
        c.font=`600 ${large?36:76}px "Space Grotesk",sans-serif`;
        c.fillText(title,large?22:28,BAR/2+(large?2:5));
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
            // A pair stands beside the core, as large as the room next to the answer allows.
            const room=Math.min(1,Math.max(.45,(view.room/(view.cam.scale*view.cam.zoom*K*1.04*Math.max(view.size,1))-1.74)/2.22));
            const {dt}=view,still=view.paused||view.calm,k=r=>still?1:1-Math.exp(-dt*r),narrow=view.W<=920;
            // The screens load soon after the entrance, before anyone asks.
            if(wait<1.5&&view.reach>=1&&(wait+=dt)>=1.5&&!navigator.connection?.saveData)loadAll();
            turn+=still||hover>=0||one>=0?0:dt*.1;
            world.getWorldQuaternion(facing).invert().multiply(camera.quaternion);
            for(const o of every){
                const place=o.second?-1:list.indexOf(o.i),mine=o.second?one>=0:o.i===one,called=on&&(mine?!(o.second&&narrow):one<0&&place>=0);
                const a=Math.max(place,0)/Math.max(list.length,1)*Math.PI*2+turn-Math.PI/2,front=Math.sin(a);
                // On its way out a window follows its moment in the answer.
                const piece=mine?Number(!!o.second):place,due=called?view.pieces[piece]||0:0;
                o.show=still?Number(due>0):due>o.show?due:called&&(due>0||o.stays)?o.show:Math.max(0,o.show-dt/.6);
                o.fresh=called?view.fresh[piece]||0:0;
                o.mesh.visible=o.show>.02;
                if(!o.mesh.visible){o.at.set(0,0,0);continue}
                const out=settle(o.show),flight=1-ramp(0,.9,o.show),side=o.second?1:-1,lit=mine||o.i===hover&&!o.second||o.second&&hover===o.i;
                if(!mine)go.set(Math.cos(a)*3,front*-(narrow?1.95:1.76),front*1.1+.15);
                else if(narrow)go.set(0,-2.35,1.2);
                else go.set(side*(1.76+1.14*room),.04,.4);
                [go.x,go.y]=path(go.x,go.y,o.show,-1);go.z*=out;
                still||flight>.02?o.at.copy(go):o.at.lerp(go,k(7));
                o.tail.copy(o.at).multiplyScalar(mine?(narrow?.76:.62):.86);
                o.scale+=((mine?(narrow?2.7:2.3*room):(lit?1.42:1.24)*(narrow?1.15:1))-o.scale)*k(8);
                o.hot+=((lit?1:0)-o.hot)*k(8);
                o.mesh.position.copy(o.at);o.mesh.scale.setScalar(o.scale*(.2+.8*out));
                o.mesh.quaternion.copy(facing).multiply(tilt.setFromAxisAngle(Y,(mine?(narrow?0:-side*.4):-Math.cos(a)*.4)+flight*1.7*(go.x<0?1:-1)));
                o.material.uniforms.show.value=.045+.955*ramp(.42,1,o.show);o.material.uniforms.hot.value=o.hot;o.material.uniforms.warm.value=o.fresh;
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
