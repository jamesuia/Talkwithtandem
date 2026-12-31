import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {extname} from 'node:path'
const types={'.html':'text/html','.css':'text/css','.js':'text/javascript','.ttf':'font/ttf','.svg':'image/svg+xml','.txt':'text/plain'}
const flag=process.argv.indexOf('--port')
const port=Number(flag>0?process.argv[flag+1]:process.env.PORT||4173)
createServer(async(req,res)=>{
  try{
    const file=req.url.split('?')[0].replace(/^\/$/,'/index.html')
    const type=types[extname(file)]
    if(!type||!/^\/(?:fonts\/)?[\w.-]+$/.test(file))throw Error()
    const data=await readFile('dist'+file)
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-store'})
    res.end(data)
  }catch{res.writeHead(404);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('Tandem at http://127.0.0.1:'+port))
