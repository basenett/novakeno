// ============================================================================
// Sportsbook Authentic 4-Language Translator & Real Club/League Logo Resolver
// Supported locales: en (English), kmr (Kurdish Badini), ckb (Kurdish Sorani), ar (Arabic)
// Rules (strict accuracy — ZERO invented phonetic guesses like "کاربالاا"):
//   - Leagues keep their real iconic names naturally transliterated (e.g. LaLiga -> لالیگا)
//   - Clubs use ONLY verified authentic Kurdish & Arabic names (e.g. Karbala -> کەربەلا / كربلاء)
//   - Unlisted obscure clubs/leagues stay in their clean official name (never mangled!)
// ============================================================================

const LEAGUE_MAP = {
  // European Club Competitions
  'uefa champions league': { ckb: 'چامپیۆنزلیگ', kmr: 'چامپیۆنزلیگ', ar: 'دوري أبطال أوروبا' },
  'champions league': { ckb: 'چامپیۆنزلیگ', kmr: 'چامپیۆنزلیگ', ar: 'دوري أبطال أوروبا' },
  'ucl': { ckb: 'چامپیۆنزلیگ', kmr: 'چامپیۆنزلیگ', ar: 'دوري أبطال أوروبا' },
  'uefa europa league': { ckb: 'یۆرۆپالیگ', kmr: 'یۆرۆپالیگ', ar: 'الدوري الأوروبي' },
  'europa league': { ckb: 'یۆرۆپالیگ', kmr: 'یۆرۆپالیگ', ar: 'الدوري الأوروبي' },
  'uefa europa conference league': { ckb: 'کۆنفرانس لیگ', kmr: 'کۆنفرانس لیگ', ar: 'دوري المؤتمر الأوروبي' },
  'uefa conference league': { ckb: 'کۆنفرانس لیگ', kmr: 'کۆنفرانس لیگ', ar: 'دوري المؤتمر الأوروبي' },
  'conference league': { ckb: 'کۆنفرانس لیگ', kmr: 'کۆنفرانس لیگ', ar: 'دوري المؤتمر الأوروبي' },
  'uefa super cup': { ckb: 'سوپەر کەپی ئەوروپا', kmr: 'سوپەر کەپا ئەوروپا', ar: 'كأس السوبر الأوروبي' },
  'uefa youth league': { ckb: 'یوس لیگ', kmr: 'یوس لیگ', ar: 'دوري أبطال أوروبا للشباب' },
  // Spain
  'la liga': { ckb: 'لالیگا', kmr: 'لالیگا', ar: 'لا ليغا' },
  'laliga': { ckb: 'لالیگا', kmr: 'لالیگا', ar: 'لا ليغا' },
  'laliga ea sports': { ckb: 'لالیگا', kmr: 'لالیگا', ar: 'لا ليغا' },
  'primera division': { ckb: 'لالیگا', kmr: 'لالیگا', ar: 'لا ليغا' },
  'la liga 2': { ckb: 'لالیگا ٢', kmr: 'لالیگا ٢', ar: 'لا ليغا 2' },
  'laliga 2': { ckb: 'لالیگا ٢', kmr: 'لالیگا ٢', ar: 'لا ليغا 2' },
  'laliga hypermotion': { ckb: 'لالیگا ٢', kmr: 'لالیگا ٢', ar: 'لا ليغا 2' },
  'segunda division': { ckb: 'لالیگا ٢', kmr: 'لالیگا ٢', ar: 'لا ليغا 2' },
  'copa del rey': { ckb: 'کۆپا دێل ڕەی', kmr: 'کۆپا دێل ڕەی', ar: 'كأس ملك إسبانيا' },
  'supercopa de espana': { ckb: 'سوپەرکۆپای ئیسپانیا', kmr: 'سوپەرکۆپا ئیسپانیا', ar: 'كأس السوبر الإسباني' },
  'primera federacion': { ckb: 'پریمێرا فێدێراسیۆن', kmr: 'پریمێرا فێدێراسیۆن', ar: 'الدرجة الثالثة الإسبانية' },
  'liga f': { ckb: 'لیگا ئێف', kmr: 'لیگا ئێف', ar: 'ليغا إف للسيدات' },
  // England
  'premier league': { ckb: 'پریمەرلیگ', kmr: 'پریمەرلیگ', ar: 'بريميرليغ' },
  'english premier league': { ckb: 'پریمەرلیگ', kmr: 'پریمەرلیگ', ar: 'بريميرليغ' },
  'epl': { ckb: 'پریمەرلیگ', kmr: 'پریمەرلیگ', ar: 'بريميرليغ' },
  'championship': { ckb: 'چامپیۆنشیپ', kmr: 'چامپیۆنشیپ', ar: 'تشامبيونشيب' },
  'efl championship': { ckb: 'چامپیۆنشیپ', kmr: 'چامپیۆنشیپ', ar: 'تشامبيونشيب' },
  'league one': { ckb: 'لیگ وەن', kmr: 'لیگ وەن', ar: 'ليغ ون' },
  'league two': { ckb: 'لیگ تو', kmr: 'لیگ تو', ar: 'ليغ تو' },
  'national league': { ckb: 'ناشناڵ لیگ', kmr: 'ناشناڵ لیگ', ar: 'ناشونال ليغ' },
  'fa cup': { ckb: 'ئێف ئەی کەپ', kmr: 'ئێف ئەی کەپ', ar: 'كأس الاتحاد الإنجليزي' },
  'carabao cup': { ckb: 'کاراباو کەپ', kmr: 'کاراباو کەپ', ar: 'كأس كاراباو' },
  'efl cup': { ckb: 'کاراباو کەپ', kmr: 'کاراباو کەپ', ar: 'كأس الرابطة الإنجليزية' },
  'community shield': { ckb: 'قەڵغانی خێرخوازی', kmr: 'مەرتاڵا ئینگلتەرا', ar: 'الدرع الخيرية' },
  'wsl': { ckb: 'سوپەرلیگی ژنانی ئینگلتەرا', kmr: 'سوپەرلیگا ژنێن ئینگلتەرا', ar: 'دوري السوبر للسيدات' },
  // Italy
  'serie a': { ckb: 'سێریا ئەی', kmr: 'سێریا ئەی', ar: 'سيريا آي' },
  'serie b': { ckb: 'سێریا بی', kmr: 'سێریا بی', ar: 'سيريا بي' },
  'serie c': { ckb: 'سێریا سی', kmr: 'سێریا سی', ar: 'سيريا سي' },
  'coppa italia': { ckb: 'کۆپا ئیتاڵیا', kmr: 'کۆپا ئیتاڵیا', ar: 'كأس إيطاليا' },
  'supercoppa italiana': { ckb: 'سوپەرکۆپای ئیتاڵیا', kmr: 'سوپەرکۆپا ئیتاڵیا', ar: 'كأس السوبر الإيطالي' },
  // Germany
  'bundesliga': { ckb: 'بوندسلیگا', kmr: 'بوندسلیگا', ar: 'بوندسليغا' },
  '2. bundesliga': { ckb: 'بوندسلیگا ٢', kmr: 'بوندسلیگا ٢', ar: 'بوندسليغا 2' },
  '2 bundesliga': { ckb: 'بوندسلیگا ٢', kmr: 'بوندسلیگا ٢', ar: 'بوندسليغا 2' },
  '3. liga': { ckb: '٣. لیگا', kmr: '٣. لیگا', ar: 'ليغا 3' },
  'dfb-pokal': { ckb: 'دی ئێف بی پۆکاڵ', kmr: 'دی ئێف بی پۆکاڵ', ar: 'كأس ألمانيا' },
  'dfb pokal': { ckb: 'دی ئێف بی پۆکاڵ', kmr: 'دی ئێف بی پۆکاڵ', ar: 'كأس ألمانيا' },
  // France
  'ligue 1': { ckb: 'لیگ ١', kmr: 'لیگ ١', ar: 'ليغ 1' },
  'ligue 2': { ckb: 'لیگ ٢', kmr: 'لیگ ٢', ar: 'ليغ 2' },
  'coupe de france': { ckb: 'کوپ دو فڕانس', kmr: 'کوپ دو فڕانس', ar: 'كأس فرنسا' },
  // Iraq & Middle East & Arab World
  'iraq stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ئەستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraqi stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ئەستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'stars league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ئەستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraqi premier league': { ckb: 'خولی ئەستێرەکانی عێراق', kmr: 'خولا ئەستێرێن عێراقێ', ar: 'دوري نجوم العراق' },
  'iraq cup': { ckb: 'جامی عێراق', kmr: 'جاما عێراقێ', ar: 'كأس العراق' },
  'iraqi first division': { ckb: 'خولی پلە یەکی عێراق', kmr: 'خولا پلا ئێکا عێراقێ', ar: 'دوري الدرجة الأولى العراقي' },
  'saudi pro league': { ckb: 'سعودی پرۆ لیگ', kmr: 'سعودی پرۆ لیگ', ar: 'دوري روشن السعودي' },
  'roshn saudi league': { ckb: 'ڕۆشن لیگ', kmr: 'ڕۆشن لیگ', ar: 'دوري روشن السعودي' },
  'professional league': { ckb: 'پرۆفیشنەڵ لیگ', kmr: 'پرۆفیشنەڵ لیگ', ar: 'دوري المحترفين' },
  'oman professional league': { ckb: 'خولی پیشەگەرانی عومان', kmr: 'خولا پیشەگەرێن عومانێ', ar: 'دوري المحترفين العماني' },
  'omantel league': { ckb: 'خولی عومان', kmr: 'خولا عومانێ', ar: 'دوري عُمانتل' },
  'saudi first division': { ckb: 'خولی یەلۆ (سعودیە)', kmr: 'خولا یەلۆ (سعودیە)', ar: 'دوري يلو السعودي' },
  'king cup': { ckb: 'جامی شا', kmr: 'جاما شاهی', ar: 'كأس الملك' },
  'uae pro league': { ckb: 'خولی ئیمارات', kmr: 'خولا ئیماراتێ', ar: 'دوري أدنوك للمحترفين' },
  'arabian gulf league': { ckb: 'خولی ئیمارات', kmr: 'خولا ئیماراتێ', ar: 'دوري أدنوك للمحترفين' },
  'qatar stars league': { ckb: 'خولی ئەستێرەکانی قەتەر', kmr: 'خولا ئەستێرێن قەتەرێ', ar: 'دوري نجوم قطر' },
  'egyptian premier league': { ckb: 'خولی نایابی میسر', kmr: 'خولا نایابا میسرێ', ar: 'الدوري المصري الممتاز' },
  'botola pro': { ckb: 'بۆتۆلا پرۆ', kmr: 'بۆتۆلا پرۆ', ar: 'البطولة الاحترافية' },
  'jordan pro league': { ckb: 'خولی ئوردن', kmr: 'خولا ئوردنێ', ar: 'الدوري الأردني للمحترفين' },
  'persian gulf pro league': { ckb: 'خولی ئێران', kmr: 'خولا ئێرانێ', ar: 'دوري المحترفين الإيراني' },
  // Portugal, Netherlands, Turkey, Scotland, Belgium & Other Europe
  'liga portugal': { ckb: 'لیگا پورتوگال', kmr: 'لیگا پورتوگال', ar: 'ليغا برتغال' },
  'primeira liga': { ckb: 'پریمێیرا لیگا', kmr: 'پریمێیرا لیگا', ar: 'الدوري البرتغالي' },
  'liga portugal 2': { ckb: 'لیگا پورتوگال ٢', kmr: 'لیگا پورتوگال ٢', ar: 'ليغا برتغال 2' },
  'segunda liga': { ckb: 'سێگوندا لیگا', kmr: 'سێگوندا لیگا', ar: 'سيغوندا ليغا' },
  'taca de portugal': { ckb: 'جامی پورتوگال', kmr: 'جاما پورتوگالێ', ar: 'كأس البرتغال' },
  'eredivisie': { ckb: 'ئێریدیڤیزی', kmr: 'ئێریدیڤیزی', ar: 'إيرديفيزي' },
  'eerste divisie': { ckb: 'ئێرستە دیڤیزی', kmr: 'ئێرستە دیڤیزی', ar: 'إيرستي ديفيزي' },
  'knvb beker': { ckb: 'جامی هۆڵەندا', kmr: 'جاما هۆڵەندا', ar: 'كأس هولندا' },
  'super lig': { ckb: 'سوپەرلیگ', kmr: 'سوپەرلیگ', ar: 'سوبر ليغ' },
  '1. lig': { ckb: '١. لیگ', kmr: '١. لیگ', ar: 'الدرجة الأولى التركية' },
  'scottish premiership': { ckb: 'پریمەرشیپی سکۆتلەندا', kmr: 'پریمەرشیپا سکۆتلەندا', ar: 'بريميرشيب الإسكتلندي' },
  'premiership': { ckb: 'پریمەرشیپ', kmr: 'پریمەرشیپ', ar: 'بريميرشيب' },
  'jupiler pro league': { ckb: 'جۆپیلەر پرۆ لیگ', kmr: 'جۆپیلەر پرۆ لیگ', ar: 'جوبيلر برو ليغ' },
  'challenger pro league': { ckb: 'چاڵنجەر پرۆ لیگ', kmr: 'چاڵنجەر پرۆ لیگ', ar: 'تشالنجر برو ليغ' },
  'super league': { ckb: 'سوپەرلیگ', kmr: 'سوپەرلیگ', ar: 'سوبر ليغ' },
  'allsvenskan': { ckb: 'ئاڵسڤێنسکان', kmr: 'ئاڵسڤێنسکان', ar: 'ألسفينسكان' },
  'superettan': { ckb: 'سوپێرێتان', kmr: 'سوپێرێتان', ar: 'سوبيريتان' },
  'eliteserien': { ckb: 'ئێلیتێسێریەن', kmr: 'ئێلیتێسێریەن', ar: 'إليتيسيرين' },
  'superliga': { ckb: 'سوپەرلیگا', kmr: 'سوپەرلیگا', ar: 'سوبرليغا' },
  'ekstraklasa': { ckb: 'ئێکستراکلاسا', kmr: 'ئێکستراکلاسا', ar: 'إكستراكلاسا' },
  'austrian bundesliga': { ckb: 'بوندسلیگای نەمسا', kmr: 'بوندسلیگا نەمسا', ar: 'بوندسليغا النمسا' },
  'swiss super league': { ckb: 'سوپەرلیگی سویسرا', kmr: 'سوپەرلیگا سویسرا', ar: 'سوبر ليغ السويسري' },
  'greek super league': { ckb: 'سوپەرلیگی یۆنان', kmr: 'سوپەرلیگا یۆنانێ', ar: 'سوبر ليغ اليوناني' },
  'premier liga': { ckb: 'پریمەرلیگا', kmr: 'پریمەرلیگا', ar: 'بريميرليغا' },
  'hnl': { ckb: 'ئێچ ئێن ئێڵ', kmr: 'ئێچ ئێن ئێڵ', ar: 'الدوري الكرواتي' },
  'veikkausliiga': { ckb: 'ڤێیکاوسلیگا', kmr: 'ڤێیکاوسلیگا', ar: 'فيكاوسليغا' },
  'nb i': { ckb: 'ئێن بی ١', kmr: 'ئێن بی ١', ar: 'الدوري المجري' },
  'liga 1': { ckb: 'لیگا ١', kmr: 'لیگا ١', ar: 'ليغا 1' },
  'liga i': { ckb: 'لیگا ١', kmr: 'لیگا ١', ar: 'ليغا 1' },
  'slovak super liga': { ckb: 'سوپەرلیگای سلۆڤاکیا', kmr: 'سوپەرلیگا سلۆڤاکیا', ar: 'سوبر ليغا السلوفاكي' },
  'fortuna liga': { ckb: 'فۆرتونا لیگا', kmr: 'فۆرتونا لیگا', ar: 'فورتونا ليغا' },
  'chance liga': { ckb: 'چانس لیگا', kmr: 'چانس لیگا', ar: 'تشانس ليغا' },
  // Australia, Asia & Africa
  'a-league': { ckb: 'ئەی-لیگ', kmr: 'ئەی-لیگ', ar: 'أيه ليغ' },
  'a-league men': { ckb: 'ئەی-لیگ', kmr: 'ئەی-لیگ', ar: 'أيه ليغ' },
  'a-league women': { ckb: 'ئەی-لیگی ژنان', kmr: 'ئەی-لیگا ژنان', ar: 'أيه ليغ للسيدات' },
  'higher league': { ckb: 'خولی باڵا', kmr: 'خولا بلند', ar: 'الدوري الأعلى' },
  'ethiopian higher league': { ckb: 'خولی باڵای ئەسیوبیا', kmr: 'خولا بلندا ئەسیوبیا', ar: 'الدوري الإثيوبي الأعلى' },
  'ethiopian premier league': { ckb: 'پریمەرلیگی ئەسیوبیا', kmr: 'پریمەرلیگا ئەسیوبیا', ar: 'الدوري الإثيوبي الممتاز' },
  'j1 league': { ckb: 'جەی ١ لیگ', kmr: 'جەی ١ لیگ', ar: 'جي 1 ليغ' },
  'j2 league': { ckb: 'جەی ٢ لیگ', kmr: 'جەی ٢ لیگ', ar: 'جي 2 ليغ' },
  'k league 1': { ckb: 'کەی لیگ ١', kmr: 'کەی لیگ ١', ar: 'كي ليغ 1' },
  'chinese super league': { ckb: 'سوپەرلیگی چین', kmr: 'سوپەرلیگا چینێ', ar: 'الدوري الصيني الممتاز' },
  'indian super league': { ckb: 'سوپەرلیگی هیندستان', kmr: 'سوپەرلیگا هیندستانێ', ar: 'الدوري الهندي الممتاز' },
  'afc champions league': { ckb: 'چامپیۆنزلیگی ئاسیا', kmr: 'چامپیۆنزلیگا ئاسیا', ar: 'دوري أبطال آسيا' },
  'afc champions league elite': { ckb: 'چامپیۆنزلیگی ئاسیا', kmr: 'چامپیۆنزلیگا ئاسیا', ar: 'دوري أبطال آسيا للنخبة' },
  'afc champions league two': { ckb: 'چامپیۆنزلیگی ئاسیا ٢', kmr: 'چامپیۆنزلیگا ئاسیا ٢', ar: 'دوري أبطال آسيا 2' },
  'caf champions league': { ckb: 'چامپیۆنزلیگی ئەفریقا', kmr: 'چامپیۆنزلیگا ئەفریقا', ar: 'دوري أبطال أفريقيا' },
  'caf confederation cup': { ckb: 'جامی کۆنفێدراسیۆنی ئەفریقا', kmr: 'جاما کۆنفێدراسیۆنا ئەفریقا', ar: 'كأس الكونفدرالية الأفريقية' },
  // Americas
  'mls': { ckb: 'ئێم ئێڵ ئێس', kmr: 'ئێم ئێڵ ئێس', ar: 'إم إل إس' },
  'major league soccer': { ckb: 'ئێم ئێڵ ئێس', kmr: 'ئێم ئێڵ ئێس', ar: 'إم إل إس' },
  'liga mx': { ckb: 'لیگا ئێم ئێکس', kmr: 'لیگا ئێم ئێکس', ar: 'ليغا إم إكس' },
  'brasileirao': { ckb: 'بڕازیلیڕاو', kmr: 'بڕازیلیڕاو', ar: 'برازيليراو' },
  'campeonato brasileiro serie a': { ckb: 'سێریا ئەی بەڕازیل', kmr: 'سێریا ئەیا بەڕازیلێ', ar: 'سيريا آي البرازيلي' },
  'liga profesional': { ckb: 'لیگا پڕۆفیشناڵ', kmr: 'لیگا پڕۆفیشناڵ', ar: 'ليغا بروفيسيونال' },
  'copa libertadores': { ckb: 'کۆپا لیبەرتادۆرێس', kmr: 'کۆپا لیبەرتادۆرێس', ar: 'كوبا ليبرتادوريس' },
  'copa sudamericana': { ckb: 'کۆپا سودئەمێریکانا', kmr: 'کۆپا سودئەمێریکانا', ar: 'كوبا سودأميريكانا' },
  'copa do brasil': { ckb: 'کۆپا دۆ بەڕازیل', kmr: 'کۆپا دۆ بەڕازیل', ar: 'كأس البرازيل' },
  // International
  'world cup': { ckb: 'جامی جیهانی', kmr: 'جاما جیهانی', ar: 'كأس العالم' },
  'fifa world cup': { ckb: 'جامی جیهانی', kmr: 'جاما جیهانی', ar: 'كأس العالم' },
  'club world cup': { ckb: 'جامی جیهانی یانەکان', kmr: 'جاما جیهانیا یانەیان', ar: 'كأس العالم للأندية' },
  'euro': { ckb: 'یۆرۆ', kmr: 'یۆرۆ', ar: 'يورو' },
  'uefa euro': { ckb: 'یۆرۆ', kmr: 'یۆرۆ', ar: 'يورو' },
  'copa america': { ckb: 'کۆپا ئەمێریکا', kmr: 'کۆپا ئەمێریکا', ar: 'كوبا أمريكا' },
  'nations league': { ckb: 'نەیشنز لیگ', kmr: 'نەیشنز لیگ', ar: 'دوري الأمم الأوروبية' },
  'uefa nations league': { ckb: 'نەیشنز لیگ', kmr: 'نەیشنز لیگ', ar: 'دوري الأمم الأوروبية' },
  'asian cup': { ckb: 'جامی ئاسیا', kmr: 'جاما ئاسیا', ar: 'كأس آسيا' },
  'afcon': { ckb: 'ئافکۆن', kmr: 'ئافکۆن', ar: 'كأس أمم أفريقيا' },
  'africa cup of nations': { ckb: 'ئافکۆن', kmr: 'ئافکۆن', ar: 'كأس أمم أفريقيا' },
  'arab cup': { ckb: 'جامی عەرەب', kmr: 'جاما عەرەب', ar: 'كأس العرب' },
  'gulf cup': { ckb: 'جامی کەنداو', kmr: 'جاما کەنداڤی', ar: 'كأس الخليج' },
  'club friendlies': { ckb: 'یارییە دۆستانەکان', kmr: 'یاریێن دۆستانە', ar: 'مباريات ودية' },
  'international friendlies': { ckb: 'یارییە دۆستانە نێودەوڵەتییەکان', kmr: 'یاریێن دۆستانە', ar: 'مباريات دولية ودية' },
  'live match': { ckb: 'یاریی ڕاستەوخۆ', kmr: 'یارییا لایڤ', ar: 'مباراة مباشرة' },
  // Other Sports
  'nba': { ckb: 'ئێن بی ئەی', kmr: 'ئێن بی ئەی', ar: 'إن بي إيه' },
  'euroleague': { ckb: 'یۆرۆلیگ', kmr: 'یۆرۆلیگ', ar: 'يوروليغ' },
  'eurocup': { ckb: 'یۆرۆکەپ', kmr: 'یۆرۆکەپ', ar: 'يوروكوب' },
  'nhl': { ckb: 'ئێن ئێچ ئێڵ', kmr: 'ئێن ئێچ ئێڵ', ar: 'إن إتش إل' },
  'nfl': { ckb: 'ئێن ئێف ئێڵ', kmr: 'ئێن ئێف ئێڵ', ar: 'إن إف إل' },
  'atp': { ckb: 'ئەی تی پی', kmr: 'ئەی تی پی', ar: 'إيه تي بي' },
  'wta': { ckb: 'دەبلیو تی ئەی', kmr: 'دەبلیو تی ئەی', ar: 'دبليو تي إيه' },
  'ufc': { ckb: 'یو ئێف سی', kmr: 'یو ئێف سی', ar: 'يو إف سي' },
  'ipl': { ckb: 'ئای پی ئێڵ', kmr: 'ئای پی ئێڵ', ar: 'آي بي إل' }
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
  kurdistan: { ckb: 'کوردستان', kmr: 'کوردستان', ar: 'كوردستان' },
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

// Verified, authentic real-world club & team names ONLY (NO invented phonetic spellings!)
const TEAM_MAP = {
  // ===== IRAQ & KURDISTAN CLUBS (ALL COMMON VARIANTS) =====
  'erbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'arbil': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'erbil sports club': { ckb: 'هەولێر', kmr: 'هەولێر', ar: 'أربيل' },
  'newroz': { ckb: 'نەورۆز', kmr: 'نەورۆز', ar: 'نوروز' },
  'nawroz': { ckb: 'نەورۆز', kmr: 'نەورۆز', ar: 'نوروز' },
  'zakho': { ckb: 'زاخۆ', kmr: 'زاخۆ', ar: 'زاخو' },
  'zaxo': { ckb: 'زاخۆ', kmr: 'زاخۆ', ar: 'زاخو' },
  'duhok': { ckb: 'دهۆک', kmr: 'دهۆک', ar: 'دهوك' },
  'dahuk': { ckb: 'دهۆک', kmr: 'دهۆک', ar: 'دهوك' },
  'karbala': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'karbalaa': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'kerbala': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'al karbala': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'al karbalaa': { ckb: 'کەربەلا', kmr: 'کەربەلا', ar: 'كربلاء' },
  'al zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'zawraa': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'al zawra': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'zawra': { ckb: 'زەورا', kmr: 'زەورا', ar: 'الزوراء' },
  'al quwa al jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'quwa al jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al qua jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al quwa al jawiyya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'jawiya': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'air force': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'air force club': { ckb: 'قوە جەویە', kmr: 'قوە جەویە', ar: 'القوة الجوية' },
  'al shorta': { ckb: 'شورتە', kmr: 'شورتە', ar: 'الشرطة' },
  'shorta': { ckb: 'شورتە', kmr: 'شورتە', ar: 'الشرطة' },
  'al talaba': { ckb: 'تەڵەبە', kmr: 'تەڵەبە', ar: 'الطلبة' },
  'talaba': { ckb: 'تەڵەبە', kmr: 'تەڵەبە', ar: 'الطلبة' },
  'al karkh': { ckb: 'کەرخ', kmr: 'کەرخ', ar: 'الكرخ' },
  'karkh': { ckb: 'کەرخ', kmr: 'کەرخ', ar: 'الكرخ' },
  'al minaa': { ckb: 'مینا', kmr: 'مینا', ar: 'الميناء' },
  'minaa': { ckb: 'مینا', kmr: 'مینا', ar: 'الميناء' },
  'al mina': { ckb: 'مینا', kmr: 'مینا', ar: 'الميناء' },
  'al najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'najaf': { ckb: 'نەجەف', kmr: 'نەجەف', ar: 'النجف' },
  'al naft': { ckb: 'نەفت', kmr: 'نەفت', ar: 'النفط' },
  'naft': { ckb: 'نەفت', kmr: 'نەفت', ar: 'النفط' },
  'naft al wasat': { ckb: 'نەفتی ناوەڕاست', kmr: 'نەفت ئەلوەسەت', ar: 'نفط الوسط' },
  'naft al basra': { ckb: 'نەفتی بەسرە', kmr: 'نەفت ئەلبەسرە', ar: 'نفط البصرة' },
  'naft al basrah': { ckb: 'نەفتی بەسرە', kmr: 'نەفت ئەلبەسرە', ar: 'نفط البصرة' },
  'naft maysan': { ckb: 'نەفتی مەیسان', kmr: 'نەفت مەیسان', ar: 'نفط ميسان' },
  'al kahrabaa': { ckb: 'کەهڕەبا', kmr: 'کەهڕەبا', ar: 'الكهرباء' },
  'al kahraba': { ckb: 'کەهڕەبا', kmr: 'کەهڕەبا', ar: 'الكهرباء' },
  'kahrabaa': { ckb: 'کەهڕەبا', kmr: 'کەهڕەبا', ar: 'الكهرباء' },
  'kahraba': { ckb: 'کەهڕەبا', kmr: 'کەهڕەبا', ar: 'الكهرباء' },
  'al hudood': { ckb: 'حدود', kmr: 'حدود', ar: 'الحدود' },
  'hudood': { ckb: 'حدود', kmr: 'حدود', ar: 'الحدود' },
  'al karma': { ckb: 'کەرمە', kmr: 'کەرمە', ar: 'الكرمة' },
  'karma': { ckb: 'کەرمە', kmr: 'کەرمە', ar: 'الكرمة' },
  'al gharraf': { ckb: 'غەڕاف', kmr: 'غەڕاف', ar: 'الغراف' },
  'gharraf': { ckb: 'غەڕاف', kmr: 'غەڕاف', ar: 'الغراف' },
  'al qasim': { ckb: 'قاسم', kmr: 'قاسم', ar: 'القاسم' },
  'qasim': { ckb: 'قاسم', kmr: 'قاسم', ar: 'القاسم' },
  'diyala': { ckb: 'دیالە', kmr: 'دیالە', ar: 'ديالى' },
  'baghdad': { ckb: 'بەغداد', kmr: 'بەغداد', ar: 'بغداد' },
  'amanat baghdad': { ckb: 'ئەمانەتی بەغداد', kmr: 'ئەمانەتا بەغداد', ar: 'أمانة بغداد' },
  'al sinaa': { ckb: 'سناعە', kmr: 'سناعە', ar: 'الصناعة' },
  'sinaa': { ckb: 'سناعە', kmr: 'سناعە', ar: 'الصناعة' },
  'al diwaniyah': { ckb: 'دیوانیە', kmr: 'دیوانیە', ar: 'الديوانية' },
  'diwaniyah': { ckb: 'دیوانیە', kmr: 'دیوانیە', ar: 'الديوانية' },
  'samarra': { ckb: 'سامەڕا', kmr: 'سامەڕا', ar: 'سامراء' },
  'samawa': { ckb: 'سەماوە', kmr: 'سەماوە', ar: 'السماوة' },
  'al samawa': { ckb: 'سەماوە', kmr: 'سەماوە', ar: 'السماوة' },
  'mosul': { ckb: 'موسڵ', kmr: 'موسڵ', ar: 'الموصل' },
  'al mosul': { ckb: 'موسڵ', kmr: 'موسڵ', ar: 'الموصل' },
  'kirkuk': { ckb: 'کەرکووک', kmr: 'کەرکووک', ar: 'كركوك' },
  'peshmerga': { ckb: 'پێشمەرگە', kmr: 'پێشمەرگە', ar: 'البيشمركة' },
  'peshmerga hawler': { ckb: 'پێشمەرگەی هەولێر', kmr: 'پێشمەرگەیا هەولێرێ', ar: 'بيشمركة أربيل' },
  'peshmerga slemani': { ckb: 'پێشمەرگەی سلێمانی', kmr: 'پێشمەرگەیا سلێمانیێ', ar: 'بيشمركة السليمانية' },
  'sirwan': { ckb: 'سیروانی نوێ', kmr: 'سیروانی نوێ', ar: 'سيروان نوى' },
  'sirwan new': { ckb: 'سیروانی نوێ', kmr: 'سیروانی نوێ', ar: 'سيروان نوى' },
  'handren': { ckb: 'هەندرێن', kmr: 'هەندرێن', ar: 'هندرين' },
  'ararat': { ckb: 'ئارارات', kmr: 'ئارارات', ar: 'آرارات' },
  'sulaymaniyah': { ckb: 'سلێمانی', kmr: 'سلێمانی', ar: 'السليمانية' },
  'slemani': { ckb: 'سلێمانی', kmr: 'سلێمانی', ar: 'السليمانية' },
  'halabja': { ckb: 'هەڵەبجە', kmr: 'هەڵەبجە', ar: 'حلبجة' },
  'al ramadi': { ckb: 'ڕەمادی', kmr: 'ڕەمادی', ar: 'الرمادي' },
  'ramadi': { ckb: 'ڕەمادی', kmr: 'ڕەمادی', ar: 'الرمادي' },
  'al fahad': { ckb: 'فەهد', kmr: 'فەهد', ar: 'الفهد' },
  'al jolan': { ckb: 'جۆلان', kmr: 'جۆلان', ar: 'الجولان' },
  'al bahri': { ckb: 'بەحری', kmr: 'بەحری', ar: 'البحري' },
  'al hussein': { ckb: 'حوسێن', kmr: 'حوسێن', ar: 'الحسين' },
  'al jaish': { ckb: 'جەیش', kmr: 'جەیش', ar: 'الجيش' },
  'al kufa': { ckb: 'کوفە', kmr: 'کوفە', ar: 'الكوفة' },
  'afak': { ckb: 'عەفەک', kmr: 'عەفەک', ar: 'عفك' },
  'al etisalat': { ckb: 'ئیتیساڵات', kmr: 'ئیتیساڵات', ar: 'الاتصالات' },
  'al nasiriyah': { ckb: 'ناسریە', kmr: 'ناسریە', ar: 'الناصرية' },
  'nasiriyah': { ckb: 'ناسریە', kmr: 'ناسریە', ar: 'الناصرية' },
  'maysan': { ckb: 'مەیسان', kmr: 'مەیسان', ar: 'ميسان' },
  'masafi al janoob': { ckb: 'مەسافی جنوب', kmr: 'مەسافی جنوب', ar: 'مصافي الجنوب' },
  'masafi al wasat': { ckb: 'مەسافی وەسەت', kmr: 'مەسافی وەسەت', ar: 'مصافي الوسط' },
  'ghaz al shamal': { ckb: 'غازی شەمال', kmr: 'غازی شەمال', ar: 'غاز الشمال' },
  'al shirqat': { ckb: 'شەرقات', kmr: 'شەرقات', ar: 'الشرقاط' },
  'pishdar': { ckb: 'پشدەر', kmr: 'پشدەر', ar: 'بشدر' },
  'ranya': { ckb: 'ڕانیە', kmr: 'ڕانیە', ar: 'رانية' },
  'kalar': { ckb: 'کەلار', kmr: 'کەلار', ar: 'كلار' },
  'akre': { ckb: 'ئاکرێ', kmr: 'ئاکرێ', ar: 'عقرة' },
  'amadiya': { ckb: 'ئامێدی', kmr: 'ئامێدی', ar: 'العمادية' },
  'soran': { ckb: 'سۆران', kmr: 'سۆران', ar: 'سوران' },
  'shaqlawa': { ckb: 'شەقڵاوە', kmr: 'شەقڵاوە', ar: 'شقلاوة' },
  'chamchamal': { ckb: 'چەمچەماڵ', kmr: 'چەمچەماڵ', ar: 'جمجمال' },
  'koya': { ckb: 'کۆیە', kmr: 'کۆیە', ar: 'كويسنجق' },
  'derbendikhan': { ckb: 'دەربەندیخان', kmr: 'دەربەندیخان', ar: 'دربندخان' },
  // ===== ENGLAND (PREMIER LEAGUE & CHAMPIONSHIP) =====
  'arsenal': { ckb: 'ئارسناڵ', kmr: 'ئارسناڵ', ar: 'آرسنال' },
  'manchester city': { ckb: 'مانچستەر سیتی', kmr: 'مانچستەر سیتی', ar: 'مانشستر سيتي' },
  'man city': { ckb: 'مانچستەر سیتی', kmr: 'مانچستەر سیتی', ar: 'مانشستر سيتي' },
  'manchester united': { ckb: 'مانچستەر یونایتد', kmr: 'مانچستەر یونایتد', ar: 'مانشستر يونايتد' },
  'man united': { ckb: 'مانچستەر یونایتد', kmr: 'مانچستەر یونایتد', ar: 'مانشستر يونايتد' },
  'liverpool': { ckb: 'لیڤەرپوول', kmr: 'لیڤەرپوول', ar: 'ليفربول' },
  'chelsea': { ckb: 'چێڵسی', kmr: 'چێڵسی', ar: 'تشيلسي' },
  'tottenham': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'tottenham hotspur': { ckb: 'تۆتنهام', kmr: 'تۆتنهام', ar: 'توتنهام' },
  'newcastle': { ckb: 'نیوکاسڵ', kmr: 'نیوکاسڵ', ar: 'نيوكاسل' },
  'newcastle united': { ckb: 'نیوکاسڵ یونایتد', kmr: 'نیوکاسڵ یونایتد', ar: 'نيوكاسل يونايتد' },
  'aston villa': { ckb: 'ئاستۆن ڤیلا', kmr: 'ئاستۆن ڤیلا', ar: 'أستون فيلا' },
  'west ham': { ckb: 'وێستهام', kmr: 'وێستهام', ar: 'وست هام' },
  'west ham united': { ckb: 'وێستهام یونایتد', kmr: 'وێستهام یونایتد', ar: 'وست هام يونايتد' },
  'brighton': { ckb: 'برایتۆن', kmr: 'برایتۆن', ar: 'برايتون' },
  'brighton and hove albion': { ckb: 'برایتۆن', kmr: 'برایتۆن', ar: 'برايتون' },
  'everton': { ckb: 'ئێڤەرتۆن', kmr: 'ئێڤەرتۆن', ar: 'إيفرتون' },
  'crystal palace': { ckb: 'کریستاڵ پاڵاس', kmr: 'کریستاڵ پاڵاس', ar: 'كريستال بالاس' },
  'fulham': { ckb: 'فولهام', kmr: 'فولهام', ar: 'فولهام' },
  'brentford': { ckb: 'برێنتفۆرد', kmr: 'برێنتفۆرد', ar: 'برينتفورد' },
  'nottingham forest': { ckb: 'نۆتینگهام فۆرێست', kmr: 'نۆتینگهام فۆرێست', ar: 'نوتنغهام فورست' },
  'bournemouth': { ckb: 'بۆرنمۆس', kmr: 'بۆرنمۆس', ar: 'بورنموث' },
  'wolverhampton': { ckb: 'ولڤەرهامپتۆن', kmr: 'ولڤەرهامپتۆن', ar: 'وولفرهامبتون' },
  'wolverhampton wanderers': { ckb: 'ولڤەرهامپتۆن', kmr: 'ولڤەرهامپتۆن', ar: 'وولفرهامبتون' },
  'wolves': { ckb: 'ولڤەرهامپتۆن', kmr: 'ولڤەرهامپتۆن', ar: 'وولفرهامبتون' },
  'leicester': { ckb: 'لێستەر سیتی', kmr: 'لێستەر سیتی', ar: 'ليستر سيتي' },
  'leicester city': { ckb: 'لێستەر سیتی', kmr: 'لێستەر سیتی', ar: 'ليستر سيتي' },
  'southampton': { ckb: 'ساوسهامپتۆن', kmr: 'ساوسهامپتۆن', ar: 'ساوثهامبتون' },
  'ipswich': { ckb: 'ئیپسویچ تاون', kmr: 'ئیپسویچ تاون', ar: 'إيبسويتش تاون' },
  'ipswich town': { ckb: 'ئیپسویچ تاون', kmr: 'ئیپسویچ تاون', ar: 'إيبسويتش تاون' },
  'leeds': { ckb: 'لیدز یونایتد', kmr: 'لیدز یونایتد', ar: 'ليدز يونايتد' },
  'leeds united': { ckb: 'لیدز یونایتد', kmr: 'لیدز یونایتد', ar: 'ليدز يونايتد' },
  'burnley': { ckb: 'بێرنلی', kmr: 'بێرنلی', ar: 'بيرنلي' },
  'sunderland': { ckb: 'سەندەرلاند', kmr: 'سەندەرلاند', ar: 'سندرلاند' },
  'sheffield united': { ckb: 'شێفیڵد یونایتد', kmr: 'شێفیڵد یونایتد', ar: 'شيفيلد يونايتد' },
  'norwich': { ckb: 'نۆرویچ سیتی', kmr: 'نۆرویچ سیتی', ar: 'نورويتش سيتي' },
  'norwich city': { ckb: 'نۆرویچ سیتی', kmr: 'نۆرویچ سیتی', ar: 'نورويتش سيتي' },
  'middlesbrough': { ckb: 'میدڵزبرە', kmr: 'میدڵزبرە', ar: 'ميدلزبره' },
  'watford': { ckb: 'واتفۆرد', kmr: 'واتفۆرد', ar: 'واتفورد' },
  'coventry': { ckb: 'کۆڤێنتری سیتی', kmr: 'کۆڤێنتری سیتی', ar: 'كوفنتري سيتي' },
  'coventry city': { ckb: 'کۆڤێنتری سیتی', kmr: 'کۆڤێنتری سیتی', ar: 'كوفنتري سيتي' },
  'west brom': { ckb: 'وێست برۆمیچ', kmr: 'وێست برۆمیچ', ar: 'وست بروميتش' },
  'west bromwich albion': { ckb: 'وێست برۆمیچ', kmr: 'وێست برۆمیچ', ar: 'وست بروميتش' },
  'luton': { ckb: 'لوتن تاون', kmr: 'لوتن تاون', ar: 'لوتون تاون' },
  'luton town': { ckb: 'لوتن تاون', kmr: 'لوتن تاون', ar: 'لوتون تاون' },
  'blackburn': { ckb: 'بلاکبێرن', kmr: 'بلاکبێرن', ar: 'بلاكبيرن' },
  'stoke city': { ckb: 'ستۆک سیتی', kmr: 'ستۆک سیتی', ar: 'ستوك سيتي' },
  'swansea': { ckb: 'سوانزی سیتی', kmr: 'سوانزی سیتی', ar: 'سوانزي سيتي' },
  'cardiff': { ckb: 'کاردیف سیتی', kmr: 'کاردیف سیتی', ar: 'كارديف سيتي' },
  'hull city': { ckb: 'هەڵ سیتی', kmr: 'هەڵ سیتی', ar: 'هال سيتي' },
  'bristol city': { ckb: 'بریستۆڵ سیتی', kmr: 'بریستۆڵ سیتی', ar: 'بريستول سيتي' },
  'millwall': { ckb: 'میڵواڵ', kmr: 'میڵواڵ', ar: 'ميلوول' },
  'qpr': { ckb: 'کوینز پارک', kmr: 'کوینز پارک', ar: 'كوينز بارك رينجرز' },
  // ===== SPAIN (LALIGA) =====
  'real madrid': { ckb: 'ڕیاڵ مەدرید', kmr: 'ڕیاڵ مەدرید', ar: 'ريال مدريد' },
  'barcelona': { ckb: 'بارسێلۆنا', kmr: 'بارسێلۆنا', ar: 'برشلونة' },
  'atletico madrid': { ckb: 'ئاتلێتیکۆ مەدرید', kmr: 'ئاتلێتیکۆ مەدرید', ar: 'أتلتيكو مدريد' },
  'sevilla': { ckb: 'سێڤییا', kmr: 'سێڤییا', ar: 'إشبيلية' },
  'valencia': { ckb: 'ڤالێنسیا', kmr: 'ڤالێنسیا', ar: 'فالنسيا' },
  'villarreal': { ckb: 'ڤیاڕیاڵ', kmr: 'ڤیاڕیاڵ', ar: 'فياريال' },
  'real sociedad': { ckb: 'ڕیاڵ سۆسیداد', kmr: 'ڕیاڵ سۆسیداد', ar: 'ريال سوسيداد' },
  'real betis': { ckb: 'ڕیاڵ بێتیس', kmr: 'ڕیاڵ بێتیس', ar: 'ريال بيتيس' },
  'athletic bilbao': { ckb: 'ئاتلێتیک بلباو', kmr: 'ئاتلێتیک بلباو', ar: 'أتلتيك بيلباو' },
  'athletic club': { ckb: 'ئاتلێتیک بلباو', kmr: 'ئاتلێتیک بلباو', ar: 'أتلتيك بيلباو' },
  'girona': { ckb: 'جیرۆنا', kmr: 'جیرۆنا', ar: 'جيرونا' },
  'celta vigo': { ckb: 'سێلتا ڤیگۆ', kmr: 'سێلتا ڤیگۆ', ar: 'سيلتا فيغو' },
  'osasuna': { ckb: 'ئۆساسونا', kmr: 'ئۆساسونا', ar: 'أوساسونا' },
  'getafe': { ckb: 'خێتافی', kmr: 'خێتافی', ar: 'خيتافي' },
  'mallorca': { ckb: 'مایۆرکا', kmr: 'مایۆرکا', ar: 'مايوركا' },
  'rayo vallecano': { ckb: 'ڕایۆ ڤاییکانۆ', kmr: 'ڕایۆ ڤاییکانۆ', ar: 'رايو فاليكانو' },
  'las palmas': { ckb: 'لاس پاڵماس', kmr: 'لاس پاڵماس', ar: 'لاس بالماس' },
  'espanyol': { ckb: 'ئیسپانیۆل', kmr: 'ئیسپانیۆل', ar: 'إسبانيول' },
  'alaves': { ckb: 'ئالاڤێس', kmr: 'ئالاڤێس', ar: 'ديبورتيفو ألافيس' },
  'deportivo alaves': { ckb: 'ئالاڤێس', kmr: 'ئالاڤێس', ar: 'ديبورتيفو ألافيس' },
  'leganes': { ckb: 'لێگانێس', kmr: 'لێگانێس', ar: 'ليغانيس' },
  'valladolid': { ckb: 'ڤایادۆلید', kmr: 'ڤایادۆلید', ar: 'بلد الوليد' },
  'real valladolid': { ckb: 'ڕیاڵ ڤایادۆلید', kmr: 'ڕیاڵ ڤایادۆلید', ar: 'ريال بلد الوليد' },
  'granada': { ckb: 'گراناتا', kmr: 'گراناتا', ar: 'غرناطة' },
  'cadiz': { ckb: 'قادس', kmr: 'قادس', ar: 'قادش' },
  'almeria': { ckb: 'ئەلمێریا', kmr: 'ئەلمێریا', ar: 'ألميريا' },
  'elche': { ckb: 'ئێلچێ', kmr: 'ئێلچێ', ar: 'إلتشي' },
  'levante': { ckb: 'لێڤانتی', kmr: 'لێڤانتی', ar: 'ليفانتي' },
  'real zaragoza': { ckb: 'ڕیاڵ زاراگۆزا', kmr: 'ڕیاڵ زاراگۆزا', ar: 'ريال سرقسطة' },
  'malaga': { ckb: 'مالاگا', kmr: 'مالاگا', ar: 'ملقا' },
  'eibar': { ckb: 'ئیبار', kmr: 'ئیبار', ar: 'إيبار' },
  'oviedo': { ckb: 'ڕیاڵ ئۆڤییدۆ', kmr: 'ڕیاڵ ئۆڤییدۆ', ar: 'ريال أوفييدو' },
  'real oviedo': { ckb: 'ڕیاڵ ئۆڤییدۆ', kmr: 'ڕیاڵ ئۆڤییدۆ', ar: 'ريال أوفييدو' },
  'sporting gijon': { ckb: 'سپۆرتینگ خیخۆن', kmr: 'سپۆرتینگ خیخۆن', ar: 'سبورتينغ خيخون' },
  // ===== ITALY (SERIE A) =====
  'inter': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'inter milan': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'internazionale': { ckb: 'ئینتەر میلان', kmr: 'ئینتەر میلان', ar: 'إنتر ميلان' },
  'ac milan': { ckb: 'ئەی سی میلان', kmr: 'ئەی سی میلان', ar: 'ميلان' },
  'milan': { ckb: 'میلان', kmr: 'میلان', ar: 'ميلان' },
  'juventus': { ckb: 'یوڤێنتوس', kmr: 'یوڤێنتوس', ar: 'يوفنتوس' },
  'napoli': { ckb: 'ناپۆلی', kmr: 'ناپۆلی', ar: 'نابولي' },
  'roma': { ckb: 'ڕۆما', kmr: 'ڕۆما', ar: 'روما' },
  'as roma': { ckb: 'ڕۆما', kmr: 'ڕۆما', ar: 'روما' },
  'lazio': { ckb: 'لازیۆ', kmr: 'لازیۆ', ar: 'لاتسيو' },
  'atalanta': { ckb: 'ئاتالانتا', kmr: 'ئاتالانتا', ar: 'أتالانتا' },
  'fiorentina': { ckb: 'فیۆرێنتینا', kmr: 'فیۆرێنتینا', ar: 'فيورنتينا' },
  'bologna': { ckb: 'بۆلۆنیا', kmr: 'بۆلۆنیا', ar: 'بولونيا' },
  'torino': { ckb: 'تۆرینۆ', kmr: 'تۆرینۆ', ar: 'تورينو' },
  'udinese': { ckb: 'ئودینێزی', kmr: 'ئودینێزی', ar: 'أودينيزي' },
  'genoa': { ckb: 'جێنۆوا', kmr: 'جێنۆوا', ar: 'جنوى' },
  'parma': { ckb: 'پارما', kmr: 'پارما', ar: 'بارما' },
  'cagliari': { ckb: 'کالیاری', kmr: 'کالیاری', ar: 'كالياري' },
  'empoli': { ckb: 'ئێمپۆلی', kmr: 'ئێمپۆلی', ar: 'إمبولي' },
  'lecce': { ckb: 'لێچێ', kmr: 'لێچێ', ar: 'ليتشي' },
  'monza': { ckb: 'مۆنزا', kmr: 'مۆنزا', ar: 'مونزا' },
  'verona': { ckb: 'هێلاس ڤێرۆنا', kmr: 'هێلاس ڤێرۆنا', ar: 'هيلاس فيرونا' },
  'hellas verona': { ckb: 'هێلاس ڤێرۆنا', kmr: 'هێلاس ڤێرۆنا', ar: 'هيلاس فيرونا' },
  'como': { ckb: 'کۆمۆ', kmr: 'کۆمۆ', ar: 'كومو' },
  'venezia': { ckb: 'ڤێنیزیا', kmr: 'ڤێنیزیا', ar: 'فينيزيا' },
  'sassuolo': { ckb: 'ساسۆلۆ', kmr: 'ساسۆلۆ', ar: 'ساسولو' },
  'sampdoria': { ckb: 'سامپدۆریا', kmr: 'سامپدۆریا', ar: 'سامبدوريا' },
  'palermo': { ckb: 'پالێرمۆ', kmr: 'پالێرمۆ', ar: 'باليرمو' },
  'pisa': { ckb: 'پیزا', kmr: 'پیزا', ar: 'بيزا' },
  'cremonese': { ckb: 'کرێمۆنێزی', kmr: 'کرێمۆنێزی', ar: 'كريمونيزي' },
  // ===== GERMANY (BUNDESLIGA) =====
  'bayern munich': { ckb: 'بایرن میونشن', kmr: 'بایرن میونشن', ar: 'بايرن ميونخ' },
  'bayern munchen': { ckb: 'بایرن میونشن', kmr: 'بایرن میونشن', ar: 'بايرن ميونخ' },
  'borussia dortmund': { ckb: 'دۆرتموند', kmr: 'دۆرتموند', ar: 'بوروسيا دورتموند' },
  'dortmund': { ckb: 'دۆرتموند', kmr: 'دۆرتموند', ar: 'دورتموند' },
  'bayer leverkusen': { ckb: 'بایر لیڤەرکوزن', kmr: 'بایر لیڤەرکوزن', ar: 'باير ليفركوزن' },
  'leverkusen': { ckb: 'لیڤەرکوزن', kmr: 'لیڤەرکوزن', ar: 'ليفركوزن' },
  'rb leipzig': { ckb: 'لایپزیگ', kmr: 'لایپزیگ', ar: 'لايبزيغ' },
  'eintracht frankfurt': { ckb: 'فرانکفۆرت', kmr: 'فرانکفۆرت', ar: 'آينتراخت فرانكفورت' },
  'stuttgart': { ckb: 'شتوتگارت', kmr: 'شتوتگارت', ar: 'شتوتغارت' },
  'vfb stuttgart': { ckb: 'شتوتگارت', kmr: 'شتوتگارت', ar: 'شتوتغارت' },
  'freiburg': { ckb: 'فرایبورگ', kmr: 'فرایبورگ', ar: 'فرايبورغ' },
  'wolfsburg': { ckb: 'وۆلفسبورگ', kmr: 'وۆلفسبورگ', ar: 'فولفسبورغ' },
  'borussia monchengladbach': { ckb: 'مۆنشنگلادباخ', kmr: 'مۆنشنگلادباخ', ar: 'بوروسيا مونشنغلادباخ' },
  'hoffenheim': { ckb: 'هۆفێنهایم', kmr: 'هۆفێنهایم', ar: 'هوفنهايم' },
  'werder bremen': { ckb: 'ڤێردەر برێمەن', kmr: 'ڤێردەر برێمەن', ar: 'فيردر بريمن' },
  'union berlin': { ckb: 'یونین بەرلین', kmr: 'یونین بەرلین', ar: 'يونيون برلين' },
  'mainz': { ckb: 'ماینز', kmr: 'ماینز', ar: 'ماينز' },
  'mainz 05': { ckb: 'ماینز', kmr: 'ماینز', ar: 'ماينز' },
  'augsburg': { ckb: 'ئاوگسبورگ', kmr: 'ئاوگسبورگ', ar: 'أوغسبورغ' },
  'heidenheim': { ckb: 'هایدنهایم', kmr: 'هایدنهایم', ar: 'هايدنهايم' },
  'bochum': { ckb: 'بۆخوم', kmr: 'بۆخوم', ar: 'بوخوم' },
  'st pauli': { ckb: 'سان پاولی', kmr: 'سان پاولی', ar: 'سانت باولي' },
  'holstein kiel': { ckb: 'کێل', kmr: 'کێل', ar: 'هولشتاين كيل' },
  'schalke': { ckb: 'شالکە', kmr: 'شالکە', ar: 'شالكه' },
  'schalke 04': { ckb: 'شالکە', kmr: 'شالکە', ar: 'شالكه' },
  'hamburger sv': { ckb: 'هامبورگ', kmr: 'هامبورگ', ar: 'هامبورغ' },
  'koln': { ckb: 'کۆڵن', kmr: 'کۆڵن', ar: 'كولن' },
  // ===== FRANCE (LIGUE 1) =====
  'psg': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'paris saint germain': { ckb: 'پاریس سان جێرمان', kmr: 'پاریس سان جێرمان', ar: 'باريس سان جيرمان' },
  'marseille': { ckb: 'مارسێلیا', kmr: 'مارسێلیا', ar: 'مارسيليا' },
  'olympique marseille': { ckb: 'مارسێلیا', kmr: 'مارسێلیا', ar: 'مارسيليا' },
  'monaco': { ckb: 'مۆناکۆ', kmr: 'مۆناکۆ', ar: 'موناكو' },
  'as monaco': { ckb: 'مۆناکۆ', kmr: 'مۆناکۆ', ar: 'موناكو' },
  'lyon': { ckb: 'لیۆن', kmr: 'لیۆن', ar: 'ليون' },
  'olympique lyonnais': { ckb: 'لیۆن', kmr: 'لیۆن', ar: 'ليون' },
  'lille': { ckb: 'لیل', kmr: 'لیل', ar: 'ليل' },
  'nice': { ckb: 'نیس', kmr: 'نیس', ar: 'نيس' },
  'lens': { ckb: 'لێنس', kmr: 'لێنس', ar: 'لانس' },
  'rennes': { ckb: 'ڕێن', kmr: 'ڕێن', ar: 'رين' },
  'brest': { ckb: 'برێست', kmr: 'برێست', ar: 'بريست' },
  'strasbourg': { ckb: 'ستراسبۆرگ', kmr: 'ستراسبۆرگ', ar: 'ستراسبورغ' },
  'toulouse': { ckb: 'تولوز', kmr: 'تولوز', ar: 'تولوز' },
  'nantes': { ckb: 'نانت', kmr: 'نانت', ar: 'نانت' },
  'reims': { ckb: 'ڕێمس', kmr: 'ڕێمس', ar: 'ريمس' },
  'montpellier': { ckb: 'مۆنپێلێ', kmr: 'مۆنپێلێ', ar: 'مونبلييه' },
  'saint etienne': { ckb: 'سانت ئیتیان', kmr: 'سانت ئیتیان', ar: 'سانت إتيان' },
  'auxerre': { ckb: 'ئۆکسێر', kmr: 'ئۆکسێر', ar: 'أوكسير' },
  'angers': { ckb: 'ئانژێ', kmr: 'ئانژێ', ar: 'أنجيه' },
  'le havre': { ckb: 'لۆ هاڤر', kmr: 'لۆ هاڤر', ar: 'لوهافر' },
  // ===== PORTUGAL, NETHERLANDS, TURKEY, SCOTLAND, BELGIUM =====
  'benfica': { ckb: 'بێنفیکا', kmr: 'بێنفیکا', ar: 'بنفيكا' },
  'porto': { ckb: 'پۆرتۆ', kmr: 'پۆرتۆ', ar: 'بورتو' },
  'sporting cp': { ckb: 'سپۆرتینگ لشبۆنە', kmr: 'سپۆرتینگ لشبۆنە', ar: 'سبورتينغ لشبونة' },
  'sporting lisbon': { ckb: 'سپۆرتینگ لشبۆنە', kmr: 'سپۆرتینگ لشبۆنە', ar: 'سبورتينغ لشبونة' },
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
  'felgueiras': { ckb: 'فێلگێیراس', kmr: 'فێلگێیراس', ar: 'فيلغيراس' },
  'ajax': { ckb: 'ئەیاکس', kmr: 'ئەیاکس', ar: 'أياكس' },
  'psv': { ckb: 'پی ئێس ڤی', kmr: 'پی ئێس ڤی', ar: 'آيندهوفن' },
  'psv eindhoven': { ckb: 'ئایندهۆڤن', kmr: 'ئایندهۆڤن', ar: 'آيندهوفن' },
  'feyenoord': { ckb: 'فێینۆرد', kmr: 'فێینۆرد', ar: 'فينورد' },
  'az alkmaar': { ckb: 'ئەلکمار', kmr: 'ئەلکمار', ar: 'ألكمار' },
  'twente': { ckb: 'توێنتی', kmr: 'توێنتی', ar: 'تفينتي' },
  'galatasaray': { ckb: 'گالاتاسەرای', kmr: 'گالاتاسەرای', ar: 'غلطة سراي' },
  'fenerbahce': { ckb: 'فەنەرباخچە', kmr: 'فەنەرباخچە', ar: 'فنربخشة' },
  'besiktas': { ckb: 'بەشیکتاش', kmr: 'بەشیکتاش', ar: 'بشكتاش' },
  'trabzonspor': { ckb: 'ترابزۆنسپۆر', kmr: 'ترابزۆنسپۆر', ar: 'طرابزون سبور' },
  'basaksehir': { ckb: 'باشاکشێهیر', kmr: 'باشاکشێهیر', ar: 'باشاك شهير' },
  'celtic': { ckb: 'سێڵتیک', kmr: 'سێڵتیک', ar: 'سيلتك' },
  'rangers': { ckb: 'ڕەینجەرز', kmr: 'ڕەینجەرز', ar: 'رينجرز' },
  'club brugge': { ckb: 'کلەب بروج', kmr: 'کلەب بروج', ar: 'كلوب بروج' },
  'anderlecht': { ckb: 'ئاندەرلێخت', kmr: 'ئاندەرلێخت', ar: 'أندرلخت' },
  'genk': { ckb: 'گێنک', kmr: 'گێنک', ar: 'جينك' },
  'salzburg': { ckb: 'سالزبورگ', kmr: 'سالزبورگ', ar: 'سالزبورغ' },
  'olympiacos': { ckb: 'ئۆڵۆمپیاکۆس', kmr: 'ئۆڵۆمپیاکۆس', ar: 'أولمبياكوس' },
  'panathinaikos': { ckb: 'پاناسینایکۆس', kmr: 'پاناسینایکۆس', ar: 'باناثينايكوس' },
  'paok': { ckb: 'پاۆک', kmr: 'پاۆک', ar: 'باوك' },
  'shakhtar donetsk': { ckb: 'شاختار', kmr: 'شاختار', ar: 'شاختار دونيتسك' },
  'dynamo kyiv': { ckb: 'دینامۆ کیێڤ', kmr: 'دینامۆ کیێڤ', ar: 'دينامو كييف' },
  'dinamo zagreb': { ckb: 'دینامۆ زاگرێب', kmr: 'دینامۆ زاگرێب', ar: 'دينامو زغرب' },
  'slavia prague': { ckb: 'سلاڤیا پراگ', kmr: 'سلاڤیا پراگ', ar: 'سلافيا براغ' },
  'sparta prague': { ckb: 'سپارتا پراگ', kmr: 'سپارتا پراگ', ar: 'سبارتا براغ' },
  'red star belgrade': { ckb: 'ئەستێرەی سوور', kmr: 'ستێرا سور', ar: 'النجم الأحمر' },
  'copenhagen': { ckb: 'کۆپنهاگن', kmr: 'کۆپنهاگن', ar: 'كوبنهاغن' },
  'young boys': { ckb: 'یۆنگ بۆیز', kmr: 'یۆنگ بۆیز', ar: 'يونغ بويز' },
  'basel': { ckb: 'بازڵ', kmr: 'بازڵ', ar: 'بازل' },
  // ===== SAUDI, UAE, QATAR, EGYPT, MOROCCO & ARAB CLUBS =====
  'al hilal': { ckb: 'هیلال', kmr: 'هیلال', ar: 'الهلال' },
  'hilal': { ckb: 'هیلال', kmr: 'هیلال', ar: 'الهلال' },
  'al nassr': { ckb: 'نەسر', kmr: 'نەسر', ar: 'النصر' },
  'nassr': { ckb: 'نەسر', kmr: 'نەسر', ar: 'النصر' },
  'al ittihad': { ckb: 'ئیتیحاد', kmr: 'ئیتیحاد', ar: 'الاتحاد' },
  'ittihad': { ckb: 'ئیتیحاد', kmr: 'ئیتیحاد', ar: 'الاتحاد' },
  'al ahli': { ckb: 'ئەهلی', kmr: 'ئەهلی', ar: 'الأهلي' },
  'ahli': { ckb: 'ئەهلی', kmr: 'ئەهلی', ar: 'الأهلي' },
  'al shabab': { ckb: 'شەباب', kmr: 'شەباب', ar: 'الشباب' },
  'al ettifaq': { ckb: 'ئیتیفاق', kmr: 'ئیتیفاق', ar: 'الاتفاق' },
  'al taawoun': { ckb: 'تەعاون', kmr: 'تەعاون', ar: 'التعاون' },
  'al fateh': { ckb: 'فەتح', kmr: 'فەتح', ar: 'الفتح' },
  'al qadsiah': { ckb: 'قادسیە', kmr: 'قادسیە', ar: 'القادسية' },
  'al khaleej': { ckb: 'خەلیج', kmr: 'خەلیج', ar: 'الخليج' },
  'al riyadh': { ckb: 'ڕیاز', kmr: 'ڕیاز', ar: 'الرياض' },
  'al fayha': { ckb: 'فەیحا', kmr: 'فەیحا', ar: 'الفيحاء' },
  'al ain': { ckb: 'عەین', kmr: 'عەین', ar: 'العين' },
  'shabab al ahli': { ckb: 'شەباب ئەهلی', kmr: 'شەباب ئەهلی', ar: 'شباب الأهلي' },
  'al wasl': { ckb: 'وەسڵ', kmr: 'وەسڵ', ar: 'الوصل' },
  'al jazira': { ckb: 'جەزیرە', kmr: 'جەزیرە', ar: 'الجزيرة' },
  'sharjah': { ckb: 'شاریقە', kmr: 'شاریقە', ar: 'الشارقة' },
  'al sadd': { ckb: 'سەد', kmr: 'سەد', ar: 'السد' },
  'al duhail': { ckb: 'دحەیل', kmr: 'دحەیل', ar: 'الدحيل' },
  'al rayyan': { ckb: 'ڕەیان', kmr: 'ڕەیان', ar: 'الريان' },
  'al gharafa': { ckb: 'غەرافە', kmr: 'غەرافە', ar: 'الغرافة' },
  'zamalek': { ckb: 'زەمالیک', kmr: 'زەمالیک', ar: 'الزمالك' },
  'pyramids': { ckb: 'پیرامیدز', kmr: 'پیرامیدز', ar: 'بيراميدز' },
  'wydad': { ckb: 'وداد', kmr: 'وداد', ar: 'الوداد' },
  'raja casablanca': { ckb: 'ڕەجا', kmr: 'ڕەجا', ar: 'الرجاء' },
  'esperance': { ckb: 'تەرەجی', kmr: 'تەرەجی', ar: 'الترجي' },
  'al faisaly': { ckb: 'فەیسەڵی', kmr: 'فەیسەڵی', ar: 'الفيصلي' },
  'al wehdat': { ckb: 'وەحدات', kmr: 'وەحدات', ar: 'الوحدات' },
  'persepolis': { ckb: 'پێرسپۆلیس', kmr: 'پێرسپۆلیس', ar: 'برسبوليس' },
  'esteghlal': { ckb: 'ئیستقلال', kmr: 'ئیستقلال', ar: 'استقلال' },
  'sepahan': { ckb: 'سەپاهان', kmr: 'سەپاهان', ar: 'سباهان' },
  'tractor': { ckb: 'تراکتۆر', kmr: 'تراکتۆر', ar: 'تراكتور' },
  // ===== AUSTRALIA (A-LEAGUE) & ETHIOPIA =====
  'central coast mariners': { ckb: 'سێنتراڵ کۆست مارینەرز', kmr: 'سێنتراڵ کۆست مارینەرز', ar: 'سنترال كوست مارينرز' },
  'melbourne city': { ckb: 'مێلبۆرن سیتی', kmr: 'مێلبۆرن سیتی', ar: 'ملبورن سيتي' },
  'melbourne victory': { ckb: 'مێلبۆرن ڤیکتۆری', kmr: 'مێلبۆرن ڤیکتۆری', ar: 'ملبورن فيكتوري' },
  'sydney': { ckb: 'سیدنی', kmr: 'سیدنی', ar: 'سيدني' },
  'western sydney wanderers': { ckb: 'وێستەرن سیدنی واندرەرز', kmr: 'وێستەرن سیدنی واندرەرز', ar: 'وسترن سيدني واندررز' },
  'brisbane roar': { ckb: 'بریسبن ڕۆر', kmr: 'بریسبن ڕۆر', ar: 'بريسبن رور' },
  'perth glory': { ckb: 'پێرس گلۆری', kmr: 'پێرس گلۆری', ar: 'بيرث غلوري' },
  'adelaide united': { ckb: 'ئەدێلاید یونایتد', kmr: 'ئەدێلاید یونایتد', ar: 'أديلايد يونايتد' },
  'wellington phoenix': { ckb: 'وێلینگتۆن فۆینیکس', kmr: 'وێلینگتۆن فۆینیکس', ar: 'ولينغتون فينيكس' },
  'macarthur': { ckb: 'ماکئارسەر', kmr: 'ماکئارسەر', ar: 'ماكارثر' },
  'newcastle jets': { ckb: 'نیوکاسڵ جێتس', kmr: 'نیوکاسڵ جێتس', ar: 'نيوكاسل جيتس' },
  'western united': { ckb: 'وێستەرن یونایتد', kmr: 'وێستەرن یونایتد', ar: 'ويسترن يونايتد' },
  'auckland': { ckb: 'ئۆکلاند', kmr: 'ئۆکلاند', ar: 'أوكلاند' },
  'lideta': { ckb: 'لیدێتا', kmr: 'لیدێتا', ar: 'ليديتا' },
  'addis ketema': { ckb: 'ئەدیس کێتێما', kmr: 'ئەدیس کێتێما', ar: 'أديس كيتيما' },
  'saint george': { ckb: 'سەینت جۆرج', kmr: 'سەینت جۆرج', ar: 'سانت جورج' },
  'fasil kenema': { ckb: 'فاسیل کێنێما', kmr: 'فاسیل کێنێما', ar: 'فاسيل كينيما' },
  'ethiopian coffee': { ckb: 'ئەسیوبیا کافی', kmr: 'ئەسیوبیا کافی', ar: 'البن الإثيوبي' },
  'hawassa city': { ckb: 'هاواسا سیتی', kmr: 'هاواسا سیتی', ar: 'هاواسا سيتي' },
  // ===== AMERICAS =====
  'inter miami': { ckb: 'ئینتەر مەیامی', kmr: 'ئینتەر مەیامی', ar: 'إنتر ميامي' },
  'la galaxy': { ckb: 'ئێڵ ئەی گالاکسی', kmr: 'ئێڵ ئەی گالاکسی', ar: 'لوس أنجلوس غالاكسي' },
  'flamengo': { ckb: 'فلامینگۆ', kmr: 'فلامینگۆ', ar: 'فلامنغو' },
  'palmeiras': { ckb: 'پاڵمێراس', kmr: 'پاڵمێراس', ar: 'بالميراس' },
  'santos': { ckb: 'سانتۆس', kmr: 'سانتۆس', ar: 'سانتوس' },
  'corinthians': { ckb: 'کۆرینسیانز', kmr: 'کۆرینسیانز', ar: 'كورينثيانز' },
  'sao paulo': { ckb: 'ساوپاولۆ', kmr: 'ساوپاولۆ', ar: 'ساو باولو' },
  'botafogo': { ckb: 'بۆتافۆگۆ', kmr: 'بۆتافۆگۆ', ar: 'بوتافوغو' },
  'boca juniors': { ckb: 'بۆکا جونیۆرز', kmr: 'بۆکا جونیۆرز', ar: 'بوكا جونيورز' },
  'river plate': { ckb: 'ڕیڤەر پلەیت', kmr: 'ڕیڤەر پلەیت', ar: 'ريفر بليت' },
  'club america': { ckb: 'کلەب ئەمریکا', kmr: 'کلەب ئەمریکا', ar: 'كلوب أمريكا' },
  // ===== NATIONAL TEAMS =====
  'iraq': { ckb: 'عێراق', kmr: 'عێراق', ar: 'العراق' },
  'spain': { ckb: 'ئیسپانیا', kmr: 'ئیسپانیا', ar: 'إسبانيا' },
  'france': { ckb: 'فەرەنسا', kmr: 'فەرەنسا', ar: 'فرنسا' },
  'england': { ckb: 'ئینگلتەرا', kmr: 'ئینگلتەرا', ar: 'إنجلترا' },
  'germany': { ckb: 'ئەڵمانیا', kmr: 'ئەڵمانیا', ar: 'ألمانيا' },
  'italy': { ckb: 'ئیتاڵیا', kmr: 'ئیتاڵیا', ar: 'إيطاليا' },
  'brazil': { ckb: 'بەڕازیل', kmr: 'بەڕازیل', ar: 'البرازيل' },
  'argentina': { ckb: 'ئەرجەنتین', kmr: 'ئەرجەنتین', ar: 'الأرجنتين' },
  'portugal': { ckb: 'پورتوگال', kmr: 'پورتوگال', ar: 'البرتغال' },
  'netherlands': { ckb: 'هۆڵەندا', kmr: 'هۆڵەندا', ar: 'هولندا' },
  'belgium': { ckb: 'بەلجیکا', kmr: 'بەلجیکا', ar: 'بلجيكا' },
  'croatia': { ckb: 'کڕواتیا', kmr: 'کڕواتیا', ar: 'كرواتيا' },
  'morocco': { ckb: 'مەغریب', kmr: 'مەغریب', ar: 'المغرب' },
  'egypt': { ckb: 'میسر', kmr: 'میسر', ar: 'مصر' },
  'saudi arabia': { ckb: 'سعودیە', kmr: 'سعودیە', ar: 'السعودية' },
  'qatar': { ckb: 'قەتەر', kmr: 'قەتەر', ar: 'قطر' },
  'jordan': { ckb: 'ئوردن', kmr: 'ئوردن', ar: 'الأردن' },
  'uae': { ckb: 'ئیمارات', kmr: 'ئیمارات', ar: 'الإمارات' },
  'iran': { ckb: 'ئێران', kmr: 'ئێران', ar: 'إيران' },
  'japan': { ckb: 'ژاپۆن', kmr: 'ژاپۆن', ar: 'اليابان' },
  'south korea': { ckb: 'کۆریای باشوور', kmr: 'کۆریا باشوور', ar: 'كوريا الجنوبية' },
  'australia': { ckb: 'ئوسترالیا', kmr: 'ئوسترالیا', ar: 'أستراليا' },
  'turkey': { ckb: 'تورکیا', kmr: 'تورکیا', ar: 'تركيا' },
  'algeria': { ckb: 'جەزائیر', kmr: 'جەزائیر', ar: 'الجزائر' },
  'tunisia': { ckb: 'تونس', kmr: 'تونس', ar: 'تونس' },
  'senegal': { ckb: 'سینیگال', kmr: 'سینیگال', ar: 'السنغال' },
  'nigeria': { ckb: 'نایجیریا', kmr: 'نایجیریا', ar: 'نيجيريا' },
  'colombia': { ckb: 'کۆڵۆمبیا', kmr: 'کۆڵۆمبیا', ar: 'كولومبيا' },
  'uruguay': { ckb: 'ئۆرۆگوای', kmr: 'ئۆرۆگوای', ar: 'أوروغواي' },
  'mexico': { ckb: 'مەکسیک', kmr: 'مەکسیک', ar: 'المكسيك' },
  'usa': { ckb: 'ئەمریکا', kmr: 'ئەمریکا', ar: 'أمريكا' },
  'united states': { ckb: 'ئەمریکا', kmr: 'ئەمریکا', ar: 'أمريكا' }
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

const _TEAM_LOGO_STORE_KEY = 'novak_sb_team_logos_v2';
const _LEAGUE_LOGO_STORE_KEY = 'novak_sb_league_logos_v2';
const _LOGO_MISS_STORE_KEY = 'novak_sb_logo_miss_v2';
const _MAX_STORED_TEAM_LOGOS = 1800;
const _MAX_STORED_LEAGUE_LOGOS = 500;
const _LOGO_MISS_TTL_MS = 24 * 60 * 60 * 1000;

const _runtimeTeamLogoCache = new Map();
const _runtimeLeagueLogoCache = new Map();
const _logoMissCache = new Map();
const _teamTrCache = new Map();
const _leagueTrCache = new Map();
const _inflightTeamLookups = new Set();
const _inflightLeagueLookups = new Set();
let _logoSaveTimer = null;

function _safeLogoUrl(raw) {
  const u = String(raw || '').trim();
  return /^https?:\/\//i.test(u) ? u : '';
}

function _hydrateStoredLogoCaches() {
  try {
    if (typeof localStorage === 'undefined') return;
    const rawT = localStorage.getItem(_TEAM_LOGO_STORE_KEY);
    if (rawT) {
      const obj = JSON.parse(rawT);
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          const u = _safeLogoUrl(v);
          if (k && u) _runtimeTeamLogoCache.set(k, u);
        }
      }
    }
    const rawL = localStorage.getItem(_LEAGUE_LOGO_STORE_KEY);
    if (rawL) {
      const obj = JSON.parse(rawL);
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          const u = _safeLogoUrl(v);
          if (k && u) _runtimeLeagueLogoCache.set(k, u);
        }
      }
    }
    const rawM = localStorage.getItem(_LOGO_MISS_STORE_KEY);
    if (rawM) {
      const obj = JSON.parse(rawM);
      const now = Date.now();
      if (obj && typeof obj === 'object') {
        for (const [k, ts] of Object.entries(obj)) {
          if (k && Number(ts) > 0 && (now - Number(ts)) < _LOGO_MISS_TTL_MS) {
            _logoMissCache.set(k, Number(ts));
          }
        }
      }
    }
  } catch (_) {}
}
_hydrateStoredLogoCaches();

function _flushLogoCachesSoon() {
  if (_logoSaveTimer || typeof localStorage === 'undefined') return;
  _logoSaveTimer = setTimeout(() => {
    _logoSaveTimer = null;
    try {
      const saveMap = (key, map, max) => {
        const entries = [...map.entries()];
        const sliced = entries.length > max ? entries.slice(entries.length - max) : entries;
        const out = {};
        for (const [k, v] of sliced) out[k] = v;
        localStorage.setItem(key, JSON.stringify(out));
      };
      saveMap(_TEAM_LOGO_STORE_KEY, _runtimeTeamLogoCache, _MAX_STORED_TEAM_LOGOS);
      saveMap(_LEAGUE_LOGO_STORE_KEY, _runtimeLeagueLogoCache, _MAX_STORED_LEAGUE_LOGOS);
      const now = Date.now();
      const missOut = {};
      for (const [k, ts] of _logoMissCache.entries()) {
        if ((now - ts) < _LOGO_MISS_TTL_MS) missOut[k] = ts;
      }
      localStorage.setItem(_LOGO_MISS_STORE_KEY, JSON.stringify(missOut));
    } catch (_) {}
  }, 400);
}

function normKey(s) {
  return String(s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/['’`]/g, '')
    .replace(/[^a-z0-9.\s-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function foldTeamAliasKey(raw) {
  return normKey(raw)
    .replace(/-/g, ' ')
    .replace(/\(w\)|\(women\)|\(ladies\)|\(f\)/g, ' w ')
    .replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|sports|sporting|athletic|if|ik|as|ss|ssc|us|usc|cs|cr|ec|se|ad|ws|kv|ks|hf|kfc|kv|psc|csc|rfc|fbc)\b/g, ' ')
    .replace(/\b(al|el)\s+/g, 'al ')
    .replace(/\bnafit\b/g, 'naft')
    .replace(/\bmissan\b/g, 'maysan')
    .replace(/\bkarbalaa\b/g, 'karbala')
    .replace(/\bquwwa\b/g, 'quwa')
    .replace(/\bjawiyah\b/g, 'jawiya')
    .replace(/\bzawraa\b/g, 'zawra')
    .replace(/\bshurta\b/g, 'shorta')
    .replace(/\btalabah\b/g, 'talaba')
    .replace(/\barbil\b/g, 'erbil')
    .replace(/\bdohuk\b/g, 'duhok')
    .replace(/\bkharkh\b/g, 'karkh')
    .replace(/\bhudod\b/g, 'hudood')
    .replace(/\bnajef\b/g, 'najaf')
    .replace(/\bzaxo\b/g, 'zakho')
    .replace(/\bdiwaniyah\b/g, 'diwaniya')
    .replace(/\bfaysali\b/g, 'faisaly')
    .replace(/\bwihdat\b/g, 'wehdat')
    .replace(/\bsult\b/g, 'salt')
    .replace(/\bramta\b/g, 'ramtha')
    .replace(/\braanana\b/g, 'raanana')
    .replace(/\bqadsia\b/g, 'qadisiyah')
    .replace(/\bqadisiya\b/g, 'qadisiyah')
    .replace(/\bitti?had\b/g, 'ittihad')
    .replace(/\bnassr\b/g, 'nasr')
    .replace(/\bhilal\b/g, 'hilal')
    .replace(/\bahly\b/g, 'ahli')
    .replace(/\bzamalek\b/g, 'zamalek')
    .replace(/\bmuharraq\b/g, 'muharraq')
    .replace(/\bjazira\b/g, 'jazirah')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripSquadSuffix(k) {
  return String(k || '')
    .replace(/\b(u17|u18|u19|u20|u21|u22|u23|women|ladies|womens|reserves|reserve|youth|b|ii|iii|w|f)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasWomenMarker(s) {
  return /\(\s*w\s*\)|\b(women|womens|ladies|feminino|feminin|femminile|femenino|frauen|damen|kvinner|damer)\b/i.test(String(s || ''));
}

function extractAgeMarker(s) {
  const m = String(s || '').match(/\b(u17|u18|u19|u20|u21|u22|u23)\b/i);
  return m ? m[1].toLowerCase() : '';
}

function teamLogoLookupKeys(rawName) {
  const k = normKey(rawName);
  if (!k) return [];
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = kSpace.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|sports|sporting)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const folded = foldTeamAliasKey(rawName);
  const foldedNoAl = folded.replace(/^al\s+/, '').trim();
  const parentRaw = stripSquadSuffix(folded);
  const parentNoAl = parentRaw.replace(/^al\s+/, '').trim();
  const out = [];
  for (const cand of [k, kSpace, stripped, folded, foldedNoAl, parentRaw, parentNoAl]) {
    if (cand && cand.length >= 2 && !out.includes(cand)) out.push(cand);
  }
  return out;
}

export function registerLiveTeamLogo(name, url) {
  const u = _safeLogoUrl(url);
  if (!u || !name) return;
  const k = normKey(name);
  if (!k || k.length < 2) return;
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = kSpace.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|sports|sporting)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const folded = foldTeamAliasKey(name);
  const foldedNoAl = folded.replace(/^al\s+/, '').trim();
  let changed = false;
  // Save exact/specific keys always; avoid overwriting a youth/women team over a main club key
  const isSpecificSquad = hasWomenMarker(name) || Boolean(extractAgeMarker(name));
  const keys = isSpecificSquad ? [k, kSpace, stripped, folded] : [k, kSpace, stripped, folded, foldedNoAl];
  for (const ck of keys) {
    if (!ck || ck.length < 2) continue;
    if (_runtimeTeamLogoCache.get(ck) !== u) {
      // Do not overwrite an existing non-Sofa high-res logo unless empty
      const prev = _runtimeTeamLogoCache.get(ck);
      if (!prev || (!isSpecificSquad && prev !== u)) {
        _runtimeTeamLogoCache.set(ck, u);
        changed = true;
      } else if (isSpecificSquad && ck === k) {
        _runtimeTeamLogoCache.set(ck, u);
        changed = true;
      }
    }
    _logoMissCache.delete(`t:${ck}`);
  }
  if (changed) _flushLogoCachesSoon();
}

export function registerLiveLeagueLogo(slugOrName, url, country = '') {
  const u = _safeLogoUrl(url);
  if (!u || !slugOrName) return;
  const rawK = normKey(slugOrName);
  if (!rawK || rawK.length < 2) return;
  const coK = normKey(country);
  let changed = false;
  const setK = (ck) => {
    if (!ck || ck.length < 2) return;
    if (_runtimeLeagueLogoCache.get(ck) !== u) {
      _runtimeLeagueLogoCache.set(ck, u);
      changed = true;
    }
    _logoMissCache.delete(`l:${ck}`);
  };
  if (coK) {
    setK(`${coK}::${rawK}`);
    const slugCombo = `${coK}_${rawK}`.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    setK(slugCombo);
  }
  const cleanSlug = String(slugOrName || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (cleanSlug) setK(cleanSlug);
  // Only store bare generic names like "premier league" if country-scoped or uniquely iconic
  const isGeneric = /^(premier league|super league|super lig|ligue 1|ligue 2|serie a|serie b|division 1|first division|second division|cup|national league|professional league|pro league|reserve league|youth league|u19 league|u21 league|championship|liga 1|liga 2|higher league)$/.test(rawK);
  if (!isGeneric || !coK) setK(rawK);
  if (changed) _flushLogoCachesSoon();
}

function normLang(lang) {
  return (lang === 'kmr' || lang === 'ckb' || lang === 'ar') ? lang : 'en';
}

export function sofaLogoFallbackUrl(url) {
  const s = String(url || '');
  if (s.includes('api.sofascore1.com/api/v1/')) {
    return s.replace('api.sofascore1.com/api/v1/', 'img.sofascore.com/api/v1/');
  }
  if (s.includes('img.sofascore.com/api/v1/')) {
    return s.replace('img.sofascore.com/api/v1/', 'api.sofascore1.com/api/v1/');
  }
  return '';
}

export function resolveTeamLogoUrl(team) {
  const existing = _safeLogoUrl(team?.logo);
  if (existing) return existing;
  const sfId = String(team?.sfId || '');
  if (/^\d+$/.test(sfId)) return `https://api.sofascore1.com/api/v1/team/${sfId}/image`;
  const rawName = String(team?.name || team?.shortName || '').trim();
  if (!rawName) return '';
  const k = normKey(rawName);
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = kSpace.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|sports|sporting)\b/g, ' ').replace(/\s+/g, ' ').trim();
  const folded = foldTeamAliasKey(rawName);
  const foldedNoAl = folded.replace(/^al\s+/, '').trim();
  const isWomen = hasWomenMarker(rawName);
  const age = extractAgeMarker(rawName);

  // 1. Check exact / alias keys in hardcoded verified high-res ESPN map (only for non-youth/non-women or exact match)
  if (!isWomen && !age) {
    for (const cand of [k, kSpace, stripped, folded, foldedNoAl]) {
      if (cand && KNOWN_TEAM_LOGOS[cand]) return KNOWN_TEAM_LOGOS[cand];
    }
  } else {
    if (KNOWN_TEAM_LOGOS[k]) return KNOWN_TEAM_LOGOS[k];
    if (KNOWN_TEAM_LOGOS[kSpace]) return KNOWN_TEAM_LOGOS[kSpace];
  }

  // 2. Check exact / alias keys in live runtime + persistent localStorage cache
  for (const cand of [k, kSpace, stripped, folded, foldedNoAl]) {
    if (cand && _runtimeTeamLogoCache.has(cand)) return _runtimeTeamLogoCache.get(cand);
  }

  // 3. Safe parent-club crest fallback for U19/U20/U21/U23/Women/B/II squads (same official club badge!)
  const parent = stripSquadSuffix(folded);
  const parentNoAl = parent.replace(/^al\s+/, '').trim();
  for (const cand of [parent, parentNoAl]) {
    if (!cand || cand.length < 3) continue;
    if (_runtimeTeamLogoCache.has(cand)) return _runtimeTeamLogoCache.get(cand);
    if (KNOWN_TEAM_LOGOS[cand]) return KNOWN_TEAM_LOGOS[cand];
  }
  return '';
}

export function resolveLeagueLogoUrl(matchOrLeague) {
  const existing = _safeLogoUrl(matchOrLeague?.leagueLogo || matchOrLeague?.logo);
  if (existing) return existing;
  const utId = String(matchOrLeague?.sfTournamentId || '');
  if (/^\d+$/.test(utId)) return `https://api.sofascore1.com/api/v1/unique-tournament/${utId}/image`;
  const slug = String(matchOrLeague?.leagueSlug || matchOrLeague?.slug || '').toLowerCase();
  const nameKey = normKey(matchOrLeague?.leagueName || matchOrLeague?.name || '');
  const coKey = normKey(matchOrLeague?.leagueCountry || matchOrLeague?.country || '');

  // 1. Country-scoped runtime cache FIRST (prevents Oman getting Saudi or Egypt getting England!)
  if (coKey && nameKey && _runtimeLeagueLogoCache.has(`${coKey}::${nameKey}`)) {
    return _runtimeLeagueLogoCache.get(`${coKey}::${nameKey}`);
  }
  if (slug && _runtimeLeagueLogoCache.has(slug)) return _runtimeLeagueLogoCache.get(slug);
  if (coKey && nameKey) {
    const combo = `${coKey}_${nameKey}`.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (_runtimeLeagueLogoCache.has(combo)) return _runtimeLeagueLogoCache.get(combo);
  }

  // 2. Hardcoded verified ESPN league logos (strictly country-checked for generic names!)
  if (slug && KNOWN_LEAGUE_LOGOS[slug]) return KNOWN_LEAGUE_LOGOS[slug];
  if (nameKey && KNOWN_LEAGUE_LOGOS[nameKey] && !/^(premier league|super league|serie a|ligue 1|professional league)$/.test(nameKey)) {
    return KNOWN_LEAGUE_LOGOS[nameKey];
  }
  if (nameKey.includes('champions league') && (!coKey || /europe|uefa|international/.test(coKey))) return KNOWN_LEAGUE_LOGOS['champions_league'];
  if (nameKey.includes('europa league') && (!coKey || /europe|uefa|international/.test(coKey))) return KNOWN_LEAGUE_LOGOS['europa_league'];
  if (nameKey.includes('conference league') && (!coKey || /europe|uefa|international/.test(coKey))) return KNOWN_LEAGUE_LOGOS['conference_league'];
  if (nameKey === 'premier league' && (slug.includes('england') || coKey === 'england')) return KNOWN_LEAGUE_LOGOS['england_premier_league'];
  if (nameKey.includes('la liga') || nameKey.includes('laliga')) {
    if (!coKey || coKey === 'spain') return KNOWN_LEAGUE_LOGOS['spain_la_liga'];
  }
  if (nameKey === 'serie a' && (slug.includes('italy') || coKey === 'italy')) return KNOWN_LEAGUE_LOGOS['italy_serie_a'];
  if (nameKey === 'serie a' && (slug.includes('brazil') || coKey === 'brazil')) return KNOWN_LEAGUE_LOGOS['brazil_serie_a'];
  if (nameKey === 'bundesliga' && (slug.includes('germany') || coKey === 'germany')) return KNOWN_LEAGUE_LOGOS['germany_bundesliga'];
  if (nameKey.includes('ligue 1') && (slug.includes('france') || coKey === 'france')) return KNOWN_LEAGUE_LOGOS['france_ligue_1'];
  if (nameKey.includes('professional league') && (slug.includes('saudi') || coKey === 'saudi arabia')) return KNOWN_LEAGUE_LOGOS['saudi_arabia_professional_league'];
  if (nameKey.includes('a-league') || nameKey.includes('a league')) return KNOWN_LEAGUE_LOGOS['australia_a_league'];

  // 3. Non-generic runtime league name cache
  const isGeneric = /^(premier league|super league|super lig|ligue 1|ligue 2|serie a|serie b|division 1|first division|second division|cup|national league|professional league|pro league|reserve league|youth league|u19 league|u21 league|championship|liga 1|liga 2|higher league)$/.test(nameKey);
  if (nameKey && !isGeneric && _runtimeLeagueLogoCache.has(nameKey)) return _runtimeLeagueLogoCache.get(nameKey);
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
    // Word-boundary match longest-first ONLY (prevents 'super lig' matching 'slovak super liga'!)
    const entries = Object.entries(LEAGUE_MAP).sort((a, b) => b[0].length - a[0].length);
    for (const [key, val] of entries) {
      if (key.length < 5 || !val[L]) continue;
      const keySpace = key.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
      const esc = keySpace.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`(?:^|\\s)${esc}(?:\\s|$)`);
      if (re.test(kSpace)) {
        // Keep iconic league name cleanly (append only known suffix like Women / U21 / 2)
        const leftover = kSpace.replace(re, ' ').replace(/\s+/g, ' ').trim();
        if (!leftover || /^(men|mens|all|main|regular)$/.test(leftover)) {
          out = val[L];
        } else if (/^(women|womens|w|f)$/.test(leftover)) {
          out = `${val[L]} (${{ ckb: 'ژنان', kmr: 'ژنان', ar: 'سيدات' }[L]})`;
        } else if (/^(u19|u20|u21|u23)$/.test(leftover)) {
          out = `${val[L]} ${leftover.toUpperCase()}`;
        } else {
          out = val[L];
        }
        break;
      }
    }
  }
  // Never invent garbled league names — keep the real official name if unlisted
  if (!out) out = raw;
  _leagueTrCache.set(cacheKey, out);
  return out;
}

export function translateCountryName(country, lang) {
  const raw = String(country || '').trim();
  const L = normLang(lang);
  if (!raw || L === 'en') return raw;
  const k = normKey(raw);
  return COUNTRY_MAP[k]?.[L] || raw;
}

export function translateTeamName(name, lang) {
  const raw = String(name || '').trim();
  const L = normLang(lang);
  if (!raw || L === 'en') return raw;
  const cacheKey = `${L}|${raw}`;
  if (_teamTrCache.has(cacheKey)) return _teamTrCache.get(cacheKey);

  const k = normKey(raw);
  const kSpace = k.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  const stripped = kSpace
    .replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|rc|sv|sports|sporting|iraq|iq)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const noPrefix = stripped.replace(/^(al|el)\s+/, '').trim();
  const candidates = [k, kSpace, stripped, noPrefix];

  let out = '';
  for (const cand of candidates) {
    if (cand && TEAM_MAP[cand]?.[L]) {
      out = TEAM_MAP[cand][L];
      break;
    }
  }

  // Handle age-group / women / reserve suffixes cleanly (e.g. "Karbala U21" -> "کەربەلا U21")
  if (!out) {
    const sufMatch = kSpace.match(/\b(u19|u20|u21|u23|women|w|ii|b)\b$/i);
    if (sufMatch) {
      const baseRaw = kSpace.replace(/\b(u19|u20|u21|u23|women|w|ii|b)\b$/i, '').trim();
      const baseStrip = baseRaw.replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd|sports)\b/g, '').replace(/\s+/g, ' ').trim();
      const baseNoPref = baseStrip.replace(/^(al|el)\s+/, '').trim();
      const hit = TEAM_MAP[baseRaw]?.[L] || TEAM_MAP[baseStrip]?.[L] || TEAM_MAP[baseNoPref]?.[L];
      if (hit) {
        const suf = sufMatch[1].toLowerCase();
        const sufLbl = (suf === 'women' || suf === 'w')
          ? ({ ckb: '(ژنان)', kmr: '(ژنان)', ar: '(سيدات)' }[L])
          : suf.toUpperCase();
        out = `${hit} ${sufLbl}`;
      }
    }
  }

  // STRICT RULE: NEVER invent ugly phonetic spellings like "کاربالاا"!
  // If a club isn't in our verified authentic dictionary, keep its real official name.
  if (!out) out = raw;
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
  if (m.includes('CORNER')) return { en: 'Corners', ckb: 'کۆڕنەر', kmr: 'کۆرنەر', ar: 'ركنية' }[lang] || 'Corners';
  if (m.includes('CARD') || m.includes('BOOKING')) return { en: 'Cards', ckb: 'کارت', kmr: 'کارت', ar: 'بطاقة' }[lang] || 'Cards';
  if (m.includes('SHOT')) return { en: 'Shots', ckb: 'شوت', kmr: 'شوت', ar: 'تسديدة' }[lang] || 'Shots';
  if (m.includes('POINT')) return { en: 'Points', ckb: 'خاڵ', kmr: 'خاڵ', ar: 'نقطة' }[lang] || 'Points';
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
  if (m === 'BTTS' || m === 'BOTH_TEAMS_TO_SCORE') return p.includes('YES') ? yesTxt : noTxt;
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
    if (L === 'ckb') return `سەرووی ${val}${unit ? ` ${unit}` : ''}`;
    if (L === 'kmr') return `پتر ژ ${val}${unit ? ` ${unit}` : ''}`;
    if (L === 'ar') return `أكثر ${val}${unit ? ` ${unit}` : ''}`;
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
    if (L === 'ckb') return `ژێر ${val}${unit ? ` ${unit}` : ''}`;
    if (L === 'kmr') return `کێمتر ژ ${val}${unit ? ` ${unit}` : ''}`;
    if (L === 'ar') return `أقل ${val}${unit ? ` ${unit}` : ''}`;
    return `Under ${val}${unit ? ` ${unit}` : ''}`;
  }
  if (m === 'ODD_EVEN' || p === 'ODD' || p === 'EVEN') {
    if (p === 'ODD') return { en: 'Odd', ckb: 'تاک', kmr: 'تاک', ar: 'فردي' }[L];
    if (p === 'EVEN') return { en: 'Even', ckb: 'جووت', kmr: 'جوت', ar: 'زوجي' }[L];
  }
  if (m === 'COMBOS') {
    if (p === 'HOME_AND_BTTS') return `${home} + ${yesTxt}`;
    if (p === 'BTTS_AND_O25') return L === 'ckb' ? 'هەردوو گول + 2.5 زیاتر' : (L === 'kmr' ? 'هەردوو گول + 2.5 پتر' : (L === 'ar' ? 'كلاهما يسجل + أكثر 2.5' : 'BTTS Yes & Over 2.5'));
    if (p === 'HOME_AND_O15') return L === 'ckb' ? `${home} + 1.5 زیاتر` : (L === 'kmr' ? `${home} + 1.5 پتر` : (L === 'ar' ? `${home} + أكثر 1.5` : `${home} & Over 1.5`));
    if (p === 'O25_AND_COR85') return L === 'ckb' ? '2.5 گول + 8.5 کۆڕنەر' : (L === 'kmr' ? '2.5 گول + 8.5 کۆرنەر' : (L === 'ar' ? 'أكثر 2.5 هدف + 8.5 ركنية' : 'Over 2.5 & Over 8.5 Corners'));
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
  '1X2': { en: '1x2', ckb: '1x2 ئەنجامی یاری', kmr: '1x2 ئەنجامێ یاریێ', ar: '1x2 نتيجة المباراة' },
  MATCH_WINNER: { en: 'Match Winner', ckb: 'براوەی یاری', kmr: 'براوەیێ یاریێ', ar: 'الفائز بالمباراة' },
  TOTAL_GOALS_1ST_HALF: { en: 'Total - 1st Half', ckb: 'کۆی گۆڵەکان — گێمی ١', kmr: 'کۆمێ گۆڵان — گێما ١', ar: 'إجمالي الأهداف — الشوط 1' },
  '1H_GOALS_OU': { en: 'Total - 1st Half', ckb: 'کۆی گۆڵەکان — گێمی ١', kmr: 'کۆمێ گۆڵان — گێما ١', ar: 'إجمالي الأهداف — الشوط 1' },
  TOTAL_GOALS_2ND_HALF: { en: 'Total - 2nd Half', ckb: 'کۆی گۆڵەکان — گێمی ٢', kmr: 'کۆمێ گۆڵان — گێما ٢', ar: 'إجمالي الأهداف — الشوط 2' },
  '2H_GOALS_OU': { en: 'Total - 2nd Half', ckb: 'کۆی گۆڵەکان — گێمی ٢', kmr: 'کۆمێ گۆڵان — گێما ٢', ar: 'إجمالي الأهداف — الشوط 2' },
  '1H_1X2': { en: '1st Half Result', ckb: 'ئەنجامی گێمی ١', kmr: 'ئەنجامێ گێما ١', ar: 'نتيجة الشوط 1' },
  '2H_1X2': { en: '2nd Half Result', ckb: 'ئەنجامی گێمی ٢', kmr: 'ئەنجامێ گێما ٢', ar: 'نتيجة الشوط 2' },
  '1H_BTTS': { en: 'Both Teams To Score - 1st Half', ckb: 'هەردوو تیپ گۆڵ بکەن — گێمی ١', kmr: 'هەردوو تیپ گۆڵ بکەن — گێما ١', ar: 'كلا الفريقين يسجل — الشوط 1' },
  '2H_BTTS': { en: 'Both Teams To Score - 2nd Half', ckb: 'هەردوو تیپ گۆڵ بکەن — گێمی ٢', kmr: 'هەردوو تیپ گۆڵ بکەن — گێما ٢', ar: 'كلا الفريقين يسجل — الشوط 2' },
  '1H_CORNERS_OU': { en: 'Total Corners - 1st Half', ckb: 'کۆی کۆڕنەرەکان — گێمی ١', kmr: 'کۆمێ کۆرنەران — گێما ١', ar: 'إجمالي الركنيات — الشوط 1' },
  '2H_CORNERS_OU': { en: 'Total Corners - 2nd Half', ckb: 'کۆی کۆڕنەرەکان — گێمی ٢', kmr: 'کۆمێ کۆرنەران — گێما ٢', ar: 'إجمالي الركنيات — الشوط 2' },
  '1H_CARDS_OU': { en: 'Total Cards - 1st Half', ckb: 'کۆی کارتەکان — گێمی ١', kmr: 'کۆمێ کارتان — گێما ١', ar: 'إجمالي البطاقات — الشوط 1' },
  '2H_CARDS_OU': { en: 'Total Cards - 2nd Half', ckb: 'کۆی کارتەکان — گێمی ٢', kmr: 'کۆمێ کارتان — گێما ٢', ar: 'إجمالي البطاقات — الشوط 2' },
  TOTAL_GOALS: { en: 'Total', ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' },
  GOALS_OU: { en: 'Total', ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' },
  HOME_TOTAL: { en: 'Home Team Total', ckb: 'کۆی گۆڵەکانی میواندار', kmr: 'کۆمێ گۆڵێن میڤاندار', ar: 'إجمالي أهداف صاحب الأرض' },
  AWAY_TOTAL: { en: 'Away Team Total', ckb: 'کۆی گۆڵەکانی میوان', kmr: 'کۆمێ گۆڵێن میڤان', ar: 'إجمالي أهداف الفريق الضيف' },
  TOTAL_CORNERS: { en: 'Total corners', ckb: 'کۆی کۆڕنەرەکان', kmr: 'کۆمێ کۆرنەران', ar: 'إجمالي الركنيات' },
  CORNERS_OU: { en: 'Total corners', ckb: 'کۆی کۆڕنەرەکان', kmr: 'کۆمێ کۆرنەران', ar: 'إجمالي الركنيات' },
  CORNERS_1X2: { en: 'Most corners (1x2)', ckb: 'زۆرترین کۆڕنەر (1x2)', kmr: 'پترین کۆرنەر (1x2)', ar: 'الأكثر ركنيات (1x2)' },
  CORNERS_HANDICAP: { en: 'Corners Handicap', ckb: 'هاندیکاپی کۆڕنەر', kmr: 'هاندیکاپا کۆرنەران', ar: 'هانديكاب الركنيات' },
  HOME_CORNERS_OU: { en: 'Home Team Corners', ckb: 'کۆڕنەرەکانی میواندار', kmr: 'کۆرنەرێن میڤاندار', ar: 'ركنيات صاحب الأرض' },
  AWAY_CORNERS_OU: { en: 'Away Team Corners', ckb: 'کۆڕنەرەکانی میوان', kmr: 'کۆرنەرێن میڤان', ar: 'ركنيات الفريق الضيف' },
  TOTAL_CARDS: { en: 'Total cards', ckb: 'کۆی کارتەکان', kmr: 'کۆمێ کارتان', ar: 'إجمالي البطاقات' },
  CARDS_OU: { en: 'Total cards', ckb: 'کۆی کارتەکان', kmr: 'کۆمێ کارتان', ar: 'إجمالي البطاقات' },
  HOME_CARDS_OU: { en: 'Home Team Cards', ckb: 'کارتەکانی میواندار', kmr: 'کارتێن میڤاندار', ar: 'بطاقات صاحب الأرض' },
  AWAY_CARDS_OU: { en: 'Away Team Cards', ckb: 'کارتەکانی میوان', kmr: 'کارتێن میڤان', ar: 'بطاقات الفريق الضيف' },
  CARDS_1X2: { en: 'Most cards (1x2)', ckb: 'زۆرترین کارت (1x2)', kmr: 'پترین کارت (1x2)', ar: 'الأكثر بطاقات (1x2)' },
  TOTAL_SHOTS_ON_TARGET: { en: 'Shots on target', ckb: 'شوت بۆ سەر گۆڵ', kmr: 'شوت بۆ سەر گۆڵێ', ar: 'التسديدات على المرمى' },
  SOT_OU: { en: 'Shots on target', ckb: 'شوت بۆ سەر گۆڵ', kmr: 'شوت بۆ سەر گۆڵێ', ar: 'التسديدات على المرمى' },
  BOTH_TEAMS_TO_SCORE: { en: 'Both Teams To Score', ckb: 'هەردوو تیپ گۆڵ بکەن', kmr: 'هەردوو تیپ گۆڵ بکەن', ar: 'كلا الفريقين يسجل' },
  BTTS: { en: 'Both Teams To Score', ckb: 'هەردوو تیپ گۆڵ بکەن', kmr: 'هەردوو تیپ گۆڵ بکەن', ar: 'كلا الفريقين يسجل' },
  DOUBLE_CHANCE: { en: 'Double chance', ckb: 'شانسی دووانە', kmr: 'شانسێ دووانە', ar: 'الفرصة المزدوجة' },
  DRAW_NO_BET: { en: 'Draw no bet', ckb: 'بێ یەکسانبوون', kmr: 'بێ وەکهەڤی', ar: 'التعادل لا رهان' },
  CORRECT_SCORE: { en: 'Correct Score', ckb: 'ئەنجامی دروست', kmr: 'ئەنجامێ دروست', ar: 'النتيجة الصحيحة' },
  HALF_TIME_FULL_TIME: { en: 'Half Time / Full Time', ckb: 'گێمی ١ / کۆتایی', kmr: 'گێما ١ / دوماهی', ar: 'الشوط الأول / النهاية' },
  ODD_EVEN: { en: 'Odd / Even Goals', ckb: 'گۆڵی تاک / جووت', kmr: 'گۆڵێن تاک / جوت', ar: 'أهداف فردي / زوجي' },
  FIRST_GOAL: { en: 'First goal', ckb: 'گۆڵی یەکەم', kmr: 'گۆڵا ئێکێ', ar: 'الهدف الأول' },
  LAST_GOAL: { en: 'Last goal', ckb: 'گۆڵی کۆتایی', kmr: 'گۆڵا دوماهیێ', ar: 'الهدف الأخير' },
  NEXT_GOAL: { en: 'Next goal', ckb: 'گۆڵی داهاتوو', kmr: 'گۆڵا داهاتی', ar: 'الهدف القادم' },
  ASIAN_HANDICAP: { en: 'Handicap', ckb: 'هاندیکاپ', kmr: 'هاندیکاپ', ar: 'هانديكاب آسيوي' },
  HANDICAP_3WAY: { en: '3-Way Handicap', ckb: 'هاندیکاپی سێ لایەنە', kmr: 'هاندیکاپا سێ لایەنە', ar: 'هانديكاب ثلاثي' },
  HANDICAP: { en: 'Handicap', ckb: 'هاندیکاپ', kmr: 'هاندیکاپ', ar: 'هانديكاب' },
  CLEAN_SHEET: { en: 'Clean Sheet', ckb: 'گۆڵی خاوێن', kmr: 'گۆڵا پاقژ', ar: 'شباك نظيفة' },
  WIN_TO_NIL: { en: 'To Win to Nil', ckb: 'بردنەوە بێ گۆڵی لێ تۆماربکرێت', kmr: 'بردن بێ گۆڵ لێ بهێتە تۆمارکرن', ar: 'الفوز بشباك نظيفة' },
  ASIAN_TOTAL: { en: 'Asian Total Goals', ckb: 'کۆی گۆڵی ئاسیایی', kmr: 'کۆمێ گۆڵێن ئاسیایی', ar: 'إجمالي الأهداف الآسيوي' },
  TOTAL_FOULS: { en: 'Total Fouls', ckb: 'کۆی فۆڵەکان', kmr: 'کۆمێ فۆڵان', ar: 'إجمالي الأخطاء' }
};

function _extractMarketScopeSuffix(text, L) {
  const s = String(text || '');
  const low = s.toLowerCase();
  const parts = [];
  if (/(1st\s*half|first\s*half|\b1h\b)/i.test(low)) {
    parts.push({ ckb: 'گێمی ١', kmr: 'گێما ١', ar: 'الشوط 1', en: '1st Half' }[L]);
  } else if (/(2nd\s*half|second\s*half|\b2h\b)/i.test(low)) {
    parts.push({ ckb: 'گێمی ٢', kmr: 'گێما ٢', ar: 'الشوط 2', en: '2nd Half' }[L]);
  }
  const intv = s.match(/(\d{1,2}:\d{2}\s*-\s*\d{1,2}:\d{2})/);
  if (intv) parts.push(intv[1].replace(/\s+/g, ''));
  const byTeam = s.match(/\bby\s+([A-Za-z0-9 .'-]{2,28})$/i);
  if (byTeam && byTeam[1]) {
    const cleanT = byTeam[1].replace(/\s*-\s*\d.*/, '').trim();
    if (cleanT) parts.push(L === 'en' ? cleanT : translateTeamName(cleanT, L));
  }
  return parts.filter(Boolean).join(' • ');
}

export function translateFallbackMarketTitle(marketKey, lang) {
  const L = normLang(lang);
  const k = String(marketKey || '').toUpperCase().replace(/^KB_/, '');
  if (MARKET_TITLE_DICT[k]?.[L]) return MARKET_TITLE_DICT[k][L];
  if (L === 'en') return '';
  if (k.includes('FIRST_GOAL') && k.includes('DRAW')) {
    return { ckb: 'گۆڵی یەکەم (بێ گۆڵ یەکسانە)', kmr: 'گۆڵا ئێکێ (بێ گۆڵ وەکهەڤە)', ar: 'الهدف الأول (لا أهداف تعادل)' }[L];
  }
  const is1H = k.includes('1ST_HALF') || k.includes('FIRST_HALF') || k.startsWith('1H_') || k.includes('_1H');
  const is2H = k.includes('2ND_HALF') || k.includes('SECOND_HALF') || k.startsWith('2H_') || k.includes('_2H');
  const halfTag = is1H ? ({ ckb: 'گێمی ١', kmr: 'گێما ١', ar: 'الشوط 1' }[L]) : (is2H ? ({ ckb: 'گێمی ٢', kmr: 'گێما ٢', ar: 'الشوط 2' }[L]) : '');
  const withHalf = (base) => halfTag ? `${base} — ${halfTag}` : base;

  if (k.includes('FIRST_GOAL')) return withHalf(MARKET_TITLE_DICT.FIRST_GOAL[L]);
  if (k.includes('LAST_GOAL')) return withHalf(MARKET_TITLE_DICT.LAST_GOAL[L]);
  if (k.includes('NEXT_GOAL')) return withHalf(MARKET_TITLE_DICT.NEXT_GOAL[L]);
  if (k.includes('ASIAN_HANDICAP')) return withHalf(MARKET_TITLE_DICT.ASIAN_HANDICAP[L]);
  if (k.includes('HANDICAP_3WAY')) return withHalf(MARKET_TITLE_DICT.HANDICAP_3WAY[L]);
  if (k.includes('CORNER') && k.includes('HANDICAP')) return withHalf(MARKET_TITLE_DICT.CORNERS_HANDICAP[L]);
  if (k.includes('HANDICAP')) return withHalf(MARKET_TITLE_DICT.HANDICAP[L]);
  if (k.includes('DRAW_NO_BET')) return withHalf(MARKET_TITLE_DICT.DRAW_NO_BET[L]);
  if (k.includes('DOUBLE_CHANCE')) return withHalf(MARKET_TITLE_DICT.DOUBLE_CHANCE[L]);
  if (k.includes('BOTH_TEAMS') || k.includes('BTTS')) return withHalf(MARKET_TITLE_DICT.BOTH_TEAMS_TO_SCORE[L]);
  if (k.includes('CORRECT_SCORE')) return withHalf(MARKET_TITLE_DICT.CORRECT_SCORE[L]);
  if (k.includes('HALF_TIME_FULL_TIME') || k.includes('HT_FT')) return MARKET_TITLE_DICT.HALF_TIME_FULL_TIME[L];
  if (k.includes('CLEAN_SHEET')) return MARKET_TITLE_DICT.CLEAN_SHEET[L];
  if (k.includes('CORNER')) return withHalf(MARKET_TITLE_DICT.TOTAL_CORNERS[L]);
  if (k.includes('CARD') || k.includes('BOOKING')) return withHalf(MARKET_TITLE_DICT.TOTAL_CARDS[L]);
  if (k.includes('FOUL')) return withHalf(MARKET_TITLE_DICT.TOTAL_FOULS[L]);
  if (k.includes('SHOT')) return withHalf(MARKET_TITLE_DICT.TOTAL_SHOTS_ON_TARGET[L]);
  if (k.includes('ODD_EVEN')) return withHalf(MARKET_TITLE_DICT.ODD_EVEN[L]);
  if (k.includes('ASIAN_TOTAL')) return withHalf(MARKET_TITLE_DICT.ASIAN_TOTAL[L]);
  if (k.includes('TOTAL_GOALS') && is1H) return MARKET_TITLE_DICT.TOTAL_GOALS_1ST_HALF[L];
  if (k.includes('TOTAL_GOALS') && is2H) return MARKET_TITLE_DICT.TOTAL_GOALS_2ND_HALF[L];
  if (k.includes('TOTAL_GOALS')) return withHalf(MARKET_TITLE_DICT.TOTAL_GOALS[L]);
  if (k.includes('WIN_TO_NIL')) return MARKET_TITLE_DICT.WIN_TO_NIL[L];
  return '';
}

export function translateMarketTitle(rawTitle, marketKey, lang) {
  const L = normLang(lang);
  const rawStr = String(rawTitle || '').trim();
  const kUpper = String(marketKey || '').toUpperCase().replace(/^KB_/, '');
  if (L === 'en') return MARKET_TITLE_DICT[kUpper]?.en || rawStr || kUpper;
  if (kUpper === 'HOME_TOTAL' || kUpper === 'AWAY_TOTAL') {
    const cleanTeam = rawStr.replace(/\s*(total\s*goals?|goals?)\s*$/i, '').trim();
    const base = { ckb: 'کۆی گۆڵەکان', kmr: 'کۆمێ گۆڵان', ar: 'إجمالي الأهداف' }[L];
    if (cleanTeam && !/^(home|away)\s*team/i.test(cleanTeam)) {
      return `${translateTeamName(cleanTeam, L)} — ${base}`;
    }
    return MARKET_TITLE_DICT[kUpper][L];
  }
  if (MARKET_TITLE_DICT[kUpper]?.[L]) return MARKET_TITLE_DICT[kUpper][L];

  const t = rawStr.toLowerCase();
  const scopeSuffix = _extractMarketScopeSuffix(rawStr, L);
  const withScope = (base) => {
    if (!scopeSuffix) return base;
    return base.includes(scopeSuffix) ? base : `${base} — ${scopeSuffix}`;
  };

  if (t) {
    if (t.includes('first goal') && t.includes('draw')) {
      return withScope({ ckb: 'گۆڵی یەکەم (بێ گۆڵ یەکسانە)', kmr: 'گۆڵا ئێکێ (بێ گۆڵ وەکهەڤە)', ar: 'الهدف الأول (لا أهداف تعادل)' }[L]);
    }
    if (t.includes('first goal')) return withScope(MARKET_TITLE_DICT.FIRST_GOAL[L]);
    if (t.includes('last goal')) return withScope(MARKET_TITLE_DICT.LAST_GOAL[L]);
    if (t.includes('next goal')) {
      const gNum = rawStr.match(/(\d+(?:st|nd|rd|th))/i)?.[1];
      const base = MARKET_TITLE_DICT.NEXT_GOAL[L];
      return withScope(gNum ? `${base} (${gNum})` : base);
    }
    if (t.includes('draw no bet')) return withScope(MARKET_TITLE_DICT.DRAW_NO_BET[L]);
    if (t.includes('double chance')) return withScope(MARKET_TITLE_DICT.DOUBLE_CHANCE[L]);
    if (t.includes('both teams')) return withScope(MARKET_TITLE_DICT.BOTH_TEAMS_TO_SCORE[L]);
    if (t.includes('asian handicap')) return withScope(MARKET_TITLE_DICT.ASIAN_HANDICAP[L]);
    if (t.includes('3-way handicap') || t.includes('three-way handicap')) return withScope(MARKET_TITLE_DICT.HANDICAP_3WAY[L]);
    if (t.includes('corner') && t.includes('handicap')) return withScope(MARKET_TITLE_DICT.CORNERS_HANDICAP[L]);
    if (t.includes('handicap')) return withScope(MARKET_TITLE_DICT.HANDICAP[L]);
    if (t.includes('correct score')) return withScope(MARKET_TITLE_DICT.CORRECT_SCORE[L]);
    if (t.includes('half time') && t.includes('full time')) return MARKET_TITLE_DICT.HALF_TIME_FULL_TIME[L];
    if (t.includes('odd') && t.includes('even')) return withScope(MARKET_TITLE_DICT.ODD_EVEN[L]);
    if (t.includes('clean sheet')) return withScope(MARKET_TITLE_DICT.CLEAN_SHEET[L]);
    if (t.includes('win to nil')) return withScope(MARKET_TITLE_DICT.WIN_TO_NIL[L]);
    if (t.includes('foul')) return withScope(MARKET_TITLE_DICT.TOTAL_FOULS[L]);
    if (t.includes('corner')) return withScope(MARKET_TITLE_DICT.TOTAL_CORNERS[L]);
    if (t.includes('card') || t.includes('booking')) return withScope(MARKET_TITLE_DICT.TOTAL_CARDS[L]);
    if (t.includes('shot')) return withScope(MARKET_TITLE_DICT.TOTAL_SHOTS_ON_TARGET[L]);
    if (t.includes('asian total')) return withScope(MARKET_TITLE_DICT.ASIAN_TOTAL[L]);
    if (t.includes('total') && (t.includes('1st half') || t.includes('first half'))) return withScope(MARKET_TITLE_DICT.TOTAL_GOALS_1ST_HALF[L]);
    if (t.includes('total') && (t.includes('2nd half') || t.includes('second half'))) return withScope(MARKET_TITLE_DICT.TOTAL_GOALS_2ND_HALF[L]);
    if (t.includes('total')) return withScope(MARKET_TITLE_DICT.TOTAL_GOALS[L]);
  }
  const byKey = translateFallbackMarketTitle(marketKey, L);
  if (byKey) return withScope(byKey);
  return rawStr;
}

const SOFA_LOGO_API_BASE = 'https://api.sofascore1.com/api/v1';
const _warmedSports = new Set();
let _warmCallbacks = [];

function _isoDateOffset(offsetDays = 0) {
  const d = new Date(Date.now() + offsetDays * 86400000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function _sofaSlugForLogo(sp) {
  const s = String(sp || 'football').toLowerCase();
  if (s === 'hockey') return 'ice-hockey';
  if (s === 'table_tennis') return 'table-tennis';
  if (s === 'american_football') return 'american-football';
  if (s === 'basketball' || s === 'tennis' || s === 'volleyball' || s === 'cricket') return s;
  return 'football';
}

async function _fetchLogoJson(url, timeoutMs = 4500) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, mode: 'cors', headers: { Accept: 'application/json' } });
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    return null;
  } finally {
    clearTimeout(t);
  }
}

function _ingestSofaEventsForLogos(events) {
  if (!Array.isArray(events)) return 0;
  let added = 0;
  for (const ev of events) {
    if (!ev) continue;
    const h = ev.homeTeam;
    const a = ev.awayTeam;
    if (h?.id) {
      const u = `${SOFA_LOGO_API_BASE}/team/${h.id}/image`;
      if (h.name) { registerLiveTeamLogo(h.name, u); added++; }
      if (h.shortName) registerLiveTeamLogo(h.shortName, u);
    }
    if (a?.id) {
      const u = `${SOFA_LOGO_API_BASE}/team/${a.id}/image`;
      if (a.name) { registerLiveTeamLogo(a.name, u); added++; }
      if (a.shortName) registerLiveTeamLogo(a.shortName, u);
    }
    const ut = ev.tournament?.uniqueTournament;
    const cat = String(ev.tournament?.category?.name || '').trim();
    if (ut?.id) {
      const lu = `${SOFA_LOGO_API_BASE}/unique-tournament/${ut.id}/image`;
      if (ut.name) registerLiveLeagueLogo(ut.name, lu, cat);
      if (ev.tournament?.name) registerLiveLeagueLogo(ev.tournament.name, lu, cat);
      if (ut.slug) registerLiveLeagueLogo(ut.slug, lu, cat);
      added++;
    }
  }
  return added;
}

export async function warmLiveSportsLogos(sport = 'football', onUpdated = null) {
  if (typeof onUpdated === 'function' && !_warmCallbacks.includes(onUpdated)) {
    _warmCallbacks.push(onUpdated);
  }
  const spKey = _sofaSlugForLogo(sport);
  if (_warmedSports.has(spKey)) return;
  _warmedSports.add(spKey);

  const today = _isoDateOffset(0);
  const tomorrow = _isoDateOffset(1);
  const jobs = [
    _fetchLogoJson(`${SOFA_LOGO_API_BASE}/sport/${spKey}/events/live`, 4500),
    _fetchLogoJson(`${SOFA_LOGO_API_BASE}/sport/${spKey}/scheduled-events/${today}`, 5500)
  ];
  if (spKey === 'football') {
    jobs.push(_fetchLogoJson(`${SOFA_LOGO_API_BASE}/sport/football/scheduled-events/${tomorrow}`, 5500));
    jobs.push(_fetchLogoJson('https://site.api.espn.com/apis/site/v2/sports/soccer/all/scoreboard', 4000));
  }

  const results = await Promise.allSettled(jobs);
  let totalAdded = 0;
  for (let i = 0; i < results.length; i++) {
    const r = results[i];
    if (r.status !== 'fulfilled' || !r.value) continue;
    const data = r.value;
    if (spKey === 'football' && i === 3) {
      const events = Array.isArray(data?.events) ? data.events : [];
      for (const ev of events) {
        const comps = ev?.competitions?.[0]?.competitors || [];
        for (const c of comps) {
          if (c?.team?.displayName && c?.team?.logo) { registerLiveTeamLogo(c.team.displayName, c.team.logo); totalAdded++; }
          if (c?.team?.shortDisplayName && c?.team?.logo) registerLiveTeamLogo(c.team.shortDisplayName, c.team.logo);
        }
      }
      const lgs = Array.isArray(data?.leagues) ? data.leagues : [];
      for (const lg of lgs) {
        if (lg?.name && lg?.logos?.[0]?.href) registerLiveLeagueLogo(lg.name, lg.logos[0].href);
      }
    } else if (Array.isArray(data?.events)) {
      totalAdded += _ingestSofaEventsForLogos(data.events);
    }
  }
  if (totalAdded > 0) {
    const cbs = _warmCallbacks.slice();
    for (const cb of cbs) {
      try { cb({ bulk: true, added: totalAdded }); } catch (_) {}
    }
  }
}

function _tokenOverlapScore(qFolded, candFolded) {
  if (!qFolded || !candFolded) return 0;
  if (qFolded === candFolded) return 1;
  if (qFolded.replace(/^al\s+/, '') === candFolded.replace(/^al\s+/, '')) return 0.96;
  const qToks = qFolded.split(' ').filter((w) => w.length >= 2 && w !== 'al');
  const cToks = candFolded.split(' ').filter((w) => w.length >= 2 && w !== 'al');
  if (!qToks.length || !cToks.length) return 0;
  let hits = 0;
  for (const qt of qToks) {
    if (cToks.some((ct) => ct === qt || (qt.length >= 4 && ct.length >= 4 && (ct.startsWith(qt) || qt.startsWith(ct))))) {
      hits++;
    }
  }
  return hits / Math.max(qToks.length, Math.min(cToks.length, qToks.length));
}

function _pickBestSofaTeamHit(results, rawName) {
  const qFull = foldTeamAliasKey(rawName);
  const qParent = stripSquadSuffix(qFull);
  const qWomen = hasWomenMarker(rawName);
  const qAge = extractAgeMarker(rawName);
  let best = null;
  let bestScore = 0;
  for (const r of (results || [])) {
    if (r?.type !== 'team' || !r?.entity?.id) continue;
    const entName = String(r.entity.name || '');
    const entShort = String(r.entity.shortName || '');
    const cFull = foldTeamAliasKey(entName);
    const cShort = foldTeamAliasKey(entShort);
    const cParent = stripSquadSuffix(cFull);
    const cWomen = hasWomenMarker(entName);
    const cAge = extractAgeMarker(entName);
    let score = Math.max(
      _tokenOverlapScore(qFull, cFull),
      _tokenOverlapScore(qFull, cShort),
      _tokenOverlapScore(qParent, cParent) * 0.92
    );
    if (score < 0.72) continue;
    if (qWomen && cWomen) score += 0.14;
    else if (!qWomen && cWomen) score -= 0.25;
    if (qAge && cAge === qAge) score += 0.12;
    else if (!qAge && cAge) score -= 0.2;
    if (r.entity.userCount) score += Math.min(0.05, Number(r.entity.userCount) / 1000000);
    if (score > bestScore) {
      bestScore = score;
      best = r.entity;
    }
  }
  return bestScore >= 0.72 ? best : null;
}

function _pickBestSofaLeagueHit(results, rawLeagueName, rawCountry) {
  const qName = normKey(rawLeagueName).replace(/-/g, ' ').replace(/\b(w|women|womens)\b/g, '').replace(/\s+/g, ' ').trim();
  const qCo = normKey(rawCountry);
  let best = null;
  let bestScore = 0;
  for (const r of (results || [])) {
    const t = r?.type;
    if (t !== 'uniqueTournament' && t !== 'tournament') continue;
    const ent = r?.entity;
    const utId = t === 'uniqueTournament' ? ent?.id : (ent?.uniqueTournament?.id || null);
    if (!utId) continue;
    const cName = normKey(ent?.name || '').replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
    const cCo = normKey(ent?.category?.name || '');
    if (qCo && cCo && !cCo.includes(qCo) && !qCo.includes(cCo) && !/world|europe|international|asia|africa|america/.test(qCo)) {
      continue;
    }
    let score = _tokenOverlapScore(qName, cName);
    if (qCo && cCo && (cCo === qCo || cCo.includes(qCo))) score += 0.15;
    if (t === 'uniqueTournament') score += 0.08;
    if (score > bestScore) {
      bestScore = score;
      best = { id: utId, name: ent.name };
    }
  }
  return bestScore >= 0.68 ? best : null;
}

async function _searchSofaTeamLogo(rawName) {
  const clean = String(rawName || '').trim();
  const missKey = `t:${foldTeamAliasKey(clean)}`;
  if (!clean || _inflightTeamLookups.has(missKey)) return '';
  if (_logoMissCache.has(missKey) && (Date.now() - _logoMissCache.get(missKey)) < _LOGO_MISS_TTL_MS) return '';
  _inflightTeamLookups.add(missKey);
  try {
    const q1 = clean.replace(/\([^)]*\)/g, ' ').replace(/\b(fc|sc|cf|ac|afc|club|fk|sk|bk|jk|nk|cd|ca|ud|sd)\b/gi, ' ').replace(/\s+/g, ' ').trim();
    let j = await _fetchLogoJson(`${SOFA_LOGO_API_BASE}/search/all?q=${encodeURIComponent(q1 || clean)}`, 4000);
    let hit = _pickBestSofaTeamHit(j?.results, clean);
    // Fallback: search parent club name if youth/women suffix returned no hit
    if (!hit && (extractAgeMarker(clean) || hasWomenMarker(clean))) {
      const q2 = stripSquadSuffix(foldTeamAliasKey(clean));
      if (q2 && q2.length >= 3 && q2 !== q1.toLowerCase()) {
        j = await _fetchLogoJson(`${SOFA_LOGO_API_BASE}/search/all?q=${encodeURIComponent(q2)}`, 3800);
        hit = _pickBestSofaTeamHit(j?.results, q2);
      }
    }
    if (hit?.id) {
      const url = `${SOFA_LOGO_API_BASE}/team/${hit.id}/image`;
      registerLiveTeamLogo(clean, url);
      if (hit.name) registerLiveTeamLogo(hit.name, url);
      return url;
    }
    _logoMissCache.set(missKey, Date.now());
    _flushLogoCachesSoon();
    return '';
  } finally {
    _inflightTeamLookups.delete(missKey);
  }
}

async function _searchSofaLeagueLogo(matchOrLeague) {
  const rawName = String(matchOrLeague?.leagueName || matchOrLeague?.name || '').trim();
  const rawCountry = String(matchOrLeague?.leagueCountry || matchOrLeague?.country || '').trim();
  const slug = String(matchOrLeague?.leagueSlug || matchOrLeague?.slug || '').toLowerCase();
  const missKey = `l:${normKey(rawCountry)}::${normKey(rawName)}`;
  if (!rawName || _inflightLeagueLookups.has(missKey)) return '';
  if (_logoMissCache.has(missKey) && (Date.now() - _logoMissCache.get(missKey)) < _LOGO_MISS_TTL_MS) return '';
  _inflightLeagueLookups.add(missKey);
  try {
    const qStr = `${rawCountry && !/international|world|europe/i.test(rawCountry) ? `${rawCountry} ` : ''}${rawName}`.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    const j = await _fetchLogoJson(`${SOFA_LOGO_API_BASE}/search/all?q=${encodeURIComponent(qStr)}`, 4000);
    const hit = _pickBestSofaLeagueHit(j?.results, rawName, rawCountry);
    if (hit?.id) {
      const url = `${SOFA_LOGO_API_BASE}/unique-tournament/${hit.id}/image`;
      registerLiveLeagueLogo(rawName, url, rawCountry);
      if (slug) registerLiveLeagueLogo(slug, url, rawCountry);
      return url;
    }
    _logoMissCache.set(missKey, Date.now());
    _flushLogoCachesSoon();
    return '';
  } finally {
    _inflightLeagueLookups.delete(missKey);
  }
}

export async function hydrateMissingLogos(matches, { onResolved = null, maxTeams = 48, maxLeagues = 24, concurrency = 8 } = {}) {
  if (!Array.isArray(matches) || !matches.length) return;
  // Prioritize live matches first
  const ordered = [...matches].sort((a, b) => (a?.state === 'in' ? 0 : 1) - (b?.state === 'in' ? 0 : 1));
  const missingTeams = new Map();
  const missingLeagues = new Map();

  for (const m of ordered) {
    if (!m) continue;
    for (const side of [m.home, m.away]) {
      const nm = String(side?.name || side?.shortName || '').trim();
      if (!nm || missingTeams.has(nm) || missingTeams.size >= maxTeams) continue;
      if (!resolveTeamLogoUrl(side)) {
        const mk = `t:${foldTeamAliasKey(nm)}`;
        if (!_inflightTeamLookups.has(mk) && !(_logoMissCache.has(mk) && (Date.now() - _logoMissCache.get(mk)) < _LOGO_MISS_TTL_MS)) {
          missingTeams.set(nm, side);
        }
      }
    }
    const lgSlug = String(m.leagueSlug || '').toLowerCase();
    const lgKey = `${lgSlug}|${m.leagueCountry || ''}|${m.leagueName || ''}`;
    if (m.leagueName && !missingLeagues.has(lgKey) && missingLeagues.size < maxLeagues && !resolveLeagueLogoUrl(m)) {
      const mk = `l:${normKey(m.leagueCountry || '')}::${normKey(m.leagueName)}`;
      if (!_inflightLeagueLookups.has(mk) && !(_logoMissCache.has(mk) && (Date.now() - _logoMissCache.get(mk)) < _LOGO_MISS_TTL_MS)) {
        missingLeagues.set(lgKey, m);
      }
    }
  }

  const tasks = [
    ...[...missingLeagues.values()].map((lg) => ({ type: 'league', data: lg })),
    ...[...missingTeams.keys()].map((nm) => ({ type: 'team', name: nm }))
  ];
  if (!tasks.length) return;

  let pendingTeams = [];
  let pendingLeagues = [];
  let flushTimer = null;
  const emitSoon = () => {
    if (typeof onResolved !== 'function' || flushTimer) return;
    flushTimer = setTimeout(() => {
      flushTimer = null;
      if (pendingTeams.length || pendingLeagues.length) {
        const payload = { teams: pendingTeams, leagues: pendingLeagues };
        pendingTeams = [];
        pendingLeagues = [];
        try { onResolved(payload); } catch (_) {}
      }
    }, 90);
  };

  let idx = 0;
  async function worker() {
    while (idx < tasks.length) {
      const item = tasks[idx++];
      if (item.type === 'team') {
        const url = await _searchSofaTeamLogo(item.name);
        if (url) {
          pendingTeams.push({ name: item.name, url });
          emitSoon();
        }
      } else {
        const url = await _searchSofaLeagueLogo(item.data);
        if (url) {
          pendingLeagues.push({
            slug: String(item.data.leagueSlug || '').toLowerCase(),
            name: String(item.data.leagueName || ''),
            country: String(item.data.leagueCountry || ''),
            url
          });
          emitSoon();
        }
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, tasks.length) }, worker));
  if (flushTimer) { clearTimeout(flushTimer); flushTimer = null; }
  if (typeof onResolved === 'function' && (pendingTeams.length || pendingLeagues.length)) {
    try { onResolved({ teams: pendingTeams, leagues: pendingLeagues }); } catch (_) {}
  }
}
