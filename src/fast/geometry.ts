export const rowHeight = 44;
export function visibleRange(count:number, top:number, height:number) {
  const size=Math.ceil(height/rowHeight);
  const first=Math.max(0,Math.min(count-size,Math.floor(top/rowHeight))-4);
  const last=Math.min(count,Math.ceil(top/rowHeight)+size+4);
  return {first,last,above:first*rowHeight,below:(count-last)*rowHeight};
}
export function shouldDismiss(distance:number, velocity:number, age:number, cancelled:boolean) {
  if(cancelled || (velocity<-.45 && age<100)) return false;
  return distance>70 || (distance>24 && velocity>.55 && age<100);
}
