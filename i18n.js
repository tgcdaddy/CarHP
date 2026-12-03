/* Translations. To add a language: copy the "en" block, translate the values,
   and add it to LANGS with its direction (rtl/ltr). Keys missing in a language fall back to English. */
var LANGS = {
  ar: { name: 'العربية', dir: 'rtl', locale: 'ar-EG-u-nu-latn' },
  en: { name: 'English', dir: 'ltr', locale: 'en-GB' }
};

var I18N = {
  ar: {
    appName: 'CarHP',
    nav_home: 'الرئيسية', nav_history: 'السجل', nav_calendar: 'التقويم', nav_reports: 'التقارير', nav_settings: 'الإعدادات',
    addRecord: 'إضافة صيانة', addCar: 'إضافة سيارة', editCar: 'تعديل بيانات السيارة',
    welcomeTitle: 'أهلاً بيك 👋',
    welcomeText: 'سجّل كل صيانة وعطل وقطعة غيار لعربيتك، وتابع الضمانات والصيانة الدورية، وشوف تكاليفك على مدار السنين. كل البيانات بتتحفظ على جهازك بس.',
    tryDemo: 'جرّب ببيانات تجريبية',
    save: 'حفظ', cancel: 'إلغاء', delete: 'حذف', edit: 'تعديل', close: 'إغلاق', back: 'رجوع',
    required: 'الحقل ده مطلوب',
    // car fields
    carName: 'اسم مختصر للسيارة', carNamePh: 'مثلاً: عربيتي', make: 'الماركة', model: 'الموديل', year: 'سنة الصنع',
    plate: 'رقم اللوحة', color: 'اللون', vin: 'رقم الشاسيه (VIN)', fuel: 'نوع الوقود', gearbox: 'ناقل الحركة',
    purchaseDate: 'تاريخ الشراء', purchasePrice: 'سعر الشراء', purchaseKm: 'العداد وقت الشراء (كم)',
    currentKm: 'العداد الحالي (كم)', marketValue: 'القيمة السوقية الحالية (تقريبية)',
    marketValueHint: 'بنستخدمها في تقرير "أبيع ولا أكمّل؟"', notes: 'ملاحظات',
    fuel_petrol: 'بنزين', fuel_diesel: 'سولار', fuel_hybrid: 'هايبرد', fuel_electric: 'كهرباء', fuel_gas: 'غاز طبيعي',
    gear_auto: 'أوتوماتيك', gear_manual: 'مانيوال',
    // record
    recordType: 'نوع الزيارة', type_periodic: 'صيانة دورية', type_repair: 'عطل وإصلاح', type_accident: 'حادثة',
    type_inspection: 'فحص', type_other: 'أخرى',
    date: 'التاريخ', km: 'العداد (كم)', category: 'القسم', title: 'العنوان', titlePh: 'مثلاً: تغيير زيت وفلتر',
    cause: 'سبب العطل / الأعراض', causePh: 'إيه اللي حصل؟ وإيه سبب العطل حسب الميكانيكي؟',
    details: 'تفاصيل الإصلاح', workshop: 'الورشة / مركز الخدمة',
    parts: 'قطع الغيار المستبدلة', addPart: '+ قطعة', partName: 'اسم القطعة', partCost: 'السعر', qty: 'العدد',
    warrantyMonths: 'ضمان (شهور)', warrantyKm: 'ضمان (كم)',
    laborCost: 'المصنعية', otherCost: 'مصاريف أخرى', total: 'الإجمالي',
    nextService: 'ميعاد الصيانة الجاية', nextDate: 'بتاريخ', nextKm: 'أو عند عداد',
    photos: 'صور الفاتورة / الإيصال', addPhoto: '📷 صوّر أو اختار صورة',
    // categories
    cat_oil: 'زيت وفلاتر', cat_engine: 'المحرك', cat_transmission: 'الفتيس', cat_brakes: 'الفرامل',
    cat_suspension: 'العفشة', cat_electrical: 'الكهرباء', cat_battery: 'البطارية', cat_ac: 'التكييف',
    cat_cooling: 'التبريد والرادياتير', cat_tires: 'الكاوتش والجنوط', cat_body: 'السمكرة والدهان',
    cat_glass: 'الزجاج', cat_license: 'الترخيص والفحص', cat_other: 'أخرى',
    // home
    totalSpent: 'إجمالي الصرف', last12: 'آخر 12 شهر', visits: 'عدد الزيارات', perKm: 'التكلفة لكل كم',
    alerts: 'تنبيهات', noAlerts: 'مافيش تنبيهات دلوقتي ✅',
    activeWarranties: 'الضمانات', noWarranties: 'مافيش قطع عليها ضمان لسه',
    recent: 'آخر الزيارات', noRecords: 'لسه مفيش زيارات مسجلة. دوس على ＋ عشان تضيف أول صيانة.',
    seeAll: 'عرض الكل',
    carAge: 'عمر السيارة', years: 'سنة', yearsShort: 'س',
    warrantyExpired: 'ضمان {part} انتهى من {n} يوم', warrantySoon: 'ضمان {part} هينتهي بعد {n} يوم',
    warrantyKmSoon: 'ضمان {part} فاضل له {n} كم', warrantyKmExpired: 'ضمان {part} انتهى بالكيلومترات',
    serviceOverdue: '{title}: متأخرة من {n} يوم', serviceSoon: '{title}: فاضل {n} يوم',
    serviceKmOverdue: '{title}: عدّت ميعادها بـ {n} كم', serviceKmSoon: '{title}: فاضل {n} كم',
    serviceToday: '{title}: النهارده',
    recurringAlert: 'عطل متكرر في {cat}: {n} مرات',
    until: 'لحد', remaining: 'فاضل', expired: 'منتهي', active: 'ساري', soon: 'قرب ينتهي',
    days: 'يوم',
    // history
    search: 'ابحث في السجل...', all: 'الكل', recurring: 'الأعطال المتكررة',
    noRecurring: 'مفيش أعطال متكررة — حاجة كويسة 👍',
    times: 'مرات', avgInterval: 'متوسط المدة بين كل مرة', fastRepeat: 'اتكرر في أقل من 3 شهور',
    // calendar
    monthTotal: 'صرف الشهر', legend_repair: 'عطل', legend_periodic: 'صيانة', legend_warranty: 'انتهاء ضمان', legend_due: 'صيانة مستحقة',
    nothingThisDay: 'مفيش حاجة في اليوم ده',
    // reports
    yearReport: 'تقرير سنة', monthlyCost: 'التكلفة الشهرية', byCategory: 'حسب القسم', byType: 'حسب النوع',
    yearlyCost: 'التكلفة السنوية مع عمر السيارة', avgMonthly: 'متوسط الشهر', highestMonth: 'أعلى شهر',
    costPer1000: 'تكلفة كل 1000 كم', decision: 'أبيع ولا أكمّل؟', print: '🖨️ طباعة / PDF',
    decisionNoValue: 'اكتب القيمة السوقية التقريبية للعربية في بياناتها عشان نقدر نقارن.',
    decisionRatio: 'صرفت آخر 12 شهر {pct}% من قيمة العربية الحالية.',
    decisionTrend: 'الصيانة في آخر سنتين {dir} بنسبة {pct}% عن السنتين اللي قبلهم.',
    trendUp: 'زادت', trendDown: 'قلّت',
    verdictKeep: '✅ التكاليف معقولة — كمّل بيها.',
    verdictWatch: '⚠️ التكاليف بدأت تزيد — راقب الأعطال المتكررة قبل ما تقرر.',
    verdictSell: '🔴 الصيانة بقت مكلفة جداً بالنسبة لقيمتها — فكّر في البيع أو الاستبدال.',
    decisionNote: 'ده مؤشر تقريبي بس (الحدود: أقل من 10% كويس، أكتر من 25% مكلف).',
    noData: 'مفيش بيانات للفترة دي', monthTable: 'جدول الأرقام',
    // settings
    language: 'اللغة', currency: 'العملة', alertDays: 'نبهني قبل انتهاء الضمان/الصيانة بـ (يوم)',
    cars: 'سياراتي', backup: 'نسخة احتياطية', exportData: '⬇️ تصدير البيانات (ملف)', importData: '⬆️ استيراد من ملف',
    backupHint: 'البيانات محفوظة على الجهاز ده بس. اعمل نسخة احتياطية من وقت للتاني واحفظها في مكان آمن.',
    importConfirm: 'الاستيراد هيستبدل كل البيانات الحالية. متأكد؟', importDone: 'تم الاستيراد ✅', importBad: 'الملف ده مش نسخة صحيحة',
    deleteAll: 'مسح كل البيانات', deleteAllConfirm: 'هيتم مسح كل السيارات والزيارات نهائياً. متأكد؟',
    deleteCarConfirm: 'حذف السيارة دي وكل زياراتها نهائياً؟', deleteRecordConfirm: 'حذف الزيارة دي؟',
    install: '📲 تثبيت التطبيق على الموبايل', saved: 'تم الحفظ ✅', deleted: 'تم الحذف',
    offlineReady: 'التطبيق بيشتغل من غير إنترنت', version: 'الإصدار',
    selectCar: 'اختار السيارة', health: 'صحة العربية', nextLevel: 'للمستوى الجاي', theme: 'المظهر', theme_dark: '🌙 غامق', theme_light: '☀️ فاتح', theme_auto: '📱 زي الموبايل', about: 'عن التطبيق', catMulti: 'تقدر تختار أكتر من قسم', partCat: 'القسم بتاع القطعة', sharedCat: 'مشتركة بين الأقسام', aboutSub: 'سجل صيانة السيارة', designDev: 'التصميم والتطوير:', rights: 'جميع الحقوق محفوظة', noCopy: 'يُحظر نسخ أو إعادة توزيع هذا البرنامج بأي شكل دون إذن صريح من المؤلف.'
  },
  en: {
    appName: 'CarHP',
    nav_home: 'Home', nav_history: 'History', nav_calendar: 'Calendar', nav_reports: 'Reports', nav_settings: 'Settings',
    addRecord: 'Add service', addCar: 'Add car', editCar: 'Edit car',
    welcomeTitle: 'Welcome 👋',
    welcomeText: 'Log every service, repair and replaced part, track warranties and periodic maintenance, and see your costs over the years. All data stays on this device.',
    tryDemo: 'Try with demo data',
    save: 'Save', cancel: 'Cancel', delete: 'Delete', edit: 'Edit', close: 'Close', back: 'Back',
    required: 'This field is required',
    carName: 'Car nickname', carNamePh: 'e.g. My car', make: 'Make', model: 'Model', year: 'Year',
    plate: 'Plate number', color: 'Color', vin: 'VIN', fuel: 'Fuel', gearbox: 'Gearbox',
    purchaseDate: 'Purchase date', purchasePrice: 'Purchase price', purchaseKm: 'Odometer at purchase (km)',
    currentKm: 'Current odometer (km)', marketValue: 'Current market value (approx.)',
    marketValueHint: 'Used by the "Keep or sell?" report', notes: 'Notes',
    fuel_petrol: 'Petrol', fuel_diesel: 'Diesel', fuel_hybrid: 'Hybrid', fuel_electric: 'Electric', fuel_gas: 'CNG',
    gear_auto: 'Automatic', gear_manual: 'Manual',
    recordType: 'Visit type', type_periodic: 'Periodic service', type_repair: 'Fault & repair', type_accident: 'Accident',
    type_inspection: 'Inspection', type_other: 'Other',
    date: 'Date', km: 'Odometer (km)', category: 'Category', title: 'Title', titlePh: 'e.g. Oil & filter change',
    cause: 'Fault cause / symptoms', causePh: 'What happened? What did the mechanic say caused it?',
    details: 'Repair details', workshop: 'Workshop / service center',
    parts: 'Replaced parts', addPart: '+ Part', partName: 'Part name', partCost: 'Price', qty: 'Qty',
    warrantyMonths: 'Warranty (months)', warrantyKm: 'Warranty (km)',
    laborCost: 'Labor', otherCost: 'Other costs', total: 'Total',
    nextService: 'Next service due', nextDate: 'On date', nextKm: 'or at odometer',
    photos: 'Receipt / invoice photos', addPhoto: '📷 Take or choose a photo',
    cat_oil: 'Oil & filters', cat_engine: 'Engine', cat_transmission: 'Transmission', cat_brakes: 'Brakes',
    cat_suspension: 'Suspension', cat_electrical: 'Electrical', cat_battery: 'Battery', cat_ac: 'A/C',
    cat_cooling: 'Cooling & radiator', cat_tires: 'Tires & wheels', cat_body: 'Body & paint',
    cat_glass: 'Glass', cat_license: 'License & inspection', cat_other: 'Other',
    totalSpent: 'Total spent', last12: 'Last 12 months', visits: 'Visits', perKm: 'Cost per km',
    alerts: 'Alerts', noAlerts: 'No alerts right now ✅',
    activeWarranties: 'Warranties', noWarranties: 'No parts under warranty yet',
    recent: 'Recent visits', noRecords: 'No visits yet. Tap ＋ to add your first service.',
    seeAll: 'See all',
    carAge: 'Car age', years: 'years', yearsShort: 'y',
    warrantyExpired: '{part} warranty expired {n} days ago', warrantySoon: '{part} warranty ends in {n} days',
    warrantyKmSoon: '{part} warranty: {n} km left', warrantyKmExpired: '{part} warranty expired (km)',
    serviceOverdue: '{title}: overdue by {n} days', serviceSoon: '{title}: due in {n} days',
    serviceKmOverdue: '{title}: overdue by {n} km', serviceKmSoon: '{title}: due in {n} km',
    serviceToday: '{title}: due today',
    recurringAlert: 'Recurring fault in {cat}: {n} times',
    until: 'until', remaining: 'left', expired: 'Expired', active: 'Active', soon: 'Ending soon',
    days: 'days',
    search: 'Search history...', all: 'All', recurring: 'Recurring faults',
    noRecurring: 'No recurring faults — good news 👍',
    times: 'times', avgInterval: 'Average time between', fastRepeat: 'Repeated within 3 months',
    monthTotal: 'Month spend', legend_repair: 'Fault', legend_periodic: 'Service', legend_warranty: 'Warranty end', legend_due: 'Service due',
    nothingThisDay: 'Nothing on this day',
    yearReport: 'Year report', monthlyCost: 'Monthly cost', byCategory: 'By category', byType: 'By type',
    yearlyCost: 'Yearly cost vs car age', avgMonthly: 'Monthly average', highestMonth: 'Highest month',
    costPer1000: 'Cost per 1000 km', decision: 'Keep or sell?', print: '🖨️ Print / PDF',
    decisionNoValue: 'Enter the car\'s approximate market value in its details so we can compare.',
    decisionRatio: 'In the last 12 months you spent {pct}% of the car\'s current value.',
    decisionTrend: 'Maintenance in the last two years {dir} by {pct}% vs the two years before.',
    trendUp: 'went up', trendDown: 'went down',
    verdictKeep: '✅ Costs are reasonable — keep it.',
    verdictWatch: '⚠️ Costs are rising — watch recurring faults before deciding.',
    verdictSell: '🔴 Maintenance is very expensive relative to its value — consider selling or replacing.',
    decisionNote: 'Rough indicator only (thresholds: under 10% fine, over 25% expensive).',
    noData: 'No data for this period', monthTable: 'Data table',
    language: 'Language', currency: 'Currency', alertDays: 'Warn me before warranty/service is due (days)',
    cars: 'My cars', backup: 'Backup', exportData: '⬇️ Export data (file)', importData: '⬆️ Import from file',
    backupHint: 'Data is stored on this device only. Export a backup now and then and keep it somewhere safe.',
    importConfirm: 'Import will replace all current data. Continue?', importDone: 'Imported ✅', importBad: 'This is not a valid backup file',
    deleteAll: 'Delete all data', deleteAllConfirm: 'All cars and visits will be permanently deleted. Continue?',
    deleteCarConfirm: 'Delete this car and all its visits permanently?', deleteRecordConfirm: 'Delete this visit?',
    install: '📲 Install the app', saved: 'Saved ✅', deleted: 'Deleted',
    offlineReady: 'Works offline', version: 'Version',
    selectCar: 'Select car', health: 'Car health', nextLevel: 'To next level', theme: 'Theme', theme_dark: '🌙 Dark', theme_light: '☀️ Light', theme_auto: '📱 System', about: 'About', catMulti: 'pick one or more', partCat: 'Part category', sharedCat: 'Shared across categories', aboutSub: 'Car Service Log', designDev: 'Design & Development:', rights: 'All Rights Reserved', noCopy: 'Copying or redistributing this program in any form without explicit permission from the author is prohibited.'
  }
};

I18N.ar.featuresBtn = '✨ مميزات CarHP';
I18N.ar.featTitle = 'كل اللي عربيتك محتاجاه في تطبيق واحد';
I18N.ar.featSub = 'سجل صيانة ذكي لعربيتك: بيفتكر بدالك، وبينبهك قبل ما تتفاجئ، وبيوريك الأرقام اللي تساعدك تاخد قرارك.';
I18N.ar.featStats = [['{n}', 'ميزة'], ['100%', 'بياناتك على جهازك'], ['📶', 'شغال من غير نت']];
I18N.ar.featGroups = [
  ['🧰 سجل كامل', [
    ['🛠️', 'كل زيارة بتفاصيلها', 'العطل وسببه، قطع الغيار وأسعارها، المصنعية، الورشة، والعداد وقتها.'],
    ['🧩', 'أكتر من قسم في الزيارة', 'زيت وفرامل وكاوتش في نفس الزيارة، وكل قطعة بتتحسب على قسمها.'],
    ['📷', 'صور الفواتير', 'صوّر الفاتورة أو الإيصال واحفظه جوه الزيارة، علشان ترجعله وقت الضمان.'],
    ['🚗', 'أكتر من عربية', 'سجل منفصل لكل عربية عندك، وتنقل بينهم بضغطة.']
  ]],
  ['🔔 بيفتكر بدالك', [
    ['🛡️', 'عداد الضمانات', 'ضمان كل قطعة بالشهور أو الكيلومترات، وتنبيه قبل ما يخلص، زي البطارية مثلاً.'],
    ['🗓️', 'مواعيد الصيانة الدورية', 'بالتاريخ أو بالعداد، والتطبيق بينبهك لما الميعاد يقرب أو يعدّي.'],
    ['🔁', 'كشف الأعطال المتكررة', 'بيلقط العطل اللي بيرجع تاني، وبيقولك اتكرر كام مرة وكلّفك قد إيه.'],
    ['📅', 'تقويم الصيانة', 'كل الأعطال والصيانات ونهاية الضمانات على تقويم واحد.']
  ]],
  ['📊 أرقام تفهم منها', [
    ['❤️', 'صحة العربية من 100', 'عداد بيقيس حالة عربيتك من التأخير في الصيانة والأعطال المتكررة.'],
    ['🏁', 'مستوى LVL', 'عربيتك بتطلع لفل كل 10,000 كم، وتقدر تتابع المسافة للمستوى الجاي.'],
    ['📈', 'تقارير ورسوم بيانية', 'تكاليف كل شهر وكل سنة، وحسب القسم ونوع الزيارة، وتكلفة كل 1000 كم.'],
    ['🤔', 'أبيع ولا أكمّل؟', 'بيقارن الصيانة السنوية بقيمة العربية مع عمرها، علشان قرار البيع يبقى بالأرقام.']
  ]],
  ['🔒 بتاعك وبس', [
    ['📤', 'تقرير تشاركه', 'تقرير بتاريخ صيانة العربية كامل تبعته للمشتري أو الورشة، وتقدر تخفي التكاليف.'],
    ['🔐', 'خصوصية كاملة', 'من غير حساب ولا تسجيل دخول، وبياناتك مش بتتبعت لأي حد.'],
    ['📶', 'شغال من غير نت', 'افتحه في أي مكان، حتى في جراج تحت الأرض.'],
    ['💾', 'نسخة احتياطية', 'صدّر بياناتك في ملف ورجّعها على أي موبايل.'],
    ['🌐', 'عربي وEnglish', 'واجهة باللغتين، ومظهر غامق أو فاتح على مزاجك.']
  ]]
];

I18N.en.featuresBtn = '✨ CarHP features';
I18N.en.featTitle = 'Everything your car needs, in one app';
I18N.en.featSub = 'A smart service log that remembers for you, warns you before surprises, and shows the numbers behind every decision.';
I18N.en.featStats = [['{n}', 'features'], ['100%', 'your data on your device'], ['📶', 'works offline']];
I18N.en.featGroups = [
  ['🧰 Complete history', [
    ['🛠️', 'Every visit in detail', 'Fault and cause, parts and prices, labor, workshop and odometer reading.'],
    ['🧩', 'Several categories per visit', 'Oil, brakes and tires in one visit, with each part counted in its own category.'],
    ['📷', 'Receipt photos', 'Snap the invoice and keep it with the visit for warranty claims.'],
    ['🚗', 'Multiple cars', 'A separate log for each car, switch with one tap.']
  ]],
  ['🔔 Remembers for you', [
    ['🛡️', 'Warranty tracker', 'Warranty by months or km for every part, with a heads-up before it ends, like your battery.'],
    ['🗓️', 'Service reminders', 'By date or odometer, with alerts when due or overdue.'],
    ['🔁', 'Recurring fault radar', 'Spots faults that keep coming back, how often and what they cost.'],
    ['📅', 'Service calendar', 'Repairs, services and warranty ends on one calendar.']
  ]],
  ['📊 Numbers that talk', [
    ['❤️', 'Car health score', 'A 0–100 gauge based on overdue service and repeat faults.'],
    ['🏁', 'LVL system', 'Your car levels up every 10,000 km, with progress to the next level.'],
    ['📈', 'Reports & charts', 'Monthly and yearly costs, by category and visit type, plus cost per 1000 km.'],
    ['🤔', 'Keep or sell?', 'Compares yearly upkeep with the car\'s value and age so you decide on facts.']
  ]],
  ['🔒 Yours only', [
    ['📤', 'Shareable report', 'Send the full service history to a buyer or workshop, with costs optional.'],
    ['🔐', 'Total privacy', 'No account, no sign-in, your data is never sent anywhere.'],
    ['📶', 'Works offline', 'Opens anywhere, even in an underground garage.'],
    ['💾', 'Backup & restore', 'Export to a file and restore on any phone.'],
    ['🌐', 'Arabic & English', 'Both languages, dark or light theme.']
  ]]
];
