// The 3D galaxy traces its black hole per pixel, so it asks for a hardware GPU
// with WebGL 2. ?mapRenderer=webgl or ?mapRenderer=2d forces either map.
export function deepSky(){
    const forced=new URLSearchParams(location.search).get('mapRenderer');
    if(forced==='2d'||!forced&&navigator.connection?.saveData)return false;
    try{
        const gl=document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:forced!=='webgl'});
        if(!gl)return false;
        const info=gl.getExtension('WEBGL_debug_renderer_info');
        const name=String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)||'');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return forced==='webgl'||!/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    }catch{return false}
}

let sheet;
// The scene brings its own stylesheet, so the homepage does not load it.
export async function loadGalaxy(){
    sheet??=new Promise((resolve,reject)=>{
        const link=document.createElement('link');
        link.rel='stylesheet';link.href='/css/galaxy.css';
        link.onload=resolve;
        link.onerror=()=>{link.remove();sheet=null;reject(Error('Star Map styles unavailable'))};
        document.head.append(link);
    });
    const [{createGalaxy}]=await Promise.all([import('./galaxy.mjs'),sheet]);
    return createGalaxy;
}
