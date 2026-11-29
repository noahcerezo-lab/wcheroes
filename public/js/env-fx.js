/*
 * West Coast Heroes — battlefield environment for the multiplayer arena (client only, cosmetic). Milestone 4/5.
 *
 * Draper's Moonlit Temple pack (m-overhaul group 7): wrapping parallax layers (sky + moon, temple silhouettes,
 * near pillars), a seamless 64 px stone floor, mist / ember sprites and soft shadows.
 *
 * - Each zone is composited ONCE into a cached 1440x810 canvas (sky, temples, stone floor with depth shading,
 *   moonlight pool, pillars, vignette) and colour-graded per zone, so a frame costs one drawImage.
 *   Zone palettes: 0 Moonlit Temple (as painted), 1 Ember Fortress (warm red), 2 Verdant Ruins (teal-green),
 *   3 Celestial Void (violet).
 * - Ambient mist and embers live in a fixed array (no allocation), move with real elapsed time, and their
 *   count follows the arena's adaptive density.
 * - Until the PNGs load (or if they fail) the arena keeps the V19 procedural arena.
 */
(function (root) {
    'use strict';
    const W = 1440, H = 810, HORIZON = 402;
    const GRADE = [null, { tint: '#ff7a4a', a: .5, light: '#ffae68' }, { tint: '#3fd6b0', a: .42, light: '#a4fff2' }, { tint: '#9a7bff', a: .5, light: '#dbbbff' }];
    const MIST_TINT = ['#c6ece0', '#ffb08a', '#a4fff2', '#dbbbff'];
    const EMBER_N = [10, 26, 12, 16], MIST_N = [9, 5, 10, 8];
    const cache = [];
    const tints = {};
    function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
    function ready(OV) { return !!(OV.sky && OV.temple && OV.pillars && OV.floor) }
    function tinted(im, color, key) { // sprite recoloured once (alpha kept)
        if (tints[key]) return tints[key];
        const c = canvas(im.width, im.height), g = c.getContext('2d');
        g.drawImage(im, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height);
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = .35; g.drawImage(im, 0, 0);
        return (tints[key] = c);
    }
    // Distinct scenic silhouettes, baked once per arena; no extra per-frame cost.
    function epicScenery(g,z){
        const pal=[['#10182f','#526a88','#b9d9ed','#25364e'],['#291522','#a04b36','#ffc477','#4a252a'],['#102a30','#477b72','#bde8b1','#21463e'],['#18132f','#64518d','#e0c7ff','#34264e']][z];
        const rand=i=>{const n=Math.sin(i*127.1+z*311.7)*43758.5453;return n-Math.floor(n)};
        const poly=(pts,c)=>{g.fillStyle=c;g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()};
        const sky=g.createLinearGradient(0,0,0,420);sky.addColorStop(0,pal[0]);sky.addColorStop(1,pal[1]);g.fillStyle=sky;g.fillRect(0,0,W,402);
        const cx=z===1?1050:z===2?300:970,cy=105,rad=z===3?100:67;
        const halo=g.createRadialGradient(cx,cy,rad*.3,cx,cy,rad*2.8);halo.addColorStop(0,pal[2]+'99');halo.addColorStop(1,pal[2]+'00');g.fillStyle=halo;g.fillRect(0,0,W,402);
        g.fillStyle=pal[2];g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.fill();
        if(z===3){g.strokeStyle='#c7b1f488';g.lineWidth=3;g.beginPath();g.ellipse(cx,cy,rad*1.8,rad*.35,-.35,0,Math.PI*2);g.stroke();}
        if(z===0||z===3){g.fillStyle='#dce7ff';for(let i=0;i<100;i++){g.globalAlpha=.25+rand(i+9)*.6;g.fillRect(rand(i)*W,rand(i+200)*220,1+Math.floor(rand(i+400)*2),1+Math.floor(rand(i+400)*2));}g.globalAlpha=1;}
        for(let l=0;l<3;l++){
            const pts=[[0,402]];for(let x=0,i=0;x<=W+100;x+=72,i++)pts.push([x,220+l*47-rand(i+l*60)* (110-l*18)]);pts.push([W,402]);
            poly(pts,[pal[1],pal[3],pal[0]][l]);
        }
        if(z===1){poly([[260,370],[510,118],[570,155],[625,120],[890,370]],'#42252d');poly([[510,118],[570,155],[625,120],[600,195],[580,175],[558,239],[538,173]],'#f18b4c');for(let i=0;i<4;i++){const x=550+i*19;poly([[x,175],[x+12,175],[x+40,345],[x+29,345]],'#e16c3c');}}
        if(z===2){for(let i=0;i<13;i++){const x=i*120+rand(i)*40,y=230+rand(i+33)*85;g.fillStyle='#142e2d';g.fillRect(x,y,12,402-y);poly([[x-65,y+20],[x+5,y-90],[x+70,y+20]],'#214b40');poly([[x-49,y-10],[x+5,y-115],[x+52,y-10]],'#2b5b48');}for(const x of [390,1120]){g.fillStyle='#9dd8cf88';g.fillRect(x,260,18,142);g.fillStyle='#d1eee388';g.fillRect(x+4,260,4,142);}}
        if(z===3){for(let i=0;i<6;i++){const x=100+i*245,y=180+rand(i+50)*100;poly([[x-55,y],[x+55,y],[x+24,y+48],[x,y+70],[x-32,y+35]],'#49395f');g.fillStyle='#9b85c9';g.fillRect(x-45,y-3,90,5);}}
        // Layered pagoda silhouette at the distant edge, leaving the combat floor open.
        if(z!==2){for(const x of z===1?[145,1260]:[220,1180]){for(let j=0;j<3;j++){const y=365-j*48,w=70-j*14;g.fillStyle=pal[0];g.fillRect(x-w*.55,y-38,w*1.1,42);poly([[x-w,y-32],[x-w*.7,y-40],[x,y-61],[x+w*.7,y-40],[x+w,y-32]],pal[3]);g.fillStyle=pal[2]+'99';g.fillRect(x-4,y-22,8,14);}}}
        const fog=g.createLinearGradient(0,310,0,402);fog.addColorStop(0,pal[1]+'00');fog.addColorStop(1,pal[1]+'66');g.fillStyle=fog;g.fillRect(0,310,W,92);
    }
    function compose(OV, zone) {
        const c = canvas(W, H), g = c.getContext('2d');
        g.imageSmoothingEnabled = false;
        epicScenery(g,zone);
        // stone floor (64 px tiles), darker toward the horizon for depth
        for (let y = HORIZON; y < H; y += 64) for (let x = 0; x < W; x += 64) g.drawImage(OV.floor, x, y);
        let gr = g.createLinearGradient(0, HORIZON, 0, H);
        gr.addColorStop(0, 'rgba(6,10,22,.62)'); gr.addColorStop(.35, 'rgba(6,10,22,.25)'); gr.addColorStop(1, 'rgba(6,10,22,.05)');
        g.fillStyle = gr; g.fillRect(0, HORIZON, W, H - HORIZON);
        // Original temple layer replaced by unique zone scenery.
        // moonlight: a cool pool of light on the floor below the moon + a soft beam
        g.globalCompositeOperation = 'lighter';
        gr = g.createRadialGradient(980, 600, 20, 980, 600, 520);
        gr.addColorStop(0, 'rgba(198,236,224,.16)'); gr.addColorStop(1, 'rgba(198,236,224,0)');
        g.fillStyle = gr; g.fillRect(0, HORIZON, W, H - HORIZON);
        g.globalCompositeOperation = 'source-over';
        if(zone===0)g.drawImage(OV.pillars, 0, 0);
        const G = GRADE[zone];
        if (G) { // colour grade: keep luminance, take the zone hue; then a little warm/cool light
            g.globalCompositeOperation = 'color'; g.globalAlpha = G.a; g.fillStyle = G.tint; g.fillRect(0, 0, W, H);
            g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .25; g.fillStyle = G.light; g.fillRect(0, 0, W, H);
            g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        }
        // vignette keeps the eye in the middle and the HUD corners readable
        gr = g.createRadialGradient(W / 2, H * .58, H * .35, W / 2, H * .58, W * .72);
        gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(4,4,12,.55)');
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        return c;
    }
    function create(opts) {
        const OV = opts.OV;
        // ambient particles: fixed slots [x, y, vx, vy, age, life, kind(0 mist / 1 ember), frame offset]
        const N = 40, P = new Float32Array(N * 8);
        // Precomputed distant lantern and foreground vegetation silhouettes.
        // No sprite allocations, filters or gradients in the frame loop.
        const lanterns = [[112,392],[345,380],[1090,382],[1320,396]];
        const leaves = Array.from({length:18},(_,i)=>({
            x:(i*173+53)%W,y:HORIZON+((i*97)%350),phase:i*1.9,
            size:3+(i%3)*2
        }));
        let live = 0, lastZone = -1;
        function seed(i, zone, anywhere) {
            const o = i * 8, ember = i % 3 !== 0 ? 1 : 0;
            P[o + 6] = ember;
            P[o] = Math.random() * W;
            P[o + 1] = anywhere ? HORIZON + Math.random() * (H - HORIZON) : (ember ? H + 10 : HORIZON + 20 + Math.random() * (H - HORIZON - 40));
            P[o + 2] = ember ? (Math.random() - .5) * .02 : (.008 + Math.random() * .012) * (Math.random() < .5 ? -1 : 1);
            P[o + 3] = ember ? -(.025 + Math.random() * .035) : 0;
            P[o + 4] = anywhere ? Math.random() * 4000 : 0; P[o + 5] = ember ? 5000 + Math.random() * 5000 : 9000 + Math.random() * 6000;
            P[o + 7] = Math.random() * 6;
        }
        function draw(g, now, dt, zone, density) {
            if (!ready(OV)) return false;
            zone = ((zone | 0) % 4 + 4) % 4;
            const bg = cache[zone] || (cache[zone] = compose(OV, zone));
            g.drawImage(bg, 0, 0);
            // Zone-reactive lantern flicker and drifting foreground leaves.
            // Ambient detail is deliberately limited to a few cheap primitives.
            if(density >= .55){
                g.save();g.globalCompositeOperation='lighter';
                const glow=['#a9caff','#ffb36b','#83f4c6','#bd91ff'][zone];
                for(let j=0;j<lanterns.length;j++){
                    const p=lanterns[j],pulse=.6+.25*Math.sin(now/460+j*2.2);
                    g.globalAlpha=.18*pulse;g.fillStyle=glow;
                    g.fillRect(p[0]-10,p[1]-17,20,26);
                    g.globalAlpha=.85*pulse;g.fillRect(p[0]-2,p[1]-8,4,10);
                }
                g.globalCompositeOperation='source-over';
                g.globalAlpha=.45;g.fillStyle=zone===1?'#f6a16a':zone===2?'#90d7a1':'#c8d5d0';
                for(let j=0;j<leaves.length;j++){
                    const p=leaves[j],x=(p.x+now*(.006+zone*.003))%W;
                    const y=p.y+Math.sin(now/1100+p.phase)*8;
                    g.save();g.translate(x,y);g.rotate(now/1900+p.phase);
                    g.fillRect(-p.size/2,-2,p.size,4);g.restore();
                }
                g.restore();
            }
            const want = Math.round((EMBER_N[zone] + MIST_N[zone]) * Math.max(.35, density || 1));
            if (zone !== lastZone) { lastZone = zone; live = 0 }
            while (live < Math.min(N, want)) seed(live++, zone, true);
            if (live > want) live = want;
            const mist = OV.mist && tinted(OV.mist, MIST_TINT[zone], 'mist' + zone), ember = OV.ember;
            g.imageSmoothingEnabled = false;
            for (let i = 0; i < live; i++) {
                const o = i * 8;
                P[o + 4] += dt; P[o] += P[o + 2] * dt; P[o + 1] += P[o + 3] * dt;
                if (P[o + 4] > P[o + 5] || P[o] < -60 || P[o] > W + 60 || P[o + 1] < HORIZON - 120) { seed(i, zone, false); continue }
                const u = P[o + 4] / P[o + 5], a = Math.min(1, u * 5, (1 - u) * 4);
                if (P[o + 6] === 0 && mist) { // mist puff: slow drift, 3x scale
                    g.globalAlpha = .32 * a; const f = Math.floor(now / 260 + P[o + 7]) % 4;
                    g.drawImage(mist, f * 24, 0, 24, 16, Math.round(P[o]), Math.round(P[o + 1]), 72, 48);
                } else if (ember) { // rising ember, flickers
                    g.globalAlpha = .85 * a; const f = Math.floor(now / 110 + P[o + 7]) % 6;
                    g.drawImage(ember, f * 8, 0, 8, 8, Math.round(P[o + 1] > 0 ? P[o] + Math.sin(now / 600 + i) * 6 : P[o]), Math.round(P[o + 1]), zone === 1 ? 12 : 9, zone === 1 ? 12 : 9);
                }
            }
            g.globalAlpha = 1;
            return true;
        }
        // Soft pixel shadow under a unit (never flipped). size: 0 sm, 1 md (heroes), 2 lg, 3 xl
        const SH = ['shadowSm', 'shadowMd', 'shadowLg', 'shadowXl'];
        function shadow(g, size, w) {
            const im = OV[SH[size]]; if (!im) return false;
            const s = (w || im.width) / im.width;
            g.drawImage(im, Math.round(-im.width * s / 2), Math.round(-im.height * s / 2 + 1), im.width * s, im.height * s);
            return true;
        }
        return { draw, shadow, ready: () => ready(OV), cached: () => cache.filter(Boolean).length };
    }
    root.WCHEnv = { create };
})(typeof window !== 'undefined' ? window : globalThis);
