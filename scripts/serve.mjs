// Intentionally serve the finished document only, never the repository or a run directory.
import http from 'node:http'
import fs from 'node:fs'
import './build.mjs'
const html=fs.readFileSync(new URL('../dist/index.html',import.meta.url))
const port=Number(process.env.PORT||4180)
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose a local port from 1024 to 65535')
const server=http.createServer((req,res)=>{
  if(!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(req.url)){
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':html.length,
    'X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"frame-ancestors 'none'; object-src 'none'; base-uri 'none'"})
  res.end(req.method==='HEAD'?undefined:html)
})
server.listen(port,'127.0.0.1',()=>console.log('Replay lab  http://127.0.0.1:'+port+'/'))
