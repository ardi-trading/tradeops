const by = id => document.getElementById(id),
    val = id => by(id).value,
    idx = id => by(id).selectedIndex
const f = x => x == null ? '—' : x.toFixed(2),
    pct = x => f(x) + '%',
    sum = a => a.reduce((x, y) => x + y, 0)
const escapeText = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

function num(id) {
    const e = by(id)
    if (!e.checkValidity() || !e.value) throw Error('Check ' + id + ' range ' + e.min + ' – ' + e.max)
    return Number(e.value)
}
const select = (id, s, i = 0) => `<label>${id}<select id="${id}">${s.split('|').map((v,j)=>'<option '+(i===j?'selected':'')+'>'+v+'</option>').join('')}</select></label>`
const input = (id, v, min, max, step = 1) => `<label>${id}<input id="${id}" type="number" value="${v}" min="${min}" max="${max}" step="${step}"></label>`
let actions = [],
    fixed = 0,
    timer = null

function button(label, fn, style = '') {
    return `<button class="${style}" data-action="${actions.push(fn)-1}">${label}</button>`
}

function controls(html) {
    by('controls').innerHTML = html;
    fixed = actions.length
}

function update(fn) {
    try {
        by('error').textContent = '';
        if (fn) fn();
        actions.length = fixed;
        render()
    } catch (err) {
        by('error').textContent = err.message
    }
}
document.addEventListener('click', e => {
    if (e.target.matches('button')) update(actions[e.target.dataset.action])
})
document.addEventListener('change', () => update())

function play() {
    return button('Step', () => step()) + button('Play', () => {
        if (timer) {
            clearInterval(timer);
            timer = null
        } else timer = setInterval(() => update(step), 800)
        document.querySelector('.play').textContent = timer ? 'Pause' : 'Play'
    }, 'play')
}

function download(obj) {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(obj)], {
        type: 'application/json'
    }))
    a.download = 'synthetic.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const view = s => by('view').innerHTML = s,
    grid = s => '<div class="grid">' + s + '</div>'
const panel = (h, s) => '<section><h2>' + h + '</h2>' + s + '</section>'
const stats = obj => '<div class="stats">' + Object.entries(obj).map(([k, v]) => '<div>' + k + '<strong>' + v + '</strong></div>').join('') + '</div>'

function table(head, rows) {
    const row = cells => '<tr>' + cells.map(x => '<td>' + x + '</td>').join('') + '</tr>'
    return '<div class="scroll"><table><thead>' + row(head) + '</thead><tbody>' + rows.map(row).join('') + '</tbody></table></div>'
}

function chart(a, b = []) {
    const lo = Math.min(...a, ...b),
        hi = Math.max(...a, ...b)
    return '<svg viewBox="0 0 540 205">' + [0, .5, 1].map(t => `<path stroke="#2d4151" d="M0 ${12+t*178}h480"/><text fill="#a6bbcb" x="485" y="${17+t*178}">${f(hi-t*(hi-lo))}</text>`).join('') + [b, a].map((r, j) => '<polyline fill="none" stroke="' + (j ? '#62e8c1' : '#efbe75') + '" stroke-width="2" points="' + r.map((v, i) => 480 * i / (r.length - 1) + ',' + (12 + 178 * (hi - v) / (hi - lo || 1))).join(' ') + '"/>').join('') + '</svg>'
}
