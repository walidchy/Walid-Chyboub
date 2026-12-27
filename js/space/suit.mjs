// The pressure suit is modelled upright, in metres, looking down -Z.
// Each rigid section is a single draw call. Soft bellows bridge the joints.
import * as THREE from '../vendor/three/three.module.min.js';
import { kit, box, tube } from '../workshop/kit.mjs';

const { sin, cos, PI } = Math;
const shell='#d2d8dc', cloth='#abb6c2', web='#28303c', rubber='#111925', alloy='#67768a', rescue='#ef5417';
const band=(r,h)=>new THREE.CylinderGeometry(r,r,h,24);
const oval=(x,y,z)=>new THREE.SphereGeometry(1,24,16).scale(x,y,z);

// Tailored cross sections [height, width radius, depth radius]. Vary the
// angle and depth of the compression folds around each sleeve and trouser.
function fabric(profile, crease=.003) {
    const p=[], index=[], sides=24;
    for(let i=0;i<profile.length;i++) {
        const [y,x,z=x]=profile[i];
        for(let j=0;j<sides;j++){
            const a=j*2*PI/sides, n=i*sides+j, next=i*sides+(j+1)%sides;
            const ripple=sin(i*2.5+sin(3*a+i*.3)*1.2)+.45*cos(5*a-i);
            p.push((x+crease*ripple)*cos(a),y+crease*1.65*cos(2*a+i*.5),(z+crease*ripple)*sin(a));
            if(i)index.push(n,next,n-sides,next,next-sides,n-sides);
        }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setIndex(index);g.computeVertexNormals();return g;
}

// The hatch has its own cool lamps. Outside it the only light is the fire of the
// disk, as warm on the suit as on the worlds, with a little starlight in the shadows.
export function suitLight(open) {
    return new THREE.ShaderMaterial({
        vertexColors:true, uniforms:{open,core:{value:new THREE.Vector3()},inSpace:{value:0}},
        vertexShader:`varying vec3 n,v,paint;
        void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            v=-p.xyz; n=normalMatrix*normal; paint=color;
            gl_Position=projectionMatrix*p;
        }`,
        fragmentShader:`uniform float open,inSpace; uniform vec3 core; varying vec3 n,v,paint;
        void main(){
            vec3 N=normalize(n), V=normalize(v);
            float f=pow(clamp(1.-dot(N,V),0.,1.),3.);
            vec3 fromCore=mat3(viewMatrix)*core;
            vec3 L=normalize(mix(normalize(vec3(-.48,.67,-.85)),fromCore,.79*inSpace)), K=normalize(fromCore);
            // The disk is wide: its light wraps a little way round, and burns along the outline of what stands before it.
            float key=max(0.,dot(L,N)), sun=max(0.,(dot(K,N)+.25)/1.25), out_=max(inSpace,open*.7), behind=max(0.,-dot(V,K));
            float warm=max(0.,dot(N,normalize(vec3(.9,.45,.35))));
            float bounce=max(0.,dot(N,normalize(vec3(-.5,.48,.7))));
            vec3 light=vec3(.028,.04,.073)+vec3(.17,.24,.34)*bounce
               +vec3(1.,.48,.22)*warm*mix(.94,.075,open)
               +vec3(1.45,2.38,3.46)*key*(.23+.5*open)*(1.-inSpace)
               +vec3(1.95,1.5,1.02)*sun*open*mix(.7,1.,inSpace);
            float edge=f*(.035+.89*mix(key,sun+behind*1.1,out_));
            float spec=pow(max(0.,dot(N,normalize(L+V))),34.);
            vec3 c=paint*light+mix(vec3(.42,.74,1.1),vec3(1.2,.8,.45),out_)*(edge+spec*.48)*(.6+open)*(.3+paint.g);
            float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
            gl_FragColor=vec4(c*(.91+.18*grain),1.);
        }`
    });
}

export function astronaut(mat,lit) {
    const group=(parent,x=0,y=0,z=0)=>{
        const g=new THREE.Group();g.position.set(x,y,z);parent.add(g);return g;
    };
    const root=new THREE.Group(), torso=group(root,0,.055), head=group(torso,0,.573);
    const attach=(g,k,m=mat)=>g.add(k.mesh(m,{cast:false,receive:false}));
    const hips=kit().add(oval(.195,.13,.123),alloy,[0,.015,0])
        .add(band(.213,.078).scale(1,1,.71),rubber,[0,.079,0])
        .add(box(.192,.094,.056,.024),web,[0,.062,.132])
        .add(box(.109,.043,.012,.004),alloy,[0,.063,.164])
        .add(box(.074,.021,.014,.004),rubber,[0,.063,.168]);
    const body=kit().add(fabric([[-.02,.184,.134],[.03,.2,.137],[.08,.178,.125],[.1,.19,.14],
        [.13,.174,.126],[.17,.18,.135],[.22,.194,.144],[.3,.218,.15],[.39,.228,.148],
        [.45,.219,.137],[.488,.16,.115],[.52,.103,.09]]),cloth);
    // Breathing unit, service panel, side harnesses and oxygen hoses.
    body.add(box(.327,.428,.172,.043),rubber,[0,.278,.177])
        .add(box(.293,.376,.105,.034),alloy,[0,.3,.24])
        .add(box(.272,.327,.058,.021),shell,[0,.31,.28])
        .add(box(.222,.117,.017,.006),web,[0,.362,.31])
        .add(box(.242,.034,.015,.005),rescue,[0,.205,.309])
        .add(box(.172,.058,.026,.007),rubber,[0,.103,.261]);
    for(let i=0;i<6;i++)body.add(box(.15,.007,.01,.002),alloy,[0,.313+i*.012,.319]);
    const lights=kit().add(box(.126,.014,.009,.004),'#88dcff',[0,.401,.321]);
    // Rigid chest controller over the pleated, soft pressure bladder.
    body.add(box(.24,.165,.065,.024),shell,[0,.338,-.151])
        .add(box(.176,.091,.021,.008),web,[0,.337,-.188])
        .add(box(.086,.035,.01,.004),alloy,[-.026,.345,-.201])
        .add(box(.105,.017,.008,.003),rescue,[0,.407,-.178]);
    lights.add(box(.032,.013,.008,.003),'#62dbff',[.052,.346,-.203]);
    for(const s of [-1,1]) {
        hips.add(box(.077,.111,.068,.012),web,[s*.137,.053,.108],[0,s*.48,0])
            .add(box(.067,.053,.077,.008),alloy,[s*.137,.082,.108],[0,s*.48,0])
            .add(box(.07,.103,.098,.013),alloy,[s*.193,.065,.016])
            .add(box(.057,.043,.025,.007),shell,[s*.192,.06,.073]);
        body.add(tube([[s*.14,.045,.09],[s*.19,.31,.093],[s*.177,.46,.05],[s*.15,.486,-.046],[s*.12,.32,-.128]],.025),web)
            .add(tube([[s*.111,.106,.236],[s*.199,.079,.22],[s*.224,.083,.114],[s*.213,.134,.059]],.018),rubber)
            .add(box(.045,.283,.08,.018),shell,[s*.166,.29,.19])
            .add(box(.066,.152,.115,.023),web,[s*.169,.247,.246])
            .add(band(.032,.052),alloy,[s*.175,.235,.297],[PI/2,0,0])
            .add(band(.024,.016),rubber,[s*.175,.235,.32],[PI/2,0,0])
            .add(box(.042,.07,.028,.008),web,[s*.096,.246,.312]);
        for(let j=0;j<3;j++)lights.add(oval(.005,.006,.004),j===2?'#ff7134':'#92eeff',[s*.095,.232+j*.014,.328]);
    }
    attach(root,hips);
    const pack=group(torso,0,-.004,0);
    pack.scale.set(1,.965,.853);
    attach(pack,body);attach(pack,lights,lit);
    const helmet=kit().add(band(.149,.064),rubber)
        .add(band(.159,.016),alloy,[0,.007,0])
        .add(band(.157,.008),shell,[0,.022,0])
        .add(oval(.172,.182,.18),shell,[0,.151,-.015])
        .add(box(.146,.069,.036,.016),web,[0,.128,.149])
        .add(box(.135,.024,.021,.009),alloy,[0,.123,.169]);
    for(const s of [-1,1]) {
        helmet.add(band(.07,.045),rubber,[s*.157,.137,-.022],[0,0,PI/2])
            .add(band(.054,.049),alloy,[s*.16,.137,-.022],[0,0,PI/2])
            .add(band(.042,.051),shell,[s*.16,.137,-.022],[0,0,PI/2])
            .add(tube([[s*.131,.228,-.062],[s*.121,.266,.068],[s*.1,.187,.124],[s*.11,.082,.119]],.009),alloy);
    }
    attach(head,helmet);
    // Curved, coated face shield. The disk's reflection follows its world
    // direction as the head turns independently of both body and camera.
    const visor=new THREE.Mesh(oval(.164,.15,.124),new THREE.ShaderMaterial({
        uniforms:{core:mat.uniforms.core},
        vertexShader:`varying vec3 N,E;void main(){
            vec4 p=modelViewMatrix*vec4(position,1.);
            N=normalMatrix*normal;E=-p.xyz;
            gl_Position=projectionMatrix*p;
        }`,
        fragmentShader:`uniform vec3 core; varying vec3 N,E;void main(){
            vec3 n=normalize(N),eye=normalize(E);
            vec3 reflected=reflect(-eye,n)*mat3(viewMatrix);
            float d=length(reflected-core), rim=pow(1.-clamp(dot(eye,n),0.,1.),3.);
            float disk=exp(-abs(d-.29)*27.)+.55*exp(-abs(reflected.y-core.y)*38.-d*2.3);
            vec3 glass=mix(vec3(.024,.012,.011),vec3(.93,.39,.068),smoothstep(-.53,1.,reflected.y));
            glass+=vec3(3.1,2.2,1.25)*disk+vec3(.5,.56,.66)*rim;
            gl_FragColor=vec4(glass,1.);
        }`
    }));
    visor.position.set(0,.15,-.099);head.add(visor);

    const limbs=[-1,1].map(s=>{
        const arm=group(torso,s*.226,.406), elbow=group(arm,0,-.31), wrist=group(elbow,0,-.275);
        const thigh=group(root,s*.108), knee=group(thigh,0,-.435), foot=group(knee,0,-.41);
        const sleeve=kit().add(oval(.105,.108,.114),shell)
            .add(fabric([[-.31,.067],[-.277,.079],[-.258,.074],[-.229,.083],[-.18,.085],[-.143,.082],[-.105,.091],[-.07,.089],[0,.082]],.005),cloth)
            .add(band(.094,.043),web,[0,-.104,0]).add(band(.096,.017),rescue,[0,-.102,0])
            .add(box(.095,.067,.019,.007),web,[0,-.019,.103])
            .add(box(.069,.016,.005,.002),rescue,[0,-.012,.114]);
        attach(arm,sleeve);
        const fore=kit().add(oval(.073,.068,.069),web)
            .add(fabric([[-.068,.076],[-.054,.081],[-.039,.074],[-.024,.082],[-.006,.077],[.012,.085],[.03,.076],[.046,.08],[.06,.073]],.0025),alloy)
            .add(fabric([[-.26,.053],[-.214,.071],[-.176,.068],[-.149,.076],[-.12,.078],[-.082,.085],[-.05,.076],[-.022,.071]],.004),shell)
            .add(band(.064,.055),rubber,[0,-.244,0])
            .add(band(.067,.018),alloy,[0,-.236,0]).add(band(.066,.009),rescue,[0,-.262,0]);
        // The elbow folds across both halves of the joint.
        for(let i=0;i<4;i++)fore.add(band(.082,.009),web,[0,-.045+i*.026,0]);
        fore.add(box(.108,.089,.027,.013),alloy,[0,-.009,.072])
            .add(box(.078,.056,.013,.006),web,[0,-.009,.088]);
        if(s<0)fore.add(box(.098,.095,.037,.009),web,[0,-.14,.074]).add(box(.078,.059,.014,.005),alloy,[0,-.14,.096]);
        attach(elbow,fore);
        const glove=kit().add(oval(.054,.078,.04),rubber,[0,-.043,0]).add(oval(.049,.051,.021),cloth,[0,-.053,.027]);
        for(let i=0;i<4;i++){
            const l=[.075,.09,.082,.062][i],x=s*(.037-i*.024);
            glove.add(tube([[x,-.082,0],[x*1.18,-.093-l*.44,0],[x*1.23,-.082-l,-.022]],.012,6,6),web);
        }
        glove.add(oval(.021,.049,.022),web,[-s*.051,-.061,-.023],[.3,0,-s*.42]);attach(wrist,glove);
        const leg=kit().add(oval(.109,.121,.128),web).add(fabric([[-.434,.08],[-.39,.087],[-.352,.084],[-.337,.094],[-.297,.095],
            [-.23,.101],[-.18,.105],[-.106,.112],[-.04,.113],[0,.113]],.004),cloth)
            .add(band(.109,.048),web,[0,-.187,0]).add(box(.062,.16,.117,.017),alloy,[s*.092,-.22,0])
            .add(box(.048,.126,.099,.015),cloth,[s*.109,-.22,0]);
        attach(thigh,leg);
        const shin=kit().add(oval(.089,.088,.092),rubber)
            .add(fabric([[-.074,.084],[-.061,.092],[-.046,.087],[-.028,.094],[-.014,.087],[.004,.096],[.017,.091],[.034,.098],[.049,.085],[.065,.093]],.0025),alloy)
            .add(fabric([[-.399,.062],[-.354,.076],[-.327,.071],[-.303,.082],[-.251,.078],[-.187,.089],[-.12,.094],[-.086,.082],[-.04,.079]],.0045),cloth)
            .add(box(.138,.166,.068,.028),shell,[0,-.028,-.079])
            .add(band(.087,.071),web,[0,-.346,0]).add(band(.089,.02),rescue,[0,-.342,0]);
        for(let i=0;i<4;i++)shin.add(band(.095,.012),web,[0,-.048+i*.029,0]);
        shin.add(box(.127,.075,.018,.008),web,[0,-.019,.09]);
        attach(knee,shin);
        const boot=kit().add(oval(.083,.105,.097),web).add(box(.17,.14,.293,.05),web,[0,-.042,-.055])
            .add(box(.168,.091,.148,.037),alloy,[0,-.042,-.137]).add(box(.182,.044,.312,.018),rubber,[0,-.109,-.057]);
        for(let j=0;j<8;j++)boot.add(box(.148,.013,.017,.005),j===2?alloy:'#303a44',[0,-.134,.064-j*.035],[0,(j%2?1:-1)*.086,0]);
        attach(foot,boot);
        return {s,arm,elbow,wrist,thigh,knee,foot};
    });

    function pose(t, crouch, dive, spread, bank, pitch, tuck, rollRate, spring) {
        const sway=sin(t*1.32);
        spread*=1-.57*tuck;
        torso.rotation.x=-.065-.49*crouch+.24*dive+.12*pitch;
        torso.rotation.z=-.13*bank;
        head.rotation.set(.09+.27*dive+.13*crouch,(.46-.3*dive)*sin(t*1.23)-.15-bank*.51,-.08*sway);
        for(const {s,arm,elbow,wrist,thigh,knee,foot} of limbs){
            const kick=s*(.12+.13*sway+.055*rollRate+.115*bank)*dive;
            thigh.rotation.set(.08+.7*crouch+.12*dive+kick+.15*tuck-.15*pitch+(.08+s*.27)*spring,0,s*(.065+.24*dive));
            knee.rotation.x=-.16-1.46*crouch-.64*dive-1.48*kick+.4*tuck-(.4+s*.3)*spring;
            foot.rotation.set(.08+.76*crouch-.66*dive+kick*.58,-s*(.08+.22*dive),s*(.064+.23*dive));
            arm.rotation.set(-.22-.69*crouch+.09*dive+.29*pitch+(.82-s*.38)*spring+s*(.18*sway+bank*.48)*spread,
                s*(-.3+.34*spread),s*(.19+.22*crouch+spread*(1.02+.08*sway))+bank*.28);
            elbow.rotation.set(.38+.26*crouch+.14*dive+.31*tuck,0,s*(.06+.23*spread));
            wrist.rotation.set(-.16+.22*spread,0,-s*(.08+.2*spread));
        }
    }
    return {root,pose,pack};
}
