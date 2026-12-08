import {createInvalidResponseError} from '../../services/api-error';

export type CampaignType=
  'FUNDRAISING'|'VOLUNTEER';

export type ContributionInput=

  |{
    campaignType:'FUNDRAISING';
    targetAmount:string;
  }

  |{
    campaignType:'VOLUNTEER';
    targetVolunteers:number;
    requirements:string;
  };

export type CampaignContribution=
  ContributionInput&{
    campaignId:string;
    createdAt:string;
    updatedAt:string;
  };

export function validAmount(value:string){

  return /^[1-9][0-9]{0,17}$/.test(value);

}

export function validVolunteers(value:string){

  return (
    /^[1-9][0-9]*$/.test(value)&&
    Number.isSafeInteger(Number(value))&&
    Number(value)<=100000
  );

}

export function formatAmount(value:string){

  return validAmount(value)

    ?BigInt(value).toLocaleString('vi-VN')+' ₫'

    :'Chưa thiết lập';

}

export function makeContribution(

  type:CampaignType,

  amount:string,

  volunteers:string,

  requirements:string

):ContributionInput{

  if(type==='FUNDRAISING'){

    if(!validAmount(amount)){

      throw Error('Mục tiêu quyên góp không hợp lệ.');

    }

    return {
      campaignType:type,
      targetAmount:amount
    };
  }

  if(
    !validVolunteers(volunteers)||
    requirements.trim().length>4000
  ){

    throw Error('Mục tiêu tình nguyện không hợp lệ.');

  }

  return {

    campaignType:type,

    targetVolunteers:Number(volunteers),

    requirements:requirements.trim()

  };
}

export function parseContribution(

  value:unknown,

  campaignId:string

):CampaignContribution|null{

  if(value===null||value===undefined){
    return null;
  }

  if(
    typeof value!=='object'||
    Array.isArray(value)
  ){
    throw createInvalidResponseError();
  }

  const r=value as Record<string,unknown>;

  if(
    r.campaignId!==campaignId||
    typeof r.createdAt!=='string'||
    typeof r.updatedAt!=='string'||
    !Number.isFinite(Date.parse(r.createdAt))||
    !Number.isFinite(Date.parse(r.updatedAt))
  ){
    throw createInvalidResponseError();
  }

  const metadata={

    campaignId,

    createdAt:r.createdAt,

    updatedAt:r.updatedAt

  };

  if(
    r.campaignType==='FUNDRAISING'&&
    typeof r.targetAmount==='string'&&
    validAmount(r.targetAmount)
  ){

    return {

      ...metadata,

      campaignType:'FUNDRAISING',

      targetAmount:r.targetAmount

    };
  }

  if(
    r.campaignType==='VOLUNTEER'&&
    typeof r.targetVolunteers==='number'&&
    validVolunteers(String(r.targetVolunteers))&&
    typeof r.requirements==='string'&&
    r.requirements.length<=4000
  ){

    return {

      ...metadata,

      campaignType:'VOLUNTEER',

      targetVolunteers:r.targetVolunteers,

      requirements:r.requirements

    };
  }

  throw createInvalidResponseError();

}

export function sameContribution(

  saved:CampaignContribution|null,

  expected:ContributionInput

):boolean{

  if(!saved)return false;

  if(
    saved.campaignType==='FUNDRAISING'&&
    expected.campaignType==='FUNDRAISING'
  ){

    return saved.targetAmount===expected.targetAmount;

  }

  if(
    saved.campaignType==='VOLUNTEER'&&
    expected.campaignType==='VOLUNTEER'
  ){

    return (

      saved.targetVolunteers===expected.targetVolunteers&&

      saved.requirements===expected.requirements

    );
  }

  return false;

}