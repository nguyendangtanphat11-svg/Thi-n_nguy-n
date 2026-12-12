import {createCommunityRouter} from '../community/community-router.js';
import {communityReadMiddleware,communityWriteMiddleware} from '../../middlewares/community-http.middleware.js';
import {action,actor,id} from '../resources/controller.js';
import * as s from './service.js';

export function createVolunteerRouter(){
 return createCommunityRouter(r=>{
  const publicRead=communityReadMiddleware('read','optional'),auth=communityReadMiddleware('read','required');
  const write=communityWriteMiddleware('postWrite','json'),empty=communityWriteMiddleware('postWrite','none');
  const page={query:true},created={created:true};
  const p='/me/volunteer-profile', t='/volunteer/tasks/:taskId', reg='/volunteer/registrations/:registrationId';
  const managed='/volunteer/coordinator/tasks';
  r.get('/volunteer/skills',...publicRead,action(req=>s.skills(req.query),page));
  r.get(p,...auth,action(req=>s.profile(actor(req))));
  r.post(p,...write,action(req=>s.profile(actor(req),req.body,true),created));
  r.patch(p,...write,action(req=>s.profile(actor(req),req.body)));
  r.post(p+'/pause',...empty,action(req=>s.toggleProfile(actor(req),false)));
  r.post(p+'/resume',...empty,action(req=>s.toggleProfile(actor(req),true)));
  r.post(p+'/skills',...write,action(req=>s.changeSkill(actor(req),req.body),created));
  r.delete(p+'/skills/:skillId',...empty,action(req=>s.changeSkill(actor(req),{skillId:String(id(req,'skillId'))},true)));
  r.get('/volunteer/tasks',...publicRead,action(req=>s.tasks(req.query),page));
  r.get(t,...publicRead,action(req=>s.publicTask(id(req,'taskId'))));
  r.get('/volunteer/coordinator/options',...auth,action(req=>s.options(actor(req))));
  r.get('/volunteer/coordinator/summary',...auth,action(req=>s.summary(actor(req))));
  r.get(managed+'/:taskId',...auth,action(req=>s.managedDetail(actor(req),id(req,'taskId'))));
  r.get(managed,...auth,action(req=>s.tasks(req.query,actor(req)),page));
  r.get('/me/volunteer-tasks',...auth,(_req,res,next)=>{res.setHeader('Cache-Control','private, no-store');res.vary('Authorization');next();},action(req=>s.tasks(req.query,actor(req),true),page));
  r.post('/volunteer/tasks',...write,action(req=>s.saveTask(actor(req),req.body),created));
  r.patch(t,...write,action(req=>s.saveTask(actor(req),req.body,id(req,'taskId'))));
  r.post(t+'/state',...write,action(req=>s.transition(actor(req),id(req,'taskId'),req.body)));
  r.post(t+'/registrations',...empty,action(req=>s.register(actor(req),id(req,'taskId')),created));
  r.get(t+'/registrations',...auth,action(req=>s.registrations(actor(req),req.query,id(req,'taskId')),page));
  r.get('/me/volunteer-registrations',...auth,action(req=>s.registrations(actor(req),req.query),page));
  r.get(reg,...auth,action(req=>s.registrationAction(actor(req),id(req,'registrationId'))));
  r.post(reg+'/reviews',...write,action(req=>s.registrationAction(actor(req),id(req,'registrationId'),req.body)));
  r.post(reg+'/cancel',...empty,action(req=>s.registrationAction(actor(req),id(req,'registrationId'),undefined,true)));
  r.get(reg+'/updates',...auth,action(req=>s.updates(actor(req),id(req,'registrationId'))));
  r.post(reg+'/updates',...write,action(req=>s.updates(actor(req),id(req,'registrationId'),req.body),created));
 });
}
