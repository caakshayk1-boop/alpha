import {discover} from './quant.mjs'
self.onmessage=e=>self.postMessage(discover(e.data))
