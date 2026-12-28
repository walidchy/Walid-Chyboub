// Orbit pictures what it says. A technology, a project or a spoken number is drawn
// once on a small canvas and read back as its outlines: the lines that the core's
// threads are then wound on (figures.mjs).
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
// The outlines of a picture: closed lines through the places where its ink ends, found
// between the pixels (marching squares), x and y from -1 to 1 across its longer side.
// A drawing made of strokes comes out as the two sides of each, which lie almost on one another.
export function contours(what){
    const icon=drawings.get(what.icon),text=what.text||(icon?'':what.icon||'');
    const canvas=document.createElement('canvas'),c=canvas.getContext('2d',{willReadFrequently:true});
    let W=232,H=232;
    if(text){
        const font='600 150px "Space Grotesk",Arial,sans-serif';
        c.font=font;W=Math.ceil(c.measureText(text).width)+20;H=190;
        canvas.width=W;canvas.height=H;c.font=font;
        c.textBaseline='middle';c.fillText(text,10,H/2);
    }else{
        canvas.width=W;canvas.height=H;
        c.translate(12,12);c.scale(208/24,208/24);
        c.lineWidth=.26;c.lineCap=c.lineJoin='round';
        const line=icon.getAttribute('fill')==='none';
        for(const node of icon.children)c[line?'stroke':'fill'](outline(node));
    }
    const ink=c.getImageData(0,0,W,H).data,on=(x,y)=>ink[(y*W+x)*4+3]-128,half=Math.max(W,H)/2-10;
    // Every cell of four pixels that the edge crosses gives one or two short steps, walked with the ink on the
    // same side. A step runs from one side of the cell to another: 0 top, 1 right, 2 bottom, 3 left.
    const STEPS=[[],[[3,2]],[[2,1]],[[3,1]],[[1,0]],[[3,0],[1,2]],[[2,0]],[[3,0]],[[0,3]],[[0,2]],[[0,1],[2,3]],[[0,1]],[[1,3]],[[1,2]],[[2,3]],[]];
    const side=(x,y,n)=>n===0?y*W+x:n===2?(y+1)*W+x:n===3?W*H+y*W+x:W*H+y*W+x+1,next=new Map();
    for(let y=0;y<H-1;y++)for(let x=0;x<W-1;x++){
        const kind=(on(x,y)>0?8:0)|(on(x+1,y)>0?4:0)|(on(x+1,y+1)>0?2:0)|(on(x,y+1)>0?1:0);
        for(const [a,b] of STEPS[kind])next.set(side(x,y,a),side(x,y,b));
    }
    const at=key=>{
        const down=key>=W*H,n=down?key-W*H:key,x=n%W,y=n/W|0,a=on(x,y),b=down?on(x,y+1):on(x+1,y),k=a/(a-b||1);
        return [((down?x:x+k)-W/2+.5)/half,(H/2-.5-(down?y+k:y))/half];
    };
    const lines=[];
    while(next.size){
        const [first]=next.keys(),points=[];
        for(let key=first;next.has(key);){points.push(at(key));const to=next.get(key);next.delete(key);key=to}
        // Smoothed over its neighbours, so that a slope drawn in pixels is a slope again.
        if(points.length>7)lines.push(points.map((_,i)=>[0,1].map(k=>[-2,-1,0,1,2].reduce((sum,d)=>sum+points[(i+d+points.length)%points.length][k],0)/5)));
    }
    return lines;
}
