'use strict';
const {Pool}=require('pg');
const fs=require('node:fs');
const path=require('node:path');
const {createApp,transaction}=require('./app');
const {databaseConfig,publicOrigin,startSelfPing}=require('./hosting');
async function main(){
  const publicUrl=publicOrigin(process.env);
  if(process.env.RENDER_EXTERNAL_URL && !process.env.TRUST_PROXY_HOPS)process.env.TRUST_PROXY_HOPS='1';
  const pool=new Pool(databaseConfig(process.env.DATABASE_URL));
  pool.on('error',err=>console.error('PostgreSQL:',err.code||err.name));
  await transaction(pool,async c=>{
    await c.query('SELECT pg_advisory_xact_lock(641993204)');
    await c.query(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
  });
  let stopPing=()=>{};
  const server=createApp(pool,{publicUrl}).listen(Number(process.env.PORT||3000),()=>{
    console.log('Respect Casino ready');
    stopPing=startSelfPing(publicUrl);
  });
  const timer=setInterval(async()=>{
    try{
      await pool.query('DELETE FROM casino_devices WHERE expires_at<NOW()');
      await pool.query('DELETE FROM casino_sessions WHERE expires_at<NOW()');
      await pool.query('DELETE FROM casino_admin_sessions WHERE expires_at<NOW()');
    }catch(err){console.error('Cleanup:',err.code||err.name);}
  },60*60000);timer.unref();
  async function stop(){stopPing();clearInterval(timer);server.close(async()=>{await pool.end();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();}
  process.on('SIGTERM',stop);process.on('SIGINT',stop);
}
main().catch(err=>{console.error('Startup failed:',err.code || (/^(Ustaw |Niepoprawny adres|PUBLIC_URL)/.test(err.message) ? err.message : err.name));process.exit(1);});
