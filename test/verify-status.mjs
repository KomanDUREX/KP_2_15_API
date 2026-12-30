import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
const base = process.env.TASKFLOW_API || 'http://127.0.0.1:8787/api';
const suffix = randomUUID().slice(0,8);
const password = 'Lab-only-' + randomUUID();
let count = 0;
async function call(method, path, expected, token, data) {
  const response = await fetch(base+path, {method, headers: {
    Accept:'application/json', ...(token ? {Authorization:'Bearer '+token}:{}),
    ...(data ? {'Content-Type':'application/json'}:{})
  }, body: data ? JSON.stringify(data):undefined});
  assert.equal(response.status,expected,method+' '+path);
  assert.equal(response.headers.get('cache-control'),'no-store');
  return response.json();
}
const pass = label => console.log(++count + '. PASS ' + label);
const a = await call('POST','/auth/register',201,null,{email:'sync-a-'+suffix+'@example.test',password});
const b = await call('POST','/auth/register',201,null,{email:'sync-b-'+suffix+'@example.test',password});
const p = await call('POST','/projects',201,a.token,{name:'Release test'});
const data = {title:'Mobile verification',description:'',status:'todo',priority:'medium',project_id:p.id};
const task = await call('POST','/tasks',201,a.token,data);
const path = '/tasks/'+task.id, status = path+'/status';
const get = () => call('GET',path,200,a.token);
assert.equal(task.status_version,0);pass('New task: version 0');
await call('PATCH',status,200,a.token,{status:'in_progress',version:0});
let t = await get();assert.equal(t.status,'in_progress');assert.equal(t.status_version,1);pass('PATCH 200, GET: version 1');
await call('PATCH',status,200,a.token,{status:'in_progress',version:0});
assert.equal((await get()).status_version,1);pass('Identical retry: 200; no version increment');
await call('PATCH',status,409,a.token,{status:'done',version:0});
assert.equal((await get()).status,'in_progress');pass('Stale different target: 409');
await call('PATCH',status,404,b.token,{status:'done',version:1});
assert.deepEqual(await call('GET','/tasks',200,b.token),[]);pass('Other owner: 404, empty list');
await call('PATCH',status,401,null,{status:'done',version:1});pass('Missing session: 401');
await call('PATCH',status,400,a.token,{status:'wrong',version:1});pass('Invalid status: 400');
await call('PATCH',status,400,a.token,{status:'done',version:-1});pass('Invalid version: 400');
await call('PUT',path,200,a.token,{...data,description:'Edited',status:'in_progress'});
assert.equal((await get()).status_version,1);pass('Description-only edit: no revision');
await call('PUT',path,200,a.token,{...data,status:'done'});
assert.equal((await get()).status_version,2);pass('CRUD status edit increments revision');
await call('DELETE',path,200,a.token);
await call('PATCH',status,404,a.token,{status:'todo',version:2});pass('Deleted task: 404');
await call('DELETE','/projects/'+p.id,200,a.token);
await call('POST','/auth/logout',200,a.token);
await call('POST','/auth/logout',200,b.token);
console.log('All '+count+' status checks passed.');
