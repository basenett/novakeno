// ============================================================================
// Sportsbook 4-Language Translator & Real Club/League Logo Resolver
// Supported locales: en (English), kmr (Kurdish Badini), ckb (Kurdish Sorani), ar (Arabic)
// ============================================================================

const LEAGUE_MAP = {
  'uefa champions league': { ckb: 'خولی پاڵەوانەکانی ئەوروپا', kmr: 'خولا پاڵەوانێن ئەوروپا', ar: 'دوري أبطال أوروبا' },
  'champions league': { ckb: 'خولی پاڵەوانەکانی ئەوروپا', kmr: 'خولا پاڵەوانێن ئەوروپا', ar: 'دوري أبطال أوروبا' },
  'uefa europa league': { ckb: 'خولی ئەوروپا', kmr: 'خولا ئەوروپا', ar: 'الدوري الأوروبي' },
  'europa league': { ckb: 'خولی ئەوروپا', kmr: 'خولا ئەوروپا', ar: 'الدوري الأوروبي' },
  'uefa conference league': { ckb: 'خولی کۆنفرانسی ئەوروپا', kmr: 'خولا کۆنفرانسێ ئەوروپا', ar: 'دوري المؤتمر الأوروبي' },
  'conference league': { ckb: 'خولی کۆنفرانسی ئەوروپا', kmr: 'خولا کۆنفرانسێ ئەوروپا', ar: 'دوري المؤتمر الأوروبي' },
  'premier league': { ckb: 'خولی نایاب (پرێمەرلیگ)', kmr: 'پرێمەرلیگ', ar: 'الدوري الإنجليزي الممتاز' },
  'english premier league': { ckb: 'خولی نایابی ئینگلتەرا', kmr: 'خولا ئینگلتەرا', ar: 'الدوري الإنجليزي الممتاز' },
  'championship': { ckb: 'چامپیۆنشیپی ئینگلتەرا', kmr: 'چامپیۆنشیپا ئینگلتەرا', ar: 'دوري البطولة الإنجليزية' },
  'fa cup': { ckb: 'جامی یەکێتی ئینگلتەرا', kmr: 'جاما ئینگلتەرا', ar: 'كأس الاتحاد الإنجليزي' },
  'carabao cup': { ckb: 'جامی کاراباو', kmr: 'جاما کاراباو', ar: 'كأس كاراباو' },
  'efl cup': { ckb: 'جامی کاراباو', kmr: 'جاما کاراباو', ar: 'كأس الرابطة الإنجليزية' },
  'la liga': { ckb: 'لا لیگا (ئیسپانیا)', kmr: 'لا لیگا (ئیسپانیا)', ar: 'الدوري الإسباني (لا ليغا)' },
  'laliga': { ckb: 'لا لیگا (ئیسپانیا)', kmr: 'لا لیگا (ئیسپانیا)', ar: 'الدوري الإسباني (لا ليغا)' },
  'copa del rey': { ckb: 'جامی شای ئیسپانیا', kmr: 'جاما شاهێ ئیسپانیا', ar: 'كأس ملك إسبانيا' },
  'serie a': { ckb: 'سێریا ئەی', kmr: 'سێریا ئەی', ar: 'الدوري الإيطالي' },
  'serie b': { ckb: 'سێریا بی', kmr: 'سێریا بی', ar: 'الدوري الإيطالي الدرجة الثانية' },
  'coppa italia': { ckb: 'جامی ئیتاڵیا', kmr: 'جاما ئیتاڵیا', ar: 'كأس إيطاليا' },
  'bundesliga': { ckb: 'بۆندسلیگا (ئەڵمانیا)', kmr: 'بۆندسلیگا (ئەڵمانیا)', ar: 'الدوري الألماني' },
  '2. bundesliga': { ckb: 'بۆندسلیگای دووەم', kmr: 'بۆندسلیگا یا دویێ', ar: 'الدوري الألماني الدرجة الثانية' },
  'dfb-pokal': { ckb: 'جامی ئەڵمانیا', kmr: 'جاما ئەڵمانیا', ar: 'كأس ألمانيا' },
  'ligue 1': { ckb: 'لیگ ١ (فەرەنسا)', kmr: 'لیگ ١ (فەرەنسا)', ar: 'الدوري الفرنسي' },
  'coupe de france': { ckb: 'جامی فەرەنسا', kmr: 'جاما فەرەنسا', ar: 'كأس فرنسا' },
  'iraq stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraqi premier league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraq cup': { ckb: 'جامی عێراق', kmr: 'جاما عێراقێ', ar: 'كأس العراق' },
  'saudi pro league': { ckb: 'خولی پیشەگەرانی سعودیە', kmr: 'خولا سعودیە', ar: 'دوري روشن السعودي' },
  'professional league': { ckb: 'خولی پیشەگەرانی سعودیە', kmr: 'خولا پیشەگەران', ar: 'دوري المحترفين السعودي' },
  'arabian gulf league': { ckb: 'خولی کەنداوی عەرەبی', kmr: 'خولا ئیماراتێ', ar: 'دوري أدنوك للمحترفين' },
  'süper lig': { ckb: 'سوپەرلیگی تورکیا', kmr: 'سوپەرلیگا تورکیا', ar: 'الدوري التركي الممتاز' },
  'super lig': { ckb: 'سوپەرلیگی تورکیا', kmr: 'سوپەرلیگا تورکیا', ar: 'الدوري التركي الممتاز' },
  'eredivisie': { ckb: 'خولی هۆڵەندا', kmr: 'خولا هۆڵەندا', ar: 'الدوري الهولندي' },
  'primeira liga': { ckb: 'خولی پورتوگال', kmr: 'خولا پورتوگالێ', ar: 'الدوري البرتغالي' },
  'série a': { ckb: 'خولی بەڕازیل', kmr: 'خولا بەڕازیلێ', ar: 'الدوري البرازيلي' },
  'liga profesional': { ckb: 'خولی ئەرجەنتین', kmr: 'خولا ئەرجەنتینێ', ar: 'الدوري الأرجنتيني' },
  'liga mx': { ckb: 'خولی مەکسیک', kmr: 'خولا مەکسیکێ', ar: 'الدوري المكسيكي' },
  'mls': { ckb: 'خولی ئەمریکا (MLS)', kmr: 'خولا ئەمریکا (MLS)', ar: 'الدوري الأمريكي (MLS)' },
  'world cup': { ckb: 'جامی جیهان', kmr: 'جاما جیهانێ', ar: 'كأس العالم' },
  'afc champions league': { ckb: 'خولی پاڵەوانەکانی ئاسیا', kmr: 'خولا پاڵەوانێن ئاسیا', ar: 'دوري أبطال آسيا' },
  'asian cup': { ckb: 'جامی ئاسیا', kmr: 'جاما ئاسیا', ar: 'كأس آسيا' },
  'euro': { ckb: 'جامی نەتەوەکانی ئەوروپا', kmr: 'جاما ئەوروپا (یۆرۆ)', ar: 'بطولة أمم أوروبا (يورو)' },
  'copa america': { ckb: 'کۆپا ئەمریکا', kmr: 'کۆپا ئەمریکا', ar: 'كوبا أمريكا' },
  'nations league': { ckb: 'خولی نەتەوەکان', kmr: 'خولا نەتەوەکان', ar: 'دوري الأمم الأوروبية' },
  'club friendlies': { ckb: 'یارییە دۆستانەکانی یانەکان', kmr: 'یاریێن دۆستانە', ar: 'مباريات ودية للأندية' },
  'international friendlies': { ckb: 'یارییە دۆستانە نێودەوڵەتییەکان', kmr: 'یاریێن دۆستانێن نێودەوڵەتی', ar: 'مباريات دولية ودية' },
  'live match': { ckb: 'یاریی ڕاستەوخۆ', kmr: 'یارییا لایڤ', ar: 'مباراة مباشرة' }
};

const COUNTRY_MAP = {
  europe: { ckb: 'ئەوروپا', kmr: 'ئەوروپا', ar: 'أوروبا' },
  world: { ckb: 'جیهان', kmr: 'جیهان', ar: 'العالم' },
  international: { ckb: 'نێودەوڵەتی', kmr: 'نێودەوڵەتی', ar: 'دولي' },
  england: { ckb: 'ئینگلتەرا', kmr: 'ئینگلتەرا', ar: 'إنجلترا' },
  spain: { ckb: 'ئیسپانیا', kmr: 'ئیسپانیا', ar: 'إسبانيا' },
  italy: { ckb: 'ئیتاڵیا', kmr: 'ئیتاڵیا', ar: 'إيطاليا' },
  germany: { ckb: 'ئەڵمانیا', kmr: 'ئەڵمانیا', ar: 'ألمانيا' },
  france: { ckb: 'فەرەنسا', kmr: 'فەرەنسا', ar: 'فرنسا' },
  iraq: { ckb: 'عێراق', kmr: 'عێراق', ar: 'العراق' },
  'saudi arabia': { ckb: 'سعودیە', kmr: 'سعودیە', ar: 'السعودية' },
  'united arab emirates': { ckb: 'ئیمارات', kmr: 'ئیمارات', ar: 'الإمارات' },
  qatar: { ckb: 'قەتەر', kmr: 'قەتەر', ar: 'قطر' },
  egypt: { ckb: 'میسر', kmr: 'میسر', ar: 'مصر' },
  algeria: { ckb: 'جەزائیر', kmr: 'جەزائیر', ar: 'الجزائر' },
  morocco: { ckb: 'مەغریب', kmr: 'مەغریب', ar: 'المغرب' },
  turkey: { ckb: 'تورکیا', kmr: 'تورکیا', ar: 'تركيا' },
  netherlands: { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'هولندا' },
  portugal: { ckb: 'پورتوگال', kmr: 'پورتوگال', ar: 'البرتغال' },
  brazil: { ckb: 'بەڕازیل', kmr: 'بەڕازیل', ar: 'البرازيل' },
  argentina: { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتين' },
  colombia: { ckb: 'کۆڵۆمبیا', kmr: 'کۆڵۆمبیا', ar: 'كولومبيا' },
  mexico: { ckb: 'مەکسیک', kmr: 'مەکسیک', ar: 'المكسيك' },
  usa: { ckb: 'ئەمریکا', kmr: 'ئەمریکا', ar: 'الولايات المتحدة' },
  india: { ckb: 'هیندستان', kmr: 'هیندستان', ar: 'الهند' },
  iran: { ckb: 'ئێران', kmr: 'ئێران', ar: 'إيران' },
  jordan: { ckb: 'ئوردن', kmr: 'ئوردن', ar: 'الأردن' },
  scotland: { ckb: 'سکۆتلەندا', kmr: 'سکۆتلەندا', ar: 'إسكتلندا' },
  belgium: { ckb: 'بەلجیکا', kmr: 'بەلجیکا', ar: 'بلجيكا' },
  austria: { ckb: 'نەمسا', kmr: 'نەمسا', ar: 'النمسا' },
  switzerland: { ckb: 'سویسرا', kmr: 'سویسرا', ar: 'سويسرا' },
  greece: { ckb: 'یۆنان', kmr: 'یۆنان', ar: 'اليونان' },
  russia: { ckb: 'ڕوسیا', kmr: 'ڕوسیا', ar: 'روسيا' },
  japan: { ckb: 'ژاپۆن', kmr: 'ژاپۆن', ar: 'اليابان' }
};

const TEAM_MAP = {
  // Iraqi & Kurdish Clubs
  'erbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'erbil sc': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'arbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'newroz': { ckb: 'نەورۆز', kmr: 'نەورۆز', ar: 'نوروز' },
  'newroz sc': { ckb: 'نەورۆز', kmr: 'نەورۆز', ar: 'نوروز' },
  'zakho': { ckb: 'زاخۆ', kmr: 'زاخۆ', ar: 'زاخو' },
  'zakho sc': { ckb: 'زاخۆ', kmr: 'زاخۆ', ar: 'زاخو' },
  'duhok': { ckb: 'دهۆک', kmr: 'دهۆک', ar: 'دهوك' },
  'duhok sc': { ckb: 'دهۆک', kmr: 'دهۆک', ar: 'دهوك' },
  'al zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'al-zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'al quwa al jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al-quwa al-jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'air force club': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al shorta': { ckb: 'شورتە', kmr: 'شورتە', ar: 'الشرطة' },
  'al-shorta': { ckb: 'شورتە', kmr: 'شورتە', ar: 'الشرطة' },
  'al talaba': { ckb: 'تەڵەبە', kmr: 'تەڵەبە', ar: 'الطلبة' },
  'al-talaba': { ckb: 'تەڵەبە', kmr: 'تەڵەبە', ar: 'الطلبة' },
  'al karkh': { ckb: 'کەرخ', kmr: 'کەرخ', ar: 'الكرخ' },
  'al minaa': { ckb: 'مینا', kmr: 'مینا', ar: 'الميناء' },
  'al najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'karbala': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'al naft': { ckb: 'نەفت', kmr: 'نەفت', ar: 'النفط' },
  'naft al wasat': { ckb: 'نەفتی ناوەڕاست', kmr: 'نەفت ئەلوەسەت', ar: 'نفط الوسط' },
  'naft al basra': { ckb: 'نەفتی بەسرە', kmr: 'نەفت ئەلبەسرە', ar: 'نفط البصرة' },
  'naft maysan': { ckb: 'نەفتی میسان', kmr: 'نەفت میسان', ar: 'نفط ميسان' },
  'al kahrabaa': { ckb: 'کارەبا', kmr: 'کارەبا', ar: 'الكهرباء' },
  'al hudood': { ckb: 'حدود', kmr: 'حدود', ar: 'الحدود' },
  'al qasim': { ckb: 'قاسم', kmr: 'قاسم', ar: 'القاسم' },
  'al karma': { ckb: 'کەرمە', kmr: 'کەرمە', ar: 'الكرمة' },
  'diyala': { ckb: 'دیالە', kmr: 'دیالە', ar: 'ديالى' },
  // Europe — Spain
  'real madrid': { ckb: 'ڕیاڵ مەدرید', kmr: 'ڕیاڵ مەدرید', ar: 'ريال مدريد' },
  'barcelona': { ckb: 'بەرشەلۆنە', kmr: 'بەرشەلۆنە', ar: 'برشلونة' },
  'fc barcelona': { ckb: 'بەرشەلۆنە', kmr: 'بەرشەلۆنە', ar: 'برشلونة' },
  'atletico madrid': { ckb: 'ئاتلەتیکۆ مەدرید', kmr: 'ئاتلەتیکۆ مەدرید', ar: 'أتلتيكو مدريد' },
  'sevilla': { ckb: 'سێڤییا', kmr: 'سێڤییا', ar: 'إشبيلية' },
  'valencia': { ckb: 'ڤالێنسیا', kmr: 'ڤالێنسیا', ar: 'فالنسيا' },
  'villarreal': { ckb: 'ڤیاڕیاڵ', kmr: 'ڤیاڕیاڵ', ar: 'فياريال' },
  'real sociedad': { ckb: 'ڕیاڵ سۆسیداد', kmr: 'ڕیاڵ سۆسیداد', ar: 'ريال سوسيداد' },
  'real betis': { ckb: 'ڕیاڵ بێتیس', kmr: 'ڕیاڵ بێتیس', ar: 'ريال بيتيس' },
  'athletic bilbao': { ckb: 'ئاتلەتیک بیلباو', kmr: 'ئاتلەتیک بیلباو', ar: 'أتلتيك بيلباو' },
  'athletic club': { ckb: 'ئاتلەتیک بیلباو', kmr: 'ئاتلەتیک بیلباو', ar: 'أتلتيك بيلباو' },
  'girona': { ckb: 'جیرۆنا', kmr: 'جیرۆنا', ar: 'جيرونا' },
  'osasuna': { ckb: 'ئۆساسۆنا', kmr: 'ئۆساسۆنا', ar: 'أوساسونا' },
  'getafe': { ckb: 'خێتافێ', kmr: 'خێتافێ', ar: 'خيتافي' },
  'celta vigo': { ckb: 'سێلتا ڤیگۆ', kmr: 'سێلتا ڤیگۆ', ar: 'سيلتا فيغو' },
  // England
  'arsenal': { ckb: 'ئارسناڵ', kmr: 'ئارسناڵ', ar: 'أرسنال' },
  'manchester city': { ckb: 'مانچستەر سیتی', kmr: 'مانچستەر سیتی', ar: 'مانشستر سيتي' },
  'man city': { ckb: 'مانچستەر سیتی', kmr: 'مانچستەر سیتی', ar: 'مانشستر سيتي' },
  'manchester united': { ckb: 'مانچستەر یونایتد', kmr: 'مانچستەر یونایتد', ar: 'مانشستر يونايتد' },
  'man united': { ckb: 'مانچستەر یونایتد', kmr: 'مانچستەر یونایتد', ar: 'مانشستر يونايتد' },
  'liverpool': { ckb: 'لیڤەرپوول', kmr: 'لیڤەرپوول', ar: 'ليفربول' },
  'chelsea': { ckb: 'چێڵسی', kmr: 'چێڵسی', ar: 'تشيلسي' },
  'tottenham': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'tottenham hotspur': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'newcastle': { ckb: 'نیوکاسڵ', kmr: 'نیوکاسڵ', ar: 'نيوكاسل' },
  'newcastle utd': { ckb: 'نیوکاسڵ یونایتد', kmr: 'نیوکاسڵ', ar: 'نيوكاسل يونايتد' },
  'newcastle united': { ckb: 'نیوکاسڵ یونایتد', kmr: 'نیوکاسڵ', ar: 'نيوكاسل يونايتد' },
  'aston villa': { ckb: 'ئاستۆن ڤێلا', kmr: 'ئاستۆن ڤێلا', ar: 'أستون فيلا' },
  'west ham': { ckb: 'وێستهام', kmr: 'وێستهام', ar: 'وست هام' },
  'west ham united': { ckb: 'وێستهام یونایتد', kmr: 'وێستهام', ar: 'وست هام يونايتد' },
  'brighton': { ckb: 'برایتۆن', kmr: 'برایتۆن', ar: 'برايتون' },
  'everton': { ckb: 'ئێڤەرتۆن', kmr: 'ئێڤەرتۆن', ar: 'إيفرتون' },
  'crystal palace': { ckb: 'کریستال پاڵاس', kmr: 'کریستال پاڵاس', ar: 'كريستال بالاس' },
  'fulham': { ckb: 'فولهام', kmr: 'فولهام', ar: 'فولهام' },
  'brentford': { ckb: 'برێنتفۆرد', kmr: 'برێنتفۆرد', ar: 'برينتفورد' },
  'nottingham forest': { ckb: 'نۆتینگهام فۆرێست', kmr: 'نۆتینگهام', ar: 'نوتنغهام فورست' },
  'wolves': { ckb: 'وۆڵڤەرهامپتۆن', kmr: 'وۆڵڤز', ar: 'وولفرهامبتون' },
  'wolverhampton': { ckb: 'وۆڵڤەرهامپتۆن', kmr: 'وۆڵڤز', ar: 'وولفرهامبتون' },
  'bournemouth': { ckb: 'بۆرنمۆس', kmr: 'بۆرنمۆس', ar: 'بورنموث' },
  'leicester': { ckb: 'لێستەر سیتی', kmr: 'لێستەر', ar: 'ليستر سيتي' },
  // Italy
  'inter': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'inter milan': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'ac milan': { ckb: 'ئەیسی میلان', kmr: 'ئەیسی میلان', ar: 'ميلان' },
  'milan': { ckb: 'ئەیسی میلان', kmr: 'ئەیسی میلان', ar: 'ميلان' },
  'juventus': { ckb: 'یوڤێنتۆس', kmr: 'یوڤێنتۆس', ar: 'يوفنتوس' },
  'napoli': { ckb: 'ناپۆلی', kmr: 'ناپۆلی', ar: 'نابولي' },
  'roma': { ckb: 'ڕۆما', kmr: 'ڕۆما', ar: 'روما' },
  'as roma': { ckb: 'ڕۆما', kmr: 'ڕۆما', ar: 'روما' },
  'lazio': { ckb: 'لازیۆ', kmr: 'لازیۆ', ar: 'لاتسيو' },
  'atalanta': { ckb: 'ئاتالانتا', kmr: 'ئاتالانتا', ar: 'أتالانتا' },
  'fiorentina': { ckb: 'فیۆرێنتینا', kmr: 'فیۆرێنتینا', ar: 'فيورنتينا' },
  'bologna': { ckb: 'بۆڵۆنیا', kmr: 'بۆڵۆنیا', ar: 'بولونيا' },
  'torino': { ckb: 'تۆرینۆ', kmr: 'تۆرینۆ', ar: 'تورينو' },
  // Germany
  'bayern munich': { ckb: 'بایەرن میونشن', kmr: 'بایەرن میونشن', ar: 'بايرن ميونخ' },
  'fc bayern munich': { ckb: 'بایەرن میونشن', kmr: 'بایەرن میونشن', ar: 'بايرن ميونخ' },
  'borussia dortmund': { ckb: 'بۆروسیا دۆرتمۆند', kmr: 'دۆرتمۆند', ar: 'بوروسيا دورتموند' },
  'dortmund': { ckb: 'دۆرتمۆند', kmr: 'دۆرتمۆند', ar: 'بوروسيا دورتموند' },
  'bayer leverkusen': { ckb: 'بایەر لیڤەرکوزن', kmr: 'لیڤەرکوزن', ar: 'باير ليفركوزن' },
  'rb leipzig': { ckb: 'لایپزیگ', kmr: 'لایپزیگ', ar: 'لايبزيغ' },
  'eintracht frankfurt': { ckb: 'فرانکفۆرت', kmr: 'فرانکفۆرت', ar: 'آينتراخت فرانكفورت' },
  'vfb stuttgart': { ckb: 'شتوتگارت', kmr: 'شتوتگارت', ar: 'شتوتغارت' },
  'stuttgart': { ckb: 'شتوتگارت', kmr: 'شتوتگارت', ar: 'شتوتغارت' },
  // France, Netherlands, Portugal, Turkey
  'psg': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'paris saint-germain': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'paris saint germain': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'marseille': { ckb: 'مارسێلیا', kmr: 'مارسێلیا', ar: 'أولمبيك مرسيليا' },
  'monaco': { ckb: 'مۆناکۆ', kmr: 'مۆناکۆ', ar: 'موناكو' },
  'lyon': { ckb: 'لیۆن', kmr: 'لیۆن', ar: 'ليون' },
  'lille': { ckb: 'لیل', kmr: 'لیل', ar: 'ليل' },
  'ajax': { ckb: 'ئەیاکس', kmr: 'ئەیاکس', ar: 'أياكس' },
  'psv': { ckb: 'پی ئێس ڤی', kmr: 'پی ئێس ڤی', ar: 'آيندهوفن' },
  'feyenoord': { ckb: 'فێینۆرد', kmr: 'فێینۆرد', ar: 'فينورد' },
  'benfica': { ckb: 'بێنفیکا', kmr: 'بێنفیکا', ar: 'بنفيكا' },
  'porto': { ckb: 'پۆرتۆ', kmr: 'پۆرتۆ', ar: 'بورتو' },
  'fc porto': { ckb: 'پۆرتۆ', kmr: 'پۆرتۆ', ar: 'بورتو' },
  'sporting cp': { ckb: 'سپۆرتینگ لشبۆنە', kmr: 'سپۆرتینگ لشبۆنە', ar: 'سبورتينغ لشبونة' },
  'galatasaray': { ckb: 'گالاتاسەرای', kmr: 'گالاتاسەرای', ar: 'غلطة سراي' },
  'fenerbahce': { ckb: 'فەنەرباخچە', kmr: 'فەنەرباخچە', ar: 'فنربخشة' },
  'besiktas': { ckb: 'بەشیکتاش', kmr: 'بەشیکتاش', ar: 'بشكتاش' },
  'trabzonspor': { ckb: 'ترابزۆنسپۆر', kmr: 'ترابزۆنسپۆر', ar: 'طرابزون سبور' },
  // Saudi & Egypt
  'al hilal': { ckb: 'هیلال', kmr: 'هیلال', ar: 'الهلال' },
  'al nassr': { ckb: 'نەسر', kmr: 'نەسر', ar: 'النصر' },
  'al ittihad': { ckb: 'ئیتیحاد', kmr: 'ئیتیحاد', ar: 'الاتحاد' },
  'al ahli': { ckb: 'ئەهلی', kmr: 'ئەهلی', ar: 'الأهلي' },
  'al shabab': { ckb: 'شەباب', kmr: 'شەباب', ar: 'الشباب' },
  'zamalek': { ckb: 'زەمالیک', kmr: 'زەمالیک', ar: 'الزمالك' },
  // National teams
  'iraq': { ckb: 'عێراق', kmr: 'عێراق', ar: 'العراق' },
  'spain': { ckb: 'ئیسپانیا', kmr: 'ئیسپانیا', ar: 'إسبانيا' },
  'france': { ckb: 'فەرەنسا', kmr: 'فەرەنسا', ar: 'فرنسا' },
  'england': { ckb: 'ئینگلتەرا', kmr: 'ئینگلتەرا', ar: 'إنجلترا' },
  'germany': { ckb: 'ئەڵمانیا', kmr: 'ئەڵمانیا', ar: 'ألمانيا' },
  'italy': { ckb: 'ئیتاڵیا', kmr: 'ئیتاڵیا', ar: 'إيطاليا' },
  'brazil': { ckb: 'بەڕازیل', kmr: 'بەڕازیل', ar: 'البرازيل' },
  'argentina': { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتين' },
  'portugal': { ckb: 'پورتوگال', kmr: 'پورتوگال', ar: 'البرتغال' },
  'netherlands': { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'هولندا' }
};

// Known ESPN team logo URLs for instant crisp crests (zero latency fallback!)
const KNOWN_TEAM_LOGOS = {
  'real madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/86.png',
  'barcelona': 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  'fc barcelona': 'https://a.espncdn.com/i/teamlogos/soccer/500/83.png',
  'atletico madrid': 'https://a.espncdn.com/i/teamlogos/soccer/500/1068.png',
  'sevilla': 'https://a.espncdn.com/i/teamlogos/soccer/500/243.png',
  'valencia': 'https://a.espncdn.com/i/teamlogos/soccer/500/94.png',
  'villarreal': 'https://a.espncdn.com/i/teamlogos/soccer/500/102.png',
  'real sociedad': 'https://a.espncdn.com/i/teamlogos/soccer/500/89.png',
  'real betis': 'https://a.espncdn.com/i/teamlogos/soccer/500/244.png',
  'athletic bilbao': 'https://a.espncdn.com/i/teamlogos/soccer/500/93.png',
  'girona': 'https://a.espncdn.com/i/teamlogos/soccer/500/9812.png',
  'arsenal': 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png',
  'manchester city': 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  'man city': 'https://a.espncdn.com/i/teamlogos/soccer/500/382.png',
  'manchester united': 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
  'man united': 'https://a.espncdn.com/i/teamlogos/soccer/500/360.png',
  'liverpool': 'https://a.espncdn.com/i/teamlogos/soccer/500/364.png',
  'chelsea': 'https://a.espncdn.com/i/teamlogos/soccer/500/363.png',
  'tottenham': 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png',
  'tottenham hotspur': 'https://a.espncdn.com/i/teamlogos/soccer/500/367.png',
  'newcastle': 'https://a.espncdn.com/i/teamlogos/soccer/500/361.png',
  'newcastle utd': 'https://a.espncdn.com/i/teamlogos/soccer/500/361.png',
  'newcastle united': 'https://a.espncdn.com/i/teamlogos/soccer/500/361.png',
  'aston villa': 'https://a.espncdn.com/i/teamlogos/soccer/500/362.png',
  'west ham': 'https://a.espncdn.com/i/teamlogos/soccer/500/371.png',
  'brighton': 'https://a.espncdn.com/i/teamlogos/soccer/500/331.png',
  'everton': 'https://a.espncdn.com/i/teamlogos/soccer/500/368.png',
  'crystal palace': 'https://a.espncdn.com/i/teamlogos/soccer/500/384.png',
  'fulham': 'https://a.espncdn.com/i/teamlogos/soccer/500/370.png',
  'brentford': 'https://a.espncdn.com/i/teamlogos/soccer/500/337.png',
  'nottingham forest': 'https://a.espncdn.com/i/teamlogos/soccer/500/393.png',
  'bournemouth': 'https://a.espncdn.com/i/teamlogos/soccer/500/349.png',
  'inter': 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
  'inter milan': 'https://a.espncdn.com/i/teamlogos/soccer/500/110.png',
  'ac milan': 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',
  'milan': 'https://a.espncdn.com/i/teamlogos/soccer/500/103.png',
  'juventus': 'https://a.espncdn.com/i/teamlogos/soccer/500/111.png',
  'napoli': 'https://a.espncdn.com/i/teamlogos/soccer/500/114.png',
  'roma': 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
  'as roma': 'https://a.espncdn.com/i/teamlogos/soccer/500/104.png',
  'lazio': 'https://a.espncdn.com/i/teamlogos/soccer/500/112.png',
  'atalanta': 'https://a.espncdn.com/i/teamlogos/soccer/500/105.png',
  'fiorentina': 'https://a.espncdn.com/i/teamlogos/soccer/500/109.png',
  'bayern munich': 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
  'fc bayern munich': 'https://a.espncdn.com/i/teamlogos/soccer/500/132.png',
  'borussia dortmund': 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
  'dortmund': 'https://a.espncdn.com/i/teamlogos/soccer/500/124.png',
  'bayer leverkusen': 'https://a.espncdn.com/i/teamlogos/soccer/500/131.png',
  'rb leipzig': 'https://a.espncdn.com/i/teamlogos/soccer/500/11420.png',
  'psg': 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
  'paris saint-germain': 'https://a.espncdn.com/i/teamlogos/soccer/500/160.png',
  'marseille': 'https://a.espncdn.com/i/teamlogos/soccer/500/176.png',
  'monaco': 'https://a.espncdn.com/i/teamlogos/soccer/500/174.png',
  'lyon': 'https://a.espncdn.com/i/teamlogos/soccer/500/167.png',
  'ajax': 'https://a.espncdn.com/i/teamlogos/soccer/500/139.png',
  'psv': 'https://a.espncdn.com/i/teamlogos/soccer/500/148.png',
  'feyenoord': 'https://a.espncdn.com/i/teamlogos/soccer/500/142.png',
  'benfica': 'https://a.espncdn.com/i/teamlogos/soccer/500/1929.png',
  'porto': 'https://a.espncdn.com/i/teamlogos/soccer/500/437.png',
  'sporting cp': 'https://a.espncdn.com/i/teamlogos/soccer/500/2250.png',
  'galatasaray': 'https://a.espncdn.com/i/teamlogos/soccer/500/432.png',
  'fenerbahce': 'https://a.espncdn.com/i/teamlogos/soccer/500/436.png',
  'besiktas': 'https://a.espncdn.com/i/teamlogos/soccer/500/434.png',
  'al hilal': 'https://a.espncdn.com/i/teamlogos/soccer/500/929.png',
  'al nassr': 'https://a.espncdn.com/i/teamlogos/soccer/500/17791.png'
};

const KNOWN_LEAGUE_LOGOS = {
  'uefa.champions': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2.png',
  'champions_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2.png',
  'uefa.europa': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png',
  'europa_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2310.png',
  'uefa.europa.conf': 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png',
  'conference_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/20296.png',
  'eng.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png',
  'england_premier_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/23.png',
  'esp.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/15.png',
  'spain_la_liga': 'https://a.espncdn.com/i/leaguelogos/soccer/500/15.png',
  'ita.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png',
  'italy_serie_a': 'https://a.espncdn.com/i/leaguelogos/soccer/500/12.png',
  'ger.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/10.png',
  'germany_bundesliga': 'https://a.espncdn.com/i/leaguelogos/soccer/500/10.png',
  'fra.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/9.png',
  'france_ligue_1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/9.png',
  'ned.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/11.png',
  'netherlands_eredivisie': 'https://a.espncdn.com/i/leaguelogos/soccer/500/11.png',
  'por.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/14.png',
  'portugal_primeira_liga': 'https://a.espncdn.com/i/leaguelogos/soccer/500/14.png',
  'tur.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/18.png',
  'turkey_super_lig': 'https://a.espncdn.com/i/leaguelogos/soccer/500/18.png',
  'usa.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/19.png',
  'usa_mls': 'https://a.espncdn.com/i/leaguelogos/soccer/500/19.png',
  'ksa.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2488.png',
  'saudi_arabia_professional_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/2488.png',
  'bra.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/85.png',
  'brazil_serie_a': 'https://a.espncdn.com/i/leaguelogos/soccer/500/85.png',
  'arg.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/1.png',
  'argentina_liga_profesional': 'https://a.espncdn.com/i/leaguelogos/soccer/500/1.png',
  'mex.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/22.png',
  'mexico_liga_mx': 'https://a.espncdn.com/i/leaguelogos/soccer/500/22.png'
};

// Runtime logo cache learned automatically from ESPN/SofaScore feeds
const _runtimeTeamLogoCache = new Map();
const _runtimeLeagueLogoCache = new Map();

export function registerLiveTeamLogo(name, url) {
  const k = normKey(name);
  const u = String(url || '').trim();
  if (k && /^https?:\/\//i.test(u)) _runtimeTeamLogoCache.set(k, u);
}

export function registerLiveLeagueLogo(slugOrName, url) {
  const k = normKey(slugOrName);
  const u = String(url || '').trim();
  if (k && /^https?:\/\//i.test(u)) _runtimeLeagueLogoCache.set(k, u);
}

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9.\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function resolveTeamLogoUrl(team) {
  const existing = String(team?.logo || '').trim();
  if (/^https?:\/\//i.test(existing)) return existing;
  const rawName = String(team?.name || team?.shortName || '');
  const k = normKey(rawName);
  if (_runtimeTeamLogoCache.has(k)) return _runtimeTeamLogoCache.get(k);
  if (KNOWN_TEAM_LOGOS[k]) return KNOWN_TEAM_LOGOS[k];
  const stripped = k.replace(/\b(fc|sc|cf|ac|afc|club)\b/g, '').replace(/\s+/g, ' ').trim();
  if (_runtimeTeamLogoCache.has(stripped)) return _runtimeTeamLogoCache.get(stripped);
  if (KNOWN_TEAM_LOGOS[stripped]) return KNOWN_TEAM_LOGOS[stripped];
  // SofaScore direct team crest when team id carries sfh_/sfa_ prefix
  const tid = String(team?.id || '');
  const sfMatch = tid.match(/^sf[ha]_(\d+)$/);
  if (sfMatch) return `https://api.sofascore1.com/api/v1/team/${sfMatch[1]}/image`;
  return '';
}

export function resolveLeagueLogoUrl(matchOrLeague) {
  const existing = String(matchOrLeague?.leagueLogo || matchOrLeague?.logo || '').trim();
  if (/^https?:\/\//i.test(existing)) return existing;
  const slug = String(matchOrLeague?.leagueSlug || matchOrLeague?.slug || matchOrLeague?.key || '').toLowerCase().trim();
  if (KNOWN_LEAGUE_LOGOS[slug]) return KNOWN_LEAGUE_LOGOS[slug];
  const nameKey = normKey(matchOrLeague?.leagueName || matchOrLeague?.name || '');
  if (_runtimeLeagueLogoCache.has(slug)) return _runtimeLeagueLogoCache.get(slug);
  if (_runtimeLeagueLogoCache.has(nameKey)) return _runtimeLeagueLogoCache.get(nameKey);
  if (nameKey.includes('champions league') && !nameKey.includes('afc')) return KNOWN_LEAGUE_LOGOS['champions_league'];
  if (nameKey.includes('europa league')) return KNOWN_LEAGUE_LOGOS['europa_league'];
  if (nameKey.includes('conference league')) return KNOWN_LEAGUE_LOGOS['conference_league'];
  if (nameKey.includes('la liga')) return KNOWN_LEAGUE_LOGOS['spain_la_liga'];
  if (nameKey.includes('bundesliga')) return KNOWN_LEAGUE_LOGOS['germany_bundesliga'];
  if (nameKey.includes('ligue 1')) return KNOWN_LEAGUE_LOGOS['france_ligue_1'];
  if (nameKey.includes('serie a') && String(matchOrLeague?.leagueCountry || '').toLowerCase().includes('ital')) return KNOWN_LEAGUE_LOGOS['italy_serie_a'];
  if (nameKey.includes('premier league') && String(matchOrLeague?.leagueCountry || '').toLowerCase().includes('eng')) return KNOWN_LEAGUE_LOGOS['england_premier_league'];
  const utId = String(matchOrLeague?.sfTournamentId || '');
  if (/^\d+$/.test(utId)) return `https://api.sofascore1.com/api/v1/unique-tournament/${utId}/image`;
  return '';
}

export function translateLeagueName(name, lang) {
  const raw = String(name || '').trim();
  if (!raw || !lang || lang === 'en') return raw;
  const k = normKey(raw);
  const direct = LEAGUE_MAP[k];
  if (direct && direct[lang]) return direct[lang];
  for (const [key, val] of Object.entries(LEAGUE_MAP)) {
    if (k.includes(key) && val[lang]) return val[lang];
  }
  return raw;
}

export function translateCountryName(country, lang) {
  const raw = String(country || '').trim();
  if (!raw || !lang || lang === 'en') return raw;
  const k = normKey(raw);
  const direct = COUNTRY_MAP[k];
  if (direct && direct[lang]) return direct[lang];
  return raw;
}

export function translateTeamName(name, lang) {
  const raw = String(name || '').trim();
  if (!raw || !lang || lang === 'en') return raw;
  const k = normKey(raw);
  if (TEAM_MAP[k]?.[lang]) return TEAM_MAP[k][lang];
  // Strip trailing FC / SC / CF / Club etc.
  const stripped = k.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk)\b/g, '').replace(/\s+/g, ' ').trim();
  if (TEAM_MAP[stripped]?.[lang]) return TEAM_MAP[stripped][lang];
  // Handle U21 / Women suffixes gracefully
  const uMatch = raw.match(/\b(U19|U20|U21|U23)\b/i);
  if (uMatch) {
    const base = stripped.replace(/\b(u19|u20|u21|u23)\b/gi, '').trim();
    if (TEAM_MAP[base]?.[lang]) return `${TEAM_MAP[base][lang]} ${uMatch[1].toUpperCase()}`;
  }
  return raw;
}

function toLocalizedDigits(val, lang) {
  const s = String(val ?? '');
  if (lang === 'ckb' || lang === 'kmr') {
    const map = '٠١٢٣٤٥٦٧٨٩';
    return s.replace(/\d/g, (d) => map[Number(d)]);
  }
  return s;
}

function detectUnitLabel(marketKey, lang) {
  const m = String(marketKey || '').toUpperCase();
  if (m.includes('CORNER')) {
    return { en: 'Corners', ckb: 'کۆڕنەر', kmr: 'کۆرنەر', ar: 'ركنية' }[lang] || 'Corners';
  }
  if (m.includes('CARD') || m.includes('BOOKING')) {
    return { en: 'Cards', ckb: 'کارت', kmr: 'کارت', ar: 'بطاقة' }[lang] || 'Cards';
  }
  if (m.includes('SHOT')) {
    return { en: 'Shots', ckb: 'شوت', kmr: 'شوت', ar: 'تسديدة' }[lang] || 'Shots';
  }
  if (m.includes('POINT')) {
    return { en: 'Points', ckb: 'خاڵ', kmr: 'خاڵ', ar: 'نقطة' }[lang] || 'Points';
  }
  if (m.includes('GOAL') || m === 'OU' || m === 'TOTAL' || m.includes('TOTAL_')) {
    return { en: 'Goals', ckb: 'گول', kmr: 'گول', ar: 'هدف' }[lang] || 'Goals';
  }
  return '';
}

export function translatePickLabel(leg, lang, homeTxt, awayTxt) {
  const L = (lang === 'kmr' || lang === 'ckb' || lang === 'ar') ? lang : 'en';
  const m = String(leg?.market || leg?.market_key || '').toUpperCase().replace(/^KB_/, '');
  const rawP = String(leg?.pick || leg?.selection_key || '').trim();
  const p = rawP.replace(/^\d{6,}[\s_-]+/, '').toUpperCase().trim();
  const ln = leg?.line;
  const home = homeTxt || translateTeamName(leg?.homeName || leg?.home_name || '', L) || ({ en: 'Home', ckb: 'خاوەن یاریگا', kmr: 'خودان یاریگە', ar: 'المضيف' }[L]);
  const away = awayTxt || translateTeamName(leg?.awayName || leg?.away_name || '', L) || ({ en: 'Away', ckb: 'میوان', kmr: 'مێڤان', ar: 'الضيف' }[L]);
  const drawTxt = { en: 'Draw', ckb: 'یەکسان', kmr: 'وەکهەڤی', ar: 'تعادل' }[L];
  const orTxt = { en: 'or', ckb: 'یان', kmr: 'یان', ar: 'أو' }[L];
  const yesTxt = { en: 'Yes', ckb: 'بەڵێ', kmr: 'بەلێ', ar: 'نعم' }[L];
  const noTxt = { en: 'No', ckb: 'نەخێر', kmr: 'نەخێر', ar: 'لا' }[L];
  const noGoalTxt = { en: 'No Goal', ckb: 'بێ گول', kmr: 'بێ گول', ar: 'لا أهداف' }[L];

  if (m === '1X2' || m === 'MATCH_WINNER' || m === 'DRAW_NO_BET' || m === 'DNB' || m === 'FIRST_GOAL') {
    if (p === 'HOME' || p === '1') return home;
    if (p === 'AWAY' || p === '2') return away;
    if (p === 'DRAW' || p === 'X') return drawTxt;
    if (p === 'NONE') return noGoalTxt;
  }
  if (m === 'BTTS' || m === 'BOTH_TEAMS_TO_SCORE') {
    return p.includes('YES') ? yesTxt : noTxt;
  }
  if (m === 'DOUBLE_CHANCE' || m === 'DC') {
    if (p === '1X') return `${home} ${orTxt} ${drawTxt}`;
    if (p === '12') return `${home} ${orTxt} ${away}`;
    if (p === 'X2') return `${drawTxt} ${orTxt} ${away}`;
  }
  if (m === 'SPREAD' || m.includes('HANDICAP')) {
    const team = p.includes('HOME') || p === '1' ? home : away;
    const n = Number(ln);
    return Number.isFinite(n) ? `${team} (${n > 0 ? `+${n}` : n})` : team;
  }
  if (p.includes('OVER')) {
    let val = (ln !== null && ln !== undefined && ln !== '') ? String(ln) : '';
    if (!val) {
      const mNum = p.replace(/OVER[\s_-]*/i, '').replace(/(\d)[\s_]+(\d)/g, '$1.$2').match(/(\d+(?:\.\d+)?)/);
      val = mNum ? mNum[1] : '';
    }
    const unit = detectUnitLabel(m, L);
    if (!val) return { en: 'Over', ckb: 'زیاتر', kmr: 'پتر', ar: 'أكثر' }[L];
    const numDisp = toLocalizedDigits(val, L);
    if (L === 'ckb') return `${numDisp}${unit ? ` ${unit}` : ''} یان زیاتر`;
    if (L === 'kmr') return `${numDisp}${unit ? ` ${unit}` : ''} یان پتر`;
    if (L === 'ar') return `أكثر من ${val}${unit ? ` ${unit}` : ''}`;
    return `Over ${val}${unit ? ` ${unit}` : ''}`;
  }
  if (p.includes('UNDER')) {
    let val = (ln !== null && ln !== undefined && ln !== '') ? String(ln) : '';
    if (!val) {
      const mNum = p.replace(/UNDER[\s_-]*/i, '').replace(/(\d)[\s_]+(\d)/g, '$1.$2').match(/(\d+(?:\.\d+)?)/);
      val = mNum ? mNum[1] : '';
    }
    const unit = detectUnitLabel(m, L);
    if (!val) return { en: 'Under', ckb: 'کەمتر', kmr: 'کێمتر', ar: 'أقل' }[L];
    const numDisp = toLocalizedDigits(val, L);
    if (L === 'ckb') return `کەمتر لە ${numDisp}${unit ? ` ${unit}` : ''}`;
    if (L === 'kmr') return `کێمتر ژ ${numDisp}${unit ? ` ${unit}` : ''}`;
    if (L === 'ar') return `أقل من ${val}${unit ? ` ${unit}` : ''}`;
    return `Under ${val}${unit ? ` ${unit}` : ''}`;
  }
  if (m === 'ODD_EVEN') {
    if (p === 'ODD') return { en: 'Odd', ckb: 'تاک', kmr: 'تاک', ar: 'فردي' }[L];
    if (p === 'EVEN') return { en: 'Even', ckb: 'جووت', kmr: 'جوت', ar: 'زوجي' }[L];
  }
  if (m === 'COMBOS') {
    if (p === 'HOME_AND_BTTS') return `${home} + ${yesTxt}`;
    if (p === 'BTTS_AND_O25') return L === 'ckb' ? 'هەردوو گول + ٢.٥ زیاتر' : (L === 'kmr' ? 'هەردوو گول + ٢.٥ پتر' : (L === 'ar' ? 'كلاهما يسجل + أكثر من 2.5' : 'BTTS Yes & Over 2.5'));
    if (p === 'HOME_AND_O15') return L === 'ckb' ? `${home} + ١.٥ زیاتر` : (L === 'kmr' ? `${home} + ١.٥ پتر` : (L === 'ar' ? `${home} + أكثر من 1.5` : `${home} & Over 1.5`));
    if (p === 'O25_AND_COR85') return L === 'ckb' ? '٢.٥ گول + ٨.٥ کۆڕنەر زیاتر' : (L === 'kmr' ? '٢.٥ گول + ٨.٥ کۆرنەر پتر' : (L === 'ar' ? 'أكثر 2.5 هدف + 8.5 ركنية' : 'Over 2.5 & Over 8.5 Corners'));
  }
  if (p === 'YES') return yesTxt;
  if (p === 'NO') return noTxt;
  return p.replace(/_/g, ' ').replace(/(\d)\s+(\d)/g, '$1.$2').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

export function translateFallbackMarketTitle(marketKey, lang) {
  const L = (lang === 'kmr' || lang === 'ckb' || lang === 'ar') ? lang : 'en';
  const k = String(marketKey || '').toUpperCase().replace(/^KB_/, '');
  const dict = {
    TOTAL_GOALS_1ST_HALF: { en: 'Total Goals (1st Half)', ckb: 'کۆی گۆڵەکان (گێمی یەکەم)', kmr: 'کۆمێ گۆڵان (گێما ئێکێ)', ar: 'إجمالي الأهداف (الشوط الأول)' },
    TOTAL_GOALS_2ND_HALF: { en: 'Total Goals (2nd Half)', ckb: 'کۆی گۆڵەکان (گێمی دووەم)', kmr: 'کۆمێ گۆڵان (گێما دویێ)', ar: 'إجمالي الأهداف (الشوط الثاني)' },
    TOTAL_GOALS: { en: 'Total Goals', ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' },
    TOTAL_CORNERS: { en: 'Total Corners', ckb: 'کۆی کۆڕنەرەکان', kmr: 'کۆمێ کۆرنەران', ar: 'إجمالي الركنيات' },
    TOTAL_CARDS: { en: 'Total Cards', ckb: 'کۆی کارتەکان', kmr: 'کۆمێ کارتان', ar: 'إجمالي البطاقات' },
    TOTAL_SHOTS_ON_TARGET: { en: 'Shots on Target', ckb: 'شوت بۆ سەر گۆڵ', kmr: 'شوت بۆ سەر گۆڵێ', ar: 'التسديدات على المرمى' },
    BOTH_TEAMS_TO_SCORE: { en: 'Both Teams to Score', ckb: 'هەردوو تیپ گۆڵ تۆمار بکەن', kmr: 'هەردوو تیپ گۆڵ تۆمار بکەن', ar: 'كلا الفريقين يسجل' },
    DOUBLE_CHANCE: { en: 'Double Chance', ckb: 'شانسی دووانە', kmr: 'شانسێ دووانە', ar: 'الفرصة المزدوجة' },
    DRAW_NO_BET: { en: 'Draw No Bet', ckb: 'بێ یەکسانبوون', kmr: 'بێ وەکهەڤی', ar: 'التعادل لا رهان' },
    CORRECT_SCORE: { en: 'Correct Score', ckb: 'ئەنجامی دروست', kmr: 'ئەنجامێ دروست', ar: 'النتيجة الصحيحة' },
    HALF_TIME_FULL_TIME: { en: 'Half Time / Full Time', ckb: 'گێمی یەکەم / کۆتایی', kmr: 'گێما ئێکێ / دوماهی', ar: 'الشوط الأول / النهاية' },
    ODD_EVEN: { en: 'Odd / Even Goals', ckb: 'گۆڵی تاک / جووت', kmr: 'گۆڵێن تاک / جوت', ar: 'أهداف فردي / زوجي' },
    FIRST_GOAL: { en: 'First Goal', ckb: 'گۆڵی یەکەم', kmr: 'گۆڵا ئێکێ', ar: 'الهدف الأول' }
  };
  return dict[k]?.[L] || '';
}

// Fast background ESPN scoreboard logo enrichment (caches real PNG club/league logos!)
let _espnLogoSeeded = false;
export async function warmLiveSportsLogos() {
  if (_espnLogoSeeded) return;
  _espnLogoSeeded = true;
  try {
    const res = await fetch('https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard', { mode: 'cors' });
    if (!res.ok) return;
    const data = await res.json();
    const events = Array.isArray(data?.events) ? data.events : [];
    for (const ev of events) {
      const comps = ev?.competitions?.[0]?.competitors || [];
      for (const c of comps) {
        if (c?.team?.displayName && c?.team?.logo) registerLiveTeamLogo(c.team.displayName, c.team.logo);
        if (c?.team?.shortDisplayName && c?.team?.logo) registerLiveTeamLogo(c.team.shortDisplayName, c.team.logo);
      }
      const lg = data?.leagues?.[0];
      if (lg?.name && lg?.logos?.[0]?.href) registerLiveLeagueLogo(lg.name, lg.logos[0].href);
    }
  } catch (_) {}
}
