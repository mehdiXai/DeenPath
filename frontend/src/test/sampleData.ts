import type { Category } from '../types/category'

export const sampleCategory: Category = {
  slug: 'travel',
  name_en: 'Travel',
  name_ar: 'السفر',
  description_en: 'Supplications and resources for journeys and travellers.',
  description_ar: 'أدعية ومصادر للسفر والمسافرين.',
  resource_types: ['dua', 'quran'],
  ummah_dua_category: 'travel',
  icon: 'Plane',
  keywords: { en: ['travel', 'journey'], ar: ['السفر', 'رحلة'] },
}
