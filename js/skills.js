// Turn the existing skill headings into controls. The full list remains readable without JS.
(() => {
    const skills = document.getElementById('skills');
    const choices = document.createElement('div');
    choices.className = 'choices';
    choices.setAttribute('role', 'group');
    choices.setAttribute('aria-label', 'Technical skills');
    const panels = [...skills.querySelectorAll('h4')].map(heading => {
        const button = document.createElement('button');
        button.textContent = heading.textContent;
        button.className = 'micro';
        const body = heading.nextElementSibling;
        const items = body.textContent.split(', ').map(name => {
            const tag = document.createElement('span');
            tag.textContent = name;
            return tag;
        });
        body.replaceChildren(...items);
        heading.remove();
        choices.append(button);
        return body;
    });

    const map = document.createElement('canvas');
    map.setAttribute('aria-hidden', 'true');
    map.width = 900;
    map.height = 540;
    const pen = map.getContext('2d');
    skills.querySelector('h3').after(map, choices);
    const example = document.createElement('a');
    example.className = 'skill-example';
    const examples = ['lifeos', 'devbrain-ai', 'lifeos', 'sentinel-ai'];
    skills.append(example);
    skills.classList.add('interactive');

    const buttons = [...choices.children];
    let target = 0;
    function choose(i) {
        target = i;
        const project = document.getElementById(examples[i]);
        example.href = '#'+project.id;
        example.textContent = 'Explore '+project.dataset.name+' ↗';
        buttons.forEach((button, j) => {
            button.setAttribute('aria-pressed', i === j);
            panels[j].hidden = i !== j;
        });
        schedule();
    }
    buttons.forEach((button,i) => {
        button.onclick = () => choose(i);
        button.onpointerenter = e => { if (e.pointerType === 'mouse') choose(i); };
    });
    choose(0);

    // Corresponding points travel between a knot, a helix, a globe and a torus.
    const count = 1250;
    const points = Array.from({ length:count }, (_,i) => {
        const a = i / count * Math.PI*2;
        const b = a*39;
        const u = 2*i/count-1;
        const r = Math.sqrt(1-u*u);
        const {cos,sin} = Math;
        return [
            [(.63+.24*cos(3*a))*cos(2*a)+.09*sin(b),
             (.63+.24*cos(3*a))*sin(2*a)+.09*cos(b), .42*sin(3*a)+.09*sin(2*b)],
            [u*1.12,.48*cos(3*a+i%2*Math.PI)+.095*cos(b),.48*sin(3*a+i%2*Math.PI)+.095*sin(b)],
            [r*cos(i*2.4)*.88,u*.88,r*sin(i*2.4)*.88],
            [(.87+.3*cos(b))*cos(a),.3*sin(b),(.87+.3*cos(b))*sin(a)]
        ];
    });
    const coords = points.map(p => [...p[0]]);
    const {cos,sin} = Math;
    window.drawSkills = (time, x, y, blend) => {
        const yaw = time*.38+x*.5, pitch = .3+y*.4+.24*sin(time*.47);
        const c = cos(yaw), s = sin(yaw), cp = cos(pitch), sp = sin(pitch);
        pen.clearRect(0,0,map.width,map.height);
        for (let i=0; i<count; i++) {
            const dest = points[i][target], pos = coords[i];
            for (let k=0; k<3; k++) pos[k] += (dest[k]-pos[k])*blend;
            const X = pos[0]*c+pos[2]*s;
            const Z = pos[2]*c-pos[0]*s;
            const Y = pos[1]*cp-Z*sp;
            const depth = Z*cp+pos[1]*sp;
            const scale = 870/(4-depth);
            pen.fillStyle = i%6 ? '#badbff' : '#ffa363';
            pen.globalAlpha = Math.max(.16, .74+depth*.35);
            const size = 2.42+depth*1.0;
            pen.beginPath();
            pen.arc(450+X*scale,270+Y*scale,size,0,Math.PI*2);
            pen.fill();
        }
    };
})();
