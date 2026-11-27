const express = require('express');
const { EventEmitter } = require('events');

function mockRequest(app, path, method = 'GET', body = null, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = path;
    req.path = path.split('?')[0];
    req.query = {};
    req.headers = { host: 'localhost', 'content-type': 'application/json', ...headers };
    
    // Parse query params if any
    if (path.includes('?')) {
      const qStr = path.split('?')[1];
      const params = new URLSearchParams(qStr);
      for (const [k, v] of params.entries()) {
        req.query[k] = v;
      }
    }

    req.body = body || {};

    let statusCode = 200;
    const resHeaders = {};
    let resData = '';

    const res = {
      statusCode: 200,
      setHeader(name, value) {
        resHeaders[name.toLowerCase()] = value;
      },
      getHeader(name) {
        return resHeaders[name.toLowerCase()];
      },
      status(code) {
        statusCode = code;
        this.statusCode = code;
        return this;
      },
      json(data) {
        statusCode = this.statusCode || statusCode;
        resolve({ status: statusCode, data });
      },
      send(data) {
        statusCode = this.statusCode || statusCode;
        resolve({ status: statusCode, text: data });
      },
      end(data) {
        statusCode = this.statusCode || statusCode;
        resolve({ status: statusCode, text: data || resData });
      }
    };

    try {
      app(req, res);
    } catch (e) {
      reject(e);
    }
  });
}

// Test with simple express app
const testApp = express();
testApp.use(express.json());
testApp.get('/api/test', (req, res) => res.json({ ok: true, query: req.query }));

mockRequest(testApp, '/api/test?name=bangka').then(r => {
  console.log('Test result:', r);
});

