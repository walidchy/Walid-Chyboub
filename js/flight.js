// The route uses world-space lanes, independent of screen size and frame rate.
class SignalRun {
    static spacing = 3.25;
    static lanes = [0, -1, 1, 2, -1, -2, 0, 2, -1];

    constructor(projects) {
        this.gates = projects.map((entry,i) => ({
            entry,
            label:entry.querySelector('strong').textContent,
            at:SignalRun.spacing*(i+1),
            lane:.43*SignalRun.lanes[i%SignalRun.lanes.length]
        }));
        this.time = this.position = this.target = this.bank = this.next = this.hits = 0;
    }

    aim(value) {
        this.target = Math.min(1,Math.max(-1,value));
    }

    step(direction) {
        this.aim(.43*Math.max(-2,Math.min(2,Math.round(this.target/.43)+direction)));
    }

    tick(dt) {
        this.time += dt;
        const delta = this.target-this.position;
        this.position += delta*(1-Math.exp(-dt*6.2));
        const roll = Math.min(1,Math.max(-1,delta*2.4));
        this.bank += (roll-this.bank)*(1-Math.exp(-dt*9));
        const gate = this.gates[this.next];
        if (!gate || this.time<gate.at) return;
        gate.hit = Math.abs(this.position-gate.lane)<=.245;
        if (gate.hit) this.hits++;
        this.next++;
        return gate;
    }

    get done() {
        return this.time >= this.gates.at(-1).at+.92;
    }

    draw(ctx,calm) {
        const t = calm ? 0 : this.time;
        flightArt.landscape(ctx,this.time*1.84,this.position,calm);
        for (let i=Math.min(this.gates.length-1,this.next+1);i>=Math.max(0,this.next-1);i--) {
            const gate=this.gates[i];
            flightArt.gate(ctx,gate.lane,this.position,gate.at-this.time,gate.label,t,gate.hit);
        }
        const previous = this.gates[this.next-1];
        const boost = previous?.hit ? Math.max(0,1-(this.time-previous.at)*1.5) : 0;
        flightArt.ship(ctx,this.position,calm ? 0 : this.bank,t,boost);
    }
}
