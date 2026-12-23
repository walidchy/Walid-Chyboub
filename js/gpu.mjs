// Whether this browser draws WebGL 2 on real graphics hardware. The 3D scenes
// ask before they load; without it their flat versions stay.
export function hardware({strict=false,software=false}={}) {
    try {
        const gl = document.createElement('canvas').getContext('webgl2',{failIfMajorPerformanceCaveat:strict});
        if (!gl) return false;
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return software || !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(name);
    } catch {
        return false;
    }
}
