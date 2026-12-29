// The few calls of a 2D context that the station's painter makes (habitat.js), turned into triangles for WebGL 2:
// its four hundred strokes and fills go to the graphics card as one draw.
export function createPen(gl, program, size) {
    const ROOM = 4000, SIDES = 48, RAMP = 256, RAMPS = 8;
    // A corner: its place, its place on a gradient and which one, its colour.
    const STRIDE = 24, bytes = new ArrayBuffer(ROOM*STRIDE), floats = new Float32Array(bytes), inks = new Uint32Array(bytes), order = new Uint16Array(ROOM*3);
    const round = Array.from({length:SIDES+1},(_,i) => [Math.cos(i/SIDES*2*Math.PI),Math.sin(i/SIDES*2*Math.PI)]);
    const buffer = gl.createBuffer(), orderBuffer = gl.createBuffer(), shape = gl.createVertexArray();
    const picture = gl.createTexture(), ramps = gl.createTexture(), sharp = gl.createFramebuffer(), plain = gl.createFramebuffer(), samples = gl.createRenderbuffer();

    gl.bindVertexArray(shape);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,bytes.byteLength,gl.DYNAMIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,orderBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,order.byteLength,gl.DYNAMIC_DRAW);
    [[2,gl.FLOAT,0],[3,gl.FLOAT,8],[4,gl.UNSIGNED_BYTE,20]].forEach(([count,type,offset],i) => {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,count,type,type !== gl.FLOAT,STRIDE,offset);
    });
    gl.bindVertexArray(null);
    for (const [texture,levels,width,height,filter] of [[ramps,1,RAMP,RAMPS,gl.LINEAR],[picture,Math.log2(size)+1,size,size,gl.LINEAR_MIPMAP_LINEAR]]) {
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texStorage2D(gl.TEXTURE_2D,levels,gl.RGBA8,width,height);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
        for (const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    }
    gl.bindRenderbuffer(gl.RENDERBUFFER,samples);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER,4,gl.RGBA8,size,size);
    gl.bindFramebuffer(gl.FRAMEBUFFER,sharp);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,samples);
    gl.bindFramebuffer(gl.FRAMEBUFFER,plain);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,picture,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);

    // '#rrggbb', '#rrggbbaa' or 'rgba(r,g,b,a)' as four bytes.
    function parse(style) {
        const [r,g,b,a = 1] = style[0] === '#'
            ? [1,3,5,7].map(i => parseInt(style.slice(i,i+2) || 'ff',16)/(i === 7 ? 255 : 1))
            : style.match(/[\d.]+/g).map(Number);
        return (r | g<<8 | b<<16 | Math.round(a*255)<<24) >>> 0;
    }
    const known = new Map();
    function ink(style) {
        if (style[0] !== '#') return parse(style);
        let color = known.get(style);
        if (color === undefined) known.set(style,color = parse(style));
        return color;
    }
    // The colours of a gradient, as a row of the texture. The painter has five gradients and only moves them about.
    const rows = new Map();
    function row(stops) {
        const key = stops.join();
        if (!rows.has(key)) {
            const line = new Uint8Array(RAMP*4), colors = stops.map(([at,color]) => [at,new Uint8Array(new Uint32Array([parse(color)]).buffer)]);
            for (let i = 0, k = 1; i < RAMP; i++) {
                const t = (i+.5)/RAMP;
                while (k < colors.length-1 && colors[k][0] < t) k++;
                const [[from,first],[to,second]] = [colors[k-1],colors[k]], share = Math.max(0,Math.min(1,(t-from)/(to-from)));
                for (let c = 0; c < 4; c++) line[i*4+c] = Math.round(first[c]+(second[c]-first[c])*share);
            }
            gl.bindTexture(gl.TEXTURE_2D,ramps);
            gl.texSubImage2D(gl.TEXTURE_2D,0,0,rows.size,RAMP,1,gl.RGBA,gl.UNSIGNED_BYTE,line);
            rows.set(key,rows.size);
        }
        return rows.get(key);
    }

    let corners = 0, count = 0, fill, tint, path = [], circle = null;
    // The place of everything drawn, as in a 2D context: x*a+y*c+e, x*b+y*d+f.
    let a = 1, b = 0, c = 0, d = 1, e = 0, f = 0;
    const saved = [], PLAIN = {ax:0,ay:0,a:0,bx:0,by:0,b:0,kind:-1};
    function use(style) {
        if (typeof style === 'string') { fill = PLAIN; tint = ink(style); return; }
        fill = style; tint = 0;
        // Round gradients are told from straight ones by their row.
        style.kind = row(style.stops)+(style.round ? RAMPS : 0);
    }
    function corner(x,y) {
        const at = corners*6;
        floats[at] = a*x+c*y+e;
        floats[at+1] = b*x+d*y+f;
        floats[at+2] = fill.ax*x+fill.ay*y+fill.a;
        floats[at+3] = fill.bx*x+fill.by*y+fill.b;
        floats[at+4] = fill.kind;
        inks[at+5] = tint;
        return corners++;
    }
    function triangle(i,j,k) { order[count++] = i; order[count++] = j; order[count++] = k; }
    function four(x,y,x2,y2,x3,y3,x4,y4) {
        const first = corner(x,y);
        corner(x2,y2); corner(x3,y3); corner(x4,y4);
        triangle(first,first+1,first+2); triangle(first,first+2,first+3);
    }
    const gradient = place => ({...place, stops:[], addColorStop(at,color) { this.stops.push([at,color]); }});
    const context = {
        fillStyle:'#000000', strokeStyle:'#000000', lineWidth:1,
        resetTransform() { a = d = 1; b = c = e = f = 0; },
        clearRect() { corners = count = 0; },
        save() { saved.push([a,b,c,d,e,f]); },
        restore() { [a,b,c,d,e,f] = saved.pop(); },
        translate(x,y) { e += a*x+c*y; f += b*x+d*y; },
        scale(x,y) { a *= x; b *= x; c *= y; d *= y; },
        rotate(angle) {
            const s = Math.sin(angle), k = Math.cos(angle), a0 = a, b0 = b;
            a = a0*k+c*s; b = b0*k+d*s; c = c*k-a0*s; d = d*k-b0*s;
        },
        beginPath() { path = []; circle = null; },
        moveTo(x,y) { path.push([x,y]); },
        lineTo(x,y) { path.push([x,y]); },
        closePath() {},
        arc(x,y,r) { circle = [x,y,r]; },
        fill() {
            use(this.fillStyle);
            const first = corners;
            path.forEach(([x,y],i) => { corner(x,y); if (i > 1) triangle(first,first+i-1,first+i); });
        },
        fillRect(x,y,w,h) { use(this.fillStyle); four(x,y,x+w,y,x+w,y+h,x,y+h); },
        stroke() {
            use(this.strokeStyle);
            const half = this.lineWidth/2;
            if (!circle) {
                const [[x,y],[u,v]] = path, k = half/(Math.hypot(u-x,v-y) || 1), dx = (v-y)*k, dy = (x-u)*k;
                four(x+dx,y+dy,u+dx,v+dy,u-dx,v-dy,x-dx,y-dy);
                return;
            }
            const [x,y,r] = circle;
            for (let i = 0; i <= SIDES; i++) {
                const [k,s] = round[i], outer = corner(x+k*(r+half),y+s*(r+half));
                corner(x+k*(r-half),y+s*(r-half));
                if (i < SIDES) { triangle(outer,outer+1,outer+2); triangle(outer+1,outer+3,outer+2); }
            }
        },
        createLinearGradient(x,y,u,v) {
            const dx = u-x, dy = v-y, k = 1/(dx*dx+dy*dy);
            return gradient({ax:dx*k,ay:dy*k,a:-(x*dx+y*dy)*k,bx:0,by:0,b:0,kind:0,round:false});
        },
        createRadialGradient(x,y,_r,_x,_y,r) { return gradient({ax:1/r,ay:0,a:-x/r,bx:0,by:1/r,b:-y/r,kind:0,round:true}); }
    };
    return {
        context, picture,
        // Draws what the painter left into `picture`, smoothed.
        finish() {
            gl.useProgram(program);
            gl.bindVertexArray(shape);
            gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
            gl.bufferSubData(gl.ARRAY_BUFFER,0,floats,0,corners*6);
            gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,order,0,count);
            gl.bindTexture(gl.TEXTURE_2D,ramps);
            gl.bindFramebuffer(gl.FRAMEBUFFER,sharp);
            gl.viewport(0,0,size,size);
            gl.clear(gl.COLOR_BUFFER_BIT);
            gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
            gl.bindVertexArray(null);
            gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,plain);
            gl.blitFramebuffer(0,0,size,size,0,0,size,size,gl.COLOR_BUFFER_BIT,gl.NEAREST);
            gl.invalidateFramebuffer(gl.READ_FRAMEBUFFER,[gl.COLOR_ATTACHMENT0]);
            gl.bindFramebuffer(gl.FRAMEBUFFER,null);
            gl.bindTexture(gl.TEXTURE_2D,picture);
            gl.generateMipmap(gl.TEXTURE_2D);
        }
    };
}
