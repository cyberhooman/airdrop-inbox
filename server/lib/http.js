export function send(res, status, body, cache = 'no-store') {
  res.statusCode = status
  res.setHeader('content-type', 'application/json')
  res.setHeader('cache-control', cache)
  res.end(JSON.stringify(body))
}

export const isAddress = (s) => typeof s === 'string' && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)
