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
// The old stars of the galaxy: the bulge, its outskirts and the thick disk, each a flattened ball of light that is brightest
// in the middle. Along a ray the light of such a ball is known exactly up to any point, so it can be summed without steps.
// The cloud of the galaxy (stars.mjs) and the hole use the same sum: what the hole bends is what lies behind it. A ray that
// passes close to the hole carries less of it, which leaves the hole and its disk clear, and from inside the bulge it is
// seen fainter, as by an eye that has got used to it.
export const GLOW = `const vec4 WIDE=vec4(9.,6.,12.,24.),FLAT=vec4(.5,.7,.35,.06),GAIN=vec4(.019,.134,.0175,.0231);const mat4x3 TINT=mat4x3(1.,.72,.42,1.,.72,.42,1.,.7,.42,.95,.78,.62);
struct Ray{vec4 l,c,k;};
Ray aim(vec3 o,vec3 d){vec4 f=1./(FLAT*FLAT),l2=dot(d.xz,d.xz)+d.y*d.y*f,c=-(dot(o.xz,d.xz)+o.y*d.y*f)/l2,l=sqrt(l2);return Ray(l,c,GAIN*exp(-max(dot(o.xz,o.xz)+o.y*o.y*f-c*c*l2,0.)/(WIDE*WIDE))*WIDE*.8862/l);}
vec3 seen(Ray r,float t){vec4 x=r.l*(t-r.c)/WIDE;return TINT*(r.k*sign(x)*sqrt(1.-exp(-1.2732*x*x)));}
vec3 old(vec3 o,vec3 d,float a,float b){Ray r=aim(o,d);return seen(r,b)-seen(r,a);}
// c is how far along the ray it comes nearest to the hole, b how near.
float adapt(vec3 eye,float c,float b){return mix(.1,1.,smoothstep(14.,50.,length(eye)))*mix(1.,smoothstep(2.6,8.6,b),smoothstep(0.,4.,c));}
// A ray that passes the hole goes on turned toward it: the light it meets before, and after.
vec3 lensed(vec3 o,vec3 d){float c=-dot(o,d),b=sqrt(max(dot(o,o)-c*c,1e-4)),k=adapt(o,c,b);if(c<=0.||dot(o,o)<=49.)return old(o,d,0.,1e4)*k;float turn=min(2./max(b,.5),.9);vec3 at=o+d*c;return(old(o,d,0.,c)+old(at,normalize(d*cos(turn)-at/b*sin(turn)),0.,1e4))*k;}`;
const B = 7;
export function makeHole(U, phone) {
  const mat = side => new THREE.ShaderMaterial({ side, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: true, uniforms: U,
    vertexShader: 'varying vec3 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
    fragmentShader: `uniform float t,party,hush,birth;varying vec3 w;${NOISE}${BLOCK}${GLOW}
    // The colour of the gas follows its heat: dull red, orange, yellow, white.
    vec3 fire(float k){return mix(mix(mix(vec3(.3,.03,.006),vec3(1.25,.36,.075),smoothstep(0.,.42,k)),vec3(2.5,1.62,.86),smoothstep(.36,.74,k)),vec3(2.9,2.75,2.7),smoothstep(.7,1.,k));}
    // px is how much of the disk one pixel covers. Bands finer than that stay at their mean, so they neither crawl nor break into dots.
    vec4 disk(vec3 x,vec3 v,float px){float r=length(x.xz),a=atan(x.z,x.x),k=(r-2.35)/3.65,s=0.,sw=0.,wide=1.-smoothstep(.1,.4,px),mid=1.-smoothstep(.05,.14,px),fine=1.-smoothstep(.016,.05,px);
      // Two copies of the flow fade in turn, so the shear never winds up. It turns with the worlds, faster nearer in.
      if(wide>0.)for(int i=0;i<2;i++){float q=fract(t*.045+float(i)*.5),b=a-(q*22.)*2.6/pow(r,1.5),W=1.-abs(q*2.-1.),g=.11,h=.5,l=.5;vec2 e=vec2(cos(b),sin(b));vec3 m=vec3(e*r*1.05,r*3.1+float(i)*9.);
        if(mid>0.){g=mix(g,tn(m*4.1+5.3)*.14+tn(m*8.3+9.1)*.08,mid);h=mix(h,tn(vec3(e*2.6,r*7.5+31.)),mid);}if(fine>0.)l=mix(l,tn(vec3(e*3.4,r*23.)),fine);
        s+=W*((tn(m)*.52+tn(m*2.03+1.7)*.26+g)*.62+h*.3+l*.16);sw+=W;}
      s=smoothstep(.3,.82,wide>0.?mix(.54,s/sw,wide):.54);float edge=smoothstep(0.,.06,k)*smoothstep(1.,.22,k);
      // Gas on its way toward the eye shines brighter and whiter; on its way out it is dimmer and redder, and so is light that climbs from deep in.
      vec3 vel=normalize(vec3(-x.z,0.,x.x))*.62/sqrt(max(r-1.,.6));float shift=sqrt(1.-1./r)/max(.35,1.+dot(vel,normalize(v)))*1.13;
      float heat=clamp(((1.-k)*.74+s*.36-.06)*mix(1.,shift,.62),0.,1.);return vec4(fire(heat)*(.2+s*.8)*pow(shift,2.25)*.62*(1.+.3*exp(-max(k,0.)*14.)),clamp(edge*(.34+s*1.),0.,1.));}
    // What lies behind, for a ray that was turned: stars. The light of the galaxy is added where it is used.
    vec3 sky(vec3 d){vec3 c=vec3(0.);for(int i=0;i<2;i++){vec3 p=d*(60.+float(i)*70.),g=floor(p);float h=h3(g+float(i)*9.);if(h>.965){vec3 f=fract(p)-.5;c+=mix(vec3(.7,.82,1.),vec3(1.,.84,.66),h1(h*91.))*exp(-dot(f,f)*74.)*1.3;}}return c;}
    void main(){vec3 o=cameraPosition,d=normalize(w-o);float b=dot(o,d),h=b*b-dot(o,o)+${B * B}.;vec3 p=o+d*max(0.,-b-sqrt(max(h,0.))),v=d,c=vec3(0.),L=cross(p,v);float h2=dot(L,L),r2=dot(p,p),r=sqrt(r2),r0=r,T=1.,halo=0.;
      // How a ray is aimed settles whether the hole takes it: closer than 2.598 to the middle, seen from far off, it goes in. Known this way
      // the edge of the shadow is as clean as the screen can show it, however rough the steps below.
      float aim=sqrt(h2/max(1.-h2/(r2*r),.02))-2.598,px=max(fwidth(aim),1e-4);if(h<0.)discard;
      bool inward=dot(p,v)<0.,eaten=false;int n=0;vec3 g=p*(-1.5*h2/(r2*r2*r));
      for(int i=0;i<${phone ? 60 : 90};i++){if(r<1.02){eaten=true;break;}if(r2>${B * B}.1&&dot(p,v)>0.)break;
        // Short steps where the light bends hard, long ones where it runs almost straight. Half of each turn comes before the step and
        // half after it, which follows the true path three times closer than turning once.
        float s=r>4.2?.4+(r-4.2)*.4:clamp(r*.16,.04,.55);v+=g*(s*.5);vec3 q=p+v*s;
        if(p.y*q.y<0.){vec3 x=mix(p,q,p.y/(p.y-q.y));float l=length(x.xz);if(l>2.35&&l<6.){vec4 k=disk(x,v,n<1?px*1.2:n<2?px*8.:1.);c+=T*k.rgb*k.a;T*=1.-k.a;}n++;if(T<.02)break;}
        halo+=T*s*.0024*exp(-abs(p.y)*3.4)*smoothstep(6.5,2.5,r);
        c+=T*vec3(.45,.65,1.)*s*party*exp(-dot(p.xz,p.xz)*(3./(1.+abs(p.y)*.25)))*1.1;
        p=q;r2=dot(p,p);r=sqrt(r2);g=p*(-1.5*h2/(r2*r2*r));v+=g*(s*.5);}
      float bend=1.-dot(normalize(v+1e-6),d),free=r0<1.6?eaten?0.:1.:inward?smoothstep(-px,px,aim):1.,mixed=max(eaten?1.:smoothstep(.02,.16,bend),1.-free);
      c+=vec3(1.,.55,.22)*halo*free;
      // Where the hole turns the light, it shows what lies that way: the sky, and the old stars of the galaxy.
      if(!eaten)c+=T*mixed*free*(sky(normalize(v))+lensed(o,d)*smoothstep(0.,1.,birth*1.6));float a=1.-T*(1.-mixed);
      // A thin line of light where the rays just miss, never thinner than a pixel, so that it stays a line.
      if(inward){float rim=abs(aim),fat=max(1./60.,px*1.1);c+=vec3(1.45,.88,.5)*(1.05*exp(-rim/fat)/(60.*fat)+.13*exp(-rim*7.))*T*T*(3.-2.*T)*smoothstep(1.6,2.6,r0);}
      gl_FragColor=vec4(c*hush,a);}` });
  const g = new THREE.Group(), ball = new THREE.SphereGeometry(B, 48, 32), out = new THREE.Mesh(ball, mat(THREE.FrontSide)), inn = new THREE.Mesh(ball, mat(THREE.BackSide));
  out.renderOrder = inn.renderOrder = 4; g.add(out, inn); g.look = d => { out.visible = d > B * 1.03; inn.visible = !out.visible; }; return g;
}
