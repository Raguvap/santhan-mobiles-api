import ShopSettings from '../models/ShopSettings.js';

const defaultSettings = {
  name: 'Santhan Mobiles',
  logo: '',
  address: '',
  phone: '',
  whatsapp: '',
  email: '',
  hours: '',
  mapUrl: '',
  instagram: '',
  facebook: '',
};

export async function getSettings(req, res) {
  const settings = await ShopSettings.findOne().lean();
  res.json({ settings: settings || defaultSettings });
}

export async function updateSettings(req, res) {
  const fields = Object.keys(defaultSettings);
  const updates = Object.fromEntries(fields.filter((field) => req.body[field] !== undefined).map((field) => [field, req.body[field]]));
  const settings = await ShopSettings.findOneAndUpdate({}, { $set: updates }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
  res.json({ settings });
}
