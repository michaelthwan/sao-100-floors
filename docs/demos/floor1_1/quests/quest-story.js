// 回程那一頁。舊檔只記錄完成幾步，請保留每個既有步驟的順序。AI 協作，human_reviewed: false。
(() => {
const main = [
  { id:'lunch', title:'送午餐', level:1, from:'mira', give:'bread_box', need:{ bread_box:1 }, col:60, xp:120,
    about:'米菈數了兩份午餐。今天西北門只有拉爾夫一個人值班。',
    label:'妳剛才數了兩份耶', intro:['一、二……你別偷數。多那份不是給他的。','能幫我送到西北門嗎？拉爾夫一看到紙袋就懂了。','沿廣場西北邊的大街走。怕迷路就看左上的箭頭。'],
    hint:'西北門底下，穿盔甲、肚子叫得最大聲的那個。',
    steps:[{ id:'deliver', type:'deliver', who:'ralf', text:'到西北門，送午餐給拉爾夫', label:'米菈託我送午餐來',
      lines:['報告。今天有個人，走出城三步就跑回來了。','這袋給他。上頭畫了回城的路，吃完還能用。','剛剛他又試了一次。這次，四步。'] }],
    echoes:[{ who:'mira', lines:['他走了四步？那得把路畫長一點了。'] }] },

  { id:'letter', title:'給村長的信', level:2, from:'ralf', after:'lunch', give:'letter', need:{ letter:1 }, col:120, xp:180,
    about:'換班表背面留著一句話。拉爾夫把信封好了，手還捏著一角。',
    label:'還有什麼要我順路帶嗎？', intro:['這封信，請交給霍倫卡的蓋瑞特村長。','是換班表。背面……我替剛才那個人問了件事。','出門跟著土路走。草原上的野豬，您不動手，牠就不追。'],
    hint:'沿土路走到霍倫卡。想練劍的話，我有件差事。',
    steps:[{ id:'deliver', type:'deliver', who:'gerrit', text:'沿土路到霍倫卡，把信交給蓋瑞特', label:'西北門的換班表，背面還有字',
      lines:['「回程的牛奶車，能不能載人？」','空車回城，當然能。寫這麼小，差點就漏了。','先去西邊村屋看看吧。今天車子得等那家的孩子退燒。'] }],
    echoes:[{ who:'ralf', lines:['報告。現在每輛回城的牛奶車，都會空一個位子。'] }] },

  { id:'cure', title:'森林的秘藥', level:2, from:'wife', after:'letter', need:{ herb:3, ovule:1 }, token:'ovule', col:300, xp:300, item:'anneal_blade',
    about:'孩子燒了三天。來敲門的人都問劍放在哪。她媽媽一個人守著鍋。',
    label:'鍋裡的水快乾了', intro:['啊！我忘了添水。你也來問那把劍嗎？','……你願意幫忙？西邊林子裡，要三株月見草、一顆胚珠。','找頭上開紅花的那株小食人花。放慢腳步，別嚇著牠。'],
    hint:'兩樣都在村子西邊的樹林。月見草會發亮。紅花要用走的靠近。',
    steps:[
      { id:'herb', type:'gather', place:'herb', n:3, text:'到霍倫卡西林採月見草' },
      { id:'ovule', type:'gather', place:'bloom', n:1, text:'慢慢走近開紅花的小食人花，取下胚珠' },
      { id:'return', type:'deliver', who:'wife', text:'回村屋，把藥材交給婦人', label:'藥材都齊了。我來添水',
        lines:['謝謝。火再小一點……聽，她在說夢話。','她說，等她好了，要坐牛奶車去看鐘塔。','劍你拿去吧。回廣場遇到奧斯溫，替我問問哪條路比較平。'] }],
    echoes:[{ who:'wife', lines:['她一醒就說，那個幫忙添水的人，怎麼沒留下來吃飯？'] }] },

  { id:'chart', title:'老地圖師的舊圖', level:3, from:'oswin', after:'cure', give:'old_chart', need:{ old_chart:1 }, col:180, xp:700,
    about:'情報販子的手冊傳到了廣場。封測時的塔門，和奧斯溫四十年前畫的不太一樣。',
    label:'你畫過到鐘塔的路嗎？', intro:['帶孩子來就走牛奶車那條。嘿，拿錯了，這張是迷宮塔。','你看，封測的手冊畫了兩個鎖孔。我這張，三個。','出北門，過山谷。把它拿去托爾巴納，給探路隊的伊凡瞧瞧。'],
    hint:'出北門，沿大路過山谷。看見風車就往那兒走。',
    steps:[{ id:'deliver', type:'deliver', who:'ivan', text:'到托爾巴納，請伊凡比對舊圖', label:'你數數看，圖上有幾個鎖孔？',
      lines:['三個。這張也得改……等一下，邊上有小字。','第一道要牛鈴印，第二道要風塔印。第三道只畫了兩隻手。','你先去梅達伊問諾拉。我去把發出去的圖一張張改回來。'] }],
    echoes:[{ who:'oswin', lines:['哪天你畫完自己的圖，借我看看。我還想再改一次。'] }] },

  { id:'bell', title:'湖邊的牛鈴', level:3, from:'nora', after:'chart', need:{ cowbell:1 }, token:'cowbell', col:150, xp:900, item:'seal_bell',
    about:'諾拉得先把牛趕回來，才能離開牧場取印。領頭牛的鈴掉在湖邊，卻沒人聽見響聲。',
    label:'探路隊想借牛鈴印', intro:['借呀。等我點完牛……怎麼又少了兩頭？','領頭那隻的鈴掉了。東南邊湖岸有道黃光，你替我瞧瞧。','奇怪，那麼大一顆鈴掉下來，怎麼會沒人聽見？'],
    hint:'往村子東南走，沿著水邊找。黃銅的，會反光。',
    steps:[
      { id:'find', type:'find', place:'bell', n:1, text:'到梅達伊東南湖岸找牛鈴' },
      { id:'return', type:'choose', who:'nora', text:'回牧場，問諾拉鈴舌上的布', choices:[
        { id:'pay', short:'收酬勞', label:'解開布，試一聲。收下酬勞', lines:['噹！……啊，我想起來了。是我自己綁的。','昨晚岸邊有個人，抱著劍睡著了。難得睡著嘛。','來，酬勞跟牛鈴印。下一枚在雷傑爾，找賈米拉。'] },
        { id:'gift', short:'買鹽', label:'先別搖。錢留著給牛買鹽', reward:{ col:0, bag:{ milk:3 } }, lines:['你也看到那個睡在岸邊的人了？布是我綁的。','錢我留下。這三瓶牛奶，你幫我分掉。','還有牛鈴印。下一枚在雷傑爾，問賈米拉。'] },
      ] }],
    echoes:[{ who:'nora', pick:'pay', lines:['昨天那個人，今天跟著鈴聲走回來吃早飯了。'] },
      { who:'nora', pick:'gift', lines:['你出錢買的鹽，牛很喜歡。那個睡著的人也分了一小撮煮湯。'] }] },

  { id:'wind', title:'風往哪裡吹', level:4, from:'jamila', after:'bell', need:{ wind_note:3 }, token:'wind_note', col:200, xp:1250, item:'seal_wind',
    about:'井裡的風停了。賈米拉照著老圖調整風塔，塔口卻一直對著背風處。',
    label:'能借探路隊風塔印嗎？', intro:['印就壓在轉盤底下。塔口轉對方向才拔得出來。','村門、西邊羊圈、北邊屋後，各有一支風桿。','幫我看布條。誰拉得最直，塔口就朝誰。'],
    hint:'三支風桿，村門、西面羊圈、北面屋後。看哪條布拉得最直。',
    steps:[
      { id:'find', type:'find', place:'wind', n:3, text:'查看雷傑爾三支風桿的布條' },
      { id:'return', type:'choose', who:'jamila', text:'告訴賈米拉，哪裡的風最強', choices:[
        { id:'gate', retry:true, label:'村門旁', lines:['那條布都垂下來了。再想想，哪一條繃得最緊？'] },
        { id:'pen', retry:true, label:'西面羊圈旁', lines:['那裡風小，布只飄了一下。哪條布會啪啪響？'] },
        { id:'north', label:'北面屋後', lines:['北面！老圖上可沒這排新屋。來，推一把。','聽見沒？井在喘氣。風塔印給你。','回托爾巴納找伊凡吧。叫他把圖上的箭頭也轉過來。'] },
      ] }],
    echoes:[{ who:'jamila', lines:['昨天我在塔口晾衣服。早上起來，少了一隻襪子。'] }] },

  { id:'roll', title:'回程那一頁', level:4, from:'ivan', after:'wind', col:220, xp:1400,
    about:'會議快開始了。手冊最後一頁空著，劇場門口有人一直翻，一直翻。',
    label:'最後一頁怎麼沒印？', intro:['前面都寫怎麼上去。他剛才問我，走散了要怎麼回來。','我把紙用完了。等等……你聞聞這張。','西北門送來的麵包袋。背面還能畫。你選個集合點，我抄。'],
    steps:[
      { id:'vote', type:'choose', who:'ivan', text:'和伊凡選一個集合點', choices:[
        { id:'stage', short:'舞台', label:'劇場的舞台，喊一聲大家都聽得見', effect:'在舞台試喊隊名', lines:['去舞台前喊一聲「回家」。我在這裡聽。'] },
        { id:'bridge', short:'吊橋', label:'兩座高台間的橋，兩邊都看得見', effect:'從吊橋辨認風車', lines:['站到橋中央看看。哪一座風車最容易認？'] },
      ] },
      { id:'test', routes:{
        stage:{ type:'reach', place:'stage', route:'選舞台', text:'走到舞台前，試喊「回家」', lines:['最後一排有人站了起來。過了兩秒，他小聲答了聲「好」。'] },
        bridge:{ type:'reach', place:'bridge', route:'選吊橋', text:'走到吊橋中央，找最近的風車', lines:['橋面輕輕晃。西邊的風車每轉一圈，橋上的人就多指一次。'] },
      } },
      { id:'copy', type:'talk', who:'ivan', text:'回托爾巴納的噴水廣場，把記號畫給伊凡', label:'把回程圖畫在這一面吧',
        lines:['這圈油印剛好，拿來圈集合點。','我會在集合點等最後一個人。你去塔前找葛蕾塔。'] }],
    echoes:[{ who:'ivan', pick:'stage', lines:['暗號改成「回家」了。現在一喊，連最後一排都會答。'] },
      { who:'ivan', pick:'bridge', lines:['橋的兩頭各排了一個人。風吹走手冊，就看他們往哪裡指。'] }] },

  { id:'door', title:'封住的門', level:5, from:'greta', after:'roll', need:{ seal_bell:1, seal_wind:1 }, col:300, xp:1550, item:'third_plate',
    about:'塔門上有三道鎖。葛蕾塔已經把手伸進第三道鎖的凹槽，等著另一端的人。',
    label:'我帶來兩枚印了', intro:['手別抖。兩枚印你來放，另一頭我來拉。','上台階，穿過大廳。聽到第三聲才鬆手。'],
    hint:'上台階，走到大廳盡頭。等我拉，別急著鬆手。',
    steps:[{ id:'open', type:'deliver', place:'door', text:'到大廳盡頭，放上兩枚印', label:'放上兩枚印',
      lines:['兩枚印一前一後亮起。喀、喀。','等了好一會兒，門的另一側也響了一聲。','銅牌滑落掌心。背面多了一道淺痕，像有人用指甲劃過。'] }],
    echoes:[{ who:'greta', lines:['第三聲慢了點。我得空出一隻手，接住你那邊掉下來的東西。'] }] },

  { id:'returnpath', title:'留給下一隊', level:5, from:'greta', after:'door', col:270, xp:2000,
    requires:'maze', wait:'迷宮內部載入後才開放',
    about:'有人在銅牌上刻了一道痕，跟麵包袋上的回程箭頭一模一樣。把它帶到守層房門前。',
    label:'這道刻痕是做什麼的？', intro:['拇指壓住它。就算燈熄了，也知道箭頭朝哪。','過第一間哨室，進苔廊往東。先去休息室，再上西邊的階梯。','到青銅門就停。替下一隊留下回去的路。'],
    steps:[
      { id:'turn', type:'reach', place:'turn', text:'過第一哨室，到苔廊轉角', lines:['你在牆角留了第一道記號。回頭看，箭頭正對入口。'] },
      { id:'rest', type:'reach', place:'rest', text:'沿苔廊往東，轉北進休息室', lines:['牆上有人用指尖抹掉灰，寫了四個字。先喘口氣。'] },
      { id:'end', type:'reach', place:'bronze', text:'過第二哨室，往西上階，到青銅門前', lines:['你把圖壓在門前。油印旁有人補了小字。「回去的車，還有位子。」'] }],
    echoes:[{ who:'ralf', lines:['報告。今天從塔前回來的人，手上都有半個麵包袋。'] },
      { who:'greta', lines:['剛才有人一路摸著箭頭走回來。手指黑的，人好好的。'] }] },

  { id:'lord', title:'沒人寫的那一頁', level:7, from:'ivan', after:'returnpath', need:{ lord_fang:1 }, col:1500, xp:1600, item:'midnight_coat',
    requires:'lord', wait:'青銅門後還沒有動靜',
    about:'伊凡的手冊印到第三十九頁。第四十頁是守層房的領主，他一直留白，不肯印。',
    label:'第四十頁怎麼是空的？', intro:['有人給過我一頁。寫得很細，連牠最後會換彎刀都有。','可是寫的人，沒有一個親眼看過。都是聽說，聽說，再聽說。','我印了，就會有人照著站。……你去看一眼。記住牠最後拿的是什麼，然後走回來。'],
    hint:'青銅門會為你打開。地上亮起紅圈就離開那一塊。牠丟掉盾之後，別再照原來的節奏閃。打不過就退出門外，牠不會追。',
    steps:[
      { id:'enter', type:'reach', place:'throne', text:'推開青銅門，走進王座廳', lines:['門很重，卻一點聲音也沒有。有人替它上過油。','火盆一直燒著。牠早就聽見你了。'] },
      { id:'hunt', type:'hunt', place:'lord', n:1, text:'打倒狗頭人領主，看清楚牠最後換了什麼' },
      { id:'page', type:'choose', who:'ivan', text:'回托爾巴納的噴水廣場，告訴伊凡第四十頁該寫什麼', choices:[
        { id:'truth', short:'寫下看見的', label:'是長刀，不是彎刀', lines:['……長刀。整頁都錯了。','還好沒印。照彎刀的距離站，第一排全會倒下。','我改成：「牠丟掉盾的時候，先退五步。」下面寫誰的名字？……好，寫「看過的人」。'] },
        { id:'blank', short:'留一行空白', label:'寫一半，剩下的留白', lines:['留白？','……我懂了。寫滿了，人就只看紙，不看牠。','那我印：「牠最後會換武器。是什麼，請你自己看清楚，回來告訴下一個人。」'] } ] }],
    echoes:[
      { who:'ivan', pick:'truth', lines:['今天有四十個人在門前站好。我喊「五步」，沒有一個人問為什麼。'] },
      { who:'ivan', pick:'blank', lines:['空白那一行，已經有人用鉛筆填了。底下又有人劃掉，填得更準。'] },
      { who:'greta', lines:['青銅門今天開了三次。每次出來的人數，都跟進去的一樣。我有數。'] },
      { who:'ralf', lines:['報告。第二層有人寄信回來，說那邊的牛很大。'] },
      { who:'hanna', time:'night', lines:['燈還是照點。上去的人多了，回來喝湯的也多了。'] }] },
];
const door = { look:'門上有三個凹槽。兩枚印的大小剛好吻合。', locked:'門封得很緊。三個凹槽都是空的。', read:'牛鈴守第一道。風塔守第二道。第三道，要兩隻手。', done:'兩枚印還亮著。凹槽裡，留著跟銅牌背面一樣的刻痕。' };
Object.assign(globalThis.floor1QuestBook, { main, door });
})();
