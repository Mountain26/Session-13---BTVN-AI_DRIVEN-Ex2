import {after, before, describe, it} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {startServer} from '../server-helper.js';

const root = fileURLToPath(new URL('../..', import.meta.url));
const base = {roomId: 1, owner: 'Linh', title: 'Gate', date: '2031-06-02', startTime: '09:00', endTime: '10:00'};

describe('Release gate', () => {
  let server;
  before(async () => {
    server = await startServer();
  });
  after(async () => {
    await server.stop();
  });

  const post = (path, body, method = 'POST') =>
    server.api(path, {method, body: typeof body === 'string' ? body : JSON.stringify(body)});

  it('G1: server survives malformed data', async () => {
    const bad = ['{', 'null', '[]', '123', '"x"'];
    for (const body of bad) await post('/api/bookings', body);
    for (const roomId of [true, [1], {}, '1; DROP TABLE rooms']) {
      const res = await post('/api/bookings', {...base, roomId});
      assert.ok(res.status < 500, `roomId ${JSON.stringify(roomId)} -> ${res.status}`);
    }
    await post('/api/bookings/1/cancel', '{', 'PATCH');
    await post('/api/bookings/1/reschedule', {startTime: [], endTime: {}}, 'PATCH');
    const health = await server.api('/api/health');
    assert.equal(health.status, 200);
  });

  it('G2: oversized payload is rejected with 413', async () => {
    const res = await post('/api/bookings', {...base, title: 'x'.repeat(2_000_000)});
    assert.equal(res.status, 413);
    const health = await server.api('/api/health');
    assert.equal(health.status, 200);
  });

  it('G3: current date/time does not depend on server timezone', () => {
    const script =
      "import('./src/date.js').then(m=>{const d=new Date('2026-12-31T18:30:00Z');" +
      "console.log(JSON.stringify([m.getCurrentLocalDateTime(d),m.addDaysISO('2026-12-31',1)," +
      "m.isBookingNotStarted({date:'2027-01-01',startTime:'01:31'},m.getCurrentLocalDateTime(d))]))})";
    const outputs = ['UTC', 'America/Los_Angeles', 'Asia/Ho_Chi_Minh', 'Pacific/Kiritimati'].map((TZ) =>
      execFileSync(process.execPath, ['-e', script], {cwd: root, env: {...process.env, TZ}}).toString().trim(),
    );
    assert.equal(new Set(outputs).size, 1, outputs.join('\n'));
    assert.deepEqual(JSON.parse(outputs[0]), [{date: '2027-01-01', time: '01:30'}, '2027-01-01', true]);
  });

  it('G4: cancel and reschedule keep user data', async () => {
    const created = await post('/api/bookings', {...base, date: '2031-06-03', title: 'Giữ dữ liệu'});
    assert.equal(created.status, 201);
    const find = async () => (await server.api('/api/bookings?owner=Linh')).body.find((b) => b.title === 'Giữ dữ liệu');
    const before = await find();

    const bad = await post(`/api/bookings/${before.id}/reschedule`, {startTime: '11:00', endTime: '10:00'}, 'PATCH');
    assert.equal(bad.status, 400);
    assert.deepEqual(await find(), before);

    const moved = await post(`/api/bookings/${before.id}/reschedule`, {startTime: '13:00', endTime: '14:00'}, 'PATCH');
    assert.equal(moved.status, 200);
    assert.deepEqual(await find(), {...before, startTime: '13:00', endTime: '14:00'});

    const cancelled = await post(`/api/bookings/${before.id}/cancel`, '', 'PATCH');
    assert.equal(cancelled.status, 200);
    assert.deepEqual(await find(), {...before, startTime: '13:00', endTime: '14:00', status: 'cancelled'});

    const again = await post(`/api/bookings/${before.id}/reschedule`, {startTime: '15:00', endTime: '16:00'}, 'PATCH');
    assert.equal(again.status, 409);
  });
});
