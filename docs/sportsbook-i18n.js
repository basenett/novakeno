// ============================================================================
// Sportsbook Worldwide 4-Language Translator & Real Club/League Logo Resolver
// Supported locales: en (English), kmr (Kurdish Badini), ckb (Kurdish Sorani), ar (Arabic)
// Hybrid 3-Tier Engine (0ms latency, zero blank labels, 100% world coverage):
//   Tier 1: Exact/normalized curated dictionary (leagues, countries, clubs, markets)
//   Tier 2: Token & structural pattern translator (e.g. "Ethiopian Higher League")
//   Tier 3: Smart phonetic English -> Kurdish/Arabic script transliterator
// ============================================================================

const LEAGUE_MAP = {
  'uefa champions league': { ckb: 'خولی پاڵەوانەکانی ئەوروپا', kmr: 'خولا پاڵەوانێن ئەوروپا', ar: 'دوري أبطال أوروبا' },
  'champions league': { ckb: 'خولی پاڵەوانەکانی ئەوروپا', kmr: 'خولا پاڵەوانێن ئەوروپا', ar: 'دوري أبطال أوروبا' },
  'uefa europa league': { ckb: 'خولی ئەوروپا', kmr: 'خولا ئەوروپا', ar: 'الدوري الأوروبي' },
  'europa league': { ckb: 'خولی ئەوروپا', kmr: 'خولا ئەوروپا', ar: 'الدوري الأوروبي' },
  'uefa conference league': { ckb: 'خولی کۆنفرانسی ئەوروپا', kmr: 'خولا کۆنفرانسێ ئەوروپا', ar: 'دوري المؤتمر الأوروبي' },
  'conference league': { ckb: 'خولی کۆنفرانسی ئەوروپا', kmr: 'خولا کۆنفرانسێ ئەوروپا', ar: 'دوري المؤتمر الأوروبي' },
  'premier league': { ckb: 'خولی نایاب', kmr: 'خولا نایاب', ar: 'الدوري الممتاز' },
  'english premier league': { ckb: 'خولی نایابی ئینگلتەرا', kmr: 'پرێمەرلیگا ئینگلتەرا', ar: 'الدوري الإنجليزي الممتاز' },
  'championship': { ckb: 'چامپیۆنشیپ', kmr: 'چامپیۆنشیپ', ar: 'دوري البطولة' },
  'league one': { ckb: 'خولی پلە یەک', kmr: 'خولا ئێکێ', ar: 'الدوري الدرجة الأولى' },
  'league two': { ckb: 'خولی پلە دوو', kmr: 'خولا دویێ', ar: 'الدوري الدرجة الثانية' },
  'fa cup': { ckb: 'جامی یەکێتی ئینگلتەرا', kmr: 'جاما ئینگلتەرا', ar: 'كأس الاتحاد الإنجليزي' },
  'carabao cup': { ckb: 'جامی کاراباو', kmr: 'جاما کاراباو', ar: 'كأس كاراباو' },
  'efl cup': { ckb: 'جامی کاراباو', kmr: 'جاما کاراباو', ar: 'كأس الرابطة الإنجليزية' },
  'la liga': { ckb: 'لا لیگا (ئیسپانیا)', kmr: 'لا لیگا (ئیسپانیا)', ar: 'الدوري الإسباني (لا ليغا)' },
  'laliga': { ckb: 'لا لیگا (ئیسپانیا)', kmr: 'لا لیگا (ئیسپانیا)', ar: 'الدوري الإسباني (لا ليغا)' },
  'la liga 2': { ckb: 'لا لیگا ٢ (ئیسپانیا)', kmr: 'لا لیگا ٢ (ئیسپانیا)', ar: 'دوري الدرجة الثانية الإسباني' },
  'segunda division': { ckb: 'خولی پلە دوو', kmr: 'خولا دویێ', ar: 'دوري الدرجة الثانية' },
  'copa del rey': { ckb: 'جامی شای ئیسپانیا', kmr: 'جاما شاهێ ئیسپانیا', ar: 'كأس ملك إسبانيا' },
  'serie a': { ckb: 'سێریا ئەی', kmr: 'سێریا ئەی', ar: 'الدوري الإيطالي' },
  'serie b': { ckb: 'سێریا بی', kmr: 'سێریا بی', ar: 'الدوري الإيطالي الدرجة الثانية' },
  'serie c': { ckb: 'سێریا سی', kmr: 'سێریا سی', ar: 'الدوري الإيطالي الدرجة الثالثة' },
  'coppa italia': { ckb: 'جامی ئیتاڵیا', kmr: 'جاما ئیتاڵیا', ar: 'كأس إيطاليا' },
  'bundesliga': { ckb: 'بۆندسلیگا', kmr: 'بۆندسلیگا', ar: 'الدوري الألماني' },
  '2. bundesliga': { ckb: 'بۆندسلیگای دووەم', kmr: 'بۆندسلیگا یا دویێ', ar: 'الدوري الألماني الدرجة الثانية' },
  '3. liga': { ckb: 'خولی سێیەمی ئەڵمانیا', kmr: 'خولا سێیێ یا ئەڵمانیا', ar: 'الدوري الألماني الدرجة الثالثة' },
  'dfb-pokal': { ckb: 'جامی ئەڵمانیا', kmr: 'جاما ئەڵمانیا', ar: 'كأس ألمانيا' },
  'ligue 1': { ckb: 'لیگ ١', kmr: 'لیگ ١', ar: 'الدوري الفرنسي' },
  'ligue 2': { ckb: 'لیگ ٢', kmr: 'لیگ ٢', ar: 'الدوري الفرنسي الدرجة الثانية' },
  'coupe de france': { ckb: 'جامی فەرەنسا', kmr: 'جاما فەرەنسا', ar: 'كأس فرنسا' },
  'a-league': { ckb: 'ئەی-لیگ (ئوسترالیا)', kmr: 'ئەی-لیگ (ئوسترالیا)', ar: 'الدوري الأسترالي' },
  'a-league men': { ckb: 'ئەی-لیگی پیاوان', kmr: 'ئەی-لیگا زەلامان', ar: 'الدوري الأسترالي للرجال' },
  'a-league women': { ckb: 'ئەی-لیگی ژنان', kmr: 'ئەی-لیگا ژنان', ar: 'الدوري الأسترالي للسيدات' },
  'higher league': { ckb: 'خولی باڵا', kmr: 'خولا بلند', ar: 'الدوري الأعلى' },
  'ethiopian higher league': { ckb: 'خولی باڵای ئەسیوبیا', kmr: 'خولا بلندا ئەسیوبیا', ar: 'الدوري الإثيوبي الأعلى' },
  'ethiopian premier league': { ckb: 'خولی نایابی ئەسیوبیا', kmr: 'خولا نایابا ئەسیوبیا', ar: 'الدوري الإثيوبي الممتاز' },
  'liga portugal': { ckb: 'خولی پورتوگال', kmr: 'خولا پورتوگالێ', ar: 'الدوري البرتغالي' },
  'liga portugal 2': { ckb: 'خولی دووەمی پورتوگال', kmr: 'خولا دویێ یا پورتوگالێ', ar: 'دوري الدرجة الثانية البرتغالي' },
  'segunda liga': { ckb: 'خولی دووەمی پورتوگال', kmr: 'خولا دویێ یا پورتوگالێ', ar: 'دوري الدرجة الثانية البرتغالي' },
  'primeira liga': { ckb: 'خولی پورتوگال', kmr: 'خولا پورتوگالێ', ar: 'الدوري البرتغالي' },
  'iraq stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraqi premier league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraq cup': { ckb: 'جامی عێراق', kmr: 'جاما عێراقێ', ar: 'كأس العراق' },
  'saudi pro league': { ckb: 'خولی پیشەگەرانی سعودیە', kmr: 'خولا سعودیە', ar: 'دوري روشن السعودي' },
  'professional league': { ckb: 'خولی پیشەگەران', kmr: 'خولا پیشەگەران', ar: 'دوري المحترفين' },
  'arabian gulf league': { ckb: 'خولی کەنداوی عەرەبی', kmr: 'خولا ئیماراتێ', ar: 'دوري أدنوك للمحترفين' },
  'super lig': { ckb: 'سوپەرلیگی تورکیا', kmr: 'سوپەرلیگا تورکیا', ar: 'الدوري التركي الممتاز' },
  '1. lig': { ckb: 'خولی یەکەمی تورکیا', kmr: 'خولا ئێکێ یا تورکیا', ar: 'دوري الدرجة الأولى التركي' },
  'eredivisie': { ckb: 'خولی هۆڵەندا', kmr: 'خولا هۆڵەندا', ar: 'الدوري الهولندي' },
  'eerste divisie': { ckb: 'خولی دووەمی هۆڵەندا', kmr: 'خولا دویێ یا هۆڵەندا', ar: 'الدوري الهولندي الدرجة الثانية' },
  'liga profesional': { ckb: 'خولی ئەرجەنتین', kmr: 'خولا ئەرجەنتینێ', ar: 'الدوري الأرجنتيني' },
  'liga mx': { ckb: 'خولی مەکسیک', kmr: 'خولا مەکسیکێ', ar: 'الدوري المكسيكي' },
  'mls': { ckb: 'خولی ئەمریکا (MLS)', kmr: 'خولا ئەمریکا (MLS)', ar: 'الدوري الأمريكي (MLS)' },
  'scottish premiership': { ckb: 'خولی نایابی سکۆتلەندا', kmr: 'خولا سکۆتلەندا', ar: 'الدوري الإسكتلندي الممتاز' },
  'allsvenskan': { ckb: 'خولی سوید', kmr: 'خولا سویدێ', ar: 'الدوري السويدي' },
  'eliteserien': { ckb: 'خولی نەرویج', kmr: 'خولا نەرویجێ', ar: 'الدوري النرويجي' },
  'superliga': { ckb: 'سوپەرلیگ', kmr: 'سوپەرلیگ', ar: 'دوري السوبر' },
  'ekstraklasa': { ckb: 'خولی پۆڵەندا', kmr: 'خولا پۆڵەندا', ar: 'الدوري البولندي' },
  'jupiler pro league': { ckb: 'خولی بەلجیکا', kmr: 'خولا بەلجیکا', ar: 'الدوري البلجيكي' },
  'botola pro': { ckb: 'خولی مەغریب', kmr: 'خولا مەغریبێ', ar: 'البطولة المغربية' },
  'egyptian premier league': { ckb: 'خولی نایابی میسر', kmr: 'خولا میسرێ', ar: 'الدوري المصري الممتاز' },
  'k league 1': { ckb: 'خولی کۆریای باشوور', kmr: 'خولا کۆریا', ar: 'الدوري الكوري الجنوبي' },
  'j1 league': { ckb: 'خولی ژاپۆن (J1)', kmr: 'خولا ژاپۆنێ (J1)', ar: 'الدوري الياباني' },
  'chinese super league': { ckb: 'سوپەرلیگی چین', kmr: 'سوپەرلیگا چینێ', ar: 'الدوري الصيني الممتاز' },
  'indian super league': { ckb: 'سوپەرلیگی هیندستان', kmr: 'سوپەرلیگا هیندستانێ', ar: 'الدوري الهندي الممتاز' },
  'world cup': { ckb: 'جامی جیهان', kmr: 'جاما جیهانێ', ar: 'كأس العالم' },
  'afc champions league': { ckb: 'خولی پاڵەوانەکانی ئاسیا', kmr: 'خولا پاڵەوانێن ئاسیا', ar: 'دوري أبطال آسيا' },
  'caf champions league': { ckb: 'خولی پاڵەوانەکانی ئەفریقا', kmr: 'خولا پاڵەوانێن ئەفریقا', ar: 'دوري أبطال أفريقيا' },
  'asian cup': { ckb: 'جامی ئاسیا', kmr: 'جاما ئاسیا', ar: 'كأس آسيا' },
  'euro': { ckb: 'جامی نەتەوەکانی ئەوروپا', kmr: 'جاما ئەوروپا (یۆرۆ)', ar: 'بطولة أمم أوروبا (يورو)' },
  'copa america': { ckb: 'کۆپا ئەمریکا', kmr: 'کۆپا ئەمریکا', ar: 'كوبا أمريكا' },
  'nations league': { ckb: 'خولی نەتەوەکان', kmr: 'خولا نەتەوەکان', ar: 'دوري الأمم الأوروبية' },
  'club friendlies': { ckb: 'یارییە دۆستانەکانی یانەکان', kmr: 'یاریێن دۆستانە', ar: 'مباريات ودية للأندية' },
  'international friendlies': { ckb: 'یارییە دۆستانە نێودەوڵەتییەکان', kmr: 'یاریێن دۆستانێن نێودەوڵەتی', ar: 'مباريات دولية ودية' },
  'live match': { ckb: 'یاریی ڕاستەوخۆ', kmr: 'یارییا لایڤ', ar: 'مباراة مباشرة' },
  'national league': { ckb: 'خولی نیشتمانی', kmr: 'خولا نەتەوەیی', ar: 'الدوري الوطني' },
  'first division': { ckb: 'پلە یەک', kmr: 'پلا ئێکێ', ar: 'الدرجة الأولى' },
  'second division': { ckb: 'پلە دوو', kmr: 'پلا دویێ', ar: 'الدرجة الثانية' },
  'third division': { ckb: 'پلە سێ', kmr: 'پلا سێیێ', ar: 'الدرجة الثالثة' }
};

const COUNTRY_MAP = {
  europe: { ckb: 'ئەوروپا', kmr: 'ئەوروپا', ar: 'أوروبا' },
  world: { ckb: 'جیهان', kmr: 'جیهان', ar: 'العالم' },
  international: { ckb: 'نێودەوڵەتی', kmr: 'نێودەوڵەتی', ar: 'دولي' },
  africa: { ckb: 'ئەفریقا', kmr: 'ئەفریقا', ar: 'أفريقيا' },
  asia: { ckb: 'ئاسیا', kmr: 'ئاسیا', ar: 'آسيا' },
  'south america': { ckb: 'ئەمریکای باشوور', kmr: 'ئەمریکا باشوور', ar: 'أمريكا الجنوبية' },
  'north america': { ckb: 'ئەمریکای باکوور', kmr: 'ئەمریکا باکوور', ar: 'أمريكا الشمالية' },
  england: { ckb: 'ئینگلتەرا', kmr: 'ئینگلتەرا', ar: 'إنجلترا' },
  spain: { ckb: 'ئیسپانیا', kmr: 'ئیسپانیا', ar: 'إسبانيا' },
  italy: { ckb: 'ئیتاڵیا', kmr: 'ئیتاڵیا', ar: 'إيطاليا' },
  germany: { ckb: 'ئەڵمانیا', kmr: 'ئەڵمانیا', ar: 'ألمانيا' },
  france: { ckb: 'فەرەنسا', kmr: 'فەرەنسا', ar: 'فرنسا' },
  iraq: { ckb: 'عێراق', kmr: 'عێراق', ar: 'العراق' },
  australia: { ckb: 'ئوسترالیا', kmr: 'ئوسترالیا', ar: 'أستراليا' },
  ethiopia: { ckb: 'ئەسیوبیا', kmr: 'ئەسیوبیا', ar: 'إثيوبيا' },
  portugal: { ckb: 'پورتوگال', kmr: 'پورتوگال', ar: 'البرتغال' },
  'saudi arabia': { ckb: 'سعودیە', kmr: 'سعودیە', ar: 'السعودية' },
  'united arab emirates': { ckb: 'ئیمارات', kmr: 'ئیمارات', ar: 'الإمارات' },
  uae: { ckb: 'ئیمارات', kmr: 'ئیمارات', ar: 'الإمارات' },
  qatar: { ckb: 'قەتەر', kmr: 'قەتەر', ar: 'قطر' },
  egypt: { ckb: 'میسر', kmr: 'میسر', ar: 'مصر' },
  algeria: { ckb: 'جەزائیر', kmr: 'جەزائیر', ar: 'الجزائر' },
  morocco: { ckb: 'مەغریب', kmr: 'مەغریب', ar: 'المغرب' },
  tunisia: { ckb: 'تونس', kmr: 'تونس', ar: 'تونس' },
  libya: { ckb: 'لیبیا', kmr: 'لیبیا', ar: 'ليبيا' },
  sudan: { ckb: 'سودان', kmr: 'سودان', ar: 'السودان' },
  syria: { ckb: 'سوریا', kmr: 'سوریا', ar: 'سوريا' },
  lebanon: { ckb: 'لوبنان', kmr: 'لوبنان', ar: 'لبنان' },
  jordan: { ckb: 'ئوردن', kmr: 'ئوردن', ar: 'الأردن' },
  palestine: { ckb: 'فەلەستین', kmr: 'فەلەستین', ar: 'فلسطين' },
  kuwait: { ckb: 'کوەیت', kmr: 'کوەیت', ar: 'الكويت' },
  bahrain: { ckb: 'بەحرەین', kmr: 'بەحرەین', ar: 'البحرين' },
  oman: { ckb: 'عومان', kmr: 'عومان', ar: 'عُمان' },
  yemen: { ckb: 'یەمەن', kmr: 'یەمەن', ar: 'اليمن' },
  iran: { ckb: 'ئێران', kmr: 'ئێران', ar: 'إيران' },
  turkey: { ckb: 'تورکیا', kmr: 'تورکیا', ar: 'تركيا' },
  netherlands: { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'هولندا' },
  holland: { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'هولندا' },
  belgium: { ckb: 'بەلجیکا', kmr: 'بەلجیکا', ar: 'بلجيكا' },
  brazil: { ckb: 'بەڕازیل', kmr: 'بەڕازیل', ar: 'البرازيل' },
  argentina: { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتين' },
  colombia: { ckb: 'کۆڵۆمبیا', kmr: 'کۆڵۆمبیا', ar: 'كولومبيا' },
  chile: { ckb: 'چیلی', kmr: 'چیلی', ar: 'تشيلي' },
  uruguay: { ckb: 'ئۆرۆگوای', kmr: 'ئۆرۆگوای', ar: 'أوروغواي' },
  peru: { ckb: 'پیرۆ', kmr: 'پیرۆ', ar: 'بيرو' },
  ecuador: { ckb: 'ئیکوادۆر', kmr: 'ئیکوادۆر', ar: 'الإكوادور' },
  paraguay: { ckb: 'پاراگوای', kmr: 'پاراگوای', ar: 'باراغواي' },
  venezuela: { ckb: 'ڤێنیزوێلا', kmr: 'ڤێنیزوێلا', ar: 'فنزويلا' },
  bolivia: { ckb: 'بۆلیڤیا', kmr: 'بۆلیڤیا', ar: 'بوليفيا' },
  mexico: { ckb: 'مەکسیک', kmr: 'مەکسیک', ar: 'المكسيك' },
  usa: { ckb: 'ئەمریکا', kmr: 'ئەمریکا', ar: 'الولايات المتحدة' },
  'united states': { ckb: 'ئەمریکا', kmr: 'ئەمریکا', ar: 'الولايات المتحدة' },
  canada: { ckb: 'کەنەدا', kmr: 'کەنەدا', ar: 'كندا' },
  scotland: { ckb: 'سکۆتلەندا', kmr: 'سکۆتلەندا', ar: 'إسكتلندا' },
  wales: { ckb: 'وێڵز', kmr: 'وێڵز', ar: 'ويلز' },
  ireland: { ckb: 'ئێرلەندا', kmr: 'ئێرلەندا', ar: 'أيرلندا' },
  'republic of ireland': { ckb: 'ئێرلەندا', kmr: 'ئێرلەندا', ar: 'جمهورية أيرلندا' },
  'northern ireland': { ckb: 'ئێرلەندای باکوور', kmr: 'ئێرلەندا باکوور', ar: 'أيرلندا الشمالية' },
  austria: { ckb: 'نەمسا', kmr: 'نەمسا', ar: 'النمسا' },
  switzerland: { ckb: 'سویسرا', kmr: 'سویسرا', ar: 'سويسرا' },
  greece: { ckb: 'یۆنان', kmr: 'یۆنان', ar: 'اليونان' },
  russia: { ckb: 'ڕوسیا', kmr: 'ڕوسیا', ar: 'روسيا' },
  ukraine: { ckb: 'ئۆکرانیا', kmr: 'ئۆکرانیا', ar: 'أوكرانيا' },
  poland: { ckb: 'پۆڵەندا', kmr: 'پۆڵەندا', ar: 'بولندا' },
  sweden: { ckb: 'سوید', kmr: 'سوید', ar: 'السويد' },
  norway: { ckb: 'نەرویج', kmr: 'نەرویج', ar: 'النرويج' },
  denmark: { ckb: 'دانیمارک', kmr: 'دانیمارک', ar: 'الدنمارك' },
  finland: { ckb: 'فینلەندا', kmr: 'فینلەندا', ar: 'فنلندا' },
  iceland: { ckb: 'ئایسلەندا', kmr: 'ئایسلەندا', ar: 'آيسلندا' },
  'czech republic': { ckb: 'چیک', kmr: 'چیک', ar: 'التشيك' },
  czechia: { ckb: 'چیک', kmr: 'چیک', ar: 'التشيك' },
  slovakia: { ckb: 'سلۆڤاکیا', kmr: 'سلۆڤاکیا', ar: 'سلوفاكيا' },
  slovenia: { ckb: 'سلۆڤینیا', kmr: 'سلۆڤینیا', ar: 'سلوفينيا' },
  croatia: { ckb: 'کڕواتیا', kmr: 'کڕواتیا', ar: 'كرواتيا' },
  serbia: { ckb: 'سڕبیا', kmr: 'سڕبیا', ar: 'صربيا' },
  romania: { ckb: 'ڕۆمانیا', kmr: 'ڕۆمانیا', ar: 'رومانيا' },
  bulgaria: { ckb: 'بولگاریا', kmr: 'بولگاریا', ar: 'بلغاريا' },
  hungary: { ckb: 'هەنگاریا', kmr: 'هەنگاریا', ar: 'المجر' },
  cyprus: { ckb: 'قوبرس', kmr: 'قوبرس', ar: 'قبرص' },
  georgia: { ckb: 'جۆرجیا', kmr: 'جۆرجیا', ar: 'جورجيا' },
  armenia: { ckb: 'ئەرمینیا', kmr: 'ئەرمینیا', ar: 'أرمينيا' },
  azerbaijan: { ckb: 'ئازەربایجان', kmr: 'ئازەربایجان', ar: 'أذربيجان' },
  uzbekistan: { ckb: 'ئۆزبەکستان', kmr: 'ئۆزبەکستان', ar: 'أوزبكستان' },
  kazakhstan: { ckb: 'کازاخستان', kmr: 'کازاخستان', ar: 'كازاخستان' },
  japan: { ckb: 'ژاپۆن', kmr: 'ژاپۆن', ar: 'اليابان' },
  'south korea': { ckb: 'کۆریای باشوور', kmr: 'کۆریا باشوور', ar: 'كوريا الجنوبية' },
  china: { ckb: 'چین', kmr: 'چین', ar: 'الصين' },
  india: { ckb: 'هیندستان', kmr: 'هیندستان', ar: 'الهند' },
  thailand: { ckb: 'تایلەند', kmr: 'تایلەند', ar: 'تايلاند' },
  vietnam: { ckb: 'ڤێتنام', kmr: 'ڤێتنام', ar: 'فيتنام' },
  indonesia: { ckb: 'ئیندۆنیزیا', kmr: 'ئیندۆنیزیا', ar: 'إندونيسيا' },
  malaysia: { ckb: 'مالیزیا', kmr: 'مالیزیا', ar: 'ماليزيا' },
  kenya: { ckb: 'کینیا', kmr: 'کینیا', ar: 'كينيا' },
  nigeria: { ckb: 'نایجیریا', kmr: 'نایجیریا', ar: 'نيجيريا' },
  'south africa': { ckb: 'ئەفریقای باشوور', kmr: 'ئەفریقا باشوور', ar: 'جنوب أفريقيا' },
  ghana: { ckb: 'گانا', kmr: 'گانا', ar: 'غانا' },
  senegal: { ckb: 'سینیگال', kmr: 'سینیگال', ar: 'السنغال' },
  cameroon: { ckb: 'کامیرۆن', kmr: 'کامیرۆن', ar: 'الكاميرون' },
  tanzania: { ckb: 'تانزانیا', kmr: 'تانزانیا', ar: 'تنزانيا' },
  uganda: { ckb: 'ئۆگەندا', kmr: 'ئۆگەندا', ar: 'أوغندا' },
  zambia: { ckb: 'زامبیا', kmr: 'زامبیا', ar: 'زامبيا' },
  albania: { ckb: 'ئەلبانیا', kmr: 'ئەلبانیا', ar: 'ألبانيا' },
  israel: { ckb: 'ئیسرائیل', kmr: 'ئیسرائیل', ar: 'إسرائيل' },
  'costa rica': { ckb: 'کۆستاریکا', kmr: 'کۆستاریکا', ar: 'كوستاريكا' },
  panama: { ckb: 'پەنەما', kmr: 'پەنەما', ar: 'بنما' },
  jamaica: { ckb: 'جامایکا', kmr: 'جامایکا', ar: 'جامايكا' },
  'new zealand': { ckb: 'نیوزیلەندا', kmr: 'نیوزیلەندا', ar: 'نيوزيلندا' },
  malta: { ckb: 'ماڵتا', kmr: 'ماڵتا', ar: 'مالطا' },
  luxembourg: { ckb: 'لوکسەمبۆرگ', kmr: 'لوکسەمبۆرگ', ar: 'لوكسمبورغ' },
  estonia: { ckb: 'ئێستۆنیا', kmr: 'ئێستۆنیا', ar: 'إستونيا' },
  latvia: { ckb: 'لاتڤیا', kmr: 'لاتڤیا', ar: 'لاتفيا' },
  lithuania: { ckb: 'لیتوانیا', kmr: 'لیتوانیا', ar: 'ليتوانيا' },
  montenegro: { ckb: 'مۆنتینیگرۆ', kmr: 'مۆنتینیگرۆ', ar: 'الجبل الأسود' },
  'north macedonia': { ckb: 'مەقدۆنیای باکوور', kmr: 'مەقدۆنیا باکوور', ar: 'مقدونيا الشمالية' },
  'bosnia and herzegovina': { ckb: 'بۆسنیا', kmr: 'بۆسنیا', ar: 'البوسنة والهرسك' },
  bosnia: { ckb: 'بۆسنیا', kmr: 'بۆسنیا', ar: 'البوسنة' },
  moldova: { ckb: 'مۆڵدۆڤا', kmr: 'مۆڵدۆڤا', ar: 'مولدوفا' },
  belarus: { ckb: 'بیلاڕوس', kmr: 'بیلاڕوس', ar: 'بيلاروسيا' }
};

const TEAM_MAP = {
  // Iraqi & Kurdish Clubs
  'erbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'arbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'newroz': { ckb: 'نەورۆز', kmr: 'نەورۆز', ar: 'نوروز' },
  'zakho': { ckb: 'زاخۆ', kmr: 'زاخۆ', ar: 'زاخو' },
  'duhok': { ckb: 'دهۆک', kmr: 'دهۆک', ar: 'دهوك' },
  'al zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'al quwa al jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'air force club': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al shorta': { ckb: 'شورتە', kmr: 'شورتە', ar: 'الشرطة' },
  'al talaba': { ckb: 'تەڵەبە', kmr: 'تەڵەبە', ar: 'الطلبة' },
  'al karkh': { ckb: 'کەرخ', kmr: 'کەرخ', ar: 'الكرخ' },
  'al minaa': { ckb: 'مینا', kmr: 'مینا', ar: 'الميناء' },
  'al najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'karbala': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'al naft': { ckb: 'نەفت', kmr: 'نەفت', ar: 'النفط' },
  'naft al wasat': { ckb: 'نەفتی ناوەڕاست', kmr: 'نەفت ئەلوەسەت', ar: 'نفط الوسط' },
  'naft al basra': { ckb: 'نەفتی بەسرە', kmr: 'نەفت ئەلبەسرە', ar: 'نفط البصرة' },
  'al kahrabaa': { ckb: 'کەهڕەبا', kmr: 'کەهڕەبا', ar: 'الكهرباء' },
  'al hudood': { ckb: 'حدود', kmr: 'حدود', ar: 'الحدود' },
  'al karma': { ckb: 'کەرمە', kmr: 'کەرمە', ar: 'الكرمة' },
  'al qasim': { ckb: 'قاسم', kmr: 'قاسم', ar: 'القاسم' },
  'naft maysan': { ckb: 'نەفتی مەیسان', kmr: 'نەفت مەیسان', ar: 'نفط ميسان' },
  'diyala': { ckb: 'دیالە', kmr: 'دیالە', ar: 'ديالى' },
  'baghdad': { ckb: 'بەغداد', kmr: 'بەغداد', ar: 'بغداد' },
  'amanat baghdad': { ckb: 'ئەمانەتی بەغداد', kmr: 'ئەمانەتا بەغداد', ar: 'أمانة بغداد' },
  // Australian A-League (IMG_0891)
  'central coast mariners': { ckb: 'سێنتراڵ کۆست مارینەرز', kmr: 'سێنتراڵ کۆست مارینەرز', ar: 'سنترال كوست مارينرز' },
  'melbourne city': { ckb: 'مێلبۆرن سیتی', kmr: 'مێلبۆرن سیتی', ar: 'ملبورن سيتي' },
  'melbourne victory': { ckb: 'مێلبۆرن ڤیکتۆری', kmr: 'مێلبۆرن ڤیکتۆری', ar: 'ملبورن فيكتوري' },
  'sydney': { ckb: 'سیدنی', kmr: 'سیدنی', ar: 'سيدني' },
  'western sydney wanderers': { ckb: 'سیدنی واندرەرز', kmr: 'سیدنی واندرەرز', ar: 'وسترن سيدني واندررز' },
  'brisbane roar': { ckb: 'بریسبن ڕۆر', kmr: 'بریسبن ڕۆر', ar: 'بريسبن رور' },
  'perth glory': { ckb: 'پێرس گلۆری', kmr: 'پێرس گلۆری', ar: 'بيرث غلوري' },
  'adelaide united': { ckb: 'ئەدێلاید یونایتد', kmr: 'ئەدێلاید یونایتد', ar: 'أديلايد يونايتد' },
  'wellington phoenix': { ckb: 'وێلینگتۆن فۆینیکس', kmr: 'وێلینگتۆن فۆینیکس', ar: 'ولينغتون فينيكس' },
  'macarthur': { ckb: 'ماکئارسەر', kmr: 'ماکئارسەر', ar: 'ماكارثر' },
  'newcastle jets': { ckb: 'نیوکاسڵ جێتس', kmr: 'نیوکاسڵ جێتس', ar: 'نيوكاسل جيتس' },
  'western united': { ckb: 'وێستەرن یونایتد', kmr: 'وێستەرن یونایتد', ar: 'ويسترن يونايتد' },
  'auckland': { ckb: 'ئۆکلاند', kmr: 'ئۆکلاند', ar: 'أوكلاند' },
  // Ethiopian Clubs (IMG_0889-0891)
  'lideta': { ckb: 'لیدێتا', kmr: 'لیدێتا', ar: 'ليديتا' },
  'addis ketema': { ckb: 'ئەدیس کێتێما', kmr: 'ئەدیس کێتێما', ar: 'أديس كيتيما' },
  'saint george': { ckb: 'سەینت جۆرج', kmr: 'سەینت جۆرج', ar: 'سانت جورج' },
  'fasil kenema': { ckb: 'فاسیل کێنێما', kmr: 'فاسیل کێنێما', ar: 'فاسيل كينيما' },
  'ethiopian coffee': { ckb: 'قاوەی ئەسیوبیا', kmr: 'قەهوەیا ئەسیوبیا', ar: 'البن الإثيوبي' },
  'hawassa city': { ckb: 'هاواسا سیتی', kmr: 'هاواسا سیتی', ar: 'هاواسا سيتي' },
  // Portugal (IMG_0891)
  'felgueiras': { ckb: 'فێلگێیراس', kmr: 'فێلگێیراس', ar: 'فيلغيراس' },
  'benfica': { ckb: 'بێنفیکا', kmr: 'بێنفیکا', ar: 'بنفيكا' },
  'porto': { ckb: 'پۆرتۆ', kmr: 'پۆرتۆ', ar: 'بورتو' },
  'sporting cp': { ckb: 'سپۆرتینگ لشبۆنە', kmr: 'سپۆرتینگ لشبۆنە', ar: 'سبورتينغ لشبونة' },
  'braga': { ckb: 'براگا', kmr: 'براگا', ar: 'سبورتينغ براغا' },
  'vitoria guimaraes': { ckb: 'ڤیتۆریا گیمارایش', kmr: 'ڤیتۆریا گیمارایش', ar: 'فيتوريا غيماريش' },
  'boavista': { ckb: 'بۆئاڤیستا', kmr: 'بۆئاڤیستا', ar: 'بوافيستا' },
  'estoril': { ckb: 'ئێستۆریل', kmr: 'ئێستۆریل', ar: 'إشتوريل' },
  'famalicao': { ckb: 'فامالیکاو', kmr: 'فامالیکاو', ar: 'فاماليكاو' },
  'rio ave': { ckb: 'ڕیۆ ئاڤی', kmr: 'ڕیۆ ئاڤی', ar: 'ريو آفي' },
  'moreirense': { ckb: 'مۆرێیرێنسی', kmr: 'مۆرێیرێنسی', ar: 'موريرينسي' },
  'santa clara': { ckb: 'سانتا کلارا', kmr: 'سانتا کلارا', ar: 'سانتا كلارا' },
  'arouca': { ckb: 'ئارۆکا', kmr: 'ئارۆکا', ar: 'أروكا' },
  'gil vicente': { ckb: 'ژیل ڤیسێنتی', kmr: 'ژیل ڤیسێنتی', ar: 'جيل فيسنتي' },
  'farense': { ckb: 'فارێنسی', kmr: 'فارێنسی', ar: 'فارينزي' },
  'vizela': { ckb: 'ڤیزێلا', kmr: 'ڤیزێلا', ar: 'فيزيلا' },
  'tondela': { ckb: 'تۆندێلا', kmr: 'تۆندێلا', ar: 'تونديلا' },
  'penafiel': { ckb: 'پێنافێل', kmr: 'پێنافێل', ar: 'بينافيل' },
  'maritimo': { ckb: 'ماریتیمۆ', kmr: 'ماریتیمۆ', ar: 'ماريتيمو' },
  'chaves': { ckb: 'چاڤێس', kmr: 'چاڤێس', ar: 'تشافيس' },
  'feirense': { ckb: 'فێیرێنسی', kmr: 'فێیرێنسی', ar: 'فيرينزي' },
  'leixoes': { ckb: 'لێیشۆیس', kmr: 'لێیشۆیس', ar: 'ليتشويس' },
  // Europe Top Clubs
  'real madrid': { ckb: 'ڕیاڵ مەدرید', kmr: 'ڕیاڵ مەدرید', ar: 'ريال مدريد' },
  'barcelona': { ckb: 'بارسێلۆنا', kmr: 'بارسێلۆنا', ar: 'برشلونة' },
  'atletico madrid': { ckb: 'ئاتلێتیکۆ مەدرید', kmr: 'ئاتلێتیکۆ مەدرید', ar: 'أتلتيكو مدريد' },
  'sevilla': { ckb: 'سێڤییا', kmr: 'سێڤییا', ar: 'إشبيلية' },
  'valencia': { ckb: 'ڤالێنسیا', kmr: 'ڤالێنسیا', ar: 'فالنسيا' },
  'villarreal': { ckb: 'ڤیاڕیاڵ', kmr: 'ڤیاڕیاڵ', ar: 'فياريال' },
  'real sociedad': { ckb: 'ڕیاڵ سۆسیداد', kmr: 'ڕیاڵ سۆسیداد', ar: 'ريال سوسيداد' },
  'real betis': { ckb: 'ڕیاڵ بێتیس', kmr: 'ڕیاڵ بێتیس', ar: 'ريال بيتيس' },
  'athletic bilbao': { ckb: 'ئاتلێتیک بلباو', kmr: 'ئاتلێتیک بلباو', ar: 'أتلتيك بيلباو' },
  'girona': { ckb: 'جیرۆنا', kmr: 'جیرۆنا', ar: 'جيرونا' },
  'arsenal': { ckb: 'ئارسناڵ', kmr: 'ئارسناڵ', ar: 'آرسنال' },
  'manchester city': { ckb: 'مانچستەر سیتی', kmr: 'مانچستەر سیتی', ar: 'مانشستر سيتي' },
  'man city': { ckb: 'مان سیتی', kmr: 'مان سیتی', ar: 'مانشستر سيتي' },
  'manchester united': { ckb: 'مانچستەر یونایتد', kmr: 'مانچستەر یونایتد', ar: 'مانشستر يونايتد' },
  'man united': { ckb: 'مان یونایتد', kmr: 'مان یونایتد', ar: 'مانشستر يونايتد' },
  'liverpool': { ckb: 'لیڤەرپوول', kmr: 'لیڤەرپوول', ar: 'ليفربول' },
  'chelsea': { ckb: 'چێڵسی', kmr: 'چێڵسی', ar: 'تشيلسي' },
  'tottenham': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'tottenham hotspur': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'newcastle': { ckb: 'نیوکاسڵ', kmr: 'نیوکاسڵ', ar: 'نيوكاسل' },
  'newcastle united': { ckb: 'نیوکاسڵ یونایتد', kmr: 'نیوکاسڵ یونایتد', ar: 'نيوكاسل يونايتد' },
  'aston villa': { ckb: 'ئاستۆن ڤیلا', kmr: 'ئاستۆن ڤیلا', ar: 'أستون فيلا' },
  'west ham': { ckb: 'وێستهام', kmr: 'وێستهام', ar: 'وست هام' },
  'brighton': { ckb: 'برایتۆن', kmr: 'برایتۆن', ar: 'برايتون' },
  'everton': { ckb: 'ئێڤەرتۆن', kmr: 'ئێڤەرتۆن', ar: 'إيفرتون' },
  'crystal palace': { ckb: 'کریستاڵ پاڵاس', kmr: 'کریستاڵ پاڵاس', ar: 'كريستال بالاس' },
  'fulham': { ckb: 'فولهام', kmr: 'فولهام', ar: 'فولهام' },
  'brentford': { ckb: 'برێنتفۆرد', kmr: 'برێنتفۆرد', ar: 'برينتفورد' },
  'nottingham forest': { ckb: 'نۆتینگهام فۆرێست', kmr: 'نۆتینگهام فۆرێست', ar: 'نوتنغهام فورست' },
  'bournemouth': { ckb: 'بۆرنمۆس', kmr: 'بۆرنمۆس', ar: 'بورنموث' },
  'inter': { ckb: 'ئینتەر', kmr: 'ئینتەر', ar: 'إنتر ميلان' },
  'inter milan': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'ac milan': { ckb: 'ئەی سی میلان', kmr: 'ئەی سی میلان', ar: 'ميلان' },
  'milan': { ckb: 'میلان', kmr: 'میلان', ar: 'ميلان' },
  'juventus': { ckb: 'یوڤێنتوس', kmr: 'یوڤێنتوس', ar: 'يوفنتوس' },
  'napoli': { ckb: 'ناپۆلی', kmr: 'ناپۆلی', ar: 'نابولي' },
  'roma': { ckb: 'ڕۆما', kmr: 'ڕۆما', ar: 'روما' },
  'lazio': { ckb: 'لازیۆ', kmr: 'لازیۆ', ar: 'لاتسيو' },
  'atalanta': { ckb: 'ئاتالانتا', kmr: 'ئاتالانتا', ar: 'أتالانتا' },
  'fiorentina': { ckb: 'فیۆرێنتینا', kmr: 'فیۆرێنتینا', ar: 'فيورنتينا' },
  'bayern munich': { ckb: 'بایرن میونشن', kmr: 'بایرن میونشن', ar: 'بايرن ميونخ' },
  'borussia dortmund': { ckb: 'دۆرتموند', kmr: 'دۆرتموند', ar: 'بوروسيا دورتموند' },
  'dortmund': { ckb: 'دۆرتموند', kmr: 'دۆرتموند', ar: 'دورتموند' },
  'bayer leverkusen': { ckb: 'لیڤەرکوزن', kmr: 'لیڤەرکوزن', ar: 'باير ليفركوزن' },
  'rb leipzig': { ckb: 'لایپزیگ', kmr: 'لایپزیگ', ar: 'لايبزيغ' },
  'psg': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'paris saint-germain': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'marseille': { ckb: 'مارسێلیا', kmr: 'مارسێلیا', ar: 'مارسيليا' },
  'monaco': { ckb: 'مۆناکۆ', kmr: 'مۆناکۆ', ar: 'موناكو' },
  'lyon': { ckb: 'لیۆن', kmr: 'لیۆن', ar: 'ليون' },
  'lille': { ckb: 'لیل', kmr: 'لیل', ar: 'ليل' },
  'ajax': { ckb: 'ئەیاکس', kmr: 'ئەیاکس', ar: 'أياكس' },
  'psv': { ckb: 'پی ئێس ڤی', kmr: 'پی ئێس ڤی', ar: 'آيندهوفن' },
  'feyenoord': { ckb: 'فێینۆرد', kmr: 'فێینۆرد', ar: 'فينورد' },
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

// Token dictionary for dynamic league & club words (Tier 2)
const TOKEN_MAP = {
  // League & competition words
  league: { ckb: 'خول', kmr: 'خول', ar: 'دوري' },
  liga: { ckb: 'لیگا', kmr: 'لیگا', ar: 'دوري' },
  ligue: { ckb: 'لیگ', kmr: 'لیگ', ar: 'دوري' },
  higher: { ckb: 'باڵا', kmr: 'بلند', ar: 'الأعلى' },
  premier: { ckb: 'نایاب', kmr: 'نایاب', ar: 'الممتاز' },
  super: { ckb: 'سوپەر', kmr: 'سوپەر', ar: 'السوبر' },
  pro: { ckb: 'پیشەگەر', kmr: 'پیشەگەر', ar: 'المحترفين' },
  division: { ckb: 'پلە', kmr: 'پلە', ar: 'الدرجة' },
  divisie: { ckb: 'پلە', kmr: 'پلە', ar: 'الدرجة' },
  cup: { ckb: 'جام', kmr: 'جام', ar: 'كأس' },
  copa: { ckb: 'جام', kmr: 'جام', ar: 'كأس' },
  coupe: { ckb: 'جام', kmr: 'جام', ar: 'كأس' },
  trophy: { ckb: 'جام', kmr: 'جام', ar: 'كأس' },
  shield: { ckb: 'قەڵغان', kmr: 'مەرتاڵ', ar: 'درع' },
  championship: { ckb: 'چامپیۆنشیپ', kmr: 'چامپیۆنشیپ', ar: 'البطولة' },
  champions: { ckb: 'پاڵەوانان', kmr: 'پاڵەوانان', ar: 'الأبطال' },
  national: { ckb: 'نیشتمانی', kmr: 'نەتەوەیی', ar: 'الوطني' },
  regional: { ckb: 'هەرێمی', kmr: 'هەرێمی', ar: 'الإقليمي' },
  challenge: { ckb: 'چاڵنج', kmr: 'چاڵنج', ar: 'التحدي' },
  elite: { ckb: 'باڵا', kmr: 'باڵا', ar: 'النخبة' },
  stars: { ckb: 'ئەستێرەکان', kmr: 'ستێران', ar: 'النجوم' },
  first: { ckb: 'یەکەم', kmr: 'ئێکێ', ar: 'الأولى' },
  second: { ckb: 'دووەم', kmr: 'دویێ', ar: 'الثانية' },
  third: { ckb: 'سێیەم', kmr: 'سێیێ', ar: 'الثالثة' },
  fourth: { ckb: 'چوارەم', kmr: 'چارێ', ar: 'الرابعة' },
  segunda: { ckb: 'دووەم', kmr: 'دویێ', ar: 'الثانية' },
  primera: { ckb: 'یەکەم', kmr: 'ئێکێ', ar: 'الأولى' },
  primeira: { ckb: 'یەکەم', kmr: 'ئێکێ', ar: 'الأولى' },
  group: { ckb: 'گرووپ', kmr: 'گرووپ', ar: 'المجموعة' },
  round: { ckb: 'خولی', kmr: 'گەڕ', ar: 'الجولة' },
  stage: { ckb: 'قۆناغ', kmr: 'قۆناغ', ar: 'المرحلة' },
  playoff: { ckb: 'پلەی ئۆف', kmr: 'پلەی ئۆف', ar: 'الملحق' },
  playoffs: { ckb: 'پلەی ئۆف', kmr: 'پلەی ئۆف', ar: 'الملحق' },
  qualifiers: { ckb: 'پاڵاوتن', kmr: 'هەڵبژارتن', ar: 'التصفيات' },
  qualification: { ckb: 'پاڵاوتن', kmr: 'هەڵبژارتن', ar: 'التصفيات' },
  final: { ckb: 'فیناڵ', kmr: 'فیناڵ', ar: 'النهائي' },
  finals: { ckb: 'فیناڵ', kmr: 'فیناڵ', ar: 'النهائيات' },
  women: { ckb: 'ژنان', kmr: 'ژنان', ar: 'السيدات' },
  womens: { ckb: 'ژنان', kmr: 'ژنان', ar: 'السيدات' },
  men: { ckb: 'پیاوان', kmr: 'زەلامان', ar: 'الرجال' },
  youth: { ckb: 'لاوان', kmr: 'لاوان', ar: 'الشباب' },
  reserve: { ckb: 'یەدەگ', kmr: 'یەدەگ', ar: 'الرديف' },
  reserves: { ckb: 'یەدەگ', kmr: 'یەدەگ', ar: 'الرديف' },
  amateur: { ckb: 'ئاماتۆر', kmr: 'ئاماتۆر', ar: 'الهواة' },
  friendly: { ckb: 'دۆستانە', kmr: 'دۆستانە', ar: 'ودية' },
  friendlies: { ckb: 'دۆستانە', kmr: 'دۆستانە', ar: 'ودية' },
  clubs: { ckb: 'یانەکان', kmr: 'یانەیان', ar: 'الأندية' },
  club: { ckb: 'یانە', kmr: 'یانە', ar: 'نادي' },
  // Demonyms
  ethiopian: { ckb: 'ئەسیوبیا', kmr: 'ئەسیوبیا', ar: 'الإثيوبي' },
  australian: { ckb: 'ئوسترالیا', kmr: 'ئوسترالیا', ar: 'الأسترالي' },
  portuguese: { ckb: 'پورتوگال', kmr: 'پورتوگال', ar: 'البرتغالي' },
  english: { ckb: 'ئینگلتەرا', kmr: 'ئینگلتەرا', ar: 'الإنجليزي' },
  spanish: { ckb: 'ئیسپانیا', kmr: 'ئیسپانیا', ar: 'الإسباني' },
  italian: { ckb: 'ئیتاڵیا', kmr: 'ئیتاڵیا', ar: 'الإيطالي' },
  german: { ckb: 'ئەڵمانیا', kmr: 'ئەڵمانیا', ar: 'الألماني' },
  french: { ckb: 'فەرەنسا', kmr: 'فەرەنسا', ar: 'الفرنسي' },
  dutch: { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'الهولندي' },
  turkish: { ckb: 'تورکیا', kmr: 'تورکیا', ar: 'التركي' },
  brazilian: { ckb: 'بەڕازیل', kmr: 'بەڕازیل', ar: 'البرازيلي' },
  argentine: { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتيني' },
  argentinian: { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتيني' },
  scottish: { ckb: 'سکۆتلەندا', kmr: 'سکۆتلەندا', ar: 'الإسكتلندي' },
  belgian: { ckb: 'بەلجیکا', kmr: 'بەلجیکا', ar: 'البلجيكي' },
  swiss: { ckb: 'سویسرا', kmr: 'سویسرا', ar: 'السويسري' },
  austrian: { ckb: 'نەمسا', kmr: 'نەمسا', ar: 'النمساوي' },
  greek: { ckb: 'یۆنان', kmr: 'یۆنان', ar: 'اليوناني' },
  russian: { ckb: 'ڕوسیا', kmr: 'ڕوسیا', ar: 'الروسي' },
  polish: { ckb: 'پۆڵەندا', kmr: 'پۆڵەندا', ar: 'البولندي' },
  swedish: { ckb: 'سوید', kmr: 'سوید', ar: 'السويدي' },
  norwegian: { ckb: 'نەرویج', kmr: 'نەرویج', ar: 'النرويجي' },
  danish: { ckb: 'دانیمارک', kmr: 'دانیمارک', ar: 'الدنماركي' },
  saudi: { ckb: 'سعودیە', kmr: 'سعودیە', ar: 'السعودي' },
  egyptian: { ckb: 'میسر', kmr: 'میسر', ar: 'المصري' },
  moroccan: { ckb: 'مەغریب', kmr: 'مەغریب', ar: 'المغربي' },
  algerian: { ckb: 'جەزائیر', kmr: 'جەزائیر', ar: 'الجزائري' },
  tunisian: { ckb: 'تونس', kmr: 'تونس', ar: 'التونسي' },
  iraqi: { ckb: 'عێراق', kmr: 'عێراق', ar: 'العراقي' },
  qatari: { ckb: 'قەتەر', kmr: 'قەتەر', ar: 'القطري' },
  emirati: { ckb: 'ئیمارات', kmr: 'ئیمارات', ar: 'الإماراتي' },
  jordanian: { ckb: 'ئوردن', kmr: 'ئوردن', ar: 'الأردني' },
  iranian: { ckb: 'ئێران', kmr: 'ئێران', ar: 'الإيراني' },
  japanese: { ckb: 'ژاپۆن', kmr: 'ژاپۆن', ar: 'الياباني' },
  korean: { ckb: 'کۆریا', kmr: 'کۆریا', ar: 'الكوري' },
  chinese: { ckb: 'چین', kmr: 'چین', ar: 'الصيني' },
  indian: { ckb: 'هیندستان', kmr: 'هیندستان', ar: 'الهندي' },
  mexican: { ckb: 'مەکسیک', kmr: 'مەکسیک', ar: 'المكسيكي' },
  colombian: { ckb: 'کۆڵۆمبیا', kmr: 'کۆڵۆمبیا', ar: 'الكولومبي' },
  chilean: { ckb: 'چیلی', kmr: 'چیلی', ar: 'التشيلي' },
  peruvian: { ckb: 'پیرۆ', kmr: 'پیرۆ', ar: 'البيروفي' },
  kenyan: { ckb: 'کینیا', kmr: 'کینیا', ar: 'الكيني' },
  nigerian: { ckb: 'نایجیریا', kmr: 'نایجیریا', ar: 'النيجيري' },
  // Common club tokens
  united: { ckb: 'یونایتد', kmr: 'یونایتد', ar: 'يونايتد' },
  city: { ckb: 'سیتی', kmr: 'سیتی', ar: 'سيتي' },
  athletic: { ckb: 'ئاتلێتیک', kmr: 'ئاتلێتیک', ar: 'أتلتيك' },
  atletico: { ckb: 'ئاتلێتیکۆ', kmr: 'ئاتلێتیکۆ', ar: 'أتلتيكو' },
  sporting: { ckb: 'سپۆرتینگ', kmr: 'سپۆرتینگ', ar: 'سبورتينغ' },
  sports: { ckb: 'سپۆرت', kmr: 'سپۆرت', ar: 'سبورت' },
  central: { ckb: 'سێنتراڵ', kmr: 'سێنتراڵ', ar: 'سنترال' },
  coast: { ckb: 'کۆست', kmr: 'کۆست', ar: 'كوست' },
  mariners: { ckb: 'مارینەرز', kmr: 'مارینەرز', ar: 'مارينرز' },
  wanderers: { ckb: 'واندرەرز', kmr: 'واندرەرز', ar: 'واندررز' },
  rovers: { ckb: 'ڕۆڤەرز', kmr: 'ڕۆڤەرز', ar: 'روفرز' },
  rangers: { ckb: 'ڕەینجەرز', kmr: 'ڕەینجەرز', ar: 'رينجرز' },
  real: { ckb: 'ڕیاڵ', kmr: 'ڕیاڵ', ar: 'ريال' },
  inter: { ckb: 'ئینتەر', kmr: 'ئینتەر', ar: 'إنتر' },
  olympic: { ckb: 'ئۆڵۆمپیک', kmr: 'ئۆڵۆمپیک', ar: 'أولمبيك' },
  olympique: { ckb: 'ئۆڵۆمپیک', kmr: 'ئۆڵۆمپیک', ar: 'أولمبيك' },
  dynamo: { ckb: 'دینامۆ', kmr: 'دینامۆ', ar: 'دينامو' },
  dinamo: { ckb: 'دینامۆ', kmr: 'دینامۆ', ar: 'دينامو' },
  lokomotiv: { ckb: 'لۆکۆمۆتیڤ', kmr: 'لۆکۆمۆتیڤ', ar: 'لوكوموتيف' },
  spartak: { ckb: 'سپارتاک', kmr: 'سپارتاک', ar: 'سبارتاك' },
  deportivo: { ckb: 'دێپۆرتیڤۆ', kmr: 'دێپۆرتیڤۆ', ar: 'ديبورتيفو' },
  independiente: { ckb: 'ئیندیپێندیێنتی', kmr: 'ئیندیپێندیێنتی', ar: 'إنديبندينتي' },
  union: { ckb: 'یونین', kmr: 'یونین', ar: 'يونيون' },
  racing: { ckb: 'ڕەیسینگ', kmr: 'ڕەیسینگ', ar: 'راسينغ' },
  royal: { ckb: 'ڕۆیاڵ', kmr: 'ڕۆیاڵ', ar: 'رويال' },
  star: { ckb: 'ستار', kmr: 'ستێر', ar: 'نجمة' },
  victory: { ckb: 'ڤیکتۆری', kmr: 'ڤیکتۆری', ar: 'فيكتوري' },
  glory: { ckb: 'گلۆری', kmr: 'گلۆری', ar: 'غلوري' },
  roar: { ckb: 'ڕۆر', kmr: 'ڕۆر', ar: 'رور' },
  phoenix: { ckb: 'فۆینیکس', kmr: 'فۆینیکس', ar: 'فينيكس' },
  town: { ckb: 'تاون', kmr: 'تاون', ar: 'تاون' },
  county: { ckb: 'کاونتی', kmr: 'کاونتی', ar: 'كاونتي' },
  north: { ckb: 'باکوور', kmr: 'باکوور', ar: 'الشمال' },
  south: { ckb: 'باشوور', kmr: 'باشوور', ar: 'الجنوب' },
  east: { ckb: 'ڕۆژهەڵات', kmr: 'ڕۆژهەڵات', ar: 'الشرق' },
  west: { ckb: 'ڕۆژئاوا', kmr: 'ڕۆژئاوا', ar: 'الغرب' },
  new: { ckb: 'نوێ', kmr: 'نوی', ar: 'نيو' },
  saint: { ckb: 'سەینت', kmr: 'سەینت', ar: 'سانت' },
  san: { ckb: 'سان', kmr: 'سان', ar: 'سان' },
  santa: { ckb: 'سانتا', kmr: 'سانتا', ar: 'سانتا' },
  police: { ckb: 'پۆلیس', kmr: 'پۆلیس', ar: 'الشرطة' },
  army: { ckb: 'سوپا', kmr: 'لەشکەر', ar: 'الجيش' },
  university: { ckb: 'زانکۆ', kmr: 'زانکۆ', ar: 'الجامعة' },
  academy: { ckb: 'ئەکادیمیا', kmr: 'ئەکادیمیا', ar: 'أكاديمية' },
  al: { ckb: 'ئەل', kmr: 'ئەل', ar: 'ال' },
  addis: { ckb: 'ئەدیس', kmr: 'ئەدیس', ar: 'أديس' },
  ketema: { ckb: 'کێتێما', kmr: 'کێتێما', ar: 'كيتيما' },
  lideta: { ckb: 'لیدێتا', kmr: 'لیدێتا', ar: 'ليديتا' },
  melbourne: { ckb: 'مێلبۆرن', kmr: 'مێلبۆرن', ar: 'ملبورن' },
  sydney: { ckb: 'سیدنی', kmr: 'سیدنی', ar: 'سيدني' },
  brisbane: { ckb: 'بریسبن', kmr: 'بریسبن', ar: 'بريسبن' },
  perth: { ckb: 'پێرس', kmr: 'پێرس', ar: 'بيرث' },
  adelaide: { ckb: 'ئەدێلاید', kmr: 'ئەدێلاید', ar: 'أديلايد' }
};

// Known ESPN team logo URLs for instant crisp crests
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
  'al nassr': 'https://a.espncdn.com/i/teamlogos/soccer/500/17791.png',
  // Australian A-League clubs (IMG_0891)
  'central coast mariners': 'https://a.espncdn.com/i/teamlogos/soccer/500/6259.png',
  'melbourne city': 'https://a.espncdn.com/i/teamlogos/soccer/500/11912.png',
  'melbourne victory': 'https://a.espncdn.com/i/teamlogos/soccer/500/6260.png',
  'sydney fc': 'https://a.espncdn.com/i/teamlogos/soccer/500/6263.png',
  'sydney': 'https://a.espncdn.com/i/teamlogos/soccer/500/6263.png',
  'brisbane roar': 'https://a.espncdn.com/i/teamlogos/soccer/500/6258.png',
  'perth glory': 'https://a.espncdn.com/i/teamlogos/soccer/500/6262.png',
  'adelaide united': 'https://a.espncdn.com/i/teamlogos/soccer/500/6257.png',
  'newcastle jets': 'https://a.espncdn.com/i/teamlogos/soccer/500/6261.png',
  'wellington phoenix': 'https://a.espncdn.com/i/teamlogos/soccer/500/7987.png',
  'western sydney wanderers': 'https://a.espncdn.com/i/teamlogos/soccer/500/13083.png',
  'macarthur fc': 'https://a.espncdn.com/i/teamlogos/soccer/500/20804.png',
  'western united': 'https://a.espncdn.com/i/teamlogos/soccer/500/20312.png'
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
  'mexico_liga_mx': 'https://a.espncdn.com/i/leaguelogos/soccer/500/22.png',
  'aus.1': 'https://a.espncdn.com/i/leaguelogos/soccer/500/1308.png',
  'australia_a_league': 'https://a.espncdn.com/i/leaguelogos/soccer/500/1308.png'
};

// Runtime caches learned from live feeds + translation memoization
const _runtimeTeamLogoCache = new Map();
const _runtimeLeagueLogoCache = new Map();
const _teamTrCache = new Map();
const _leagueTrCache = new Map();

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

function normLang(lang) {
  return (lang === 'kmr' || lang === 'ckb' || lang === 'ar') ? lang : 'en';
}

// Fast deterministic phonetic English -> Kurdish/Arabic script transliterator (Tier 3)
function transliterateWordToScript(word, lang) {
  const w = String(word || '').toLowerCase();
  if (!w || !/[a-z]/.test(w)) return word;
  // Already non-Latin (Arabic/Kurdish)
  if (/[\u0600-\u06FF]/.test(word)) return word;
  // Keep pure numbers or compact codes like U21, II, B
  if (/^(u\d{2}|i{1,3}|iv|b|c)$/i.test(w)) return word.toUpperCase();

  const isAr = lang === 'ar';
  let s = w
    .replace(/tion\b/g, 'شن')
    .replace(/sion\b/g, isAr ? 'جن' : 'ژن')
    .replace(/igh/g, isAr ? 'اي' : 'ای')
    .replace(/sh/g, 'ش')
    .replace(/ch/g, isAr ? 'تش' : 'چ')
    .replace(/kh/g, 'خ')
    .replace(/gh/g, 'غ')
    .replace(/ph/g, 'ف')
    .replace(/th/g, 'ت')
    .replace(/zh/g, isAr ? 'ج' : 'ژ')
    .replace(/ck/g, isAr ? 'ك' : 'ک')
    .replace(/qu/g, isAr ? 'كو' : 'کو')
    .replace(/ng/g, isAr ? 'نغ' : 'نگ')
    .replace(/oo/g, 'و')
    .replace(/ee/g, isAr ? 'ي' : 'ی')
    .replace(/ea/g, isAr ? 'ي' : 'ی')
    .replace(/ou/g, 'او')
    .replace(/ai/g, isAr ? 'اي' : 'ای')
    .replace(/ay/g, isAr ? 'اي' : 'ای')
    .replace(/ey/g, isAr ? 'ي' : 'ێ')
    .replace(/c([eiy])/g, 'س$1')
    .replace(/c/g, isAr ? 'ك' : 'ک')
    .replace(/g([eiy])/g, 'ج$1')
    .replace(/w/g, 'و')
    .replace(/y/g, isAr ? 'ي' : 'ی');

  const charMap = isAr
    ? {
        a: 'ا', b: 'ب', d: 'د', e: 'ي', f: 'ف', g: 'غ', h: 'ه',
        i: 'ي', j: 'ج', k: 'ك', l: 'ل', m: 'م', n: 'ن', o: 'و',
        p: 'ب', q: 'ق', r: 'ر', s: 'س', t: 'ت', u: 'و', v: 'ف',
        x: 'كس', z: 'ز'
      }
    : {
        a: 'ا', b: 'ب', d: 'د', e: 'ێ', f: 'ف', g: 'گ', h: 'ه',
        i: 'ی', j: 'ج', k: 'ک', l: 'ل', m: 'م', n: 'ن', o: 'ۆ',
        p: 'پ', q: 'ق', r: 'ڕ', s: 'س', t: 'ت', u: 'و', v: 'ڤ',
        x: 'کس', z: 'ز'
      };

  let out = '';
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (i === 0 && (ch === 'a' || ch === 'e' || ch === 'i' || ch === 'o' || ch === 'u')) {
      out += isAr
        ? (ch === 'o' || ch === 'u' ? 'أو' : (ch === 'i' || ch === 'e' ? 'إي' : 'أ'))
        : (ch === 'o' ? 'ئۆ' : (ch === 'u' ? 'ئو' : (ch === 'i' || ch === 'e' ? 'ئێ' : 'ئە')));
      continue;
    }
    // Skip silent trailing 'e' on longer words
    if (i === s.length - 1 && ch === 'e' && s.length > 3) continue;
    // Collapse consecutive duplicate Latin consonants (e.g. 'tt' -> 'ت', 'll' -> 'ل')
    if (i > 0 && ch === s[i - 1] && /[bcdfghjklmnpqrstvwxz]/.test(ch)) continue;
    out += charMap[ch] || ch;
  }
  return out;
}

function translateTokens(raw, lang, dropClubSuffixes = false) {
  const L = normLang(lang);
  const parts = String(raw || '').split(/(\s+|[-/(),:&]+)/);
  const result = [];
  for (const part of parts) {
    if (!part) continue;
    if (/^\s+$/.test(part) || /^[-/(),:&]+$/.test(part)) {
      result.push(part);
      continue;
    }
    const low = part.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9.]/g, '');
    if (!low) { result.push(part); continue; }
    if (dropClubSuffixes && /^(fc|sc|cf|ac|afc|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|tsv|vfb|vfl|fsv|spvgg)$/.test(low)) {
      continue;
    }
    if (TOKEN_MAP[low]?.[L]) {
      result.push(TOKEN_MAP[low][L]);
      continue;
    }
    if (COUNTRY_MAP[low]?.[L]) {
      result.push(COUNTRY_MAP[low][L]);
      continue;
    }
    if (/^[a-z]/.test(low)) {
      result.push(transliterateWordToScript(part, L));
      continue;
    }
    result.push(part);
  }
  return result.join('').replace(/\s{2,}/g, ' ').replace(/^[\s-]+|[\s-]+$/g, '').trim() || String(raw || '');
}

export function resolveTeamLogoUrl(team) {
  const existing = String(team?.logo || '').trim();
  if (/^https?:\/\//i.test(existing)) return existing;
  const rawName = String(team?.name || team?.shortName || '');
  const k = normKey(rawName);
  if (_runtimeTeamLogoCache.has(k)) return _runtimeTeamLogoCache.get(k);
  if (KNOWN_TEAM_LOGOS[k]) return KNOWN_TEAM_LOGOS[k];
  const stripped = k.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk)\b/g, '').replace(/\s+/g, ' ').trim();
  if (_runtimeTeamLogoCache.has(stripped)) return _runtimeTeamLogoCache.get(stripped);
  if (KNOWN_TEAM_LOGOS[stripped]) return KNOWN_TEAM_LOGOS[stripped];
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
  if (nameKey.includes('champions league') && !nameKey.includes('afc') && !nameKey.includes('caf')) return KNOWN_LEAGUE_LOGOS['champions_league'];
  if (nameKey.includes('europa league')) return KNOWN_LEAGUE_LOGOS['europa_league'];
  if (nameKey.includes('conference league')) return KNOWN_LEAGUE_LOGOS['conference_league'];
  if (nameKey.includes('la liga')) return KNOWN_LEAGUE_LOGOS['spain_la_liga'];
  if (nameKey.includes('bundesliga')) return KNOWN_LEAGUE_LOGOS['germany_bundesliga'];
  if (nameKey.includes('ligue 1')) return KNOWN_LEAGUE_LOGOS['france_ligue_1'];
  if (nameKey.includes('a-league') || nameKey.includes('a league')) return KNOWN_LEAGUE_LOGOS['australia_a_league'];
  if (nameKey.includes('serie a') && String(matchOrLeague?.leagueCountry || '').toLowerCase().includes('ital')) return KNOWN_LEAGUE_LOGOS['italy_serie_a'];
  if (nameKey.includes('premier league') && String(matchOrLeague?.leagueCountry || '').toLowerCase().includes('eng')) return KNOWN_LEAGUE_LOGOS['england_premier_league'];
  const utId = String(matchOrLeague?.sfTournamentId || '');
  if (/^\d+$/.test(utId)) return `https://api.sofascore1.com/api/v1/unique-tournament/${utId}/image`;
  return '';
}

export function translateLeagueName(name, lang) {
  const raw = String(name || '').trim();
  const L = normLang(lang);
  if (!raw || L === 'en') return raw;
  const cacheKey = `${L}|${raw}`;
  if (_leagueTrCache.has(cacheKey)) return _leagueTrCache.get(cacheKey);
  const k = normKey(raw);
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  let out = '';
  if (LEAGUE_MAP[k]?.[L]) {
    out = LEAGUE_MAP[k][L];
  } else if (LEAGUE_MAP[kSpace]?.[L]) {
    out = LEAGUE_MAP[kSpace][L];
  } else {
    const entries = Object.entries(LEAGUE_MAP).sort((a, b) => b[0].length - a[0].length);
    for (const [key, val] of entries) {
      if (key.length < 6 || !val[L]) continue;
      const keySpace = key.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      const esc = keySpace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|\\s)${esc}(?:\\s|$)`);
      if (re.test(kSpace)) {
        const stripped = kSpace.replace(re, ' ').replace(/\s+/g, ' ').trim();
        out = stripped ? `${translateTokens(stripped, L, false)} — ${val[L]}` : val[L];
        break;
      }
    }
  }
  if (!out) out = translateTokens(raw, L, false);
  _leagueTrCache.set(cacheKey, out);
  return out;
}

export function translateCountryName(country, lang) {
  const raw = String(country || '').trim();
  const L = normLang(lang);
  if (!raw || L === 'en') return raw;
  const k = normKey(raw);
  if (COUNTRY_MAP[k]?.[L]) return COUNTRY_MAP[k][L];
  return translateTokens(raw, L, false);
}

export function translateTeamName(name, lang) {
  const raw = String(name || '').trim();
  const L = normLang(lang);
  if (!raw || L === 'en') return raw;
  const cacheKey = `${L}|${raw}`;
  if (_teamTrCache.has(cacheKey)) return _teamTrCache.get(cacheKey);

  const k = normKey(raw);
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = kSpace.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd)\b/g, '').replace(/\s+/g, ' ').trim();
  let out = '';
  if (TEAM_MAP[k]?.[L]) {
    out = TEAM_MAP[k][L];
  } else if (TEAM_MAP[kSpace]?.[L]) {
    out = TEAM_MAP[kSpace][L];
  } else if (TEAM_MAP[stripped]?.[L]) {
    out = TEAM_MAP[stripped][L];
  } else {
    const uMatch = raw.match(/\b(U19|U20|U21|U23)\b/i);
    if (uMatch) {
      const base = stripped.replace(/\b(u19|u20|u21|u23)\b/gi, '').trim();
      if (TEAM_MAP[base]?.[L]) {
        out = `${TEAM_MAP[base][L]} ${uMatch[1].toUpperCase()}`;
      }
    }
    if (!out) {
      out = translateTokens(raw, L, true);
    }
  }
  _teamTrCache.set(cacheKey, out);
  return out;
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
  const L = normLang(lang);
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

  if (m === '1X2' || m === 'MATCH_WINNER' || m === 'DRAW_NO_BET' || m === 'DNB' || m.includes('FIRST_GOAL') || m.includes('LAST_GOAL') || m.includes('NEXT_GOAL') || m.includes('DRAW_NO')) {
    if (p === 'HOME' || p === '1') return home;
    if (p === 'AWAY' || p === '2') return away;
    if (p === 'DRAW' || p === 'X') return drawTxt;
    if (p === 'NONE' || p === 'NO GOAL' || p === 'NO_GOAL' || p === 'NO GOALS' || p === 'NO_GOALS') return noGoalTxt;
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
    const team = p.includes('HOME') || p === '1' ? home : (p.includes('DRAW') || p === 'X' ? drawTxt : away);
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
  if (m === 'ODD_EVEN' || p === 'ODD' || p === 'EVEN') {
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
  if (p === 'DRAW' || p === 'TIE') return drawTxt;
  if (p === 'NONE' || p === 'NO GOAL' || p === 'NO_GOAL' || p === 'NO GOALS' || p === 'NO_GOALS' || p === 'NEITHER') return noGoalTxt;
  if (p === 'DRAW NO GOALS' || p === 'DRAW_NO_GOALS') return `${drawTxt} (${noGoalTxt})`;
  if (p === '1ST HALF' || p === 'FIRST_HALF') return { en: '1st Half', ckb: 'گێمی یەکەم', kmr: 'گێما ئێکێ', ar: 'الشوط الأول' }[L];
  if (p === '2ND HALF' || p === 'SECOND_HALF') return { en: '2nd Half', ckb: 'گێمی دووەم', kmr: 'گێما دویێ', ar: 'الشوط الثاني' }[L];
  if (p === 'EQUAL' || p === 'SAME') return { en: 'Equal', ckb: 'یەکسان', kmr: 'وەکهەڤ', ar: 'متساوي' }[L];
  if (p === 'HOME') return home;
  if (p === 'AWAY') return away;
  const formatted = p.replace(/_/g, ' ').replace(/(\d)\s+(\d)/g, '$1.$2').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
  if (L !== 'en' && /[a-z]/i.test(formatted) && !/^[0-9xX\s:+\-\/.]+$/.test(formatted)) {
    return translateTeamName(formatted, L);
  }
  return formatted;
}

const MARKET_TITLE_DICT = {
  TOTAL_GOALS_1ST_HALF: { en: 'Total Goals (1st Half)', ckb: 'کۆی گۆڵەکان (گێمی یەکەم)', kmr: 'کۆمێ گۆڵان (گێما ئێکێ)', ar: 'إجمالي الأهداف (الشوط الأول)' },
  TOTAL_GOALS_2ND_HALF: { en: 'Total Goals (2nd Half)', ckb: 'کۆی گۆڵەکان (گێمی دووەم)', kmr: 'کۆمێ گۆڵان (گێما دویێ)', ar: 'إجمالي الأهداف (الشوط الثاني)' },
  TOTAL_GOALS: { en: 'Total Goals', ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' },
  GOALS_OU: { en: 'Total Goals', ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' },
  TOTAL_CORNERS: { en: 'Total Corners', ckb: 'کۆی کۆڕنەرەکان', kmr: 'کۆمێ کۆرنەران', ar: 'إجمالي الركنيات' },
  CORNERS_OU: { en: 'Total Corners', ckb: 'کۆی کۆڕنەرەکان', kmr: 'کۆمێ کۆرنەران', ar: 'إجمالي الركنيات' },
  TOTAL_CARDS: { en: 'Total Cards', ckb: 'کۆی کارتەکان', kmr: 'کۆمێ کارتان', ar: 'إجمالي البطاقات' },
  CARDS_OU: { en: 'Total Cards', ckb: 'کۆی کارتەکان', kmr: 'کۆمێ کارتان', ar: 'إجمالي البطاقات' },
  TOTAL_SHOTS_ON_TARGET: { en: 'Shots on Target', ckb: 'شوت بۆ سەر گۆڵ', kmr: 'شوت بۆ سەر گۆڵێ', ar: 'التسديدات على المرمى' },
  SOT_OU: { en: 'Shots on Target', ckb: 'شوت بۆ سەر گۆڵ', kmr: 'شوت بۆ سەر گۆڵێ', ar: 'التسديدات على المرمى' },
  BOTH_TEAMS_TO_SCORE: { en: 'Both Teams to Score', ckb: 'هەردوو تیپ گۆڵ تۆمار بکەن', kmr: 'هەردوو تیپ گۆڵ تۆمار بکەن', ar: 'كلا الفريقين يسجل' },
  BTTS: { en: 'Both Teams to Score', ckb: 'هەردوو تیپ گۆڵ تۆمار بکەن', kmr: 'هەردوو تیپ گۆڵ تۆمار بکەن', ar: 'كلا الفريقين يسجل' },
  DOUBLE_CHANCE: { en: 'Double Chance', ckb: 'شانسی دووانە', kmr: 'شانسێ دووانە', ar: 'الفرصة المزدوجة' },
  DRAW_NO_BET: { en: 'Draw No Bet', ckb: 'بێ یەکسانبوون', kmr: 'بێ وەکهەڤی', ar: 'التعادل لا رهان' },
  CORRECT_SCORE: { en: 'Correct Score', ckb: 'ئەنجامی دروست', kmr: 'ئەنجامێ دروست', ar: 'النتيجة الصحيحة' },
  HALF_TIME_FULL_TIME: { en: 'Half Time / Full Time', ckb: 'گێمی یەکەم / کۆتایی', kmr: 'گێما ئێکێ / دوماهی', ar: 'الشوط الأول / النهاية' },
  ODD_EVEN: { en: 'Odd / Even Goals', ckb: 'گۆڵی تاک / جووت', kmr: 'گۆڵێن تاک / جوت', ar: 'أهداف فردي / زوجي' },
  FIRST_GOAL: { en: 'First Goal', ckb: 'گۆڵی یەکەم', kmr: 'گۆڵا ئێکێ', ar: 'الهدف الأول' },
  LAST_GOAL: { en: 'Last Goal', ckb: 'گۆڵی کۆتایی', kmr: 'گۆڵا دوماهیێ', ar: 'الهدف الأخير' },
  NEXT_GOAL: { en: 'Next Goal', ckb: 'گۆڵی داهاتوو', kmr: 'گۆڵا داهاتی', ar: 'الهدف القادم' },
  ASIAN_HANDICAP: { en: 'Asian Handicap', ckb: 'هاندیکاپی ئاسیایی', kmr: 'هاندیکاپا ئاسیایی', ar: 'هانديكاب آسيوي' },
  HANDICAP: { en: 'Handicap', ckb: 'هاندیکاپ', kmr: 'هاندیکاپ', ar: 'هانديكاب' },
  CLEAN_SHEET: { en: 'Clean Sheet', ckb: 'گۆڵی خاوێن', kmr: 'گۆڵا پاقژ', ar: 'شباك نظيفة' },
  WIN_TO_NIL: { en: 'To Win to Nil', ckb: 'بردنەوە بێ گۆڵی لێ تۆماربکرێت', kmr: 'بردن بێ گۆڵ لێ بهێتە تۆمارکرن', ar: 'الفوز بشباك نظيفة' }
};

export function translateFallbackMarketTitle(marketKey, lang) {
  const L = normLang(lang);
  const k = String(marketKey || '').toUpperCase().replace(/^KB_/, '');
  if (MARKET_TITLE_DICT[k]?.[L]) return MARKET_TITLE_DICT[k][L];
  if (L === 'en') return '';
  // Pattern rules for dynamic Kambi market keys (e.g. FIRST_GOAL_DRAW_NO_GOALS)
  if (k.includes('FIRST_GOAL') && k.includes('DRAW')) {
    return { ckb: 'گۆڵی یەکەم (بێ گۆڵ یەکسانە)', kmr: 'گۆڵا ئێکێ (بێ گۆڵ وەکهەڤە)', ar: 'الهدف الأول (لا أهداف تعادل)' }[L];
  }
  if (k.includes('FIRST_GOAL')) return MARKET_TITLE_DICT.FIRST_GOAL[L];
  if (k.includes('LAST_GOAL')) return MARKET_TITLE_DICT.LAST_GOAL[L];
  if (k.includes('NEXT_GOAL')) return MARKET_TITLE_DICT.NEXT_GOAL[L];
  if (k.includes('ASIAN_HANDICAP')) return MARKET_TITLE_DICT.ASIAN_HANDICAP[L];
  if (k.includes('HANDICAP')) return MARKET_TITLE_DICT.HANDICAP[L];
  if (k.includes('DRAW_NO_BET')) return MARKET_TITLE_DICT.DRAW_NO_BET[L];
  if (k.includes('DOUBLE_CHANCE')) return MARKET_TITLE_DICT.DOUBLE_CHANCE[L];
  if (k.includes('BOTH_TEAMS') || k.includes('BTTS')) return MARKET_TITLE_DICT.BOTH_TEAMS_TO_SCORE[L];
  if (k.includes('CORRECT_SCORE')) return MARKET_TITLE_DICT.CORRECT_SCORE[L];
  if (k.includes('HALF_TIME_FULL_TIME') || k.includes('HT_FT')) return MARKET_TITLE_DICT.HALF_TIME_FULL_TIME[L];
  if (k.includes('CLEAN_SHEET')) return MARKET_TITLE_DICT.CLEAN_SHEET[L];
  if (k.includes('CORNER')) return MARKET_TITLE_DICT.TOTAL_CORNERS[L];
  if (k.includes('CARD') || k.includes('BOOKING')) return MARKET_TITLE_DICT.TOTAL_CARDS[L];
  if (k.includes('SHOT')) return MARKET_TITLE_DICT.TOTAL_SHOTS_ON_TARGET[L];
  if (k.includes('ODD_EVEN')) return MARKET_TITLE_DICT.ODD_EVEN[L];
  if (k.includes('TOTAL_GOALS') && (k.includes('1ST') || k.includes('FIRST'))) return MARKET_TITLE_DICT.TOTAL_GOALS_1ST_HALF[L];
  if (k.includes('TOTAL_GOALS') && (k.includes('2ND') || k.includes('SECOND'))) return MARKET_TITLE_DICT.TOTAL_GOALS_2ND_HALF[L];
  if (k.includes('TOTAL_GOALS')) return MARKET_TITLE_DICT.TOTAL_GOALS[L];
  if (k.includes('WIN_TO_NIL')) return MARKET_TITLE_DICT.WIN_TO_NIL[L];
  return '';
}

export function translateMarketTitle(rawTitle, marketKey, lang) {
  const L = normLang(lang);
  if (L === 'en') return String(rawTitle || marketKey || '');
  const byKey = translateFallbackMarketTitle(marketKey, L);
  if (byKey) return byKey;
  const t = String(rawTitle || '').trim().toLowerCase();
  if (!t) return '';
  if (t.includes('first goal') && t.includes('draw')) {
    return { ckb: 'گۆڵی یەکەم (بێ گۆڵ یەکسانە)', kmr: 'گۆڵا ئێکێ (بێ گۆڵ وەکهەڤە)', ar: 'الهدف الأول (لا أهداف تعادل)' }[L];
  }
  if (t.includes('first goal')) return MARKET_TITLE_DICT.FIRST_GOAL[L];
  if (t.includes('last goal')) return MARKET_TITLE_DICT.LAST_GOAL[L];
  if (t.includes('next goal')) return MARKET_TITLE_DICT.NEXT_GOAL[L];
  if (t.includes('draw no bet')) return MARKET_TITLE_DICT.DRAW_NO_BET[L];
  if (t.includes('double chance')) return MARKET_TITLE_DICT.DOUBLE_CHANCE[L];
  if (t.includes('both teams')) return MARKET_TITLE_DICT.BOTH_TEAMS_TO_SCORE[L];
  if (t.includes('asian handicap')) return MARKET_TITLE_DICT.ASIAN_HANDICAP[L];
  if (t.includes('handicap')) return MARKET_TITLE_DICT.HANDICAP[L];
  if (t.includes('correct score')) return MARKET_TITLE_DICT.CORRECT_SCORE[L];
  if (t.includes('half time') && t.includes('full time')) return MARKET_TITLE_DICT.HALF_TIME_FULL_TIME[L];
  if (t.includes('odd') && t.includes('even')) return MARKET_TITLE_DICT.ODD_EVEN[L];
  if (t.includes('clean sheet')) return MARKET_TITLE_DICT.CLEAN_SHEET[L];
  if (t.includes('win to nil')) return MARKET_TITLE_DICT.WIN_TO_NIL[L];
  if (t.includes('corner')) return MARKET_TITLE_DICT.TOTAL_CORNERS[L];
  if (t.includes('card') || t.includes('booking')) return MARKET_TITLE_DICT.TOTAL_CARDS[L];
  if (t.includes('shot')) return MARKET_TITLE_DICT.TOTAL_SHOTS_ON_TARGET[L];
  if (t.includes('total') && (t.includes('1st half') || t.includes('first half'))) return MARKET_TITLE_DICT.TOTAL_GOALS_1ST_HALF[L];
  if (t.includes('total') && (t.includes('2nd half') || t.includes('second half'))) return MARKET_TITLE_DICT.TOTAL_GOALS_2ND_HALF[L];
  if (t.includes('total')) return MARKET_TITLE_DICT.TOTAL_GOALS[L];
  return translateTokens(rawTitle, L, false);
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
