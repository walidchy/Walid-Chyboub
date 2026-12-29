// Orbit's post-processing, kept lean for integrated GPUs. The scene renders
// into one linear half-float target, at a render scale set by the quality
// tier. Bloom is a dual-filter chain that starts at half or quarter
// resolution: a soft threshold, a few downsamples, then upsamples that add
// back into the larger level. One composite pass to the screen adds the
// bloom, tone maps with Khronos PBR Neutral, encodes sRGB and dithers away
// banding in the dark gradients. No full-resolution pass is spent on copies.
import * as THREE from '/js/vendor/three/three.module.min.js';

const TIERS={
    high:{scale:1,start:2,levels:5,strength:.62},
    medium:{scale:.85,start:2,levels:4,strength:.56},
    low:{scale:.7,start:4,levels:3,strength:.5}
};

const vertex=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;

export function makePost(renderer){
    const geometry=new THREE.BufferGeometry();
    // One triangle that covers the screen, without the diagonal seam of a quad.
    geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array([-1,-1,0,3,-1,0,-1,3,0]),3));
    const quad=new THREE.Mesh(geometry);
    quad.frustumCulled=false;
    const scene=new THREE.Scene();
    scene.add(quad);
    const camera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const gl=renderer.getContext();
    const target=(depth)=>new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthBuffer:depth,
        minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,generateMipmaps:false});
    const sceneTarget=target(true);
    const mips=Array.from({length:6},()=>target(false));

    const material=(fragmentShader,uniforms,extra={})=>new THREE.ShaderMaterial({vertexShader:vertex,fragmentShader,uniforms,
        depthTest:false,depthWrite:false,...extra});
    // Soft threshold: values above the knee bloom fully, values inside it partly.
    const prefilter=material(`varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uTexel;uniform float uThreshold,uKnee;
        void main(){
            vec3 c=(texture2D(tMap,vUv+uTexel*vec2(-1.,-1.)).rgb+texture2D(tMap,vUv+uTexel*vec2(1.,-1.)).rgb
                  +texture2D(tMap,vUv+uTexel*vec2(-1.,1.)).rgb+texture2D(tMap,vUv+uTexel*vec2(1.,1.)).rgb)*.25;
            float peak=max(c.r,max(c.g,c.b));
            float soft=clamp(peak-uThreshold+uKnee,0.,2.*uKnee);
            soft=soft*soft/(4.*uKnee+1e-4);
            float k=max(soft,peak-uThreshold)/max(peak,1e-4);
            gl_FragColor=vec4(c*k,1.);
        }`,{tMap:{value:null},uTexel:{value:new THREE.Vector2()},uThreshold:{value:.72},uKnee:{value:.35}});
    const down=material(`varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uTexel;
        void main(){
            vec3 c=texture2D(tMap,vUv).rgb*4.;
            c+=texture2D(tMap,vUv-uTexel).rgb+texture2D(tMap,vUv+uTexel).rgb;
            c+=texture2D(tMap,vUv+vec2(uTexel.x,-uTexel.y)).rgb+texture2D(tMap,vUv-vec2(uTexel.x,-uTexel.y)).rgb;
            gl_FragColor=vec4(c/8.,1.);
        }`,{tMap:{value:null},uTexel:{value:new THREE.Vector2()}});
    // The upsample adds into the larger level, so each level carries the wider glow below it.
    const up=material(`varying vec2 vUv;uniform sampler2D tMap;uniform vec2 uTexel;uniform float uWeight;
        void main(){
            vec2 o=uTexel;
            vec3 c=texture2D(tMap,vUv+vec2(-o.x*2.,0.)).rgb+texture2D(tMap,vUv+vec2(o.x*2.,0.)).rgb
                  +texture2D(tMap,vUv+vec2(0.,-o.y*2.)).rgb+texture2D(tMap,vUv+vec2(0.,o.y*2.)).rgb;
            c+=(texture2D(tMap,vUv+vec2(-o.x,o.y)).rgb+texture2D(tMap,vUv+vec2(o.x,o.y)).rgb
               +texture2D(tMap,vUv+vec2(-o.x,-o.y)).rgb+texture2D(tMap,vUv+vec2(o.x,-o.y)).rgb)*2.;
            gl_FragColor=vec4(c/12.*uWeight,1.);
        }`,{tMap:{value:null},uTexel:{value:new THREE.Vector2()},uWeight:{value:1}},
        {transparent:true,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendEquation:THREE.AddEquation});
    const composite=material(`varying vec2 vUv;uniform sampler2D tScene,tBloom;uniform float uBloom,uExposure;
        // Khronos PBR Neutral: linear below the shoulder, then a soft roll-off that keeps hue.
        vec3 neutral(vec3 color){
            const float start=.76,desaturation=.15;
            float x=min(color.r,min(color.g,color.b));
            float offset=x<.08?x-6.25*x*x:.04;
            color-=offset;
            float peak=max(color.r,max(color.g,color.b));
            if(peak<start)return color;
            const float d=1.-start;
            float next=1.-d*d/(peak+d-start);
            color*=next/peak;
            float g=1.-1./(desaturation*(peak-next)+1.);
            return mix(color,vec3(next),g);
        }
        vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));}
        float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
        void main(){
            vec3 c=texture2D(tScene,vUv).rgb+texture2D(tBloom,vUv).rgb*uBloom;
            c=srgb(clamp(neutral(c*uExposure),0.,1.));
            // Triangular dither of one 8-bit step.
            c+=(hash(gl_FragCoord.xy)+hash(gl_FragCoord.xy+17.3)-1.)/255.;
            gl_FragColor=vec4(c,1.);
        }`,{tScene:{value:sceneTarget.texture},tBloom:{value:null},uBloom:{value:.6},uExposure:{value:1}});

    let settings=TIERS.high,width=1,height=1,levels=0;
    function draw(mat,target){
        quad.material=mat;
        renderer.setRenderTarget(target);
        renderer.render(scene,camera);
    }
    function size(){
        const w=Math.max(1,Math.round(width*settings.scale)),h=Math.max(1,Math.round(height*settings.scale));
        sceneTarget.setSize(w,h);
        let mw=Math.max(1,Math.round(w/settings.start)),mh=Math.max(1,Math.round(h/settings.start));
        levels=0;
        for(let i=0;i<mips.length;i++){
            if(i<settings.levels&&mw>=4&&mh>=4){mips[i].setSize(mw,mh);levels=i+1}
            else mips[i].setSize(1,1);
            mw=Math.max(1,mw>>1);mh=Math.max(1,mh>>1);
        }
    }
    return {
        sceneTarget,
        get scale(){return settings.scale},
        setSize(w,h){width=w;height=h;size()},
        setTier(tier){settings=TIERS[tier]||TIERS.medium;size()},
        // Its passes by the picture they draw into, for stage.mjs to build before the first frame.
        passes(){
            const all=mats=>new THREE.Scene().add(...mats.map(mat=>new THREE.Mesh(geometry,mat)));
            return [[mips[0],all([prefilter,down,up])],[null,all([composite])]];
        },
        // The scene has been drawn into sceneTarget. Its depths are of no more use, so a phone need not store them.
        drawn(){gl.invalidateFramebuffer(gl.FRAMEBUFFER,[gl.DEPTH_ATTACHMENT])},
        // Bloom and composite; the scene must already be in sceneTarget.
        render(exposure=1){
            const auto=renderer.autoClear;
            renderer.autoClear=false;
            if(levels){
                prefilter.uniforms.tMap.value=sceneTarget.texture;
                prefilter.uniforms.uTexel.value.set(.5/sceneTarget.width,.5/sceneTarget.height);
                draw(prefilter,mips[0]);
                for(let i=1;i<levels;i++){
                    down.uniforms.tMap.value=mips[i-1].texture;
                    down.uniforms.uTexel.value.set(.5/mips[i-1].width,.5/mips[i-1].height);
                    draw(down,mips[i]);
                }
                for(let i=levels-1;i>0;i--){
                    up.uniforms.tMap.value=mips[i].texture;
                    up.uniforms.uTexel.value.set(.5/mips[i].width,.5/mips[i].height);
                    up.uniforms.uWeight.value=1;
                    draw(up,mips[i-1]);
                }
            }
            composite.uniforms.tBloom.value=levels?mips[0].texture:sceneTarget.texture;
            composite.uniforms.uBloom.value=levels?settings.strength:0;
            composite.uniforms.uExposure.value=exposure;
            draw(composite,null);
            renderer.autoClear=auto;
        },
        dispose(){
            sceneTarget.dispose();
            for(const m of mips)m.dispose();
            for(const m of [prefilter,down,up,composite])m.dispose();
            geometry.dispose();
        }
    };
}
