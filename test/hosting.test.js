'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {Client} = require('pg');
const {databaseConfig, publicOrigin, startSelfPing} = require('../src/hosting');

test('pooled Neon URL keeps TLS verification and channel binding', () => {
  const config = databaseConfig('postgresql://test:p%40ss@ep-example-pooler.eu.neon.tech/game?sslmode=require&channel_binding=require');
  const client = new Client(config);
  assert.equal(client.ssl.rejectUnauthorized, true);
  assert.equal(client.enableChannelBinding, true);
  assert.equal(client.password, 'p@ss');
  assert.equal(client.database, 'game');
  assert.throws(() => databaseConfig(''));
  assert.throws(() => publicOrigin({PUBLIC_URL:'http://example.org'}));
});
test('Render pings the public route every five minutes and stops with server', async t => {
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  const env = {RENDER_EXTERNAL_URL:'https://demo.onrender.com/'};
  const calls = [];
  const stop = startSelfPing(publicOrigin(env),env, async url => {
    calls.push(url.href);
    return {status:200,text:async ()=>'OK'};
  });
  t.mock.timers.tick(30000);
  await new Promise(resolve=>setImmediate(resolve));
  t.mock.timers.tick(270000);
  await new Promise(resolve=>setImmediate(resolve));
  stop();
  t.mock.timers.tick(300000);
  assert.deepEqual(calls, Array(2).fill('https://demo.onrender.com/ping'));
});
test('SELF_PING=false disables the timer', t => {
  t.mock.timers.enable({apis:['setTimeout','setInterval']});
  let calls=0;
  startSelfPing('https://demo.onrender.com',{SELF_PING:'false'},()=>{calls++});
  t.mock.timers.tick(600000);
  assert.equal(calls,0);
});
