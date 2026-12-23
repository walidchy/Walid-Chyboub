// GPU timings for development, on with ?glprofile where the browser offers
// EXT_disjoint_timer_query_webgl2. Each named section is timed with a query
// whose result is read back a few frames later, so measuring never stalls
// the pipeline. Results from a disjoint period (power state change, context
// switch) are thrown away rather than reported.
export function makeProfiler(renderer){
    const gl=renderer.getContext();
    const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if(!ext)return null;
    const pending=[],sums=Object.create(null),counts=Object.create(null);
    let open=null;
    return {
        begin(name){
            if(open)return;
            const query=gl.createQuery();
            gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
            open={query,name};
        },
        end(){
            if(!open)return;
            gl.endQuery(ext.TIME_ELAPSED_EXT);
            pending.push(open);
            open=null;
        },
        poll(){
            const disjoint=gl.getParameter(ext.GPU_DISJOINT_EXT);
            for(let i=0;i<pending.length;){
                const {query,name}=pending[i];
                if(!gl.getQueryParameter(query,gl.QUERY_RESULT_AVAILABLE)){i++;continue}
                if(!disjoint){
                    sums[name]=(sums[name]||0)+gl.getQueryParameter(query,gl.QUERY_RESULT)/1e6;
                    counts[name]=(counts[name]||0)+1;
                }
                gl.deleteQuery(query);
                pending.splice(i,1);
            }
        },
        // Mean milliseconds per section since the last reset.
        report(){
            const out={};
            for(const name in sums)out[name]=+(sums[name]/counts[name]).toFixed(3);
            return out;
        },
        reset(){for(const name in sums){delete sums[name];delete counts[name]}}
    };
}
