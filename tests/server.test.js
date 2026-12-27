'use strict';

var assert = require('assert');
var http = require('http');
var serverModule = require('../server.js');

var passed = 0;
var failed = 0;

function test(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(function () {
      passed += 1;
      console.log('  ✓ ' + name);
    })
    .catch(function (error) {
      failed += 1;
      console.error('  ✗ ' + name);
      console.error('    ' + (error && error.stack ? error.stack : error));
    });
}

function request(port, path, method) {
  return new Promise(function (resolve, reject) {
    var req = http.request({
      hostname: '127.0.0.1',
      port: port,
      path: path,
      method: method || 'GET'
    }, function (res) {
      var chunks = [];
      res.on('data', function (chunk) {
        chunks.push(chunk);
      });
      res.on('end', function () {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString('utf8')
        });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

function startTestServer() {
  return new Promise(function (resolve, reject) {
    var server = serverModule.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', function () {
      resolve(server);
    });
  });
}

function closeServer(server) {
  return new Promise(function (resolve) {
    server.close(function () {
      resolve();
    });
  });
}

function finish() {
  console.log('');
  if (failed > 0) {
    console.error(failed + ' failed, ' + passed + ' passed');
    process.exitCode = 1;
  } else {
    console.log(passed + ' passed');
  }
}

function run() {
  console.log('server');
  var activeServer = null;

  return startTestServer()
    .then(function (server) {
      activeServer = server;
      var port = server.address().port;
      var chain = Promise.resolve();

      function add(name, fn) {
        chain = chain.then(function () {
          return test(name, fn);
        });
      }

      add('GET / serves the app shell', function () {
        return request(port, '/').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(/text\/html/.test(res.headers['content-type']));
          assert.ok(res.body.indexOf('Orca Demo Board') !== -1);
        });
      });

      add('GET /index.html serves the same app shell', function () {
        return request(port, '/index.html').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(res.body.indexOf('id="board"') !== -1);
        });
      });

      add('GET /src/styles.css serves css', function () {
        return request(port, '/src/styles.css').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(/text\/css/.test(res.headers['content-type']));
          assert.ok(res.body.indexOf('--accent') !== -1);
        });
      });

      add('GET /src/app.js serves javascript', function () {
        return request(port, '/src/app.js').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(/javascript/.test(res.headers['content-type']));
          assert.ok(res.body.indexOf('window.TaskStore') !== -1);
        });
      });

      add('GET /api/health returns JSON health payload', function () {
        return request(port, '/api/health').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(/application\/json/.test(res.headers['content-type']));
          var body = JSON.parse(res.body);
          assert.strictEqual(body.ok, true);
          assert.strictEqual(body.name, 'orca-demo-board');
          assert.strictEqual(body.version, '0.1.0');
        });
      });

      add('HEAD / returns headers without a body', function () {
        return request(port, '/', 'HEAD').then(function (res) {
          assert.strictEqual(res.status, 200);
          assert.ok(Number(res.headers['content-length']) > 0);
          assert.strictEqual(res.body, '');
        });
      });

      add('rejects paths outside index.html and src/', function () {
        return request(port, '/package.json').then(function (res) {
          assert.strictEqual(res.status, 404);
        });
      });

      add('rejects traversal attempts', function () {
        return Promise.all([
          request(port, '/src/../package.json'),
          request(port, '/src/%2e%2e/package.json'),
          request(port, '/src/%2e%2e%2fserver.js')
        ]).then(function (responses) {
          responses.forEach(function (res) {
            assert.strictEqual(res.status, 404);
          });
        });
      });

      add('rejects dotfiles and missing files', function () {
        return Promise.all([
          request(port, '/src/.hidden'),
          request(port, '/src/nope.js')
        ]).then(function (responses) {
          assert.strictEqual(responses[0].status, 404);
          assert.strictEqual(responses[1].status, 404);
        });
      });

      add('rejects unsupported methods', function () {
        return request(port, '/', 'POST').then(function (res) {
          assert.strictEqual(res.status, 405);
        });
      });

      add('resolveStaticPath blocks encoded NUL and backslashes', function () {
        assert.strictEqual(serverModule.resolveStaticPath('/src/app.js%00.css'), null);
        assert.strictEqual(serverModule.resolveStaticPath('/src%5capp.js'), null);
      });

      add('startServer falls back to the next port when busy', function () {
        return new Promise(function (resolve, reject) {
          serverModule.startServer(port, 5, function (error, fallbackServer, fallbackPort) {
            if (error) {
              reject(error);
              return;
            }
            request(fallbackPort, '/api/health')
              .then(function (res) {
                assert.notStrictEqual(fallbackPort, port);
                assert.strictEqual(res.status, 200);
                return closeServer(fallbackServer);
              })
              .then(resolve, function (requestError) {
                closeServer(fallbackServer).then(function () {
                  reject(requestError);
                });
              });
          });
        });
      });

      return chain;
    })
    .then(function () {
      if (activeServer) {
        return closeServer(activeServer);
      }
      return null;
    }, function (error) {
      var cleanup = activeServer ? closeServer(activeServer) : Promise.resolve();
      return cleanup.then(function () {
        throw error;
      });
    });
}

run()
  .then(finish)
  .catch(function (error) {
    failed += 1;
    console.error('  ✗ test harness');
    console.error('    ' + (error && error.stack ? error.stack : error));
    finish();
  });
