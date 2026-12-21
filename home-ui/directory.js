import {anchor} from '../ver01/sample.js'
// Pick a single comparator before sorting. Avoid a locale comparison for
// each pair when ordering the directory by a numeric field.
const by = {
  'Highest earnings': (a,b) => b.earned-a.earned,
  'Most rounds': (a,b) => b.count-a.count,
  'Newest first': (a,b) => b.t-a.t,
  'Last active': (a,b) => b.last-a.last,
  'Wallet ID': (a,b) => a.id.localeCompare(b.id)
}

export function directoryRows(people, {filter,order}, term, who) {
  return people.filter(p => {
    if (filter==='Pending') {
      if (p.status!=='Pending') return false
    } else {
      if (p.status==='Pending') return false
      if (filter==='Active' || filter==='Inactive') {
        if (p.status!==filter) return false
      } else if (filter==='New this week' && p.t<anchor-7*86400000) return false
      else if (filter==='100+ rounds' && p.count<100) return false
      else if (filter==='No earnings' && p.earned) return false
    }
    return !term || who(p).includes(term)
  }).sort(by[order])
}
