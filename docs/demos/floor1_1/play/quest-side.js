// 支線按故事分組。選項 id 會寫入存檔，同一任務內保持唯一。AI 協作，human_reviewed: false。
globalThis.floor1QuestBook.side = [
  { id:'boars', title:'衛兵的護手', line:'出城', level:2, from:'ralf', after:'lunch', need:{ boar_hide:3 }, col:150, xp:140,
    about:'拉爾夫的護手只破了一小塊。他卻要三張完整的皮，還問你想不想學怎麼閃開。',
    label:'想練劍。有什麼差事嗎？', intro:['護手破了，想請您帶三張野豬堅皮回來。','先挑落單的。你不出劍，牠就不會衝過來。','背鬃一紅就往旁邊閃。等牠停下來喘氣，再靠近。'],
    hint:'野豬在西北門外的草原。別貪刀，閃到側面才安全。',
    steps:[
      { id:'hunt', type:'hunt', place:'herd', n:3, text:'到西北草原收集野豬堅皮' },
      { id:'return', type:'deliver', who:'ralf', text:'把三張堅皮交給西北門的拉爾夫', label:'三張都在這裡。用得完嗎？',
        lines:['一張補護手，兩張包木劍。','有個人願意出城四步，說第五步想帶劍。','報告。明天起，西北門開課。'] }],
    echoes:[{ who:'ralf', lines:['第一堂課，練習收劍。結果他一直收，我一直撿。'] }] },

  { id:'ink', title:'不敢署名的人', line:'手冊', level:2, from:'man', after:'lunch', col:90, xp:120,
    about:'抄手冊的人把自己的名字剪掉了。剪下來的小紙條，還夾在指縫裡。',
    label:'這本少了一角', intro:['你眼睛很利欸。那裡本來有我的名字。','「封測玩家」這四個字，現在不太好聽。大家說，我們第一天就先跑了。','紙是多恩給的。他說不用錢，可是我看見他在記帳。幫我問問，我到底欠多少？'],
    hint:'多恩的雜貨攤在廣場上，麵包攤對面。',
    steps:[
      { id:'ask', type:'talk', who:'dorn', text:'到廣場雜貨攤，問多恩紙張的帳', label:'小滿欠你多少紙錢？',
        lines:['欠？……你看，這本。三百二十張，兩瓶墨。','旁邊寫的是「收到」，不是「欠」。','每賣一盞提燈，我就問客人怎麼走來的。他們都說，照那本冊子。'] },
      { id:'sign', type:'choose', who:'man', text:'回西北門，告訴小滿帳本上寫了什麼', choices:[
        { id:'pen', short:'署筆名', label:'簽個名吧。寫錯了，大家才知道找誰改', lines:['那就寫「小滿」。反正本來也不是真名。','好了。手有點抖，看起來像「小漏」。','算了，挺準的。漏掉的地方，叫他們來找我。'] },
        { id:'date', short:'只寫日期', label:'不用名字。寫哪一天走過就好', lines:['日期……對。路會變，日期不會騙人。','「第三十一日。走過，沒事。」這樣行嗎？','欸，好像比名字可靠。'] } ] }],
    echoes:[{ who:'man', pick:'pen', lines:['今天有人拿著冊子來罵我，說第七頁畫反了。我好高興。'] },
      { who:'man', pick:'date', lines:['有人在我的日期下面，補了他自己的。現在一頁有六個日期。'] },
      { who:'ivan', pick:'pen', lines:['新到的手冊，角落都簽了「小漏」。這人是誰啊？'] },
      { who:'ivan', pick:'date', lines:['新到的手冊每頁都有日期。三十七頁，我全對過了。'] }] },

  { id:'crust', title:'麵包邊', line:'鎮上', level:2, from:'mira', after:'lunch', col:60, xp:120, bag:{ black_bread:2 },
    about:'一袋麵包邊放在攤子底下。米菈不賣，也不准別人丟。',
    label:'底下那袋怎麼不賣？', intro:['那是切剩的邊。昨天放著放著，少了一半。','不是老鼠啦。老鼠不會把袋口折好。','我不是要抓人。你去問問漢娜，她那邊有沒有人晚上沒下來吃飯？'],
    hint:'漢娜的旅館在北門裡面，沿大路往北走。',
    steps:[
      { id:'ask', type:'talk', who:'hanna', text:'到北門旅館，問漢娜誰沒下來吃飯', label:'有沒有客人沒下來吃晚飯？',
        lines:['二樓最裡面那間。三個孩子，輪流下來說「吃過了」。','錢只夠付房錢。我少收一點，他們就硬把整條走廊掃了。','麵包邊啊……難怪。掃得乾乾淨淨，就漏了門縫那一點碎屑。'] },
      { id:'bake', type:'choose', who:'mira', text:'回麵包攤，和米菈商量下一爐', choices:[
        { id:'crisp', short:'烤脆', label:'烤脆一點，放得久', lines:['脆的好！躲在被子裡吃會有聲音。……嗯，那就別讓他們躲了。','我多撒一把糖。袋口就照他們的折法折。','不寫名字，寫「請試吃」。他們一定會來講好不好吃。'] },
        { id:'soup', short:'煮湯', label:'給漢娜煮湯，大家一起吃', lines:['麵包湯！我爸以前收攤都煮這個。','湯得在長桌上喝，端不上樓。漢娜會說鍋子太重，她最會了。','你等著看。第一碗喝完，就會有人問第二碗。'] } ] }],
    echoes:[{ who:'mira', pick:'crisp', lines:['最小的那個來了，一本正經地說「糖可以再多」。我請他當試吃員！'] },
      { who:'mira', pick:'soup', lines:['漢娜說鍋子又見底了。我現在每天多切一條，邊特別厚。'] },
      { who:'hanna', pick:'crisp', lines:['二樓現在每天早上都喀滋喀滋的。'] },
      { who:'hanna', pick:'soup', lines:['昨晚長桌坐滿了。三個孩子搶著洗碗，摔破一個。沒事，我碗多。'] }] },

  { id:'missing', title:'點名', line:'鎮上', level:2, from:'irene', after:'letter', col:80, xp:160,
    about:'生命之碑上有一萬個名字。艾琳手上那張紙條，寫著怎麼找都找不到的一個。',
    label:'妳在找誰的名字？', intro:['有個人每天都來，只問一句：「碑上有沒有他？」他自己不敢去看。','他寫給我的名字，碑上沒有。我不知道這算不算好消息。','黑鐵宮在廣場南邊。能替我再看一次嗎？他說，那個人打字很快，常常打錯。'],
    hint:'生命之碑在黑鐵宮裡，穿過大門一直往裡走。',
    steps:[
      { id:'look', type:'reach', place:'monument', text:'到黑鐵宮，在生命之碑上找名字', lines:['找到了。差一個字母。他把自己的名字也打錯了。','名字上有一道橫線。旁邊刻著，第九日。'] },
      { id:'tell', type:'choose', who:'irene', text:'回教堂，告訴艾琳', choices:[
        { id:'typo', short:'說出錯字', label:'找到了。他連自己的名字都打錯', lines:['……是嗎。','我說給他聽。他先笑出來，笑了好久，然後才坐下。','他說要照錯的那個字記。改對了，就不像他了。'] },
        { id:'joke', short:'先問他', label:'先別說哪一天。問他，朋友會怎麼笑他', lines:['我照你說的問了。他想了很久。','「他會說，你怎麼比我還慢。」','然後他自己走去黑鐵宮了。沒有要我陪。'] } ] }],
    echoes:[{ who:'irene', pick:'typo', lines:['他今天帶了花。卡片上的名字，還是錯的那個。'] },
      { who:'irene', pick:'joke', lines:['他還是每天來。現在改講那個人的糗事給我聽。'] },
      { who:'hanna', lines:['有個客人昨晚第一次下樓。說他朋友打字很快，老是打錯。整桌都在笑。'] }] },

  { id:'lamp', title:'隔夜的燈', line:'鎮上', level:2, from:'hanna', after:'missing', need:{ lamp_glass:1 }, col:100, xp:140,
    about:'旅館門口有一盞燈，天亮了也沒熄。',
    label:'天亮了，燈還亮著', intro:['我知道。油錢我付得起。','頭一晚，有十一個人說「馬上回來」。回來了九個。','燈罩裂了，風一吹就滅。你幫我問多恩，有沒有多的玻璃。'],
    hint:'多恩在廣場。他嘴上說沒有，你就多等一下。',
    steps:[
      { id:'glass', type:'talk', gain:'lamp_glass', who:'dorn', text:'到廣場，問多恩有沒有燈罩玻璃', label:'漢娜的燈罩裂了',
        lines:['……拿去。這片剛好。','怎麼會剛好？上個月量的。她每次說不用，我就先把尺寸記下來。','別說是我量的。說撿到的。'] },
      { id:'hang', type:'choose', who:'hanna', text:'回旅館，和漢娜決定燈放哪裡', choices:[
        { id:'gate', short:'門口', label:'掛回門口，讓外面的人看得見', lines:['對，就掛那裡。轉角一過來就看得見。','撿到的？撿得真準，連螺絲孔都對得上。','……好了。今晚風再大也不怕。'] },
        { id:'table', short:'長桌', label:'放在長桌上，讓大家看得見彼此', lines:['放裡面啊……那外面那兩個怎麼辦？','你說得也對。回來的這九個，也都沒睡好。','我把窗簾拉開。這樣兩邊都看得見。'] } ] }],
    echoes:[{ who:'hanna', pick:'gate', time:'night', lines:['你看，有人遠遠就跑起來了。看到燈的人都會跑。'] },
      { who:'hanna', pick:'table', time:'night', lines:['有人在燈下抄地圖，有人在燈下打瞌睡。都挺好的。'] },
      { who:'hanna', time:'morning', lines:['燈我還是沒熄。順手而已。'] },
      { who:'dorn', lines:['燈罩的事，她跟我說謝謝了。……她怎麼會知道？'] }] },

  { id:'roots', title:'留一截根', line:'霍倫卡', level:3, from:'fenn', after:'cure', col:140, xp:200,
    about:'西林邊上的月見草被人連根拔走，土還是濕的。',
    label:'這裡的藥草怎麼少了一片？', intro:['你看這個洞。會採藥的都留根，這是用手挖的。','不像壞人。旁邊的小苗，他都繞開了。','泥腳印往田那邊去。你替我問問托馬。我去問，會吵起來。'],
    hint:'托馬在村子東邊的田裡。',
    steps:[
      { id:'ask', type:'talk', who:'tomas', text:'到霍倫卡東邊的田裡，問托馬', label:'你鞋子上沾了林子裡的泥',
        lines:['……被你看到了。我不是要拿去賣。','那孩子發燒那天，來回林子要半天。我就想，種在村裡多好。','可是種一棵死一棵。你採過，它們到底喜歡哪裡？'] },
      { id:'teach', type:'choose', who:'tomas', text:'告訴托馬，月見草都長在哪裡', choices:[
        { id:'sun', retry:true, label:'太陽最大的地方', lines:['我就是種在那裡。中午一到，全趴下了。你再想想？'] },
        { id:'shade', short:'樹蔭', label:'樹蔭底下，要有落葉', lines:['樹蔭……喔！井邊那棵老樹底下！','落葉我去掃。不對，是不掃。','你跟芬恩說，根我還他。他要罵，就來井邊罵。'] },
        { id:'wet', retry:true, label:'水溝旁邊', lines:['水溝邊我試過。根爛得比葉子還快。你再想想？'] } ] },
      { id:'back', type:'talk', who:'fenn', text:'回西林，把托馬的話帶給芬恩', label:'他想把藥草種在井邊',
        lines:['井邊那棵樹？……土倒是對的。','這傢伙，怎麼不早說。我有一整包種子。','你看著吧，他一定會澆太多水。'] }],
    echoes:[{ who:'tomas', lines:['芬恩每天都來罵我澆太多水。已經活了四棵。'] }, { who:'wife', lines:['井邊那排小黃花，晚上會亮。孩子趴在窗口數。'] }, { who:'fenn', lines:['第五棵也活了。我沒跟他說，他會更愛澆水。'] }] },

  { id:'salt', title:'鹽罐裡的字', line:'霍倫卡', level:3, from:'wife', after:'cure', give:'salt_jar', col:120, xp:180,
    about:'孩子退燒了。她醒來的第一件事，是要還村長一罐鹽。',
    label:'孩子醒了嗎？', intro:['醒了，還會跟我頂嘴。她說生病前借了村長一罐鹽，要馬上還。','罐子給你。她自己封的，交代不准打開。','……我知道。我也好想打開。'],
    hint:'蓋瑞特村長在村子中間的路口。',
    steps:[
      { id:'give', type:'talk', take:'salt_jar', who:'gerrit', text:'把鹽罐拿給村長蓋瑞特', label:'還你的鹽',
        lines:['鹽？我沒借過鹽給她呀。','等等，罐底有刻字。二三得六，三三得九……','是乘法表。她怕燒壞了腦袋會忘記，就藏到別人家，好有人替她記著。'] },
      { id:'answer', type:'choose', who:'wife', text:'回村屋，把罐子的事告訴婦人', choices:[
        { id:'finish', short:'讓她補完', label:'第七排漏刻了。讓她自己補', lines:['她說是故意漏的，想看誰會發現。','騙人。她現在趴在桌上算，舌頭都伸出來了。','今天的湯，我多放了一點鹽。'] },
        { id:'school', short:'請她教', label:'村長想請她教其他孩子', lines:['她？她才……好，她一定說好。','她說一堂課收一顆糖，欠的可以用鹽抵。','你看，真的好了。會算帳了。'] } ] }],
    echoes:[{ who:'gerrit', pick:'school', lines:['今天上到七的乘法。老師忘了一題，全班都假裝沒聽見。'] },
      { who:'gerrit', pick:'finish', lines:['她來把第七排補上了。罐子還放我這裡，說要放到長大。'] }] },

  { id:'seat', title:'劇場最後一排', line:'托爾巴納', level:4, from:'ivan', after:'chart', col:160, xp:220,
    about:'四十四張票，四十三個人。伊凡數了三遍。',
    label:'你一直在數什麼？', intro:['座位。今晚要投票，誰去開門，誰留下來。','我排了四十四張椅子，每次都空一張。可是票，有四十四張。','劇場就在北邊。你去最後一排看看，我是不是把誰算漏了。'],
    hint:'圓形劇場在噴水廣場北邊。最後一排，最高的那圈。',
    steps:[
      { id:'look', type:'reach', place:'seats', text:'到圓形劇場，看看最後一排', lines:['最後一張椅子綁著一條細繩，一直牽到門外。','門外沒有人。石階上有一塊坐暖了的地方，繩子另一頭掛著一張投好的票。'] },
      { id:'decide', type:'choose', who:'ivan', text:'回噴水廣場，告訴伊凡那條繩子的事', choices:[
        { id:'rope', short:'留著繩子', label:'有人不敢進來。繩子留著吧', lines:['我還以為是誰的鞋帶。','那票算數。四十四張，一張沒少。','我換條粗的。綁緊一點，上面風大。'] },
        { id:'out', short:'搬張椅子', label:'搬一張椅子到門外，陪他坐', lines:['椅子搬出去？那座位表又要重畫……好啦，我畫。','我坐他旁邊。不說話就好，對吧？','我帶帳本去。他可以幫我看有沒有算錯。'] } ] }],
    echoes:[{ who:'ivan', pick:'rope', lines:['昨晚繩子動了兩下。兩下是贊成。我們現在都這樣投。'] },
      { who:'ivan', pick:'out', lines:['他開口了。他說我第三頁加錯了。……真的加錯了。'] }] },

  { id:'shore', title:'湖邊的回音', line:'梅達伊', level:4, from:'nora', after:'bell', col:130, xp:220, bag:{ milk:2 },
    about:'鈴找回來了。諾拉卻把它抱在懷裡，不肯搖。',
    label:'怎麼不把鈴掛回去？', intro:['太響了。搖了，牛會回來，睡在岸邊的人也會嚇醒。','我想約一種不嚇人的搖法。可是湖會把聲音還回來，像有兩個人在搖。','你去碼頭站著。我搖兩種，你聽哪一種回得清楚。'],
    hint:'碼頭在村子東南邊的湖岸。站在水邊聽。',
    steps:[
      { id:'listen', type:'reach', place:'shore', text:'到湖邊碼頭，聽諾拉搖鈴', lines:['噹、噹、噹。回音疊在一起，糊成一團。','噹——噹、噹。對岸慢了半拍。一長，兩短，清清楚楚。'] },
      { id:'tell', type:'choose', who:'nora', text:'回牧場，告訴諾拉哪一種清楚', choices:[
        { id:'fast', retry:true, label:'連搖三下', lines:['連我自己都聽不清，像鍋蓋掉在地上。你再想想？'] },
        { id:'long', short:'一長兩短', label:'一長兩短', lines:['一長，兩短。好，記住了。','長的是「回來」，短的是「吃飯」。','我去教領頭那隻。牠比人好教。'] } ] }],
    echoes:[{ who:'nora', lines:['昨天我搖了一長兩短。岸邊站起來三個人。我只認得一個。'] },
      { who:'greta', lines:['半夜聽見很遠的鈴。一長，兩短。……挺好記的。'] }] },

  { id:'fang', title:'不走的狼', line:'霍倫卡', level:3, from:'gerrit', after:'cure', requires:'wolf', wait:'草坡上還沒有狼', need:{ wolf_fang:3 }, col:220, xp:280,
    about:'以前狼只是路過。這幾晚，牠們守在草坡上不走。',
    label:'昨晚沒睡好？', intro:['狼。守在西南邊的草坡，叫了三晚。','您去趕一趟吧。三隻就好，剩下的會懂。','牠們會繞著您轉。別追，等牠撲過來再往旁邊閃。'],
    hint:'村子西南的草坡，或是西北的林子邊。',
    steps:[
      { id:'hunt', type:'hunt', place:'wolf', n:3, text:'到霍倫卡外的草坡，趕走灰狼' },
      { id:'return', type:'deliver', who:'gerrit', text:'把灰狼尖牙拿給蓋瑞特看', label:'草坡上安靜了',
        lines:['牙根一圈黃……這是老狼。','老了就被趕下山。難怪守著不走，牠們回不去。','我讓人把剩肉放在北邊林子口。有得吃，牠們就不必進村。'] }],
    echoes:[{ who:'gerrit', lines:['昨晚又叫了。遠多了。羊連頭都沒抬。'] }, { who:'tomas', lines:['村長每天往林子口送剩肉。我問他餵誰，他說餵鄰居。'] }] },

  { id:'vine', title:'會動的藤', line:'霍倫卡', level:4, from:'fenn', after:'roots', requires:'nepent', wait:'西林的藤還沒有動靜', need:{ nepent_stem:3 }, col:240, xp:300,
    about:'芬恩的袖子少了一截。他堅持是自己剪的。',
    label:'袖子怎麼了？', intro:['剪的。……好吧，是藤抽的。','不開花的那幾株會打人。藤往後一縮，就是要抽過來了。','幫我砍三根嫩莖，賽爾卡說那汁能止痛。紅花那株別碰，它膽子小。'],
    hint:'西林裡，沒有紅花的那幾株。',
    steps:[
      { id:'hunt', type:'hunt', place:'nepent', n:3, text:'到西林，砍下食人花嫩莖' },
      { id:'return', type:'deliver', who:'fenn', text:'把嫩莖交給芬恩', label:'三根，都還在滴水',
        lines:['別滴到手。……滴到了？那你今天不會痛了。','一根給賽爾卡，一根給村屋那家。','剩下這根，我拿來補袖子。……開玩笑的。'] }],
    echoes:[{ who:'selka', lines:['芬恩送來的嫩莖很新鮮。只是裡頭包著半截袖子。'] }, { who:'fenn', lines:['新袖子。這次離遠一點。'] }] },

  { id:'notches', title:'斧上的刻痕', line:'迷宮塔', level:5, from:'greta', after:'returnpath', requires:'trooper', wait:'哨室裡還沒有守衛', need:{ kobold_axe:3 }, col:320, xp:420,
    about:'葛蕾塔撿到一片斧刃。刃口的缺口很整齊，不像砍出來的。',
    label:'這片斧刃怎麼了？', intro:['你看這排缺口。一樣深，一樣寬。是磨上去的。','哨室裡的斧兵，每把斧頭都有。幫我多帶三片回來比一比。','牠們舉斧的時候會停一下。等斧頭落下，再往旁邊讓。'],
    hint:'塔裡的兩間哨室。過了休息室那間，人比較多。',
    steps:[
      { id:'hunt', type:'hunt', place:'trooper', n:3, text:'到迷宮的哨室，打倒斧兵，取回斧刃' },
      { id:'return', type:'deliver', who:'greta', text:'把斧刃拿給葛蕾塔比對', label:'三片，缺口的數目都不同',
        lines:['十一道，十九道，二十六道。……等等。','塔門是二十六天前開的。牠們在數日子。','休息室牆上也有人畫線，五條一捆。原來兩邊都在數。'] }],
    echoes:[{ who:'greta', lines:['我也開始畫線了。畫在帳篷柱子上。今天第二十七道。'] }] },

  { id:'crest', title:'哨兵的背面', line:'迷宮塔', level:6, from:'ivan', after:'notches', requires:'sentinel', wait:'第二哨室還沒有哨兵', need:{ kobold_crest:1 }, col:450, xp:640,
    about:'伊凡的地圖上，第二哨室旁邊有個空格。那裡站著一個從不離開的哨兵。',
    label:'地圖上這格為什麼空著？', intro:['因為沒人能站在那裡量完。有個穿甲的守在樓梯口。','別的守衛會換位置，只有牠不走。牠胸口有塊徽記，我想看背面。','長柄舉過頭頂時，普通的斬擊攔不住。用劍技打斷，或者退開。'],
    hint:'第二哨室西邊，樓梯前面。牠舉起長柄時別硬拚。',
    steps:[
      { id:'hunt', type:'hunt', place:'sentinel', n:1, text:'到第二哨室，打倒守樓梯的哨兵' },
      { id:'back', type:'choose', who:'ivan', text:'把徽記帶回圓形劇場，給伊凡看背面', choices:[
        { id:'map', short:'畫進地圖', label:'背面刻著樓梯，一共二十四級', lines:['二十四級。……牠連自己守的地方都量過了。','那這一格不用我量，抄牠的就好。','我會在圖邊寫上：「樓梯由守衛測量。」'] },
        { id:'return', short:'放回原處', label:'背面磨得很亮，像是常常摸', lines:['讓我看看。……邊都圓了。這得摸上好幾年。','那你帶回去，放在樓梯口。圖上這格，我就讓它空著。','有些地方，知道有誰站過就夠了。'] } ] }],
    echoes:[{ who:'ivan', pick:'map', lines:['新圖印好了。有人問我那行小字是不是印錯。'] }, { who:'ivan', pick:'return', lines:['上塔的人回來說，樓梯口多了塊徽記，沒人去撿。'] },
      { who:'greta', lines:['聽說伊凡為了一個哨兵，把圖重畫了一次。那個人啊。'] }] },
];
