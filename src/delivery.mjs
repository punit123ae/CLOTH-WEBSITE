import {PIN_BY_STATE} from './pin-directory.mjs';
export const STATES=Object.freeze(Object.keys(PIN_BY_STATE));
const byState=new Map(STATES.map(s=>[s,PIN_BY_STATE[s].split(' ')])),byPin=new Map();
for(const [state,pins] of byState)for(const pin of pins){if(!byPin.has(pin))byPin.set(pin,[]);byPin.get(pin).push(state)}
export const validPin=pin=>typeof pin==='string'&&/^[1-9][0-9]{5}$/.test(pin);
export const statesForPin=pin=>validPin(pin)?byPin.get(pin)||[]:[];
export const knownPair=(state,pin)=>statesForPin(pin).includes(state);
export const pinsForState=state=>byState.get(state)||[];
// A conflicting snapshot mapping requires an explicit owner selection even in statewide mode.
export const explicitNeeded=pin=>statesForPin(pin).length>1;
export const effective=(mode,pin,rule)=>mode!=='off'&&(rule===undefined?mode==='all'&&!explicitNeeded(pin):rule===1);
