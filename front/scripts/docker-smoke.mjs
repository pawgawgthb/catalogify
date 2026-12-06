import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

const suffix = `${process.pid}-${Date.now()}`;
const network = `catalogify-front-smoke-${suffix}`;
const backend = `${network}-backend`;
const containers = [];
const docker = (...args) =>
  execFileSync('docker', args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
const backendCode = `
import http from 'node:http';
http.createServer(async(req,res)=>{
 if(req.url.startsWith('/api/')) {
  let body='';for await(const chunk of req)body+=chunk;
  res.writeHead(req.url.startsWith('/api/private')?401:200,{'content-type':'application/json'});
  res.end(JSON.stringify({url:req.url,authorization:req.headers.authorization,body}));
 } else {res.writeHead(404);res.end();}
}).listen(8080,'0.0.0.0');`;
async function waitFor(url) {
  for (let attempt = 0; attempt < 240; attempt++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      /* Wait for the process to listen. */
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Not ready: ${url}`);
}
try {
  docker('network', 'create', network);
  docker(
    'run',
    '-d',
    '--name',
    backend,
    '--network',
    network,
    '--network-alias',
    'nginx',
    'catalogify-frontend:prod',
    'node',
    '--input-type=module',
    '-e',
    backendCode,
  );
  containers.push(backend);
  for (const [image, port, healthPath] of [
    ['catalogify-frontend:prod', '3000', '/healthz'],
    ['catalogify-frontend:dev', '5173', '/'],
  ]) {
    const name = `${network}-${port}`;
    docker(
      'run',
      '-d',
      '--name',
      name,
      '--init',
      '--network',
      network,
      '--network-alias',
      'frontend',
      '-e',
      'API_PROXY_TARGET=http://nginx:8080',
      '-p',
      `127.0.0.1::${port}`,
      ...(port === '3000'
        ? ['--read-only', '--tmpfs', '/tmp', '--cap-drop', 'ALL']
        : ['--volume', '/app/node_modules', '--volume', '/home/node/.npm']),
      image,
      ...(port === '5173'
        ? [
            'sh',
            '-c',
            'npm ci --no-audit --no-fund && exec npm run dev -- --host 0.0.0.0 --port 5173 --strictPort',
          ]
        : []),
    );
    containers.push(name);
    const hostPort = docker(
      'inspect',
      '--format',
      `{{(index (index .NetworkSettings.Ports "${port}/tcp") 0).HostPort}}`,
      name,
    );
    const base = `http://127.0.0.1:${hostPort}`;
    await waitFor(base + healthPath);
    assert.equal((await fetch(base + '/')).status, 200);
    const response = await fetch(base + '/api/echo?record=7', {
      method: 'POST',
      headers: {
        authorization: 'Bearer smoke-token',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ catalog: 'test' }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      url: '/api/echo?record=7',
      authorization: 'Bearer smoke-token',
      body: '{"catalog":"test"}',
    });
    assert.equal((await fetch(base + '/api/private')).status, 401);
    assert.equal(
      docker('exec', name, 'node', '-p', 'process.getuid()'),
      '1000',
    );
    const reverse = docker(
      'exec',
      backend,
      'node',
      '-e',
      `fetch('http://frontend:${port}${healthPath}').then(r=>{if(!r.ok)process.exit(1);console.log(r.status)}).catch(()=>process.exit(1))`,
    );
    assert.equal(reverse, '200');
    if (port === '3000')
      assert.equal(
        docker(
          'exec',
          name,
          'node',
          '-e',
          "const fs=require('node:fs');if(fs.existsSync('/app/src')||fs.existsSync('/app/node_modules/vite'))process.exit(1);console.log('runtime-only')",
        ),
        'runtime-only',
      );
    console.log(
      `${image}: HTTP, /api, JWT, reverse container request and non-root user OK`,
    );
    docker('rm', '-fv', name);
    containers.pop();
  }
} catch (error) {
  for (const name of containers) {
    try {
      console.error(docker('logs', '--tail', '20', name));
    } catch {
      /* Original failure is more useful. */
    }
  }
  throw error;
} finally {
  for (const name of containers.reverse()) {
    try {
      docker('rm', '-fv', name);
    } catch {
      /* Do not mask the test failure. */
    }
  }
  try {
    docker('network', 'rm', network);
  } catch {
    /* Already removed. */
  }
}
