import { cropRectangle, type ProfileCrop } from './profile-crop';
import { ApiError } from '../../services/api-error';

const invalidImage = (message: string) => new ApiError({status: null, code: 'INVALID_PROFILE_IMAGE', message});

// Normalize browser-selected images before the strict backend upload pipeline.
// Backend validation, storage ownership and publication policy remain mandatory.
export async function prepareProfileImage(file: File, slot: 'avatar' | 'cover', crop?: ProfileCrop): Promise<File> {
  const mime = file.type;
  const maxBytes = (slot === 'avatar' ? 2 : 5) * 1024 * 1024;
  if ((mime !== 'image/jpeg' && mime !== 'image/png') || file.size < 1 || file.size > maxBytes) {
    throw invalidImage(`Chọn ảnh JPEG hoặc PNG, dung lượng không quá ${slot === 'avatar' ? 2 : 5} MiB.`);
  }
  let bitmap: ImageBitmap;
  try { bitmap = await createImageBitmap(file); }
  catch { throw invalidImage('Không đọc được ảnh. Hãy chọn tệp JPEG/PNG hợp lệ.'); }
  const canvas = document.createElement('canvas');
  try {
    if (!bitmap.width || !bitmap.height || bitmap.width * bitmap.height > 40_000_000) {
      throw invalidImage('Ảnh có kích thước quá lớn. Hãy giảm độ phân giải trước khi tải.');
    }
    const maxEdge = slot === 'avatar' ? 1024 : 2560;
    const maxPixels = slot === 'avatar' ? 1024 * 1024 : 4 * 1024 * 1024;
    const region=cropRectangle(bitmap.width,bitmap.height,slot,crop);
    let scale = Math.min(1, maxEdge / Math.max(region.width, region.height), Math.sqrt(maxPixels / (region.width * region.height)));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw invalidImage('Trình duyệt không hỗ trợ xử lý ảnh.');
    for (let attempt = 0; attempt < 6; attempt++) {
      canvas.width = Math.max(1, Math.floor(region.width * scale));
      canvas.height = Math.max(1, Math.floor(region.height * scale));
      ctx.drawImage(bitmap, region.x,region.y,region.width,region.height,0,0,canvas.width,canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, mime, 0.86));
      if (blob && blob.type === mime && blob.size > 0 && blob.size <= maxBytes) {
        // Safe ASCII multipart filename; no original filename or EXIF metadata.
        return new File([blob], `${slot}.${mime === 'image/png' ? 'png' : 'jpg'}`, { type: mime });
      }
      scale *= 0.72;
    }
    throw invalidImage('Không thể chuẩn hóa ảnh trong giới hạn dung lượng. Hãy chọn ảnh khác.');
  } finally { bitmap.close(); canvas.width = 0; canvas.height = 0; }
}
