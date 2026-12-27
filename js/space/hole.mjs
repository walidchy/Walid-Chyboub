// A black hole traced ray by ray: light bends around it, so the far side of the
// disk rises over the shadow. One unit is the Schwarzschild radius.
import * as THREE from '../vendor/three/three.module.min.js';
import { BLOCK } from './surface.mjs';
export const NOISE = `float h1(float n){return fract(sin(n)*43758.5453);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n3(p);p=p*2.03+1.7;a*=.5;}return s;}`;
// Everything behind the hole is pushed outward on screen, like a real point lens.
export const LENS = `vec4 lens(vec4 v){vec3 c=(viewMatrix*vec4(0.,0.,0.,1.)).xyz;float Dl=length(c);vec3 k=c/Dl;float beyond=dot(v.xyz-c,k);if(beyond<=0.||Dl<7.)return v;float Ds=length(v.xyz);vec3 d=v.xyz/Ds;float cb=clamp(dot(d,k),-1.,1.);if(cb<.5)return v;float b=acos(cb),e=2.*beyond/(Dl*Ds),th=.5*(b+sqrt(b*b+4.*e));vec3 n=d-k*cb;float l=length(n);n=l>1e-5?n/l:vec3(1.,0.,0.);return vec4((k*cos(th)+n*sin(th))*Ds,1.);}`;
const B = 7;
export function makeHole(U, phone) {
  const mat = side => new THREE.ShaderMaterial({ side, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true, uniforms: U,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t,party,hush,dive;varying vec3 w;${NOISE}${BLOCK}
    // The colour of the gas follows its heat: dull red, orange, yellow, white.
    vec3 fire(float k){vec3 warm=mix(mix(mix(vec3(.3,.03,.006),vec3(1.25,.36,.075),smoothstep(0.,.42,k)),vec3(2.5,1.62,.86),smoothstep(.36,.74,k)),vec3(2.9,2.75,2.7),smoothstep(.7,1.,k));
      vec3 blue=mix(vec3(.042,.09,.26),vec3(.32,1.04,2.45),smoothstep(.0,.75,k));
      blue=mix(blue,vec3(2.65,3.55,4.3),smoothstep(.58,.98,k));
      return mix(warm,blue,dive);}
    vec4 disk(vec3 x,vec3 v){float r=length(x.xz),a=atan(x.z,x.x),k=(r-2.35)/3.65;float s=0.,sw=0.;
      // Two copies of the flow fade in turn, so the shear never winds up. It turns with the worlds, faster nearer in.
      for(int i=0;i<2;i++){float q=fract(t*.045+float(i)*.5),b=a-(q*22.)*2.6/pow(r,1.5);float W=1.-abs(q*2.-1.);vec2 e=vec2(cos(b),sin(b));s+=W*(tf(vec3(e*r*1.05,r*3.1+float(i)*9.))*.62+tn(vec3(e*2.6,r*7.5+31.))*.3+tn(vec3(e*3.4,r*23.))*.16);sw+=W;}
      s=smoothstep(.3,.82,s/sw);float edge=smoothstep(0.,.06,k)*smoothstep(1.,.22,k);
      // Gas on its way toward the eye shines brighter and whiter; on its way out it is dimmer and redder, and so is light that climbs from deep in.
      vec3 vel=normalize(vec3(-x.z,0.,x.x))*.62/sqrt(max(r-1.,.6));float shift=sqrt(1.-1./r)/max(.35,1.+dot(vel,normalize(v)))*1.13;
      float heat=clamp(((1.-k)*.74+s*.36-.06)*mix(1.,shift,.62),0.,1.);return vec4(fire(heat)*(.2+s*.8)*pow(shift,2.25)*.62*(1.+.3*exp(-max(k,0.)*14.)),clamp(edge*(.34+s*1.),0.,1.));}
    vec3 sky(vec3 d){vec3 c=vec3(0.);for(int i=0;i<2;i++){vec3 p=d*(60.+float(i)*70.),g=floor(p);float h=h3(g+float(i)*9.);if(h>.965){vec3 f=fract(p)-.5;c+=mix(vec3(.7,.82,1.),vec3(1.,.84,.66),h1(h*91.))*exp(-dot(f,f)*74.)*1.3;}}return c+vec3(.05,.036,.026)*pow(max(0.,1.-abs(d.y)*2.2),3.)*(.5+tf(d*5.));}
    void main(){vec3 o=cameraPosition,d=normalize(w-o);float b=dot(o,d),h=b*b-dot(o,o)+${B * B}.;if(h<0.)discard;vec3 p=o+d*max(0.,-b-sqrt(h)),v=d,c=vec3(0.),halo=vec3(0.),L=cross(p,v);float h2=dot(L,L),T=1.;bool eaten=false;
      for(int i=0;i<${phone ? 70 : 110};i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.02){eaten=true;break;}if(r2>${B * B}.1&&dot(p,v)>0.)break;
        // Short steps where the light bends hard or crosses the disk, long ones where it runs almost straight.
        float s=clamp(r*.11,.035,r>4.2?.3+(r-4.2)*.34:.42);v-=1.5*h2*p/(r2*r2*r)*s;vec3 q=p+v*s;
        if(p.y*q.y<0.){vec3 x=mix(p,q,p.y/(p.y-q.y));float r=length(x.xz);if(r>2.35&&r<6.){vec4 k=disk(x,v);c+=T*k.rgb*k.a;T*=1.-k.a;if(T<.02)break;}}
        halo+=T*mix(vec3(1.,.55,.22),vec3(.25,.64,1.8),dive)*s*(.0016/((r-1.5)*(r-1.5)+.02)+.0024*exp(-abs(p.y)*3.4)*smoothstep(6.5,2.5,r));
        c+=T*vec3(.45,.65,1.)*s*party*exp(-dot(p.xz,p.xz)*(3./(1.+abs(p.y)*.25)))*1.1;p=q;}
      float bend=1.-dot(normalize(v+1e-6),d),mixed=eaten?1.:smoothstep(.02,.16,bend);if(!eaten)c+=halo+T*mixed*sky(normalize(v));float a=1.-T*(1.-mixed);// A thin, resolved line of light at the captured rays' boundary.
      float impact=sqrt(h2),rim=abs(impact-2.598);
      vec3 glint=mix(vec3(1.45,.88,.5),vec3(.68,1.4,2.65),dive);
      c+=glint*(1.05*exp(-rim*60.)+.1*exp(-rim*7.))*(1.-smoothstep(0.,1.,1.-T))*smoothstep(3.,8.,length(o));
      gl_FragColor=vec4(c*hush,a);}` });
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(B, 48, 32), out = new THREE.Mesh(ball, mat(THREE.FrontSide)), inn = new THREE.Mesh(ball, mat(THREE.BackSide));
  out.renderOrder = inn.renderOrder = 4; g.add(out, inn); g.look = d => { out.visible = d > B * 1.03; inn.visible = !out.visible; }; return g;
}
