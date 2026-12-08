import type { Router, RequestHandler } from 'express';
import { communityReadMiddleware,communityWriteMiddleware } from '../../middlewares/community-http.middleware.js';
import { getCommunityActor } from '../../middlewares/authentication.middleware.js';
import { communityEmptyBodySchema,communityUserParamsSchema } from '../community/community.validator.js';
import { changeFriendship,getFriendshipStatus } from './friendship.service.js';
import { listFriendPeople } from './friendship-list.service.js';
// PROD-03.2C.2
const noStoreFriendship:RequestHandler=(_req,res,next)=>{
  res.setHeader('Cache-Control','private, no-store');
  res.vary('Authorization');
  next();
};

export function registerFriendshipRoutes(router:Router){
 if(process.env.FRIENDSHIP_ENABLED!=='true')return;
 router.get('/users/:userId/friendship',noStoreFriendship,...communityReadMiddleware('read','required'),async(req,res,next)=>{
  try{communityEmptyBodySchema.parse(req.query);res.json(await getFriendshipStatus(getCommunityActor(req),BigInt(communityUserParamsSchema.parse(req.params).userId)));}catch(e){next(e);}
 });
 router.post('/me/friendship-actions',noStoreFriendship,...communityWriteMiddleware('relationship','json'),async(req,res,next)=>{
  try{communityEmptyBodySchema.parse(req.query);res.json(await changeFriendship(getCommunityActor(req),req.body));}catch(e){next(e);}
 });
 for(const [path,kind] of [['/me/friends','friends'],['/me/friend-requests/incoming','incoming'],['/me/friend-requests/outgoing','outgoing'],['/me/friend-suggestions','suggestions']] as const){
  router.get(path,noStoreFriendship,...communityReadMiddleware(kind==='suggestions'?'search':'read','required'),async(req,res,next)=>{
   try{res.json(await listFriendPeople(getCommunityActor(req),kind,req.query));}catch(e){next(e);}
  });
 }
 router.get('/users/:userId/mutual-friends',noStoreFriendship,...communityReadMiddleware('read','required'),async(req,res,next)=>{
  try{res.json(await listFriendPeople(getCommunityActor(req),'mutual',req.query,BigInt(communityUserParamsSchema.parse(req.params).userId)));}catch(e){next(e);}
 });
}
