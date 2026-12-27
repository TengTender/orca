'use strict';

var fs = require('fs');
var http = require('http');
var path = require('path');

var ROOT = __dirname;
var DEFAULT_PORT = 4173;
var MAX_PORT_ATTEMPTS = 20;

var MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function readPortFromEnvFile() {
  var envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) {
    return null;
  }
  try {
    var lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
    var i;
    for (i = 0; i < lines.length; i += 1) {
      var match = /^\s*PORT\s*=\s*(\d+)\s*$/.exec(lines[i]);
      if (match) {
        return parseInt(match[1], 10);
      }
    }
  } catch (error) {
    return null;
  }
  return null;
}

function resolvePort() {
  if (process.env.PORT) {
    var fromEnv = parseInt(process.env.PORT, 10);
    if (fromEnv > 0) {
      return fromEnv;
    }
  }
  var fromFile = readPortFromEnvFile();
  return fromFile && fromFile > 0 ? fromFile : DEFAULT_PORT;
}

function sendText(res, statusCode, body, contentType) {
  res.writeHead(statusCode, {
    'Content-Type': contentType || 'text/plain; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function resolveStaticPath(pathname) {
  var decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch (error) {
    return null;
  }

  if (decoded.indexOf('\0') !== -1 || decoded.indexOf('\\') !== -1) {
    return null;
  }

  if (decoded === '/' || decoded === '/index.html') {
    return path.join(ROOT, 'index.html');
  }

  if (decoded.indexOf('/src/') !== 0) {
    return null;
  }

  var relative = decoded.slice(1);
  var segment = relative.split('/');
  var i;
  for (i = 0; i < segment.length; i += 1) {
    if (!segment[i] || segment[i] === '.' || segment[i] === '..' || segment[i].charAt(0) === '.') {
      return null;
    }
  }

  var filePath = path.resolve(ROOT, relative);
  var srcRoot = path.resolve(ROOT, 'src') + path.sep;
  if (filePath.indexOf(srcRoot) !== 0) {
    return null;
  }
  return filePath;
}

function createRequestHandler() {
  return function handleRequest(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      sendText(res, 405, 'Method Not Allowed');
      return;
    }

    var pathname;
    try {
      pathname = new URL(req.url, 'http://localhost').pathname;
    } catch (error) {
      sendText(res, 400, 'Bad Request');
      return;
    }

    if (pathname === '/api/health') {
      var body = JSON.stringify({
        ok: true,
        name: 'orca-demo-board',
        version: '0.1.0',
        node: process.version
      });
      res.writeHead(200, {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'no-store'
      });
      if (req.method === 'HEAD') {
        res.end();
      } else {
        res.end(body);
      }
      return;
    }

    var filePath = resolveStaticPath(pathname);
    if (!filePath) {
      sendText(res, 404, 'Not Found');
      return;
    }

    fs.stat(filePath, function (statError, stats) {
      if (statError || !stats.isFile()) {
        sendText(res, 404, 'Not Found');
        return;
      }
      var ext = path.extname(filePath).toLowerCase();
      var contentType = MIME_TYPES[ext] || 'application/octet-stream';
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Length': stats.size,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff'
      });
      if (req.method === 'HEAD') {
        res.end();
        return;
      }
      var stream = fs.createReadStream(filePath);
      stream.on('error', function () {
        if (!res.headersSent) {
          sendText(res, 500, 'Internal Server Error');
        } else {
          res.destroy();
        }
      });
      stream.pipe(res);
    });
  };
}

function createServer() {
  return http.createServer(createRequestHandler());
}

function startServer(port, attemptsLeft, onReady) {
  var server = createServer();
  var remaining = attemptsLeft == null ? MAX_PORT_ATTEMPTS : attemptsLeft;

  function listen(currentPort) {
    function onError(error) {
      if (error && error.code === 'EADDRINUSE' && remaining > 0) {
        remaining -= 1;
        listen(currentPort + 1);
        return;
      }
      if (typeof onReady === 'function') {
        onReady(error, null, currentPort);
      } else {
        throw error;
      }
    }

    server.once('error', onError);
    server.listen(currentPort, '127.0.0.1', function onListening() {
      server.removeListener('error', onError);
      if (typeof onReady === 'function') {
        onReady(null, server, server.address().port);
      }
    });
  }

  listen(port);
  return server;
}

if (require.main === module) {
  var preferredPort = resolvePort();
  startServer(preferredPort, MAX_PORT_ATTEMPTS, function (error, server, port) {
    if (error) {
      console.error('Unable to start Orca Demo Board: ' + error.message);
      process.exitCode = 1;
      return;
    }
    if (port !== preferredPort) {
      console.log('Port ' + preferredPort + ' is busy; using ' + port + ' instead.');
    }
    console.log('Orca Demo Board running at http://localhost:' + port);
    console.log('Health check: http://localhost:' + port + '/api/health');
    console.log('Press Ctrl+C to stop.');
  });
}

module.exports = {
  createRequestHandler: createRequestHandler,
  createServer: createServer,
  startServer: startServer,
  resolveStaticPath: resolveStaticPath
};
