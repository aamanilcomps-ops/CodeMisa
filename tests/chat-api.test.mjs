import {afterEach, test} from 'node:test';
import assert from 'node:assert/strict';
import chatHandler from '../pages/api/chat.js';
import codeHandler from '../pages/api/code.js';
import imageHandler from '../pages/api/image.js';

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.GEMINI_API_KEY;
const originalOpenAIKey = process.env.OPENAI_API_KEY;

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
  else process.env.GEMINI_API_KEY = originalApiKey;
  if (originalOpenAIKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalOpenAIKey;
});

function makeResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: undefined,
    setHeader(name, value) { this.headers[name] = value; return this; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

test('chat API rejects methods other than POST', async () => {
  const res = makeResponse();
  await chatHandler({method:'GET'}, res);
  assert.equal(res.statusCode, 405);
  assert.equal(res.headers.Allow, 'POST');
  assert.deepEqual(res.body, {error:'POST only'});
});

test('chat API validates message and missing Gemini configuration', async () => {
  const empty = makeResponse();
  await chatHandler({method:'POST', body:{message:'  '}}, empty);
  assert.equal(empty.statusCode, 400);

  delete process.env.GEMINI_API_KEY;
  const missingKey = makeResponse();
  await chatHandler({method:'POST', body:{message:'Hello'}}, missingKey);
  assert.equal(missingKey.statusCode, 503);
  assert.match(missingKey.body.error, /GEMINI_API_KEY/);
});

test('chat API returns Gemini reply and sends the configured key and prompt', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  let requestUrl;
  let requestBody;
  globalThis.fetch = async (url, options) => {
    requestUrl = new URL(url);
    requestBody = JSON.parse(options.body);
    return Response.json({
      candidates:[{content:{parts:[{text:'Hello back'}]}}]
    });
  };

  const res = makeResponse();
  await chatHandler({method:'POST', body:{message:'  Hello  '}}, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {reply:'Hello back'});
  assert.match(requestUrl.pathname, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(requestUrl.searchParams.get('key'), 'test-key');
  assert.deepEqual(requestBody.contents, [{parts:[{text:'Hello'}]}]);
});

test('chat API reports provider failures without returning a successful fallback', async () => {
  process.env.GEMINI_API_KEY = 'test-key';
  globalThis.fetch = async () => Response.json({
    error:{message:'Invalid API key'}
  }, {status:400});

  const res = makeResponse();
  await chatHandler({method:'POST', body:{message:'Hello'}}, res);
  assert.equal(res.statusCode, 502);
  assert.deepEqual(res.body, {error:'Invalid API key'});
});

test('code generation uses Gemini until OpenAI succeeds', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  delete process.env.OPENAI_API_KEY;
  let requestUrl;
  globalThis.fetch = async (url, options) => {
    requestUrl = new URL(url);
    assert.match(JSON.parse(options.body).contents[0].parts[0].text, /Return only complete, working code/);
    return Response.json({candidates:[{content:{parts:[{text:'console.log(\"gemini\")'}]}}]});
  };

  const res = makeResponse();
  await codeHandler({method:'POST', body:{prompt:'write code'}}, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {code:'console.log("gemini")', provider:'gemini'});
  assert.match(requestUrl.pathname, /models\/gemini-3\.5-flash-lite:generateContent$/);
  assert.equal(requestUrl.searchParams.get('key'), 'gemini-key');
});

test('working OpenAI code generation bypasses Gemini', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  process.env.OPENAI_API_KEY = 'openai-key';
  let requests = 0;
  globalThis.fetch = async (url) => {
    requests++;
    assert.match(String(url), /api\.openai\.com/);
    return Response.json({choices:[{message:{content:'console.log("openai")'}}]});
  };

  const res = makeResponse();
  await codeHandler({method:'POST', body:{prompt:'write code'}}, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {code:'console.log("openai")', provider:'openai'});
  assert.equal(requests, 1);
});

test('code generation falls back to Gemini when OpenAI is unavailable', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  process.env.OPENAI_API_KEY = 'not-working';
  const providers = [];
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    providers.push(requestUrl.hostname);
    if (requestUrl.hostname === 'api.openai.com') {
      return Response.json({error:{message:'Invalid API key'}}, {status:401});
    }
    return Response.json({candidates:[{content:{parts:[{text:'print(\"gemini\")'}]}}]});
  };

  const res = makeResponse();
  await codeHandler({method:'POST', body:{prompt:'write code'}}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.provider, 'gemini');
  assert.deepEqual(providers, ['api.openai.com', 'generativelanguage.googleapis.com']);
});

test('image generation uses Gemini when OpenAI is not configured', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  delete process.env.OPENAI_API_KEY;
  let requestUrl;
  globalThis.fetch = async (url, options) => {
    requestUrl = new URL(url);
    assert.deepEqual(JSON.parse(options.body).generationConfig.responseModalities, ['TEXT', 'IMAGE']);
    return Response.json({candidates:[{content:{parts:[{
      inlineData:{mimeType:'image/png', data:'aGVsbG8='}
    }]}}]});
  };

  const res = makeResponse();
  await imageHandler({method:'POST', body:{prompt:'a small blue bird'}}, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {url:'data:image/png;base64,aGVsbG8=', provider:'gemini'});
  assert.match(requestUrl.pathname, /gemini-2\.5-flash-image:generateContent$/);
  assert.equal(requestUrl.searchParams.get('key'), 'gemini-key');
});

test('working OpenAI image generation bypasses Gemini', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  process.env.OPENAI_API_KEY = 'openai-key';
  let requests = 0;
  globalThis.fetch = async (url) => {
    requests++;
    assert.match(String(url), /api\.openai\.com/);
    return Response.json({data:[{url:'https://images.example/generated.png'}]});
  };

  const res = makeResponse();
  await imageHandler({method:'POST', body:{prompt:'a small blue bird'}}, res);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.body, {url:'https://images.example/generated.png', provider:'openai'});
  assert.equal(requests, 1);
});

test('image generation falls back to Gemini when OpenAI is unavailable', async () => {
  process.env.GEMINI_API_KEY = 'gemini-key';
  process.env.OPENAI_API_KEY = 'not-working';
  const providers = [];
  globalThis.fetch = async (url) => {
    const requestUrl = new URL(url);
    providers.push(requestUrl.hostname);
    if (requestUrl.hostname === 'api.openai.com') {
      return Response.json({error:{message:'Invalid API key'}}, {status:401});
    }
    return Response.json({candidates:[{content:{parts:[{
      inlineData:{mimeType:'image/jpeg', data:'aW1hZ2U='}
    }]}}]});
  };

  const res = makeResponse();
  await imageHandler({method:'POST', body:{prompt:'a small blue bird'}}, res);
  assert.equal(res.statusCode, 200);
  assert.equal(res.body.provider, 'gemini');
  assert.equal(res.body.url, 'data:image/jpeg;base64,aW1hZ2U=');
  assert.deepEqual(providers, ['api.openai.com', 'generativelanguage.googleapis.com']);
});
