// node --test apps/web/test/model.test.mjs (Node 24+)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POST } from '../app/api/model/route.ts';

test('generation requires access and polls the original task without paying twice', async t => {
  process.env.MESHY_API_KEY = 'fixture';
  process.env.MODEL_ACCESS_CODE = 'private-test-access-code';
  const calls = [];
  const replies = [
    { result:'test-task' }, { status:'IN_PROGRESS', progress:30 },
    { status:'SUCCEEDED', model_urls:{ glb:'https://example.org/chair.glb' } }
  ];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push([url, init.method]);
    return Response.json(replies.shift());
  });
  const post = (body, code = process.env.MODEL_ACCESS_CODE) => POST(new Request('http://localhost/api/model', {
    method:'POST', headers:{ Authorization:'Bearer ' + code }, body:JSON.stringify(body)
  }));
  assert.equal((await post({}, 'incorrect')).status, 403);
  assert.equal((await post({image:'https://example.org'})).status, 400);
  const { id } = await (await post({image:'data:image/jpeg;base64,/9j/AA=='})).json();
  assert.equal(id,'test-task');
  assert.equal((await (await post({id})).json()).progress, 30);
  assert.equal((await (await post({id})).json()).glb, 'https://example.org/chair.glb');
  assert.deepEqual(calls.map(c => c[1]), ['POST','GET','GET']);
  assert.ok(calls[1][0].endsWith('/test-task'));
});
