// What the core draws when Canvas 2D draws the scene: the outlines of a sign or of a word,
// traced in light in front of the globe. The figures of the topics need depth and are left
// to the WebGL scene. The signs are only fetched when the first of them is wanted.
const {min,max,ceil}=Math;
let book=null;
const open=()=>book??=import('./pictures.mjs').then(async pages=>{
    await Promise.all([pages.readPictures(),document.fonts.load('600 150px "Space Grotesk"').catch(()=>{})]);
    return pages;
}).catch(error=>{book=null;throw error});

// ready: a drawing has come that a scene which keeps still has to show.
export function makeSketch(ready){
    let wanted='',drawings=[];
    return {
        imagine(what,swift=false){
            const key=what?.icon||what?.text?JSON.stringify(what):'';
            if(key===wanted)return;
            wanted=key;
            for(const drawing of drawings)drawing.going=true;
            if(key)open().then(({contours})=>{
                if(wanted!==key)return;
                const letters=what.text?.length||0;
                // A word may be wider than the globe; a sign stands inside its rim.
                drawings.push({lines:contours(what),size:letters?min(1.6,.5+letters*.2):.72,word:letters>0,k:0,seen:1,pace:swift?.45:1});
                ready();
            },()=>{});
        },
        draw(c,cam,r,dt,energy,still){
            if(!drawings.length)return;
            c.save();
            c.translate(cam.coreX,cam.coreY);
            c.lineJoin=c.lineCap='round';
            for(const drawing of drawings){
                drawing.k=still?1:min(1,drawing.k+dt/drawing.pace);
                drawing.seen=drawing.going?still?0:max(0,drawing.seen-dt/.3):1;
                const {lines,size,word,k,seen}=drawing,scale=size*r*(1+energy*.04);
                if(!seen)continue;
                // The globe steps back, so that the lines are read at once.
                c.globalCompositeOperation='source-over';c.globalAlpha=min(1,k*3)*seen*.8;
                c.fillStyle='#040a16';c.beginPath();c.arc(0,0,r*.95,0,Math.PI*2);c.fill();
                c.globalCompositeOperation='lighter';
                c.beginPath();
                for(const line of lines){
                    const n=ceil(line.length*k);
                    for(let i=0;i<n;i++)c[i?'lineTo':'moveTo'](line[i][0]*scale,-line[i][1]*scale);
                    if(k===1)c.closePath();
                }
                if(word){c.globalAlpha=max(0,k*2-1)*seen*.34;c.fillStyle='#9cc6ff';c.fill('evenodd')}
                for(const [width,color,alpha] of [[7,'#2f7ff0',.16],[3,'#6db0ff',.34],[1.2,'#eef6ff',.95]]){
                    c.globalAlpha=alpha*seen;c.strokeStyle=color;c.lineWidth=width;c.stroke();
                }
            }
            c.restore();
            drawings=drawings.filter(({seen})=>seen>0);
        }
    };
}
