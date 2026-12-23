// Orbit pictures what it says. A technology, a project or a spoken number is
// drawn once on a small canvas, and the core's particles take its outline and
// its body, given a little depth so that it can turn.
const drawings=new Map();
let loading;
// The icons come from the site's own sprites. A sprite that cannot load only
// costs its pictures: the core then shows the word instead.
export function readPictures(){
    loading??=Promise.all(['/images/tech.svg','/demos/orbit/pictures.svg'].map(async url=>{
        try{
            const res=await fetch(url);
            if(!res.ok)return;
            const sheet=new DOMParser().parseFromString(await res.text(),'image/svg+xml');
            for(const symbol of sheet.querySelectorAll('symbol'))drawings.set(symbol.id,symbol);
        }catch{}
    }));
    return loading;
}
export const hasPicture=name=>drawings.has(name);

function outline(node){
    const n=key=>+node.getAttribute(key)||0,path=new Path2D(node.getAttribute('d')||'');
    switch(node.localName){
        case 'circle':path.arc(n('cx'),n('cy'),n('r'),0,Math.PI*2);break;
        case 'ellipse':path.ellipse(n('cx'),n('cy'),n('rx'),n('ry'),0,0,Math.PI*2);break;
        case 'rect':path.roundRect(n('x'),n('y'),n('width'),n('height'),n('rx'));break;
        case 'line':path.moveTo(n('x1'),n('y1'));path.lineTo(n('x2'),n('y2'));break;
        case 'polyline':case 'polygon':{
            const at=node.getAttribute('points').trim().split(/[\s,]+/).map(Number);
            for(let i=0;i<at.length;i+=2)path[i?'lineTo':'moveTo'](at[i],at[i+1]);
            if(node.localName==='polygon')path.closePath();
        }
    }
    return path;
}
// The inked points of a picture, x and y from -1 to 1 across its longer side,
// split into those on an edge and those inside.
export function stencil(what){
    const icon=drawings.get(what.icon),text=what.text||(icon?'':what.icon||'');
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true});
    let W=224,H=224;
    if(text){
        const font='700 150px "Space Grotesk",Arial,sans-serif';
        c.font=font;W=Math.ceil(c.measureText(text).width)+16;H=180;
        canvas.width=W;canvas.height=H;c.font=font;
        c.textBaseline='middle';c.fillText(text,8,H/2);
    }else{
        canvas.width=W;canvas.height=H;
        c.translate(8,8);c.scale(208/24,208/24);
        c.lineWidth=1.7;c.lineCap=c.lineJoin='round';
        const line=icon.getAttribute('fill')==='none';
        for(const node of icon.children)c[line?'stroke':'fill'](outline(node));
    }
    const ink=c.getImageData(0,0,W,H).data,on=(x,y)=>x>=0&&y>=0&&x<W&&y<H&&ink[(y*W+x)*4+3]>120;
    const edge=[],body=[],half=Math.max(W,H)/2;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(on(x,y)){
        const rim=!on(x-1,y)||!on(x+1,y)||!on(x,y-1)||!on(x,y+1);
        (rim?edge:body).push([(x-W/2)/half,(H/2-y)/half]);
    }
    return {edge,body:body.length?body:edge};
}
