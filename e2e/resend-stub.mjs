// Stands in for the Resend API during tests, so no real email is ever sent.
import { createServer } from 'node:http';

const messages = [];

createServer(async (request, response) => {
  let body = '';
  for await (const chunk of request) body += chunk;
  response.setHeader('content-type', 'application/json');
  if (request.method === 'GET') return response.end(JSON.stringify(messages));
  const message = JSON.parse(body);
  if (message.text.includes('[refuse]')) {
    response.statusCode = 422;
    return response.end(JSON.stringify({ statusCode: 422, name: 'validation_error', message: 'Refused' }));
  }
  messages.push(message);
  response.end(JSON.stringify({ id: 'test' }));
}).listen(Number(process.env.STUB_PORT ?? 3211), '127.0.0.1');
