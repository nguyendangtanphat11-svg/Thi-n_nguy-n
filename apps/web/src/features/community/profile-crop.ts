export type ProfileCrop = { enabled: boolean; x: number; y: number };
export const DEFAULT_PROFILE_CROP: ProfileCrop = Object.freeze({enabled:false,x:50,y:50});
const fraction = (n:number) => Number.isFinite(n) ? Math.min(100, Math.max(0,n))/100 : .5;
export function cropRectangle(width:number,height:number,slot:'avatar'|'cover',crop:ProfileCrop=DEFAULT_PROFILE_CROP) {
  if (!Number.isFinite(width)||!Number.isFinite(height)||width<1||height<1) throw new RangeError('Invalid image dimensions');
  if (!crop.enabled) return {x:0,y:0,width,height};
  const ratio = slot==='avatar'?1:3;
  const w=Math.min(width,height*ratio), h=Math.min(height,width/ratio);
  return {x:(width-w)*fraction(crop.x),y:(height-h)*fraction(crop.y),width:w,height:h};
}
