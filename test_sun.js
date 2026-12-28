const assert=require('assert'),isDay=require('./sun.js'),at=t=>isDay(Date.parse(t));
// Cairo 2026-12-28: sunrise about 04:50Z, sunset about 15:05Z; 2026-06-21: about 02:54Z and 16:59Z
assert(!at('2026-12-28T04:35Z'));assert(at('2026-12-28T05:05Z'));assert(at('2026-12-28T14:50Z'));assert(!at('2026-12-28T15:20Z'));
assert(!at('2026-06-21T02:40Z'));assert(at('2026-06-21T03:10Z'));assert(at('2026-06-21T16:45Z'));assert(!at('2026-06-21T17:15Z'));assert(!at('2026-12-28T23:00Z'));
console.log('sun ok')
