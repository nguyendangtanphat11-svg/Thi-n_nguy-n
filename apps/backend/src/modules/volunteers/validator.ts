import {z} from 'zod';
import {mutualAidIdSchema as id,mutualAidPageSchema as page} from '../mutual-aid/validator.js';
export const onlineActivities=['Soát lỗi tài liệu công khai','Gắn nhãn tài liệu công khai','Chuẩn hóa mục lục công khai'] as const;
export const query=page.extend({q:z.string().trim().min(1).max(100).optional(),areaId:id.optional(),status:z.enum(['OPEN','CLOSED','COMPLETED','CANCELLED']).optional()});
// CHAT04_C0406: task status and registration status are separate contracts.
export const registrationQuery=query.extend({status:z.enum(['PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED']).optional()});
export const profile=z.strictObject({areaId:id});
export const skill=z.strictObject({skillId:id});
export const task=z.strictObject({supportId:id,activity:z.enum(onlineActivities),capacity:z.number().int().min(1).max(100),
  startsAt:z.iso.datetime({precision:3}),endsAt:z.iso.datetime({precision:3})})
  .refine(x=>Date.parse(x.endsAt)>Date.parse(x.startsAt));
export const taskAction=z.strictObject({status:z.enum(['OPEN','CLOSED','COMPLETED','CANCELLED'])});
export const review=z.strictObject({status:z.enum(['APPROVED','REJECTED','COMPLETED'])});
export const update=z.strictObject({ milestone:z.enum(['Đã bắt đầu','Đang thực hiện','Đã gửi kết quả'])});
