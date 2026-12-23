// The nucleus, in layers. Its far hemisphere is drawn first as an opaque dark
// interior that writes depth, so fibres and regions behind the core are hidden
// while anything inside it stays visible. The membrane in front is translucent:
// it darkens what lies behind it and adds a Fresnel limb whose colour depends
// on the viewing angle, Orbit's state and the voice.
import {THREE,ORDER} from './stage.mjs';
import {linear} from './glsl.mjs';

// Nucleus radius in world units, as in core.mjs.
export const R=.78;

export function makeNucleus(stage,{shared}){
    const {world}=stage;
    const group=new THREE.Group();
    world.add(group);
    const u={...shared,
        uGrow:{value:0},uGlow:{value:1},uEnergy:{value:0},uLow:{value:0},uScale:{value:1},
        uTint:{value:new THREE.Color('#00e5ff')}};

    // The interior: the inside of the far hemisphere, slightly brighter toward
    // the limb, like looking into deep water.
    const interior=new THREE.Mesh(new THREE.SphereGeometry(R,96,64),new THREE.ShaderMaterial({
        side:THREE.BackSide,uniforms:u,
        vertexShader:`uniform float uScale;varying vec3 vN,vV;
        void main(){
            vec4 w=modelMatrix*vec4(position*uScale,1.);
            vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);
            gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec3 vN,vV;uniform float uGrow;${linear}
        void main(){
            float edge=1.-abs(dot(vN,vV));
            vec3 c=mix(lin(vec3(.008,.024,.09)),lin(vec3(.02,.09,.29)),pow(edge,2.2));
            gl_FragColor=vec4(c*uGrow,1.);
        }`
    }));
    interior.renderOrder=ORDER.occluder;
    group.add(interior);

    // The membrane: premultiplied output, so one draw both darkens what is
    // behind it (alpha) and adds the limb's light (colour).
    const membrane=new THREE.Mesh(new THREE.SphereGeometry(R,128,96),new THREE.ShaderMaterial({
        transparent:true,premultipliedAlpha:true,depthWrite:false,uniforms:u,
        vertexShader:`uniform float uScale;varying vec3 vN,vV,vVN;
        void main(){
            vec4 w=modelMatrix*vec4(position*uScale,1.);
            vN=normalize(mat3(modelMatrix)*normal);vV=normalize(cameraPosition-w.xyz);
            vVN=normalize(normalMatrix*normal);
            gl_Position=projectionMatrix*viewMatrix*w;
        }`,
        fragmentShader:`varying vec3 vN,vV,vVN;uniform float uGrow,uGlow,uEnergy,uLow;uniform vec3 uTint;${linear}
        void main(){
            float facing=max(dot(vN,vV),0.),f=1.-facing;
            // A light from the upper left of the view, as on the original globe.
            float side=dot(normalize(vVN.xy+1e-4),normalize(vec2(-.78,.5)))*.5+.5;
            vec3 navy=lin(vec3(.02,.06,.21)),blue=lin(vec3(.1,.55,1.)),ice=lin(vec3(.85,.99,1.)),violet=lin(vec3(.57,.36,1.));
            vec3 cyan=uTint;
            float limb=pow(f,2.6),edge=pow(f,7.);
            vec3 c=navy*.6*(1.-f)
                +blue*limb*(.18+1.15*side*side)
                +cyan*pow(f,4.)*(.22+2.*side*side)
                +ice*edge*(.25+2.4*side*side)
                +violet*pow(f,3.)*(1.-side)*.42;
            c*=uGlow*(1.+uEnergy*.8+uLow*.5);
            // The centre stays darker than the limb, preserving depth.
            float a=mix(.42,.0,pow(f,1.5));
            gl_FragColor=vec4(c*uGrow,a*uGrow);
        }`
    }));
    membrane.renderOrder=ORDER.membrane;
    group.add(membrane);

    return {
        group,uniforms:u,
        update(view){
            const {fx}=view;
            u.uGrow.value=view.grow;
            u.uEnergy.value=fx.signal?fx.energy:0;
            u.uLow.value=fx.signal?fx.bands[0]:0;
            group.scale.setScalar(.55+.45*view.grow);
        }
    };
}
