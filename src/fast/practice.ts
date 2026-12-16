import {useSyncExternalStore} from 'react';

// Only the ver01 entry point installs a simulated account.
interface Practice {
  readonly enabled:boolean;
  readonly ready:boolean;
  tick(ms:number,delta:number):void;
  balance():number;
  slots(ms:number):{id:number;pick?:{side:'Up'|'Down';entry:number}}[];
  roundPair(ms:number):string;
  viewRound(id:number):void;
  payout(side:'UP'|'DOWN',entry:number):number;
  subscribe(listener:()=>void):()=>void;
  snapshot():number;
  position(t:number):{entry:number;side:'Up'|'Down';pl:number;manual?:boolean}|undefined;
}
export const practice:{current?:Practice}={};
const inactive=()=>0;
const noop=()=>inactive;
export function usePractice(){
  const book=practice.current;
  useSyncExternalStore(book?.subscribe??noop,book?.snapshot??inactive);
  return book?.enabled?book:undefined;
}
