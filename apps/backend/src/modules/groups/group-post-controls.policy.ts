export const controlKeys = ["pinned", "featured", "commentsLocked"] as const;
export type ControlKey = typeof controlKeys[number];
export type ControlState = Record<ControlKey, boolean>;
export const controlPermission = {pinned:"POST_PIN",featured:"POST_FEATURE",commentsLocked:"POST_LOCK_COMMENTS"} as const;
export const emptyControls: ControlState = {pinned:false,featured:false,commentsLocked:false};
export function validDbBoolean(value:unknown):boolean {return [true,false,0,1,0n,1n].some(v=>v===value);}
export function dbBoolean(value:unknown):boolean {return value===true||value===1||value===1n;}
export function controlsEnabled(){return process.env.GROUP_POST_CONTROLS_ENABLED==="true";}
