import './engrave.mjs'
import './media.mjs'
import {sources,loadRaw,normal} from './dist/feed.mjs'
import {readFile,writeFile,rm} from 'node:fs/promises'
await rm(new URL('./dist/globe.mjs',import.meta.url),{force:true})
const data={}
await Promise.all(Object.keys(sources).map(async k=>{
 const dir=process.env.RADAR_FIXTURE
 data[k]=dir?normal(k,JSON.parse(await readFile(dir+'/'+k+'.json','utf8'))):await loadRaw(k)
}))
await writeFile(new URL('./dist/edition.json',import.meta.url),JSON.stringify(data))
console.log('Radar',data.screen.date,data.screen.rows.length,'companies',data.daily.engines.length+data.weekly.engines.length,'strategies')

