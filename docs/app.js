const key = 'ops.v1',
    empty = () => ({
        size: 0,
        filled: 0,
        venue: 0,
        state: 'IDLE',
        seen: [],
        log: [],
        tries: 0
    })
const restore = () => JSON.parse(localStorage.getItem(key) || 'null') || empty()
let o = restore()
controls(input('Size', 60, 1, 500) + button('Submit', () => eventIn('Submit')) + select('Fault', 'Disconnect|Delayed feed|Downtime|Venue failure|Reject') + button('Inject', () => eventIn(val('Fault'))))

function eventIn(action) {
    let note = action
    const active = ['OPEN', 'PARTIAL', 'HALTED'].includes(o.state)
    if (action === 'Restart') {
        o = restore()
    } else if (action === 'Submit') {
        if (active || o.venue !== o.filled || num('Size') > 100) note = 'Blocked • active order or cap exceeded'
        else o = {
            ...empty(),
            size: num('Size'),
            state: 'OPEN',
            log: o.log
        }
    } else if (!active) note = 'Ignored • no working order'
    else if (['Cancel', 'Reject'].includes(action) && o.venue !== o.filled) note = 'Blocked • reconcile first'
    else if (action === 'Cancel') o.state = 'CANCELLED'
    else if (action === 'Reject' && o.filled) note = 'Blocked • order already accepted'
    else if (action === 'Reject') o.state = 'REJECTED'
    else if (action === 'Retry') {
        if (o.state !== 'HALTED' || o.tries >= 3) note = 'Retry blocked'
        else {
            o.tries++;
            o.state = o.filled ? 'PARTIAL' : 'OPEN'
        }
    } else if (['Fill 20', 'Duplicate', 'Reconcile', 'Venue only'].includes(action)) {
        if (o.state === 'HALTED') note = 'Halted • retry first'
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
    } else o.state = 'HALTED'
    o.log.unshift([o.log.length + 1, note, o.state, o.filled, o.venue])
    localStorage.setItem(key, JSON.stringify(o))
}

function render() {
    view(stats({
            State: o.state,
            Ordered: o.size,
            Booked: o.filled,
            Venue: o.venue,
            Retries: o.tries + '/3'
        }) +
        panel(o.venue === o.filled ? 'In sync • 100 unit cap' : 'Break detected • reconcile before cancel', ['Fill 20', 'Duplicate', 'Venue only', 'Retry', 'Reconcile', 'Restart', 'Cancel'].map(a => button(a, () => eventIn(a))).join('')) +
        panel('Persistent event journal', table(['Seq', 'Event', 'State', 'Local', 'Venue'], o.log)))
}
render()
