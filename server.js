'use strict';
// Compatibility with older Render start commands.
if (require('node:fs').existsSync('.env')) process.loadEnvFile('.env');
require('./src/server');
