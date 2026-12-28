// Which headlines belong on Radar's News (21 Dec 2026). The feeds carry procedural regulator notices (recovery
// certificates, attachment orders, appeals), personal-finance explainers, retail currency pages and general stories that
// only matched a search word. A story stays when it names a listed company, or when its title is about markets, the
// economy, policy or a business; procedural and explainer items go even then. Server-side, so the app's script is unchanged.
const NOISE=/recovery certificate|notice of attachment|attachment of (?:bank|demat)|release order|remittance order|appeal no\b|settlement order|\bslbc\b|compliance certificate|non-applicability|^(?:what is|what are|how to|how does|explained:)|rate today\b|(?:gold|silver|petrol|diesel) (?:rate|price)s? (?:today|in )|option chain|share price (?:today|live|target)|live (?:nse|bse|price)|money market operations|directions under section 35a|extension of (?:the )?period|horoscope|lottery|recipe|weather/i
const MARKET=/\b(?:nifty|sensex|stocks?|shares?|equit(?:y|ies)|markets?|dalal|bourses?|rupee|dollar|rbi|sebi|ipos?|bonds?|yields?|crude|oil|gold|inflation|gdp|fii|fpi|dii|results?|profit|revenue|earnings|q[1-4]|dividend|repo|rates?|fed|tariffs?|trade|exports?|imports?|banks?|crore|bps|fund|investors?|economy|fiscal|budget|gst|policy|acquire|acquisition|stake|merger|order|rating|listing|valuation)\b|%/i
export const onTopic=x=>!!x?.title&&!NOISE.test(x.title)&&(x.syms?.length>0||MARKET.test(x.title))
// The stored news and wire feeds pass the same procedural filter (28 Dec 2026), so a notice dropped here never returns from them.
export const noisy=x=>!x?.title||NOISE.test(x.title)
