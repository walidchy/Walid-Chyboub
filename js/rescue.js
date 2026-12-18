// Coordinates are fractions of the square navigation chart. Time advances only in flight.
class Rescue {
    static routes = [
        { name:'First contact', start:[.14,.77], pods:[[.19,.26]], dock:[.78,.18], mass:.017, hours:8 },
        { name:'Far side', start:[.13,.29], pods:[[.84,.64]], dock:[.17,.81], mass:.034, hours:8 },
        { name:'Last window', start:[.16,.78], pods:[[.8,.79],[.22,.18]], dock:[.86,.21], mass:.048, hours:9 }
    ];
    constructor(index) {
        this.index=index;
        this.route=Rescue.routes[index];
        this.pods=this.route.pods.slice();
        this.ship=this.route.start;
        this.time=this.burns=0;
        this.aim=this.pods[0];
    }

    // Sample once at a fixed step. The dashed prediction and the actual flight use the same samples.
    plot() {
        const {mass,hours,dock}=this.route;
        let [x,y]=this.ship;
        let vx=this.aim[0]-x, vy=this.aim[1]-y;
        const scale=Math.max(1,Math.hypot(vx,vy)/.66);
        vx/=scale;
        vy/=scale;
        let time=this.time;
        const path=[{x,y,time}];
        for (let i=0;i<120;i++) {
            const dx=.5-x, dy=.5-y;
            const r=Math.hypot(dx,dy);
            const force=mass/(r*r*r);
            vx+=dx*force/120;
            vy+=dy*force/120;
            x+=vx/120;
            y+=vy/120;
            // Game clock: extra station time elapses in the gravity well.
            time+=(1+.052/(r*r))/120;
            const step={x,y,time};
            path.push(step);
            const near=([a,b])=>Math.hypot(x-a,y-b)<.061;
            const pod=this.pods.find(near);
            if (Math.hypot(x-.5,y-.5)<.119) step.event='lost';
            else if (Math.max(Math.abs(x-.5),Math.abs(y-.5))>.485) step.event='adrift';
            else if (time>=hours) step.event='late';
            else if (pod) { step.event='pickup'; step.pod=pod; }
            else if (!this.pods.length && near(dock)) step.event='safe';
            if (step.event) break;
        }
        return path;
    }

    arrive(step) {
        this.burns++;
        this.ship=[step.x,step.y];
        this.time=step.time;
        if (step.pod) this.pods.splice(this.pods.indexOf(step.pod),1);
        this.aim=this.pods[0] || this.route.dock;
    }
}
