// The bridge to the iOS app (apps/ios). In a browser every call is a harmless no-op, so the web app never depends on it.
const port=()=>globalThis.webkit?.messageHandlers?.family
export const inApp=/\bAskAkshayApp\//.test(globalThis.navigator?.userAgent||'')
export const standalone=()=>!!globalThis.matchMedia?.('(display-mode: standalone)').matches||globalThis.navigator?.standalone===true
export function native(message){const p=port();if(!p)return false;try{p.postMessage(message);return true}catch{return false}}
const still=()=>globalThis.document?.body?.classList.contains('still')
export function haptic(kind='light'){
 if(still())return
 if(!native({type:'haptic',kind}))globalThis.navigator?.vibrate?.({light:8,success:[10,40,14],warning:[22,40,22]}[kind]||8)
}
