import React from 'react';
import {useStore} from '../data/store';
import {Notice} from './components';
export function ModeNotice(){const {state}=useStore();return <Notice>{state.mode==='demo'?'LOCAL NOTEBOOK · stored only on this device. No scheduled delivery.':state.cloudStatus==='stale'?'CLOUD NOTEBOOK · showing an account-scoped cached read. Server unavailable; cloud changes are paused.':'CLOUD NOTEBOOK · online writes require server confirmation. Cached per account. Push delivery remains unconfigured.'}</Notice>;}
