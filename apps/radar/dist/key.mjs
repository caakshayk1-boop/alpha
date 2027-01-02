// The colour key under Radar's session bar (2 Jan 2027): the same words, order and colours as the other three askakshay
// sites (sites/packages/ui/src/components/ColourKey.tsx). Added once the app has drawn its session bar, and again if it redraws.
const KEY=[['gain','Gain'],['loss','Loss'],['flat','Flat or closed'],['open','Open'],['wait','Needs a look'],['paper','Paper or test']]
const html=`<p class="aa-key" aria-label="Colour key"><span class="aa-key-t">Colour key</span>${KEY.map(([k,l])=>`<span><i data-k="${k}" aria-hidden="true"></i>${l}</span>`).join('')}</p>`
function place(){
 const bar=document.querySelector('.sessionbar')
 if(!bar||bar.nextElementSibling?.classList.contains('aa-key-wrap'))return
 const w=document.createElement('div');w.className='wrap aa-key-wrap';w.innerHTML=html;bar.after(w)
}
place()
new MutationObserver(place).observe(document.getElementById('app')||document.body,{childList:true,subtree:true})
