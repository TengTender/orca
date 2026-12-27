'use strict';

var fs = require('fs');
var path = require('path');

var root = path.resolve(__dirname, '..');
var example = path.join(root, '.env.example');
var local = path.join(root, '.env.local');

if (!fs.existsSync(local) && fs.existsSync(example)) {
  fs.writeFileSync(local, fs.readFileSync(example));
  console.log('Created .env.local from .env.example');
}

console.log('Orca Demo Board is ready.');
console.log('  Node: ' + process.version);
console.log('  Dev : npm run dev (http://localhost:4173)');
console.log('  Test: npm test');
