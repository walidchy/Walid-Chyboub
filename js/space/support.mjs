import { hardware } from '../gpu.mjs';
// The 3D galaxy traces its black hole per pixel, so it asks for a hardware GPU
// with WebGL 2. ?mapRenderer=webgl or ?mapRenderer=2d forces either map.
export function deepSky(){
    const forced=new URLSearchParams(location.search).get('mapRenderer');
    if(forced==='2d'||!forced&&navigator.connection?.saveData)return false;
    return hardware({strict:forced!=='webgl',software:forced==='webgl'});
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
