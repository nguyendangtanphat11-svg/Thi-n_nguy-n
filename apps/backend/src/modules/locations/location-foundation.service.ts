import {getPrismaClient} from '../../config/prisma.js';

export function locationCategoriesEnabled():boolean{

 return process.env.NODE_ENV==='development';

}

export function publicLocationDirectoryEnabled(): boolean {
 return locationCategoriesEnabled() ||
  (process.env.NODE_ENV === 'production' && process.env.PROD_COMMUNITY_READ_ENABLED === 'true');
}

export async function listLocationCategories(){

 const rows=await getPrismaClient()
  .location_categories.findMany({

   where:{
    is_active:true
   },

   select:{
    id:true,
    name:true,
    description:true
   },

   orderBy:{
    name:'asc'
   },

   take:100

  });

 return rows.map(row=>({

  id:String(row.id),

  name:row.name,

  description:row.description

 }));

}
