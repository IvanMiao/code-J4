// Campus demo line drafted for owner review; other regions are still placeholders.
// 林夏: 台词 #emotion #vo #line:id     — dialogue (speaker from cast.yaml)
// @command args key=value             — staging / mechanics, awaited by the game
// Cats only ever meow out loud; the text box shows what they mean.

INCLUDE ming.ink
INCLUDE greybox.ink

VAR met_nika = false
VAR read_notice = false
VAR has_snack = false
VAR nika_trust = 0
VAR guard_asked = false
VAR found_coin = false
VAR made_wish = false
VAR rang_bell = false
VAR paw_stickers = 0
VAR paw_gate = false
VAR paw_avenue = false
VAR paw_library = false
VAR nika_quest = false
VAR nika_paw_told = false
VAR found_ming_leaf = false
VAR seen_proof_green = false
VAR archive_peeled = false
VAR demo_done = false

// ---------- 试玩线：校门 → 梧桐苑 → 图书馆 → 校史馆 ----------
// 找人委托 → 猫开口 → 收回三颗“图钉” → 掀开校史馆的门 → 夹层 → 线稿区。
// 【测绘】【辨色】【算账】是林夏脑内的职业习惯，写成不带说话人的旁白行。

=== intro ===
@fade out time=0
@bgm campus_afternoon fade=2
@ambience campus_day
@fade in time=1.2
林夏: 江城大学。上一次来，还是交毕业图纸。 #calm #line:intro_1
委托单上一共三行字。陆平，男，大四，三天没回宿舍。
委托人是他姐姐，电话里只说了一句——“他不是会乱跑的人。”
【算账】定金三百，找到人再结七百。七百够交半个月房租。
林夏: 先问门卫，再去梧桐苑的宿舍。 #calm #line:intro_2
-> END

=== gate_sign ===
校门上“江城大学”四个金字，被太阳晒得发烫。
【测绘】字是正的，字的影子也是正的。太阳明明在西边。
-> END

=== guard_booth ===
门卫室的窗户半开着，收音机在放评书。
{ guard_asked: -> radio }
~ guard_asked = true
林夏: 师傅，打听个人。陆平，大四的。 #calm #line:guard_booth_1
窗户里的人没抬头，把登记簿转了个方向，推到窗台上。
“陆平”这个名字，三天前进校一次。出校那一栏是空的。
窗户里飘出一句话——“人没出过这道门。别的我不知道。你去问那只猫，银的，白爪子，这会儿在图书馆喷泉边上晒太阳。”
林夏: 问……猫？ #shock #line:guard_booth_2
“它在这学校待得比我久。”
-> END
= radio
评书刚好说到“且听下回分解”。
登记簿还摊在窗台上。陆平，进一次，出零次。
-> END

=== dorm_door ===
宿舍楼门禁亮着红灯。门上用透明胶贴着一张便条。
“陆平的东西我没动。他课表最后一格写的不是课，是‘校史馆’三个字。——室友”
【测绘】校史馆在图书馆东边，隔一个院子。
-> END

=== notice_board ===
@sfx page_turn
公告栏上贴满了社团招新。角落里并排贴着两张启事。
“寻猫——尼卡，美国短毛，银虎斑加白，四只白爪子。脾气大，会自己开门。见到请勿投喂。——门卫室 老周”
“寻人——陆平，男，大四。”底下是一张黑白复印的照片。
【辨色】不是复印得淡。是照片里的人自己淡了。他衣服的灰和身后那堵墙的灰，只差一个色号。
~ read_notice = true
林夏: 一张找猫，一张找人。找猫的那张贴得高一点。 #calm #line:notice_board_1
-> END

=== kiosk ===
{ has_snack: -> sleepy }
看店的姑娘趴在收银台上，胸牌上写着“小姜”。旁边摆着一排小鱼干，五块钱一包。
* [买一包]
    ~ has_snack = true
    @give fish_snack
    小姜没抬头，一只手从胳膊底下伸出来，把找零推过柜台。
    林夏: 记在委托开销里。 #smile #line:kiosk_1
* [算了]
    林夏: 五块钱也是钱。 #calm #line:kiosk_2
- -> END
= sleepy
小姜还趴着。收银台上压着一张小票，最后一笔是三天前——红烧牛肉面，一桶。
-> END

=== nika_talk ===
{ met_nika: -> again }
@emote nika ?
尼卡: 喵。 #calm #line:nika_talk_1
{ read_notice:
    林夏: 银虎斑，白爪子。你就是启事上那位尼卡。 #calm #line:nika_talk_2
- else:
    林夏: 〔好胖的猫。｜〕这猫伙食不错。 #smile #line:nika_talk_3
}
尼卡: 喵——呜。 #annoyed #line:nika_talk_4
-> offer
= offer
+ [蹲下来，伸出手]
    ~ nika_trust += 1
    尼卡: 喵。 #calm #line:nika_talk_5
+ {has_snack} [拿出小鱼干]
    ~ nika_trust += 2
    @take fish_snack
    @emote nika ♥
    尼卡: 喵！ #smug #line:nika_talk_6
+ [还是别惹它了]
    尼卡: …… #annoyed #line:nika_talk_7
- ~ met_nika = true
{ nika_trust >= 1: -> speaks }
-> END
= speaks
@face nika linxia
尼卡: 行。你不像会给我惹麻烦的人。 #smug #line:nika_talk_8
@emote linxia !
林夏: ……？！ #shock #line:nika_talk_9
尼卡: 图书馆今天不开门。里面有东西在翻书。 #calm #line:nika_talk_10
尼卡: 你找的那个人不在里面。他现在比书页还薄，早从缝里滑到东边去了。 #calm #line:nika_talk_11
尼卡: 想跟过去，先帮我把三颗图钉收回来。银灰色，猫爪形。 #smug #line:nika_talk_12
尼卡: 校门口那棵树的背面一颗，超市的墙角一颗，这边花坛沿上一颗。我的爪子抠不动背胶。 #annoyed #line:nika_talk_13
~ nika_quest = true
尼卡: 喵。 #calm #line:nika_talk_14
@walk nika to=lib_steps
@face nika down
林夏: 刚才……是猫在说话吗？ #shock #vo #line:nika_12
-> END
= again
{ nika_trust < 1: -> retry }
{ not nika_quest: -> speaks }
{ paw_stickers >= 3 && not nika_paw_told: -> paw_secret }
{ nika_paw_told:
    尼卡: 校史馆。门的右下角。 #calm #line:nika_talk_15
    -> END
}
尼卡: 还差 {3 - paw_stickers} 颗。树背面，超市墙角，花坛沿。 #smug #line:nika_talk_16
-> END
= retry
尼卡: …… #annoyed #line:nika_talk_17
-> offer
= paw_secret
~ nika_paw_told = true
@emote nika ?
尼卡: 三颗都在你手上了。 #calm #line:nika_talk_18
尼卡: 那不是贴纸，是图钉。这所学校是一张画，哪里翘起来，我就钉哪里。 #smug #line:nika_talk_19
{ linu_paw_mark:
    林夏: 贴纸背面的纹路，跟经箱盖上的一模一样。你到底多大？ #shock #line:nika_paw_6
    尼卡: 没礼貌。猫只认路，不算岁数。 #annoyed #line:nika_paw_7
}
林夏: 那我刚才是……把钉子起了。 #shock #line:nika_talk_20
尼卡: 对。所以这张画现在是松的，该掀的地方掀得动了。 #smug #line:nika_talk_21
尼卡: 校史馆的门，右下角还有一颗。按住，别松手。一松手它就弹回去。 #calm #line:nika_talk_22
【算账】委托单上没写要掀开一所大学。尾款还是七百。
尼卡: 喵。 #calm #line:nika_talk_23
@walk nika to=from_archive speed=280
@hide nika
-> END

=== library_door ===
玻璃门上贴着告示——“内部整理，暂停开放。”
{ met_nika && nika_trust >= 1: -> hint }
-> END
= hint
门缝里，有一页纸自己翻了过去。
@sfx page_turn
【测绘】门缝两毫米。人过不去，纸过得去。
@emote linxia …
{ not found_ming_leaf:
    ~ found_ming_leaf = true
    门缝滑出一页《列仙传》，每个“仙”字都被啃成小洞，洞口透着石绿。 #line:lib_3
    页边朱批“此处全是假话”，夹着小陆的借书单。 #line:lib_4
    林夏: 〔明版？｜〕小陆借它做什么。 #shock #line:lib_8
- else:
    《列仙传》残页微微发烫，字洞里仍透着石绿。 #line:lib_5
}
* [凑近“仙”字空洞]
    @sfx page_turn
    墨香与水汽漫过眼前。 #line:lib_6
    @goto ming_canal_street player_start
    -> ming_intro
* [夹进测绘本]
    -> END


// ---------- Hidden spots: no hint bubble, a faint twinkle marks the unfound ones ----------

=== gate_bench_coin ===
{ found_coin: -> nothing }
~ found_coin = true
@sfx coin_pick
长椅底下的砖缝里，卡着一枚一元硬币。 #line:coin_1
@give coin
林夏: 今天运气不错。 #smile #line:coin_2
-> END
= nothing
长椅底下只有几片落叶。 #line:coin_3
-> END

=== gate_tree_paw ===
{ paw_gate: -> seen }
~ paw_gate = true
~ paw_stickers += 1
@sfx blip
树干背面贴着一张小小的银灰色猫爪贴纸。林夏把它揭了下来。
树干的影子跟着晃了一下，又停住了。
@give paw_sticker
-> paw_count
= seen
树干背面留着一个猫爪形的浅印，比周围的树皮新。
-> END

=== avenue_kiosk_paw ===
{ paw_avenue: -> seen }
~ paw_avenue = true
~ paw_stickers += 1
@sfx blip
超市侧墙的墙角，贴着一张银灰色的猫爪贴纸。林夏把它揭了下来。
整面墙发出很轻的一声，像纸张松开。
@give paw_sticker
-> paw_count
= seen
墙角留着一个猫爪形的浅印。墙好像比刚才往外鼓了一点。
-> END

=== library_planter_paw ===
{ paw_library: -> seen }
~ paw_library = true
~ paw_stickers += 1
@sfx blip
花坛边沿的瓷砖上，贴着一张银灰色的猫爪贴纸。林夏把它揭了下来。
花坛的边沿翘起了指甲盖大的一个角。林夏按了按，按不回去。
@give paw_sticker
-> paw_count
= seen
花坛边沿那个翘起来的角还翘着。
-> END

=== paw_count ===
{ paw_stickers >= 3: -> all }
{ nika_quest:
    林夏: 第 {paw_stickers} 颗。还差 {3 - paw_stickers} 颗。 #calm #line:paw_count_1
- else:
    林夏: 猫爪贴纸……第 {paw_stickers} 张了。不知道是谁贴的。 #calm #line:paw_count_2
}
-> END
= all
@emote linxia !
{ nika_quest:
    林夏: 三颗齐了。回图书馆找那只猫。 #calm #line:paw_count_3
- else:
    林夏: 三张了。爪印的朝向，都指着图书馆。 #shock #line:paw_count_4
}
-> END

=== bike_bell ===
@sfx bike_bell
@scare
{ rang_bell: -> again }
~ rang_bell = true
林夏按了一下最边上那辆自行车的车铃。 #line:bell_1
附近的麻雀扑棱棱全飞了起来。 #line:bell_2
林夏: ……对不起。 #calm #line:bell_3
-> END
= again
叮铃——。 #line:bell_4
-> END

=== avenue_bench ===
长椅的木条上有一块颜色浅一些的地方。肩那么宽，从靠背到坐板，是个人形。
【辨色】不是晒的。有人在这儿一动不动坐了很久，久到椅子把他的颜色记住了。
林夏: ……先不坐了。 #calm #line:avenue_bench_1
-> END

=== fountain ===
喷泉哗哗地响，池底沉着不少硬币。 #line:fountain_1
{ found_coin && not made_wish: -> wish }
-> END
= wish
* [投一枚硬币许愿]
    ~ made_wish = true
    @take coin
    @sfx coin_splash
    ** [希望能和那只猫成为朋友]
        ~ nika_trust += 1
        林夏: ……拜托了。 #smile #line:fountain_2
    ** [希望这学期一切顺利]
        林夏: 就当是给自己打打气。 #smile #line:fountain_3
    -- -> END
* [还是留着吧]
    -> END


// ---------- 校史馆与旧锅炉房院落 (archive) ----------

=== archive_north_alley ===
石板路往北通向后山旧书库，铁栅栏门暂时落着锁。 #line:arch_alley_1
林夏: 牌子上写着“后山库房重地”。得先问问管钥匙的老师傅。 #calm #line:arch_alley_2
-> END

=== archive_door ===
{ archive_peeled: -> open }
校史馆的双开木门关着，门缝里透出一股旧报纸和樟脑丸的味道。
门框右下角贴着一张银灰色的猫爪贴纸。第四张。
{ not nika_paw_told:
    林夏抠了抠贴纸的边。粘得很牢，整扇门纹丝不动。
    -> END
}
【测绘】门和墙之间有一条线，比墨线还细。那不是门缝，是这一块画面的边。
+ [按住贴纸，把门这一块掀开]
    @peel archive_door
    // Keep a text line after the assignment so ink sets it only once the peel has finished.
    ~ archive_peeled = true
    门那一块画面卷到了一边。后面没有走廊，没有展柜，是一张打了格子的白纸。
+ [先不动]
- -> END
= open
门那一块画面卷在一边，像一张没贴牢的海报。
-> END

=== archive_nika ===
尼卡: 来了。 #calm #line:archive_nika_1
林夏: 这后面……什么都没有。 #shock #line:archive_nika_2
尼卡: 有格子。画这所学校的人先打了格子，后来才上的颜色。 #smug #line:archive_nika_3
【测绘】格距均匀，横平竖直。比我交过的任何一张图都干净。
地上有一道很浅的拖痕，从门口一直划到白纸的尽头。宽度刚好是一个人的侧面。
林夏: 陆平是侧着身子从这儿过去的。 #calm #line:archive_nika_4
尼卡: 嫌立着累的人都走这条路。夹层不分远近，没画完的地方全是通的。 #calm #line:archive_nika_5
尼卡: 我不过去。那边没有地板，只有线。 #annoyed #line:archive_nika_6
+ [顺着拖痕走过去]
    -> beyond
+ [再看看这边]
    -> END
= beyond
@goto suburb_wireframe villa_front
左半边是红砖房，右半边只剩发光的白线。草是画好的，房子没有。
【测绘】这里不在学校的任何一张图上。从校史馆的门到这里，一步都没有走。
林夏: 定金三百，不包括这个。 #calm #line:archive_nika_7
林夏: ……尾款得重新谈。 #smile #line:archive_nika_8
~ demo_done = true
—— 试玩版到此为止。陆平还在更远的地方。 ——
-> END

=== stone_stela ===
驮碑的石龟昂着头，碑文最底下刻着一行小字：“一九五四年测绘立”。 #line:stela_1
林夏: 连龟壳背面的阴影都没画全……果然只有朝南的正脸是实心的。 #calm #line:stela_2
-> END

=== koi_pond ===
方形荷花池里飘着几片睡莲叶，水底的锦鲤游得很慢。 #line:pond_1
林夏: 水面的波纹一圈一圈的，像是有人在底下按着节拍器。 #smile #line:pond_2
-> END

=== vending_machine ===
两台蓝白相间的旧售货机嗡嗡作响，里面摆着橘子汽水和冰红茶。 #line:vend_1
林夏: 投币口被塞了一张纸条：“吞币找右边锅炉房老焦”。 #calm #line:vend_2
-> END

=== boiler_door ===
旧锅炉房的铁门半掩着，门后传出烧废底片的焦糊味。 #line:boiler_1
里面有个沙哑的声音喊道：“找老焦？等我把这炉旧胶卷烧完！” #line:boiler_2
林夏: 烧胶卷的烟尘飘在院子里，连空气里的像素网格都变模糊了。 #calm #line:boiler_3
-> END

=== courtyard_bench ===
梧桐树影落在木长椅上，坐上去刚好能躲开正午刺眼的阳光。 #line:cbench_1
林夏: 站在树冠背面，整个人就像从画面里隐形了一样。 #calm #line:cbench_2
-> END


// ---------- 老城区 · 九号高架桥底 (city_overpass) ----------

=== bus_stop_302 ===
302路公交站牌锈迹斑斑，路线图从“江城大学”一路通往“第三印染厂”。 #line:bus_1
林夏: 往西回学校，往东去市郊印染厂。两块钱坐到底。 #calm #line:bus_2
-> END

=== repair_shop ===
修车铺里亮着暖黄的钨丝灯，老季正蹲在地上给外卖电瓶车拆限速器。 #line:repair_1
屋里飘出一句话——“修车还是抽帧？抽掉走路中间帧，送单快一倍，概不退换。” #line:repair_2
林夏: 连人的动作帧都能拆下来卖……这老城区比学校里野多了。 #shock #line:repair_3
-> END

=== payphone_box ===
公用电话亭旁边的配电箱贴满了寻人小广告，里面有张小陆的照片。 #line:phone_1
林夏: 照片上的小陆薄得像张书签，连侧脸轮廓都快退色了。 #calm #line:phone_2
-> END

=== noodle_stall ===
砂锅牛肉面的红灯笼在桥底晃荡，骨汤的香气混着煤气灶的火苗往上窜。 #line:noodle_1
摊主头也不抬地喊道——“小碗十二，加卤蛋十四，自己找塑料凳坐。” #line:noodle_2
林夏: 等结了小陆这单寻人委托的尾款，高低得来一碗加肉的。 #smile #line:noodle_3
-> END

=== overpass_alley ===
桥墩后面的暗巷通向背街的筒子楼，墙根底下堆着还没刷新的灰砖。 #line:oalley_1
林夏: 再往里走就是背街片区了，路灯还没亮，先在桥底下问完话吧。 #calm #line:oalley_2
-> END

=== ebike_row ===
一排黄蓝相间的外卖电瓶车整整齐齐停在人行道边，车把上挂着头盔。 #line:ebike_1
林夏: 奇怪，从左边看车牌在左，往右走两步车牌又镜像翻到了右边。 #calm #line:ebike_2
-> END

=== night_tables ===
两张塑料折叠桌拼在一起，上面摆着辣椒油罐、醋瓶和一次性筷子筒。 #line:tables_1
林夏: 桌面油光锃亮的，倒是比高架桥上的水泥柱子更有烟火气。 #smile #line:tables_2
-> END


// ---------- 市郊 · 第三印染厂与绿幕断层 (suburb_dyeworks) ----------

=== pipe_valve ===
碗口粗的生锈铁管从杂草里钻出来，铸铁阀门上还沾着干涸的蓝颜料。 #line:valve_1
林夏: 管网编号是97-04，顺着这条主管道应该能查到当年排污图的底稿。 #calm #line:valve_2
-> END

=== factory_gate ===
第三印染厂的铁门紧锁着，红砖墙上的厂牌已经褪成了暗褐色。 #line:fgate_1
林夏: 门缝里堆满了废弃的色卡，整座城市用剩下的颜色大概都流进这儿了。 #calm #line:fgate_2
-> END

=== dye_lagoon ===
石头围起来的排污池里，青、品红、亮黄三股颜料像油彩一样缓缓打转。 #line:lagoon_1
林夏: 全城被128色配额筛掉的杂色，全沉在这口池子里发亮。 #shock #line:lagoon_2
-> END

=== chroma_edge ===
~ seen_proof_green = true
世界在右侧边缘像纸一样撕开，露出冷冷的石绿校样底色。 #line:chroma_1
{ andreas_saw_light:
    林夏: 这种石绿校样底色……跟经藏院里的一样。 #shock #line:chroma_3
- else:
    林夏: 校样青绿底。再往右一步连地都没有，别踩空。 #shock #line:chroma_2
}
-> END

=== wireframe_pavilion ===
草坪上立着一座只有白色二维线条的烂尾房子，连墙砖贴图都没刷上去。 #line:wire_1
林夏: 这就是大顾师兄住的“线稿房”？虽然四面漏风，采光倒是字面意义上的满分。 #smile #line:wire_2
-> END


// ---------- 老城区 · 背街筒子楼 (city_tenement) ----------

=== newsstand_stall ===
旧书报亭的木架上摆满了九十年代的画报和一本厚厚的《1997年江城水文年鉴》。 #line:news_1
林夏: 第312页夹着一张纸条，像是有人躺在这页“七月降水量柱状图”底下睡过午觉。 #shock #line:news_2
{ found_maiwang:
    林夏: 装订垫纸上透着《列仙传》残版墨印，连那个“仙”字洞都对得上。 #shock #line:news_3
}
-> END

=== tenement_alley ===
两栋筒子楼之间的青石板窄巷往北延伸，抬头能看见晾衣竹竿和交错的电线。 #line:talley_1
林夏: 从侧面看，右边这栋楼的墙体薄得像张硬纸板，全靠朝南的正脸撑着。 #calm #line:talley_2
-> END

=== grocery_shop ===
便民杂货铺里亮着暖黄的灯，玻璃柜台里摆着老式手电筒、火柴和散装饼干。 #line:grocery_1
林夏: 跟学校超市的小姜一样，老板也在用废旧包装纸给街坊留拓印备份。 #calm #line:grocery_2
-> END

=== chess_table ===
树荫下的石桌上刻着楚河汉界，几枚掉了漆的木头象棋子还留在残局上。 #line:chess_1
林夏: 红方只剩一个帅，黑方连卒子都贴着底线走。 #smile #line:chess_2
-> END


// ---------- 老城区 · 江滩轮渡码头 (city_ferry) ----------

=== ferry_ticket_booth ===
防洪堤旁的售票窗口贴着时刻表——“江城轮渡：老城区至市郊印染厂，整点发船”。 #line:fticket_1
林夏: 窗口里没人，倒是用粉笔写了一行字：“船工老沈在船头抽烟，顺大路往东也能走过去”。 #calm #line:fticket_2
-> END

=== ferry_gangplank ===
木跳板通向那艘锈迹斑斑的铁壳渡船，江水拍打着水泥码头。 #line:fgang_1
林夏: 这船连方向舵都没有，在二维水面上只能左右平移，一辈子没法掉头。 #calm #line:fgang_2
-> END

=== pier_crates ===
码头边堆着几口木箱和橘红色的救生圈，箱子缝里漏出一点高饱和度的青色颜料。 #line:pcrates_1
林夏: 这是从市郊印染厂偷偷运回城里的旧色卡吧。 #calm #line:pcrates_2
-> END

=== pier_bench ===
江边的铁扶手长椅正对着江面，晚风吹过来带着一股潮湿的水汽。 #line:pbench_1
林夏: 歇会儿再往东走，前面就是市郊的未渲染区了。 #smile #line:pbench_2
-> END

// ---------- 老城区 · 筒子楼后巷 (city_backalley) ----------

=== backalley_sink ===
公用水池的水龙头滴答滴答，池边搁着三只搪瓷脸盆，盆底各写着一个门牌号。 #line:balley_sink_1
林夏: 三〇二、三〇四、三〇六……单单少了三〇五。 #calm #line:balley_sink_2
-> END

=== backalley_batteries ===
修车铺的后门口码着一摞拆下来的电瓶，最上面那块用粉笔写着“限速器已拆”。 #line:balley_bat_1
林夏: 老季的后门，比前门还忙。 #smile #line:balley_bat_2
-> END

=== backalley_stairs ===
铁皮楼梯贴着墙爬上二楼，楼梯口挂着块木牌：“住户自行车请勿上楼”。 #line:balley_stairs_1
林夏: 楼上住的是谁，改天再来敲门。 #calm #line:balley_stairs_2
-> END

// ---------- 江城大学 · 校园超市 (avenue_kiosk) ----------

=== kiosk_freezer ===
冰柜的玻璃门上结了一层薄霜，里面冻着橘子汽水和绿豆雪糕。 #line:kfreezer_1
林夏: 绿豆雪糕两块五，比我上学那会儿只涨了五毛。 #smile #line:kfreezer_2
-> END

=== kiosk_shelf ===
货架上的方便面按口味排得整整齐齐，只有红烧牛肉那一格是空的。 #line:kshelf_1
林夏: 看来全校的夜宵口味都一样。 #smile #line:kshelf_2
-> END


// ---------- 市郊 · 烂尾线稿别墅区 (suburb_wireframe) ----------

=== wireframe_villa ===
左半边还是红砖房，右半边直接变成了发光的白色二维线条，大顾师兄把画板支在门口。 #line:wvilla_1
林夏: 开发商跑路前只画了碰撞线稿没贴材质……大顾师兄管这叫“极简主义公社”。 #smile #line:wvilla_2
-> END

=== villa_campfire ===
石头围成的火堆上支着一把铝水壶，火苗把旁边的白线框照得一闪一闪。 #line:wfire_1
林夏: 在没有墙的线条房子外头烧水泡面，倒也不怕煤气中毒。 #smile #line:wfire_2
-> END

=== pump_station ===
红砖砌成的97号排污总泵站嗡嗡震动，粗大的铁管一路往东通向第三印染厂。 #line:pump_1
林夏: 原来全城被抽掉的多余色彩，都是顺着这根管子泵去印染厂水塘的。 #calm #line:pump_2
-> END

=== concrete_pipes ===
草坪上堆着好几节一人高的水泥排污管，管壁上用白粉笔画着方向箭头。 #line:cpipes_1
林夏: 里面干燥得很，尼卡要是钻进去准能睡个好觉。 #smile #line:cpipes_2
-> END

=== wireframe_arch ===
纯白线条勾勒出的花园拱门立在草地上，旁边架着一台老式光学水准仪。 #line:warch_1
林夏: 透过水准仪的十字丝往东看，远处的背景贴图已经开始大块剥落了。 #calm #line:warch_2
-> END


// ---------- 市郊 · 绿幕防波堤 (suburb_breakwater) ----------

=== clearance_barrier ===
铁皮围挡上挂着“清样重地”的旧木牌，旁边堆满了五颜六色的废颜料桶。 #line:cbar_1
林夏: 施工队把擦掉的街道贴图全倒进桶里了，再往东就是世界尽头。 #calm #line:cbar_2
-> END

=== pier_telescope ===
~ seen_proof_green = true
防波堤尽头架着一具黄铜望远镜，镜头正对着前方一望无际的石绿校样虚空。 #line:ptele_1
林夏: 望远镜里只有褪了色的校样青绿底和几座还没上色的线稿防波块。 #shock #line:ptele_2
-> END

=== tetrapod_shore ===
水泥防波块一层层堆在岸边，越靠近石绿断层，防波块就越退化成透明的白线框。 #line:tetra_1
林夏: 连石头都在被一点点抠成未套色的留白。 #calm #line:tetra_2
-> END

=== breakwater_void ===
~ seen_proof_green = true
防波堤在这里断开，撕出毛边，外头是一片沉静的石绿虚空。 #line:bvoid_1
{ debate_done:
    林夏: 秃翁问，这洞是该补上，还是留着？ #calm #line:bvoid_3
- else:
    林夏: 原来世界的边界，真是一张没印完的校样。 #calm #line:bvoid_2
}
-> END


