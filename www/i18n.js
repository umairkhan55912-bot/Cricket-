/* English / Urdu. Only the app's own words are translated. Names of tournaments, teams, players,
   locations and all scores come from the database and are wrapped in markers by esc(), so they are never changed. */
(function (root) {
  'use strict';
  const KEY = 'ukc.pref';
  const OPEN = '', CLOSE = '', MARKED = /([\s\S]*?)/g, ANY = /[]/g;
  const UR = {
    'Cricket Live Pro': 'کرکٹ لائیو پرو', 'Developed by Umair Khan': 'تیار کردہ: عمیر خان',
    'Home': 'ہوم', 'Live': 'لائیو', 'Players': 'کھلاڑی', 'Alerts': 'اطلاعات', 'Settings': 'ترتیبات',
    'Notifications': 'اطلاعات', 'Login': 'لاگ اِن', 'Guest': 'مہمان', 'Account': 'اکاؤنٹ', 'Back': 'واپس',
    'Matches': 'میچز', 'Table': 'ٹیبل', 'Stats': 'اعداد و شمار', 'Teams': 'ٹیمیں', 'Team': 'ٹیم',
    'Watch as Guest': 'مہمان کے طور پر دیکھیں', 'Live score, no login or code': 'لائیو اسکور، لاگ اِن یا کوڈ کے بغیر',
    '+ New tournament': '+ نیا ٹورنامنٹ', 'New tournament': 'نیا ٹورنامنٹ', 'My tournaments': 'میرے ٹورنامنٹس',
    'No tournaments yet.': 'ابھی کوئی ٹورنامنٹ نہیں۔', 'Shared online': 'آن لائن شیئر شدہ', 'On this phone only': 'صرف اس فون پر',
    'Have a share link or code? (optional)': 'شیئر لنک یا کوڈ ہے؟ (اختیاری)',
    'Paste the code, link or whole message you received (no login needed)': 'موصول شدہ کوڈ، لنک یا پورا پیغام یہاں پیسٹ کریں (لاگ اِن ضروری نہیں)',
    'Open shared tournament': 'شیئر شدہ ٹورنامنٹ کھولیں', 'Watching': 'دیکھ رہے ہیں',
    'Live now': 'ابھی لائیو', 'Live cricket': 'لائیو کرکٹ', 'Looking for a live match…': 'لائیو میچ تلاش کیا جا رہا ہے…',
    'No live match right now': 'ابھی کوئی لائیو میچ نہیں', 'This page checks again every few seconds.': 'یہ صفحہ ہر چند سیکنڈ بعد دوبارہ چیک کرتا ہے۔',
    'Completed matches': 'مکمل میچز', 'No completed matches yet.': 'ابھی کوئی مکمل میچ نہیں۔', 'Teams and player statistics': 'ٹیمیں اور کھلاڑیوں کے اعداد و شمار',
    'All': 'سب', 'Upcoming': 'آنے والے', 'Completed': 'مکمل', 'No matches here.': 'یہاں کوئی میچ نہیں۔',
    'UPCOMING': 'آنے والا', 'LIVE': 'لائیو', 'RESULT': 'نتیجہ', '● LIVE VIDEO': '● لائیو ویڈیو', 'MATCH VIDEO': 'میچ ویڈیو', '● VIDEO': '● ویڈیو',
    'Share': 'شیئر', 'Share live score': 'لائیو اسکور شیئر کریں', 'Copy link': 'لنک کاپی کریں', 'Copy code': 'کوڈ کاپی کریں',
    'Send on WhatsApp': 'واٹس ایپ پر بھیجیں', 'Share another way': 'کسی اور طریقے سے شیئر کریں', 'Copied': 'کاپی ہو گیا',
    'Share link': 'شیئر لنک', 'Share code': 'شیئر کوڈ',
    'Cancel': 'منسوخ', 'Yes': 'جی ہاں', 'Save': 'محفوظ کریں', 'Add': 'شامل کریں', 'Saved': 'محفوظ ہو گیا',
    'Top run scorers': 'سب سے زیادہ رنز', 'Top wicket takers': 'سب سے زیادہ وکٹیں',
    'No figures yet. They appear once matches are scored.': 'ابھی اعداد و شمار نہیں۔ میچ اسکور ہونے پر یہاں آئیں گے۔',
    'Team': 'ٹیم', 'P': 'میچ', 'W': 'جیت', 'L': 'ہار', 'T': 'ٹائی', 'NR': 'بے نتیجہ', 'Pts': 'پوائنٹس', 'NRR': 'رن ریٹ',
    'Add player': 'کھلاڑی شامل کریں', 'Add team logo': 'ٹیم لوگو شامل کریں', 'Change team logo': 'ٹیم لوگو تبدیل کریں',
    'Show to guests': 'مہمانوں کو دکھائیں', 'Hide from guests': 'مہمانوں سے چھپائیں', 'Delete tournament': 'ٹورنامنٹ حذف کریں',
    'Delete this tournament and its online copy?': 'یہ ٹورنامنٹ اور اس کی آن لائن کاپی حذف کریں؟',
    'Anyone using the Guest button can see this tournament.': 'مہمان بٹن استعمال کرنے والا ہر شخص یہ ٹورنامنٹ دیکھ سکتا ہے۔',
    'Not in the Guest list. People with the share link can still open it.': 'مہمانوں کی فہرست میں نہیں۔ شیئر لنک والے اسے پھر بھی کھول سکتے ہیں۔',
    'View only. Sign in as the organiser to change scores.': 'صرف دیکھنے کے لیے۔ اسکور بدلنے کے لیے منتظم کے طور پر لاگ اِن کریں۔',
    'Connecting…': 'جڑ رہا ہے…', 'This tournament is no longer available.': 'یہ ٹورنامنٹ اب دستیاب نہیں۔', 'Live score': 'لائیو اسکور',
    'Tournament name': 'ٹورنامنٹ کا نام', 'Location': 'مقام', 'Location (city or ground, optional)': 'مقام (شہر یا گراؤنڈ، اختیاری)',
    'Overs per innings': 'ہر اننگز کے اوورز', 'Fixtures': 'فکسچرز',
    'Each team plays every other once': 'ہر ٹیم دوسری ہر ٹیم سے ایک بار کھیلے', 'Twice (home and away)': 'دو بار (ہوم اور اوے)',
    '+ Add team': '+ ٹیم شامل کریں', 'Create and generate schedule': 'بنائیں اور شیڈول تیار کریں',
    'Players, one per line (blank = 11 numbered players)': 'کھلاڑی، ہر لائن میں ایک (خالی = 11 نمبر والے کھلاڑی)',
    'Enter a tournament name': 'ٹورنامنٹ کا نام لکھیں', 'Overs must be 1 to 50': 'اوورز 1 سے 50 تک ہونے چاہییں', 'Every team needs a name': 'ہر ٹیم کا نام ضروری ہے',
    'Add at least 2 teams': 'کم از کم 2 ٹیمیں شامل کریں', 'Team names must be different': 'ٹیموں کے نام الگ ہونے چاہییں', 'Up to 16 teams': 'زیادہ سے زیادہ 16 ٹیمیں',
    'Online database': 'آن لائن ڈیٹابیس', 'Already connected inside the app. Create your account or sign in below, then test.': 'ایپ میں پہلے سے جڑا ہوا ہے۔ نیچے اکاؤنٹ بنائیں یا لاگ اِن کریں، پھر ٹیسٹ کریں۔',
    'Test connection': 'کنکشن ٹیسٹ کریں', 'Email': 'ای میل', 'Password (6+ characters)': 'پاس ورڈ (کم از کم 6 حروف)',
    'Sign in': 'لاگ اِن', 'Create account': 'اکاؤنٹ بنائیں', 'Sign out': 'لاگ آؤٹ', 'Viewers can stay as guests.': 'ناظرین مہمان رہ سکتے ہیں۔',
    'Signed in': 'لاگ اِن ہو گیا', 'Load my online tournaments': 'میرے آن لائن ٹورنامنٹس لوڈ کریں', 'Tournaments loaded': 'ٹورنامنٹس لوڈ ہو گئے',
    'Guest button': 'مہمان بٹن', 'Copy rules': 'رولز کاپی کریں', 'Rules copied': 'رولز کاپی ہو گئے',
    'Publish these rules once in Firebase (Realtime Database > Rules). They let only this account choose what guests see.': 'یہ رولز ایک بار Firebase (Realtime Database > Rules) میں شائع کریں۔ اس سے صرف یہی اکاؤنٹ طے کرے گا کہ مہمان کیا دیکھیں۔',
    'Language': 'زبان', 'English': 'English', 'اردو': 'اردو', 'Choose the app language. Names and scores are never changed.': 'ایپ کی زبان منتخب کریں۔ نام اور اسکور کبھی نہیں بدلتے۔',
    'Updates': 'اپ ڈیٹس', 'Installed app (APK) version': 'انسٹال شدہ ایپ (APK) ورژن', 'Current web version': 'موجودہ ویب ورژن',
    'Website (no app)': 'ویب سائٹ (ایپ کے بغیر)', 'Check for Updates': 'اپ ڈیٹس چیک کریں', 'Auto-check when app opens': 'ایپ کھلنے پر خودکار چیک',
    'Checking…': 'چیک ہو رہا ہے…', 'You have the latest version.': 'آپ کے پاس تازہ ترین ورژن ہے۔', 'A new version is ready.': 'نیا ورژن تیار ہے۔',
    'Update now': 'ابھی اپ ڈیٹ کریں', 'Could not check. Check your internet and try again.': 'چیک نہیں ہو سکا۔ انٹرنیٹ دیکھیں اور دوبارہ کوشش کریں۔',
    'Your scores and tournaments are kept safely and the page reloads.': 'آپ کے اسکور اور ٹورنامنٹس محفوظ رہتے ہیں اور صفحہ دوبارہ لوڈ ہوتا ہے۔',
    'Updating…': 'اپ ڈیٹ ہو رہا ہے…', 'About': 'تعارف', 'Version': 'ورژن',
    'Search players': 'کھلاڑی تلاش کریں', 'All teams': 'تمام ٹیمیں', 'All roles': 'تمام کردار', 'No players found.': 'کوئی کھلاڑی نہیں ملا۔',
    'Loading…': 'لوڈ ہو رہا ہے…', 'Player': 'کھلاڑی', 'Player profile': 'کھلاڑی کا پروفائل', 'Player not found.': 'کھلاڑی نہیں ملا۔',
    'Team details': 'ٹیم کی تفصیل', 'Team not found.': 'ٹیم نہیں ملی۔', 'Squad': 'اسکواڈ', 'Team results': 'ٹیم کے نتائج',
    'Batter': 'بیٹر', 'Bowler': 'باؤلر', 'All-rounder': 'آل راؤنڈر', 'Wicketkeeper': 'وکٹ کیپر', 'Wicketkeeper-batter': 'وکٹ کیپر بیٹر', 'Captain': 'کپتان', 'Not set': 'طے نہیں',
    'Notifications appear inside the app. Push alerts on a locked phone are not included.': 'اطلاعات ایپ کے اندر نظر آتی ہیں۔ بند فون پر پش الرٹس شامل نہیں۔',
    'No notifications yet.': 'ابھی کوئی اطلاع نہیں۔', 'Live now:': 'ابھی لائیو:', 'Result:': 'نتیجہ:', 'Coming up:': 'جلد شروع:', 'Video is live:': 'ویڈیو لائیو ہے:',
    'Match tied': 'میچ ٹائی', 'No result': 'بے نتیجہ', 'Abandon (no result)': 'ختم کریں (بے نتیجہ)', 'Undo no result': 'بے نتیجہ واپس کریں', 'Abandon match with no result?': 'میچ بے نتیجہ ختم کریں؟',
    'Not started': 'شروع نہیں ہوا', 'not started': 'شروع نہیں ہوا', 'Who bats first?': 'پہلے بیٹنگ کون کرے گا؟',
    'Overs': 'اوورز', 'Run rate': 'رن ریٹ', 'Target': 'ہدف', 'Partnership': 'شراکت', 'Maidens': 'میڈنز', 'Runs': 'رنز', 'Wickets': 'وکٹیں', 'Econ': 'اکانومی',
    'Economy': 'اکانومی', 'Balls': 'گیندیں', 'Fours': 'چوکے', 'Sixes': 'چھکے', 'Strike rate': 'اسٹرائیک ریٹ', 'Status': 'حیثیت', 'Out': 'آؤٹ', 'Not out': 'ناٹ آؤٹ',
    'Innings': 'اننگز', 'Highest': 'سب سے زیادہ', 'Average': 'اوسط', 'Best': 'بہترین', 'SR': 'اسٹرائیک ریٹ', 'Batting': 'بیٹنگ', 'Bowling': 'باؤلنگ',
    'Current match': 'موجودہ میچ', 'This match': 'یہ میچ', 'Tournament totals': 'ٹورنامنٹ کے مجموعے',
    'No batting recorded in this match.': 'اس میچ میں بیٹنگ ریکارڈ نہیں۔', 'No bowling recorded in this match.': 'اس میچ میں باؤلنگ ریکارڈ نہیں۔',
    'No batting recorded yet.': 'ابھی بیٹنگ ریکارڈ نہیں۔', 'No bowling recorded yet.': 'ابھی باؤلنگ ریکارڈ نہیں۔',
    'Abandoned (no result) matches are not counted in totals.': 'بے نتیجہ میچ مجموعوں میں شامل نہیں۔',
    'Upload photo': 'تصویر اپ لوڈ کریں', 'Change photo': 'تصویر تبدیل کریں', 'Edit name, role and profile': 'نام، کردار اور پروفائل ایڈٹ کریں',
    'Edit player': 'کھلاڑی ایڈٹ کریں', 'Name': 'نام', 'Role': 'کردار', 'About (optional)': 'تعارف (اختیاری)', 'Enter a name': 'نام لکھیں',
    'Photo saved': 'تصویر محفوظ ہو گئی', 'Logo saved': 'لوگو محفوظ ہو گیا',
    'To add a photo, sign in on your website.': 'تصویر لگانے کے لیے اپنی ویب سائٹ پر لاگ اِن کریں۔',
    'To add photos and logos, sign in on your website.': 'تصاویر اور لوگو لگانے کے لیے اپنی ویب سائٹ پر لاگ اِن کریں۔',
    'Scorecard': 'اسکور کارڈ', 'Batter': 'بیٹر', 'Bowler': 'باؤلر', 'R': 'رنز', 'B': 'گیندیں', '4s': 'چوکے', '6s': 'چھکے', 'O': 'اوور', 'M': 'میڈن', 'Econ': 'اکانومی',
    'Extras': 'اضافی', 'Partnerships': 'شراکتیں', 'Fall of wickets:': 'وکٹوں کا گرنا:', 'not out': 'ناٹ آؤٹ', 'run out': 'رن آؤٹ',
    'bowled': 'بولڈ', 'caught': 'کیچ', 'lbw': 'ایل بی ڈبلیو', 'stumped': 'اسٹمپڈ', 'hit wicket': 'ہٹ وکٹ',
    '(unbroken)': '(غیر ٹوٹی)', 'Innings complete': 'اننگز مکمل', 'FREE HIT': 'فری ہٹ', 'ON STRIKE': 'اسٹرائیک پر', 'NON-STRIKER': 'نان اسٹرائیکر', 'BOWLING': 'باؤلنگ',
    'PLAYER OF THE MATCH': 'مین آف دی میچ', 'Match not found.': 'میچ نہیں ملا۔', 'Match': 'میچ', 'Round': 'راؤنڈ',
    'Choose striker': 'اسٹرائیکر چنیں', 'Choose non-striker': 'نان اسٹرائیکر چنیں', 'Choose bowler': 'باؤلر چنیں', 'Change bowler': 'باؤلر بدلیں',
    'Undo': 'واپس', 'Wide': 'وائیڈ', 'No-ball': 'نو بال', 'Bye': 'بائی', 'Leg bye': 'لیگ بائی', 'Swap strike': 'اسٹرائیک بدلیں',
    'End innings': 'اننگز ختم کریں', 'End this innings now?': 'یہ اننگز ابھی ختم کریں؟', 'Start second innings': 'دوسری اننگز شروع کریں', 'Undo last action': 'آخری عمل واپس کریں',
    'Wicket on which delivery?': 'وکٹ کس گیند پر؟', 'Normal ball': 'عام گیند', 'How out?': 'کیسے آؤٹ؟', 'Who is run out?': 'کون رن آؤٹ ہوا؟', 'Runs completed': 'مکمل رنز',
    'Wide: extra runs run': 'وائیڈ: اضافی دوڑے گئے رنز', 'No-ball: runs off the bat': 'نو بال: بیٹ سے رنز', 'Byes': 'بائیز', 'Leg byes': 'لیگ بائیز',
    'Uploading…': 'اپ لوڈ ہو رہا ہے…', 'Live viewers are up to date.': 'لائیو ناظرین تازہ ترین اسکور دیکھ رہے ہیں۔',
    'Match details and video': 'میچ کی تفصیل اور ویڈیو', 'Set date and time': 'تاریخ اور وقت طے کریں', 'Match date and time': 'میچ کی تاریخ اور وقت', 'Remove date': 'تاریخ ہٹائیں', 'Choose a date and time': 'تاریخ اور وقت چنیں',
    'Add YouTube video link': 'یوٹیوب ویڈیو لنک شامل کریں', 'Change YouTube video link': 'یوٹیوب ویڈیو لنک تبدیل کریں',
    'Add Facebook video link': 'فیس بک ویڈیو لنک شامل کریں', 'Change Facebook video link': 'فیس بک ویڈیو لنک تبدیل کریں',
    'Show as LIVE to viewers': 'ناظرین کو LIVE دکھائیں', 'Stop LIVE for viewers': 'ناظرین کے لیے LIVE بند کریں', 'Remove video': 'ویڈیو ہٹائیں', 'Remove the video from this match?': 'اس میچ سے ویڈیو ہٹائیں؟',
    'Add highlights link': 'ہائی لائٹس لنک شامل کریں', 'Change highlights link': 'ہائی لائٹس لنک تبدیل کریں', 'Watch highlights': 'ہائی لائٹس دیکھیں', 'Highlights video': 'ہائی لائٹس ویڈیو',
    'Choose Player of the Match': 'مین آف دی میچ چنیں', 'Player of the Match': 'مین آف دی میچ',
    'Choose where the video is': 'ویڈیو کہاں ہے، چنیں', 'YouTube': 'یوٹیوب', 'Facebook': 'فیس بک', 'Match video': 'میچ ویڈیو',
    'Paste the YouTube link': 'یوٹیوب لنک پیسٹ کریں', 'Paste the Facebook video or live link': 'فیس بک ویڈیو یا لائیو لنک پیسٹ کریں',
    'That is not a YouTube video link': 'یہ یوٹیوب ویڈیو کا لنک نہیں', 'That is not a public Facebook video link': 'یہ فیس بک کی عوامی ویڈیو کا لنک نہیں',
    '● LIVE for viewers': '● ناظرین کے لیے LIVE', 'Video added, not marked live': 'ویڈیو شامل ہے، لائیو نہیں',
    'Video not playing? Open in YouTube': 'ویڈیو نہیں چل رہی؟ یوٹیوب میں کھولیں', 'Video not playing? Open in Facebook': 'ویڈیو نہیں چل رہی؟ فیس بک میں کھولیں',
    'Check video on YouTube': 'یوٹیوب پر ویڈیو چیک کریں', 'Check video on Facebook': 'فیس بک پر ویڈیو چیک کریں',
    'Facebook may not show this video inside the app (it must be public, and some live videos cannot be embedded). Use the button below to open it in Facebook.': 'فیس بک یہ ویڈیو ایپ کے اندر نہیں دکھا سکتا (ویڈیو عوامی ہونی چاہیے اور بعض لائیو ویڈیوز ایمبیڈ نہیں ہو سکتیں)۔ نیچے بٹن سے فیس بک میں کھولیں۔',
    'These buttons do not control the camera. Start and stop filming in your streaming app.': 'یہ بٹن کیمرہ کنٹرول نہیں کرتے۔ فلم بندی اپنی اسٹریمنگ ایپ میں شروع اور بند کریں۔',
    'Not uploaded yet': 'ابھی اپ لوڈ نہیں ہوا', 'Sign in first, then press Share again': 'پہلے لاگ اِن کریں، پھر دوبارہ شیئر دبائیں', 'Putting tournament online…': 'ٹورنامنٹ آن لائن کیا جا رہا ہے…',
    'Testing…': 'ٹیسٹ ہو رہا ہے…', 'Viewer website (optional, leave empty)': 'ناظرین کی ویب سائٹ (اختیاری، خالی چھوڑیں)', 'Save website': 'ویب سائٹ محفوظ کریں',
    'Cricket Live Pro is a live cricket scoring and tournament app.': 'کرکٹ لائیو پرو ایک لائیو کرکٹ اسکورنگ اور ٹورنامنٹ ایپ ہے۔',
    'Choose where to watch': 'دیکھنے کی جگہ چنیں', 'Tournament': 'ٹورنامنٹ', 'Tournaments': 'ٹورنامنٹس', 'Quick links': 'فوری لنکس', 'Live and recent': 'لائیو اور حالیہ',
    'Live matches': 'لائیو میچز', 'Latest results': 'تازہ نتائج', 'Top performers': 'بہترین کھلاڑی', 'See all': 'سب دیکھیں',
    'Wickets': 'وکٹیں', 'Wicketkeeper': 'وکٹ کیپر', 'Stats': 'اعداد و شمار', 'Loading': 'لوڈ ہو رہا ہے', 'Offline: showing saved data.': 'آف لائن: محفوظ شدہ ڈیٹا دکھایا جا رہا ہے۔',
    'Backup': 'بیک اپ', 'Copy backup': 'بیک اپ کاپی کریں', 'Backup copied': 'بیک اپ کاپی ہو گیا', 'Could not copy the backup': 'بیک اپ کاپی نہیں ہو سکا',
    'Copies all tournaments on this phone as text. Paste it somewhere safe, for example a WhatsApp chat with yourself.': 'اس فون کے تمام ٹورنامنٹس متن کی صورت میں کاپی کرتا ہے۔ اسے کسی محفوظ جگہ پیسٹ کریں، مثلاً اپنے آپ کو واٹس ایپ پیغام میں۔',
    'Wicket!': 'وکٹ!', 'Edit location': 'مقام ایڈٹ کریں', 'Add location': 'مقام شامل کریں',
    'Add video link (YouTube or Facebook)': 'ویڈیو لنک شامل کریں (یوٹیوب یا فیس بک)', 'Change video link': 'ویڈیو لنک تبدیل کریں',
    'The installed app keeps its own screens. The newest version is on your website.': 'انسٹال شدہ ایپ اپنی سکرینیں رکھتی ہے۔ تازہ ترین ورژن آپ کی ویب سائٹ پر ہے۔', 'Open the website': 'ویب سائٹ کھولیں',
    'Chat': 'چیٹ',
    'Opened from': 'یہاں سے کھلا', 'Saved copy inside the app': 'ایپ کے اندر محفوظ کاپی', 'Live website': 'لائیو ویب سائٹ',
    'Commentary': 'کمنٹری', 'Summary': 'خلاصہ', 'Required run rate': 'مطلوبہ رن ریٹ', 'Need': 'درکار', 'Balls left': 'باقی گیندیں',
    'Recent overs': 'حالیہ اوورز', 'Over': 'اوور', 'Match not started yet.': 'میچ ابھی شروع نہیں ہوا۔', 'Match in progress': 'میچ جاری ہے',
    'Run progression': 'رنز کا سفر', 'No balls recorded yet.': 'ابھی کوئی گیند درج نہیں ہوئی۔', 'Wd': 'وائیڈ', 'Nb': 'نو بال', 'Wickets': 'وکٹیں',
    'Photos': 'تصاویر', 'Add player photos': 'کھلاڑیوں کی تصاویر شامل کریں', 'Add photo': 'تصویر شامل کریں', 'Change': 'تبدیل کریں',
    'Add logo': 'لوگو شامل کریں', 'Change logo': 'لوگو تبدیل کریں', 'No photo yet': 'ابھی تصویر نہیں', 'Photo added': 'تصویر شامل ہے',
    'Only the organiser can add photos.': 'صرف منتظم تصاویر شامل کر سکتا ہے۔', 'Add photos on your website': 'اپنی ویب سائٹ پر تصاویر شامل کریں',
    'Open photo page in browser': 'فوٹو صفحہ براؤزر میں کھولیں', 'Add photo on your website': 'ویب سائٹ پر تصویر شامل کریں',
    "Opens your phone's browser. Sign in there once.": 'یہ آپ کے فون کا براؤزر کھولے گا۔ وہاں ایک بار سائن اِن کریں۔',
    'Photo saved': 'تصویر محفوظ ہو گئی',
    'The installed app cannot open your photo gallery. Open this same page in your phone\'s browser (sign in there once), add the photos, and they appear here and for all viewers.': 'انسٹال شدہ ایپ آپ کی فوٹو گیلری نہیں کھول سکتی۔ یہی صفحہ فون کے براؤزر میں کھولیں (وہاں ایک بار سائن اِن کریں)، تصاویر شامل کریں، وہ یہاں اور سب ناظرین کو نظر آئیں گی۔',
    'Press Share on the Teams screen first, so this tournament is online.': 'پہلے ٹیمز اسکرین پر شیئر دبائیں تاکہ یہ ٹورنامنٹ آن لائن ہو جائے۔',
    'Press Share on the Teams screen first, then add photos on your website.': 'پہلے ٹیمز اسکرین پر شیئر دبائیں، پھر ویب سائٹ پر تصاویر شامل کریں۔',
    'Some scores are not uploaded yet. Sign in as the organiser to send them to viewers.': 'کچھ اسکور ابھی اپ لوڈ نہیں ہوئے۔ ناظرین تک بھیجنے کے لیے بطور منتظم لاگ اِن کریں۔',
    'Not online yet: sign in so other people can see this match': 'ابھی آن لائن نہیں: لاگ اِن کریں تاکہ دوسرے لوگ یہ میچ دیکھ سکیں',
    'Show this match to everyone': 'یہ میچ سب کو دکھائیں', 'Sign in as the organiser first. Until then, only this phone can see the match.': 'پہلے بطور منتظم لاگ اِن کریں۔ اس وقت تک صرف یہی فون میچ دیکھ سکتا ہے۔',
    'This match is now visible to everyone': 'یہ میچ اب سب کو نظر آ رہا ہے',
    'v': 'بمقابلہ', 'Install the update and reload': 'اپ ڈیٹ لگائیں اور دوبارہ لوڈ کریں', 'Later': 'بعد میں', 'A new version is available.': 'نیا ورژن دستیاب ہے۔'
  };
  const UNITS = { run: 'رن', runs: 'رنز', wicket: 'وکٹ', wickets: 'وکٹیں', ball: 'گیند', balls: 'گیندیں', over: 'اوور', overs: 'اوورز', team: 'ٹیم', teams: 'ٹیمیں', player: 'کھلاڑی', players: 'کھلاڑی', match: 'میچ', matches: 'میچز' };

  let lang = 'en', auto = true;
  try { const p = JSON.parse(localStorage.getItem(KEY) || '{}'); if (p.lang === 'ur') lang = 'ur'; if (p.auto === false) auto = false; } catch (e) { /* no storage: defaults */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ lang, auto })); } catch (e) { /* ignore */ } };

  /* Translates one piece of the app's own text. Unknown text is left as it is. */
  function piece(s) {
    if (lang !== 'ur') return s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), core = m[2];
    if (!core) return s;
    return m[1] + one(core) + m[3];
  }
  function one(c) {
    if (UR[c]) return UR[c];
    if (c.indexOf(' · ') > 0) return c.split(' · ').map(x => one(x.trim())).join(' · ');
    let r;
    if ((r = c.match(/^(\d+) (run|runs|wicket|wickets|ball|balls|over|overs|team|teams|player|players|match|matches)$/))) return r[1] + ' ' + UNITS[r[2]];
    if ((r = c.match(/^(4s|6s) (\S+)$/))) return (r[1] === '4s' ? 'چوکے ' : 'چھکے ') + r[2];
    if ((r = c.match(/^(\d+)-over match$/))) return r[1] + ' اوور کا میچ';
    if ((r = c.match(/^need (\d+) from (\d+) balls$/))) return `${r[1]} رنز درکار، ${r[2]} گیندوں میں`;
    if ((r = c.match(/^Extras (\d+) \(wd (\d+), nb (\d+), b (\d+), lb (\d+)\)$/))) return `اضافی ${r[1]} (وائیڈ ${r[2]}، نو بال ${r[3]}، بائی ${r[4]}، لیگ بائی ${r[5]})`;
    if ((r = c.match(/^([A-Za-z][A-Za-z' -]*?)\s+([\d.\-/*()%: ]+[\d)%*]?)$/)) && UR[r[1]]) return UR[r[1]] + ' ' + r[2];
    if ((r = c.match(/^([A-Za-z][A-Za-z' -]*?): ?(.*)$/)) && UR[r[1]]) return UR[r[1]] + ': ' + one(r[2]);
    return c;
  }

  /* Walks a freshly drawn part of the page. Text between markers is data and is kept; the rest is translated. */
  function dom(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(n => {
      const v = n.nodeValue;
      if (v.indexOf(OPEN) < 0 && lang !== 'ur') return;
      let out = '', last = 0, m;
      MARKED.lastIndex = 0;
      while ((m = MARKED.exec(v))) { out += piece(v.slice(last, m.index)) + m[1]; last = m.index + m[0].length; }
      out += piece(v.slice(last));
      if (out !== v) n.nodeValue = out;
    });
    root.querySelectorAll('*').forEach(el => {
      for (const a of Array.from(el.attributes)) {
        const v = a.value;
        if (v.indexOf(OPEN) >= 0) el.setAttribute(a.name, v.replace(ANY, ''));
        else if (lang === 'ur' && (a.name === 'placeholder' || a.name === 'aria-label' || a.name === 'title') && UR[v]) el.setAttribute(a.name, UR[v]);
      }
    });
    if (root.nodeType === 1 && root.querySelectorAll) root.querySelectorAll('textarea').forEach(t => { if (t.value.indexOf(OPEN) >= 0) t.value = t.value.replace(ANY, ''); });
  }
  const mark = s => OPEN + s + CLOSE;
  const apply = () => {
    const d = document.documentElement;
    d.lang = lang; d.dir = lang === 'ur' ? 'rtl' : 'ltr'; d.classList.toggle('ur', lang === 'ur');
    if (root.Media) root.Media.setLocale(lang === 'ur' ? 'ur-PK-u-nu-latn' : undefined);
  };
  root.Lang = {
    mark, dom, apply, piece,
    t: s => piece(String(s)),
    get: () => lang, set: l => { lang = l === 'ur' ? 'ur' : 'en'; save(); apply(); },
    auto: () => auto, setAuto: v => { auto = !!v; save(); },
    count: () => Object.keys(UR).length
  };
})(window);
