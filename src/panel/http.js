// The one JSON reply of the panel's HTTP surface. The route files (authorroutes, importroutes, runroutes, settingsroutes) cannot import server.js (it imports them), so the writer lives here, below all of them.

/**
 * Answer a request with a JSON body: the status `code`, the JSON text of `body`, its byte length.
 * @param {any} res the node response @param {number} code @param {any} body
 */
export function sendJson(res, code, body) {
  const text = JSON.stringify(body);
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(text) });
  res.end(text);
}
