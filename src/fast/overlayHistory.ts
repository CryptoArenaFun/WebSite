// Provided only by the ver01 entry point. The other builds keep native behavior.
interface OverlayHistory {
  overlay(name:string, show:()=>void, hide:()=>void):void;
  back():void;
  close(name:string):void;
}
export const overlayHistory:{current?:OverlayHistory}={};
