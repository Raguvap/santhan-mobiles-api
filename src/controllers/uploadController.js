import { getCloudinary } from '../config/cloudinary.js';
import HttpError from '../utils/HttpError.js';

export async function uploadImages(req, res) {
  if (!req.files?.length) throw new HttpError(400, 'Choose at least one image to upload.');
  const cloudinary = getCloudinary();
  const urls = await Promise.all(req.files.map((file) => new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({
      folder: req.body.folder === 'categories' ? 'santhan-mobiles/categories' : req.body.folder === 'settings' ? 'santhan-mobiles/settings' : 'santhan-mobiles/products',
      resource_type: 'image',
      allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
      transformation: [{ width: 1600, height: 1600, crop: 'limit', quality: 'auto', fetch_format: 'auto' }],
    }, (error, result) => {
      if (error) return reject(error);
      if (!result?.secure_url) return reject(new Error('Image storage did not return a URL.'));
      resolve(result.secure_url);
    });
    stream.end(file.buffer);
  })));
  res.status(201).json({ urls });
}
