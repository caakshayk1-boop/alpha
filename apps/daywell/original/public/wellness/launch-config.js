(function(root){
const config=Object.freeze({version:1,mode:'free-beta',currency:'USD',billingEnabled:false,hardPaywallEnabled:false,freeCore:true,plans:Object.freeze({annual:Object.freeze({id:'annual',cents:2400,interval:'year'}),monthly:Object.freeze({id:'monthly',cents:399,interval:'month'})}),defaultPlan:'annual',requestedAnnualCents:2999,priceConflict:'Existing repo proposes $24/year and $3.99/month; $29.99 is not approved.',credits:Object.freeze({enabled:false,testPack:Object.freeze({id:'worksheet-3',units:3,cents:199,unit:'expanded planning worksheet'})}),policyVersion:'2026-10-29',contact:null});
root.DaywellLaunchConfig=config;
})(globalThis);
