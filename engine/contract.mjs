import {lookup,pick,actions,widthOf} from '../app/catalog.mjs'

// A closed interface between roles. Rebuild accepted records field by field.
// Never forward an agent string or a source path.
export function brief(value) {
  const {version,id,width,failure,sequence}=value
  if(typeof id!=='string' || version!==1 || failure!==lookup(id).failure ||
    JSON.stringify(sequence)!==JSON.stringify(actions))throw Error('Brief mismatch')
  const result={version:1,id,width:widthOf(width),failure:lookup(id).failure,sequence:[...actions]}
  exact(value,result)
  return result
}
function exact(input,schema) {
  if(Object.keys(input).length!==Object.keys(schema).length ||
    !Object.keys(schema).every(k=>Object.hasOwn(input,k)&&JSON.stringify(input[k])===JSON.stringify(schema[k])))
    throw Error('Unexpected fields or types')
}
export function recipe(input,incident) {
  const {key}=input
  if(typeof key!=='string'||key==='plain') throw Error('Invalid candidate')
  pick(incident.id,key)
  const result={version:1,id:incident.id,key,width:incident.width,steps:['fill','submit']}
  exact(input,result)
  return result
}
export function decodeOne(str,limit=1200) {
  if(Buffer.byteLength(str)>limit)throw Error('Output budget exceeded')
  return JSON.parse(str)
}
