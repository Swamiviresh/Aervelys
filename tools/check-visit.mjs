import assert from 'node:assert/strict'
import {firstVisit} from '../dist/tutorial.js'
for(const embedded of [true,false]){
 let count=0,reads=0,value='other_aervelys_visited=1; name=aervelys_visited'
 const doc={get cookie(){reads++;return value},set cookie(v){count++;value+='; '+v}}
 assert.equal(firstVisit(doc,true,embedded),true)
 assert.match(value,/Max-Age=31536000/)
 assert.equal(value.includes('Partitioned'),embedded)
 assert.equal(firstVisit(doc,true,embedded),false)
 assert.equal(count,1)
 assert.equal(reads,2)
}
assert.ok(firstVisit({get cookie(){throw Error('blocked')}},true,true))
console.log('Visit cookie checks passed')
