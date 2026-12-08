import type {Request,RequestHandler} from 'express';
import {getCommunityActor} from '../../middlewares/authentication.middleware.js';
import {communityEmptyBodySchema} from '../community/community.validator.js';
import {mutualAidIdSchema} from '../mutual-aid/validator.js';

export const actor=getCommunityActor;
export const id=(req:Request,key='resourceId')=>BigInt(mutualAidIdSchema.parse(req.params[key]));
export function action(run:(req:Request)=>Promise<unknown>,options:{query?:boolean;created?:boolean}={}):RequestHandler {
  return async (req,res,next)=>{
    try{
      if(!options.query)communityEmptyBodySchema.parse(req.query);
      res.status(options.created?201:200).json(await run(req));
    }catch(error){next(error);}
  };
}
