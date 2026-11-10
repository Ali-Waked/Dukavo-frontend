/**
 * Arab markets Dukavo's payment catalogue covers.
 *
 * The list mirrors the server's `payment_countries` seed. It is used only to
 * let a merchant pick the country where the store is legally established;
 * payment eligibility and provider coverage are always resolved server-side.
 */
export interface ArabCountry {
  code: string
  name: string
  nameAr: string
  currency: string
}

export const ARAB_COUNTRIES: ArabCountry[] = [
  { code: 'SA', name: 'Saudi Arabia', nameAr: 'المملكة العربية السعودية', currency: 'SAR' },
  { code: 'AE', name: 'United Arab Emirates', nameAr: 'الإمارات العربية المتحدة', currency: 'AED' },
  { code: 'KW', name: 'Kuwait', nameAr: 'الكويت', currency: 'KWD' },
  { code: 'BH', name: 'Bahrain', nameAr: 'البحرين', currency: 'BHD' },
  { code: 'QA', name: 'Qatar', nameAr: 'قطر', currency: 'QAR' },
  { code: 'OM', name: 'Oman', nameAr: 'عُمان', currency: 'OMR' },
  { code: 'EG', name: 'Egypt', nameAr: 'مصر', currency: 'EGP' },
  { code: 'JO', name: 'Jordan', nameAr: 'الأردن', currency: 'JOD' },
  { code: 'LB', name: 'Lebanon', nameAr: 'لبنان', currency: 'LBP' },
  { code: 'IQ', name: 'Iraq', nameAr: 'العراق', currency: 'IQD' },
  { code: 'SY', name: 'Syria', nameAr: 'سوريا', currency: 'SYP' },
  { code: 'YE', name: 'Yemen', nameAr: 'اليمن', currency: 'YER' },
  { code: 'PS', name: 'Palestine', nameAr: 'فلسطين', currency: 'ILS' },
  { code: 'LY', name: 'Libya', nameAr: 'ليبيا', currency: 'LYD' },
  { code: 'TN', name: 'Tunisia', nameAr: 'تونس', currency: 'TND' },
  { code: 'DZ', name: 'Algeria', nameAr: 'الجزائر', currency: 'DZD' },
  { code: 'MA', name: 'Morocco', nameAr: 'المغرب', currency: 'MAD' },
  { code: 'MR', name: 'Mauritania', nameAr: 'موريتانيا', currency: 'MRU' },
  { code: 'SO', name: 'Somalia', nameAr: 'الصومال', currency: 'SOS' },
  { code: 'DJ', name: 'Djibouti', nameAr: 'جيبوتي', currency: 'DJF' },
  { code: 'KM', name: 'Comoros', nameAr: 'جزر القمر', currency: 'KMF' },
  { code: 'SD', name: 'Sudan', nameAr: 'السودان', currency: 'SDG' },
]
