// Only identifiers and fixed internal destinations are used. Never trust a payload URL.
type NoticeTarget={campaignId?:string|null;type:string;postId:string|null;groupId?:string|null;groupPostId?:string|null};
type Icon = 'notifications'|'groups'|'check_circle'|'warning'|'lock'|'shield'|'campaign'|'chat_bubble'|'volunteer_activism'|'visibility_off'|'delete'|'person'|'verified_user'|'schedule'|'info';
type Destination = 'feed'|'own'|'manage'|'moderation'|'invitations'|'discover'|'mine';
type Spec = {icon:Icon;destination:Destination};
const groupEvents = {
 GROUP_JOIN_REQUESTED:{icon:'groups',destination:'manage'},
 GROUP_JOIN_APPROVED:{icon:'check_circle',destination:'feed'},
 GROUP_JOIN_REJECTED:{icon:'warning',destination:'discover'},
 GROUP_INVITATION_RECEIVED:{icon:'groups',destination:'invitations'},
 GROUP_INVITATION_ACCEPTED:{icon:'check_circle',destination:'manage'},
 GROUP_INVITATION_REJECTED:{icon:'info',destination:'manage'},
 GROUP_MEMBER_REMOVED:{icon:'person',destination:'discover'},
 GROUP_MEMBER_BANNED:{icon:'lock',destination:'discover'},
 GROUP_MEMBER_UNBANNED:{icon:'check_circle',destination:'discover'},
 GROUP_ROLE_CHANGED:{icon:'shield',destination:'feed'},
 GROUP_OWNERSHIP_TRANSFERRED:{icon:'verified_user',destination:'manage'},
 GROUP_POST_PENDING:{icon:'schedule',destination:'moderation'},
 GROUP_POST_APPROVED:{icon:'check_circle',destination:'own'},
 GROUP_POST_REJECTED:{icon:'warning',destination:'own'},
 GROUP_POST_HIDDEN:{icon:'visibility_off',destination:'own'},
 GROUP_POST_LIKED:{icon:'volunteer_activism',destination:'feed'},
 GROUP_POST_COMMENTED:{icon:'chat_bubble',destination:'feed'},
 GROUP_COMMENT_REPLIED:{icon:'chat_bubble',destination:'feed'},
 GROUP_COMMENT_HIDDEN:{icon:'visibility_off',destination:'feed'},
 GROUP_COMMENT_DELETED:{icon:'delete',destination:'feed'},
} as const satisfies Record<string,Spec>;
export function validNoticeId(x:unknown):x is string {
 return typeof x==='string'&&/^[1-9][0-9]{0,19}$/.test(x)&&BigInt(x)<=18446744073709551615n;
}
type Presentation={icon:Icon;link:{href:string;label:string}|null};
export function notificationPresentation(n:NoticeTarget):Presentation {

 // PROD-03.2C.2
 // Fixed internal routes; no raw payload URLs.

 if(n.type==='FRIEND_REQUEST'){
   return {
     icon:'person',
     link:{
       href:'/friends?tab=incoming',
       label:'Xem l\u1eddi m\u1eddi k\u1ebft b\u1ea1n'
     }
   };
 }

 if(n.type==='FRIEND_ACCEPTED'){
   return {
     icon:'check_circle',
     link:{
       href:'/friends?tab=friends',
       label:'Xem danh s\u00e1ch b\u1ea1n b\u00e8'
     }
   };
 }

 if(n.type==='MESSENGER_NEW_MESSAGE'){
   return {
     icon:'chat_bubble',
     link:{
       href:'/messages',
       label:'M\u1edf Messenger'
     }
   };
 }

 // ORG-008.5

 if(n.type==='ORGANIZATION_VERIFICATION_APPROVED'){

  return {

   icon:'verified_user',

   link:{
    href:'/organizations?view=mine',
    label:'Xem tổ chức của tôi'
   }

  };

 }

 if(n.type==='ORGANIZATION_VERIFICATION_REJECTED'){

  return {

   icon:'warning',

   link:{
    href:'/organizations?view=mine',
    label:'Xem kết quả xét duyệt'
   }

  };

 }

 // QA-MA-005.8
 // Use only fixed internal destinations.

 if(n.type==='AID_V2_SUPPORT_CREATED'){

  return {
   icon:'volunteer_activism',
   link:{
    href:'/registrations?kind=support',
    label:'Quản lý yêu cầu hỗ trợ'
   }
  };

 }

 if(n.type==='AID_V2_RESOURCE_CREATED'){

  return {
   icon:'volunteer_activism',
   link:{
    href:'/registrations?kind=resource',
    label:'Quản lý vật phẩm cho tặng'
   }
  };

 }

 if(n.type==='AID_V2_APPROVED'||
    n.type==='AID_V2_OWNER_COMPLETED'){

  return {
   icon:'check_circle',
   link:{
    href:'/registrations',
    label:'Xem hoạt động của tôi'
   }
  };

 }

 if([
  'AID_V2_REJECTED',
  'AID_V2_CANCELLED',
  'AID_V2_SOURCE_FILLED'
 ].includes(n.type)){

  return {
   icon:'info',
   link:{
    href:'/registrations',
    label:'Xem trạng thái đăng ký'
   }
  };

 }


  // ORG-SIMPLE.04.2.14.4C

  const campaignTypes=[
    'CAMPAIGN_DEMO_DONATION_RECEIVED',
    'CAMPAIGN_DEMO_VOLUNTEER_REGISTERED',
    'CAMPAIGN_DEMO_VOLUNTEER_CANCELLED',
    'CAMPAIGN_DEMO_REFERRAL_RECEIVED',
    'CAMPAIGN_DEMO_ANNOUNCEMENT_PUBLISHED',
    'CAMPAIGN_DEMO_PROGRESS_PUBLISHED',
    'CAMPAIGN_DEMO_REPORT_PUBLISHED'
  ];

  if(campaignTypes.includes(n.type)){

    const icon:Icon=
      n.type.includes('VOLUNTEER')
        ?'groups'
        :n.type.includes('DONATION')||
         n.type.includes('REFERRAL')
          ?'volunteer_activism'
          :'campaign';

    return {
      icon,
      link:validNoticeId(n.campaignId)
        ?{
          href:'/campaigns/'+n.campaignId,
          label:'Xem chiến dịch'
        }
        :null
    };

  }

 if(n.type.startsWith('AID_VOLUNTEER_'))return {icon:'volunteer_activism',link:{href:'/mutual-aid/volunteers',label:'Trung tâm tình nguyện'}};
 if(n.type.startsWith('AID_HANDOVER_'))return {icon:'volunteer_activism',link:{href:'/history',label:'Lịch sử tương trợ'}};
 if(['AID_SUPPORT_CREATED','AID_RESOURCE_CREATED','AID_APPROVED','AID_REJECTED','AID_CANCELLED'].includes(n.type))
  return {icon:'volunteer_activism',link:{href:'/registrations',label:'Hoạt động của tôi'}};
 if(Object.prototype.hasOwnProperty.call(groupEvents,n.type)){
  const spec=groupEvents[n.type as keyof typeof groupEvents];
  const {icon,destination}=spec;
  if(destination==='invitations')return {icon,link:{href:'/groups?view=invitations',label:'Xem lời mời'}};
  if(destination==='discover')return {icon,link:{href:'/groups',label:'Xem danh sách nhóm'}};
  if(!validNoticeId(n.groupId))return {icon,link:null};
  const href='/groups/'+n.groupId+(destination==='feed'?'':'?view='+destination);
  const label=destination==='own'?'Bài viết của tôi':destination==='manage'?'Quản lý nhóm':destination==='moderation'?'Kiểm duyệt nhóm':'Xem nhóm';
  return {icon,link:{href,label}};
 }
 if(n.type.startsWith('GROUP_')||!validNoticeId(n.postId))return {icon:'notifications',link:null};
 const own=['POST_PENDING','POST_REJECTED','POST_HIDDEN'].includes(n.type);
 return {icon:'notifications',link:{href:own?'/feed?view=own':'/posts/'+n.postId,label:'Xem bài viết'}};
}
