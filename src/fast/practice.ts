import {useSyncExternalStore} from 'react';

// Only the ver01 entry point installs a simulated account.
interface Practice {
  readonly enabled:boolean;
  readonly ready:boolean;
  tick(ms:number,delta:number):void;
  observe(t:number,open:number,price:number):void;
  balance():number;
  payout(side:'UP'|'DOWN',entry:number):number;
  subscribe(listener:()=>void):()=>void;
  snapshot():number;
  entryAt(t:number):{id:number;entry:number;side:'Up'|'Down'}|undefined;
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
