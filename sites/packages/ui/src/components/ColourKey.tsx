/* The colour key (2 Jan 2027): the one set of colour meanings every askakshay site uses, shown under the status row.
   Same words and order as ColourKey.astro and Radar's key.mjs; styles in look/askakshay.css. */
export const COLOUR_KEY: [string, string][] = [['gain', 'Gain'], ['loss', 'Loss'], ['flat', 'Flat or closed'], ['open', 'Open'], ['wait', 'Needs a look'], ['paper', 'Paper or test']];
export function ColourKey() {
  return <p className="aa-key" aria-label="Colour key"><span className="aa-key-t">Colour key</span>{COLOUR_KEY.map(([k, label]) => <span key={k}><i data-k={k} aria-hidden="true" />{label}</span>)}</p>;
}
