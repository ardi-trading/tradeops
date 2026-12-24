const key = 'ops.desk.v1',
    empty = () => ({
        size: 0,
        filled: 0,
        venue: 0,
        state: 'IDLE',
        seen: [],
        log: [],
        tries: 0,
        fault: '',
        order: 0
    })
const desk = JSON.parse(localStorage.getItem(key) || 'null') || [empty(), empty(), empty()]
let slot = 0
const restore = () => JSON.parse(localStorage.getItem(key) || 'null')?.[slot] || desk[slot]
const working = x => ['OPEN', 'PARTIAL', 'HALTED'].includes(x.state) ? x.size - x.filled : 0
const outstanding = () => sum(desk.map(working))
let o = restore()
controls(select('Ticket', 'A|B|C') + input('Size', 60, 1, 500) + button('Submit', () => eventIn('Submit')) + select('Fault', 'Disconnect|Delayed feed|Downtime|Venue failure|Reject') + button('Inject', () => eventIn(val('Fault'))))

by('Ticket').onchange = () => {
    slot = idx('Ticket');
    o = desk[slot]
}

function eventIn(action) {
    let note = action
    const active = ['OPEN', 'PARTIAL', 'HALTED'].includes(o.state)
    if (action === 'Restart') {
        o = restore()
    } else if (action === 'Submit') {
        if (!active && outstanding() + num('Size') > 150) note = 'Blocked • desk limit of 150 outstanding units';
        else if (active || o.venue !== o.filled || num('Size') > 100) note = 'Blocked • active order or cap exceeded'
        else o = {
            ...empty(),
            size: num('Size'),
            order: o.order + 1,
            state: 'OPEN',
            log: o.log
        }
    } else if (!active) note = 'Ignored • no working order'
    else if (['Cancel', 'Reject'].includes(action) && o.venue !== o.filled) note = 'Blocked • reconcile first'
    else if (action === 'Restore venue') {
        if (o.state === 'HALTED') {
            o.fault = '';
            o.tries = 0;
            o.state = o.filled ? 'PARTIAL' : 'OPEN'
        } else note = 'No outage'
    } else if (action === 'Cancel' && o.state === 'HALTED') note = 'Cancel unconfirmed • restore first'
    else if (action === 'Cancel') o.state = 'CANCELLED'
    else if (action === 'Reject' && o.filled) note = 'Blocked • order already accepted'
    else if (action === 'Reject') o.state = 'REJECTED'
    else if (action === 'Retry') {
        if (o.state !== 'HALTED' || o.tries >= 3) note = 'Retry blocked'
        else {
            o.tries++;
            if (o.fault === 'Downtime' || (o.fault === 'Venue failure' && o.tries < 2)) {
                note = 'Retry failed • ' + o.fault
            } else {
                o.fault = '';
                o.state = o.filled ? 'PARTIAL' : 'OPEN'
            }
        }
    } else if (['Fill 20', 'Duplicate', 'Reconcile', 'Venue only'].includes(action)) {
        if (action === 'Venue only' && ['Disconnect', 'Delayed feed'].includes(o.fault) && o.state === 'HALTED') o.venue = Math.min(o.size, o.venue + 20)
        else if (o.state === 'HALTED') note = 'Halted • retry first'
        else {
            if (['Fill 20', 'Venue only'].includes(action)) o.venue = Math.min(o.size, o.venue + 20)
            const id = action === 'Duplicate' ? o.seen.at(-1) : 'F' + o.venue
            if (action !== 'Venue only') {
                if (!id || o.seen.includes(id)) note += ' • ignored'
                else {
                    o.seen.push(id);
                    o.filled = o.venue;
                    o.state = o.filled === o.size ? 'DONE' : o.filled ? 'PARTIAL' : 'OPEN'
                }
            }
        }
    } else if (o.state === 'HALTED') note = 'Already halted'
    else {
        o.state = 'HALTED';
        o.fault = action;
        o.tries = 0
    }
    o.log.unshift([o.log.length + 1, o.order, note, o.state, o.filled, o.venue])
    desk[slot] = o;
    localStorage.setItem(key, JSON.stringify(desk))
}

function render() {
    const alert = o.state === 'HALTED' ? o.fault + ' • ' + (o.fault === 'Downtime' || o.tries === 3 ? 'Restore venue to resume' : 'Retry connection') : o.venue !== o.filled ? 'Break detected • reconcile the missing report' : o.state === 'IDLE' ? 'Submit a paper order to start' : o.state === 'DONE' ? 'Complete • all units accounted for' : 'Local and venue totals agree'
    const meter = (name, n) => '<div>' + name + '<strong>' + n + ' / ' + o.size + '</strong><progress max="' + (o.size || 1) + '" value="' + n + '"></progress></div>'
    view('<div class="tickets">' + desk.map((x, i) => '<div class="' + (slot === i ? 'current' : '') + '">' + 'ABC' [i] + ' · ' + x.state + '<strong>' + working(x) + ' outstanding</strong></div>').join('') + '</div><p>All tickets together have ' + outstanding() + ' of 150 outstanding units. Switch Ticket to manage another order. The limit counts units still expected, not total holdings.</p><article><span class="tag">Incident console / Order ' + o.order + '</span><h2>' + alert + '</h2><div class="grid">' + meter('Local record', o.filled) + meter('Venue record', o.venue) + '</div></article>' + stats({
            State: o.state,
            Ordered: o.size,
            Booked: o.filled,
            Venue: o.venue,
            Retries: o.tries + '/3'
        }) +
        panel(o.venue === o.filled ? 'In sync • 100 unit cap' : 'Break detected • reconcile before cancel', ['Fill 20', 'Duplicate', 'Venue only', 'Retry', 'Reconcile', 'Restart', 'Restore venue', 'Cancel'].map(a => button(a, () => eventIn(a))).join('')) +
        '<p>Duplicate resends the last fill. Venue only simulates a missed report. Restart reads the saved checkpoint. Reconcile copies the venue total without counting it twice.</p><p>Disconnect and delayed feed allow unseen fills. Venue failure needs two retries. Downtime needs manual restoration. Retry never submits another order.</p>' +
        panel('What just happened?', '<p>You asked to buy ' + o.size + '. The exchange has bought ' + o.venue + '. Your record says ' + o.filled + '. ' + (o.venue !== o.filled ? 'A receipt is missing. Reconcile updates the record without buying again.' : 'The two records agree.') + ' Restart opens the saved record. Duplicate sends the same receipt again.</p>') + panel('Persistent event journal', table(['Seq', 'Order', 'Event', 'State', 'Local', 'Venue'], o.log)))
}
render()
