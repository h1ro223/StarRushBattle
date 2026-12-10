'use strict';
/*
  Star Rush Battle
  made by hiro / ヒロ   https://github.com/h1ro223
  ※このサイトは非公式のファンメイド作品です。任天堂株式会社とは関係ありません。
*/

// ============================================================
//  基本定数
// ============================================================
const TILE = 32;
let ROWS = 15, COLS = 65, WW = COLS * TILE;   // ステージごとに変わる（ステージ4 アイスは 28行×128列）
let WH = ROWS * TILE;
// 画面はどの端末でも 横16マス × 縦13マス（拡大・縮小しても見える範囲は同じ）
// 15行のステージは、上の2行は画面に映さない（ジャンプでそこまで上がることはできる）
// 15行より高いステージ（アイス）は、カメラが上下にも動く（CAM_Y が画面の上はしの高さ）
const VIEW_W = 16 * TILE, VIEW_H = 13 * TILE, CAM_Y0 = 2 * TILE;
let CAM_Y = CAM_Y0;
const PXS = 2;                       // ドット1個 = 2単位（1マス = 16ドット）
const BW = VIEW_W / PXS, BH = VIEW_H / PXS;   // ゲーム画面 256×208ドット
let CAM_PY = CAM_Y / PXS;            // 画面に映さない上の部分（ドット）
const SUBW = 256, SUBH = 80;         // 下の位置表示パネル
const STEP = 1 / 120;

// オンライン
// USE_RENDER_SERVER = false … PeerJS公式の無料サーバーを使う（Render不要ですぐ遊べる）
// USE_RENDER_SERVER = true  … 共用Renderサーバー（server.js の GAMES に star を追加して使う）
const USE_RENDER_SERVER = false;
const SERVER_HOST = 'h1ro-game-server.onrender.com';
const SERVER_URL = 'https://' + SERVER_HOST;
const NET_PATH = '/star';
const NET_VER = 9;   // v9でステージ4（アイス）・キラー・青カメが増えたので9（古い版とはつながらない）
const PEER_PREFIX = USE_RENDER_SERVER ? 'h1ro-srb-' : 'h1ro223-srb2-';
// TURN（中継サーバー）：スマホの携帯回線どうしなど、直接つながらない時だけ Metered の中継を使う
//  TURN_APP … Metered のアプリ名（管理画面の「xxx.metered.live」の xxx の部分）
//  TURN_KEY … Metered の APIキー。空のままなら中継なし（今までどおり直接つなぐだけ）
const TURN_APP = 'baibai-island';
const TURN_KEY = '';
const PUB_SLOTS = ['9001', '9002', '9003', '9004', '9005', '9006', '9007', '9008']; // 公開ルーム用の番号
const INVITE_URL = '';             // 空ならこのページのURL
const ROOM_POST_MS = 5000, ROOM_POLL_MS = USE_RENDER_SERVER ? 4000 : 9000;
const SAVE_KEY = 'starRushBattle.v1';

// ---- プレイヤー物理（Action Master と同じ値）----
const PH = {
  WALK: 150, RUN: 300,
  ACC: 820, ACC_RUN: 980, DEC: 950, SKID: 1900,
  ACC_RUN_HI: 560,     // 歩きの速さから最高速までの加速（歩き→走りの切り替わりを少しゆっくりに）
  ACC_RUN_SOFT: 300,   // スマホのスティックで走るとき：歩きの速さから先はゆっくり加速
  CROUCH_DEC: 520,     // 走りながらしゃがむと、しゃがんだままズサーとすべる（だんだん遅くなる）
  STAR_RUN_K: 1.2,     // スター状態のダッシュの最高速（ふつうの何倍か）
  ACC_AIR: 640, AIR_DRAG: 150,
  // ジャンプの強さ：止まっている時 約4マス → 歩きの最高速で 約4.9マス（ダッシュも同じ高さ）。その間はなめらかにつなぐ
  JUMP_V: 680, JUMP_RUN_BONUS: 0,
  JUMP_STILL_CUT: 63,   // 止まっているときのジャンプは、この分だけ弱い。歩きの速さで0になる
  // 3段ジャンプ（本家風）：走りながら着地してすぐにジャンプ → 2段目・3段目と高くなる。3段目は前に宙返り
  TRIPLE_WIN: 0.15,     // 着地してから次のジャンプを受け付ける時間（秒）
  TRIPLE_MIN: 135,      // 2段目に必要な横の速さ（歩きの最高速くらい）
  TRIPLE_RUN: 200,      // 3段目に必要な横の速さ（ダッシュ中）
  TRIPLE_V2: 45, TRIPLE_V3: 110,   // 2段目・3段目で上乗せする速さ（3段目は 約6.6マス）
  FLIP_T: 0.5,          // 3段目の宙返り1回転の時間
  CROUCH_AIR: 0.8,      // しゃがみジャンプ中の横の最高速（歩きの最高速×これ）
  G_UP: 1450, G_UP_RELEASE: 3600, G_DOWN: 2300, MAX_FALL: 640,
  COYOTE: 0.08, JUMP_BUF: 0.12,
  WALL_SLIDE: 145, WALL_KICK_VX: 235, WALL_KICK_VY: 570, WALL_LOCK: 0.17,
  SPRING_V: 830, SPRING_HOLD_V: 1010,
  SPIN_JUMP_V: 510, SPIN_GROUND_TIME: 0.75,
  SPIN_HOVER: 0.3, SPIN_RECOVER: 0.25, SPIN_FALL: 40, SPIN_COOL: 0.55, SPIN_CD: 0.12, SPIN_ANIM: 0.32,
  GP_WAIT: 0.22, GP_V: 980, GP_ACC: 7000, GP_STUN: 0.2,
  STOMP_V: 746,
  BUF_SPIN: 0.1, BUF_DOWN: 0.1, BUF_UP: 0.05,
  // 氷の上（i・y）：止まるまで約3倍長くすべる。ふり返り・加速もにぶい
  ICE_DEC: 0.33, ICE_SKID: 0.33, ICE_ACC: 0.55, ICE_CROUCH: 0.35, ICE_HURT: 0.5,
  // スピンブロック（T）：乗って PAD_WAIT 秒で回り出す → ジャンプ（またはスピン）で大きくスピンジャンプ（約15マス。空の上のスターやコインまで届く）
  //  そのあとは回りながらゆっくり落ちる（PAD_FALL）。空中で↓を押すとドリルスピンで真下へ急降下（レンガも壊せる）
  PAD_WAIT: 0.35, PAD_V: 1200, PAD_FALL: 105, DRILL_V: 760,
  ASSIST_BUF_AIR: 0.2, ASSIST_GRACE: 0.1, ASSIST_MIN_RISE: 128,
};
// 当たり判定
const HB = { W: 20, H: 40, CH: 26, INSET: 1.5, SMALL: 0.7 };
// マメ状態（マメキノコ）：大きさはミニブロック1個ぶん。足が少し速く、ジャンプが高くて、ふわっと落ちる
//  W/H/CH：当たり判定（ミニブロックの下のすき間 半マス=16 を通れる高さ） SC：見た目の大きさ（チビに対する倍率）
const MINI = {
  W: 12, H: 14, CH: 10, SC: 0.45,
  WALK: 165, RUN: 330, ACC_K: 1.1,
  G_UP: 1150, G_UP_RELEASE: 2600, G_DOWN: 1250, MAX_FALL: 300, RUN_BONUS: 0.15,   // 高さは前とほぼ同じ（ふんわりにしたぶん G_UP を少し強く）
  APEX_V: 260, APEX_K: 0.4,             // 頂点の近く（上下の速さが APEX_V より遅い間）は重力を弱くして、ふわっと（いちばん弱い時で×APEX_K）
  STOMP_V: 640,                         // 相手や敵をふんだ時のピョン
  KNOCK_VX: 360, KNOCK_VY: 300,         // ふまれた時に吹っ飛ぶ強さ（ふつうより遠くまで飛ぶ）
};
// 対戦ルールまわり
const GAME = {
  BOMB_FUSE: 5, BOMB_R: 58, BOMB_KICK: 250, BOMB_THROW: 300, BOMB_DEC: 320,
  STAR_RESPAWN: 10, STAR_FIRST_GAP: 6 * TILE, COIN_NUM_LIFE: 0.9, DSTAR_LIFE: 7, DSTAR_PICK: 0.45, DSTAR_PICK_SELF: 0.9,
  STUN: 0.4, INV: 1.0, INV_GP: 1.5, INV_ENV: 1.5, INV_RESPAWN: 2.0,
  KNOCK_VX: 230, STARMAN: 10, COIN_ITEM: 8,
  FIRE_V: 330, FIRE_MAX: 2, RESPAWN_WAIT: 2.6, PIPE_TIME: 1.9, EMERGE: 0.55,
  // ミスから復活まで（約5秒）：ミス → 1.3秒後から画面が丸くしぼむ → 真っ暗 → 2.6秒で土管へ → 明るくなる → 土管で待つ → 出てくる
  IRIS_T0: 1.3, IRIS_CLOSE: 0.6, IRIS_OPEN: 0.6, RESPAWN_BLACK: 1.0, RESPAWN_HOLD: 1.4, EMERGE_R: 0.8, PIPE_TIME_R: 3.4,
  // 8コイン・ストックのアイテム：頭上（画面の上の方）で待つ秒数と高さ
  ITEM_WAIT: 2.0, ITEM_WAIT_Y: 84,
  ENEMY_V: 42, SHELL_V: 400, SHELL_POUND_K: 1.5,   // ノコノコをヒップドロップすると、投げた時の1.5倍の速さで甲羅が転がる
  ENEMY_RESPAWN_GAP: TILE,   // 敵の再出現：出現位置が画面の外で、画面のはしからこの距離まで近づいたら出てくる
  // ラウンド開始の流れ：真っ暗 → 0.5秒でREADY!が出る → 2秒 → 0.5秒で消える → 1秒でゲーム画面が出る → 土管 → 1秒後にプレイヤー
  READY_IN: 0.5, READY_HOLD: 2.0, READY_OUT: 0.5, GAME_IN: 1.0, READY_T: 4.0,   // READY_T はこの4つの合計
  FADE_WAIT: 1.0, FADE_OUT: 1.0,   // ステージを選んでから暗くなり始めるまでと、暗くなるまでの秒数
  PIPE_WAIT: 1.0,                  // 土管が出きってから、プレイヤーが出てくるまで
  STOMP_WIDE: 4,                   // 相手をふむ判定だけ、横に少し広くする（左右それぞれ）
  STAR_BEAT: 0.4,                  // 出現スターの鼓動の周期
  PCOIN_LIFE: 10, PCOIN_BLINK: 7,  // ファイアでたおした敵から出るコイン：10秒で消える（7秒から点滅）
  BOMB_HOP: 200, BOMB_FIRE_HOP: 170,   // 火がついたボム兵：さわった時・ファイアが当たった時に少し浮く速さ
  STOCK_PULSE: 0.25, STOCK_PULSE_N: 8,   // 頭上で待つアイテム：出た瞬間から落ちるまで、心臓の鼓動みたいに（各0.25秒×8回＝2秒）大きくなったり小さくなったり
  PUSH_CD: 0.8, ITEM_LIFE: 14, INTRO: 2.45, ROUND_END: 3.6,   // INTRO = 土管(PIPE_UP) + 待ち(PIPE_WAIT) + 出てくる(EMERGE)
  SHELL_WAKE: 7, WARP_T: 0.5,
  // ヒップドロップされた側のずっこけ：最初の速さ = TRIP_V0 + 走っていた速さ×TRIP_VK、TRIP_DEC で止まる
  //  （止まった状態で約1.2マス、ダッシュ最高速で約5マス すべる）
  TRIP_V0: 200, TRIP_VK: 0.667, TRIP_DEC: 500,
  // ヒップドロップされた：虹のアーチみたいに少し浮きながら水平に4.5マス吹っ飛ぶ → 倒れたまま → 起き上がる → 点滅
  //  （当たった瞬間から、起き上がって1秒たつまで無敵。点滅するのは起き上がったあとの1秒だけ）
  TRIP_FLY: 148, TRIP_ARC: 24, TRIP_G: 900, TRIP_LIE: 0.85, TRIP_RISE: 1.5, TRIP_BLINK: 1.0,
  STOMP_SLIDE: 150, STOMP_DEC: 700, STOMP_STUN: 0.55,
  // キラー大砲：BILL_GAP 秒ごとに、いちばん近いプレイヤーの方へ撃つ（近すぎる・遠すぎる時は撃たない）。キラーはまっすぐ飛んで、画面の外へ出たら消える
  BILL_GAP: 2.0, BILL_FIRST: 1.0, BILL_V: 130, BILL_LIFE: 9, BILL_NEAR: 1.5 * TILE, BILL_FAR_X: 10 * TILE, BILL_FAR_Y: 8 * TILE, BILL_MAX: 2,
  // 体当たり：この速さより速く相手の方へ動いていれば「歩いている」「走っている」
  BUMP_WALK: 30, BUMP_RUN: 175,
  // 落ちたスター：重力・はねる強さ（毎回同じ高さ）・死んだときに打ち上がる頂点（画面より上）
  DSTAR_G: 1300, DSTAR_BOUNCE: 440, DSTAR_PEAK: -24,
  // 8コインのアイテムの出やすさ（キノコ・フラワー・スター・マメキノコ）。城はマメエリアがあるのでマメ多め
  ITEM_ODDS: { mush: 0.3, flower: 0.3, starman: 0.2, mini: 0.2 },
  ITEM_ODDS_CASTLE: { mush: 0.27, flower: 0.27, starman: 0.16, mini: 0.3 },
  // スタート・復活の土管：下からニョキニョキ出てくる時間 / 復活のとき出始めるまで（画面が明るくなり始めるころ）
  PIPE_UP: 0.9, PIPE_DELAY_R: 0.4, PIPE_H: 3,   // 復活：0.4秒後から0.9秒かけて出る（土管の中で待つ1.4秒に収まるので、ミスから動けるまで約5秒のまま）
};

// ============================================================
//  ステージデータ（文字の並びで作る。あとでエディタを足せる形）
//  .空 G地面 B レンガ ?コインブロック R アイテムブロック C コイン入りレンガ I アイテム入りレンガ
//  P土管 #かたいブロック =すり抜け足場 Jジャンプ台 Lリフトの列 Sスター(2×2の左上) o コイン
//  K ぷにボール N みどりカメ M あかカメ（足場から落ちない） U あおカメ（今はみどりカメと同じ動き）
//  i 氷の地面（すべる。となりとつながった見た目） y 氷ブロック（すべる。1個ずつ区切りが見える）
//  X キラー大砲の上（ここからキラーが出る） x キラー大砲の下 T スピンブロック（乗ってしばらくすると大きくスピンジャンプできる）
//  pipes: スタート土管の列（左=1P、右=2P）  pipeRow: スタート土管の一番上の行
//  lift: { gap: 何マスおきに出るか, speed: 上がる速さ }   warps: ワープ土管 [列, 一番上の行] の2つ1組
// ============================================================
const STAGES = [
  {
    name: 'ステージ1', sub: '草原', theme: 'ground', pipes: [0, 5], pipeRow: 11, warps: [], lift: null,
    rows: [
      '.................................................................',
      '.................................................................',
      '.................................................................',
      '.................................................................',
      '.................................................................',
      '...........................................K.....SS....SS........',
      '..............?..o.o.....................BBBBBBBBSS....SS........',
      '..SS.....SS...............SS.....................................',
      '..SS.....SS...............SS.....oo.........SS....oo.............',
      '............................................SS...................',
      '........?...BRB?B.........PP..........BRB............##..##......',
      '....................PP.SS.PP.....SS.................###..###.....',
      '....................PP.SS.PP.....SS................####SS####....',
      '..............K.....PPK...PP...............N......#####SS#####...',
      'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..GGGGGGGGGGGGGGGGGGGG..GGGGGGGG',
    ],
  },
  {
    name: 'ステージ2', sub: '地下', theme: 'under', pipes: [21, 25], pipeRow: 11, warps: [], lift: { gap: 7, speed: 74 },
    rows: [
      '................................',
      '................................',
      '.....oo.........................',
      'BBBBBBBBBB..BBBBBBBBBBBSSBBB....',
      '..SS..................BSSB......',
      '..SS..................BCCB......',
      '..M.........oo..................',
      '.BCBBB...SS.....................',
      '..SS.....SS............SS....oo.',
      '..SS...................SS.......',
      '.........BB..BBBBBIB............',
      '.BBBC..BBBB....BB..B............',
      '..SS...BBBBSS....SSB........LLLL',
      '..SS...BBBBSS.K..SSB............',
      'BBBBBBBBBBBBBBBBBBBBGGGGGGGG....',
    ],
  },
  {
    // ステージ3：城。上の天井が下がってきて、右下の柱が上下する（天井と柱は同じ向きに一緒に動く）
    //  O＝ボム兵 / h＝ミニブロック（高さ半マス。マメキノコ用） / ＝＝通りぬけ足場 / C＝コイン入りレンガ / R＝アイテムの？ / ?＝コインの？
    // 開始時は天井が下がった状態で止まっていて、プレイヤーが土管から出てきたら上がり始める
    name: 'ステージ3', sub: '城', theme: 'castle', pipes: [1, 5], pipeRow: 11, warps: [], lift: null,
    mech: {
      ceil0: 4, ceil1: 10,        // 天井の下の面：上にいるとき 4行目の上 → 下がると 10行目の上（赤いライン）
      pc: 53, pw: 2,              // 柱：53〜54列
      pil0: 8, pil1: 14,          // 柱の上の面：上がると 8行目（まわりの地形より2マス上） → 下がると 14行目（地面と同じ）
      up: 2.5, down: 9, hold: 0.5, rise: 9,     // 上で待つ → 下がる → 下で待つ → 上がる（秒）
      ramp: 1.6,                                // 動き出しと止まる前に、ゆっくり加速・減速する時間（秒）
    },
    rows: [
      '...............................................................',
      '...............................................................',
      '...............................................................',
      '...............................................................',
      '...........................SS..................................',
      '.............SS............SS......................SS.........o',
      '..SS.........SSo.................SS................SS..........',
      '..SS...o....................oo...SS......o...SS......oo........',
      '.............................................SS................',
      '...............................................................',
      '...........GG....GG====GGCB........GGGGG..RGG....GGGG..GGGGGG..',
      '...........GG..O.GG....GG.SS.......GGGGG.SSGG....GGGG..GGGGGG?.',
      '...........GGGGGGGGooooGG.SS...GG..GGGGGOSSGGGGGGGGGGSSGGGGGG..',
      '........GG.hhhhhhhh....hh.GGGGGGG..GGGGGGGGGGGGGGGGGGSSGGGGGG..',
      'GGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGGG..GGGGGGGGGGGGGGGGGG..GGGGGGGG',
    ],
  },
  {
    // ステージ4：アイス（横128マス × 縦28マス。カメラが上下にも動く）
    //  雪の地面（G）・氷の地面（i）・氷ブロック（y）はすべる / グレーのレンガ（B）・グレーの？ブロック（R：キノコ・フラワー）
    //  キラー大砲（X/x）：上のマスから、いちばん近いプレイヤーの方へキラーを撃つ / スピンブロック（T）
    name: 'ステージ4', sub: 'アイス', theme: 'ice', pipes: [5, 10], pipeRow: 22, warps: [], lift: null,
    rows: [
      '................................................................................................................................',
      '................................................................................................................................',
      '................................................................................................................................',
      '................................................................................................................................',
      '..............................................................oo................................................................',
      '................................................................................................................................',
      '.........................................................................SS.....................................................',
      '.........................................................................SS.....................................................',
      '.......................................................oo............o.........ooo..............................................',
      '.....................................................................o..........................................................',
      '..............................................SS................................................................................',
      '..............................................SS................................................................................',
      '.............................................BBB.....................o..................oo......................................',
      '....................SS...............................................o..........................................................',
      '....................SS..........................................................................................................',
      '................................oo..............................................................oo..............................',
      '.......................................U........................................................................................',
      '...................................BByyyyyy..................................................................oo.................',
      '.........................BBBBBB....BBBBBB............X..........................................................................',
      '...SS...............X....BBBBBB.SS.BBBB.........BBBBBx..............................................................SS..........',
      '...SS...............x...........SS.BB................yyyyy..........................................................SS..........',
      '..............yyyyyyy..............BB..................oo.....B......T.........................SS.....B.........................',
      '.............................................BBRBByyyyyyyyyyyyB..........BB....................SS.....B...............B.........',
      '..............................................SS.........................GGGGGGGGGG.................B.B.B..........B..B.........',
      '..............................................SS..................GGGGGGGGGGGGGGGGG...............B.B.B.B..........B..B.........',
      'GGGGGGGGGGGGGGGGGGGGG...........................iiiiiiiiiiiiiiiiiiGGGGGGGGGGGGGGGGG...M.......B...B.B.B.B......GGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGiiiiBBBoBB........iiiiiiiiiiiiiiiiiiiiiiiiiiiGGGGGGGGGGGGGGGGGiiiiiiiii..iiiii.B.B.iiiiiiiGGGGGGGGGGGGGGGGG',
      'GGGGGGGGGGGGGGGGGGGGGiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiiGGGGGGGGGGGGGGGGGiiiiiiiii..iiiii.B.B.iiiiiiiGGGGGGGGGGGGGGGGG',
    ],
  },
];
let STG = STAGES[0], STAGE = STG.rows, PIPE_COLS = STG.pipes, PIPE_TOP_ROW = STG.pipeRow, STAGE_NO = 0;
function loadStage(n) {
  STAGE_NO = clamp(n | 0, 0, STAGES.length - 1);
  STG = STAGES[STAGE_NO]; STAGE = STG.rows; PIPE_COLS = STG.pipes; PIPE_TOP_ROW = STG.pipeRow;
  COLS = STAGE[0].length; WW = COLS * TILE;
  ROWS = STAGE.length; WH = ROWS * TILE;   // 縦の大きさもステージごと（15行 or アイスの28行）
  parseStage(); resetWorld();
  G.camX = 0;
  G.camYf = camRange()[1]; setCamY(G.camYf);   // 縦のカメラはいちばん下から
  bgCache = null;
  if (G.running) bgmPlay(STAGE_NO);   // 試合中はステージの曲に切り替える
}
// ---- 縦のカメラ（15行より高いステージだけ上下に動く。15行のステージは今までどおり固定）----
//  地面にいる時：自分が画面の下から3割くらいの高さに来るように、ゆっくり合わせる
//  空中にいる時：画面の上35%より上に行く・下20%より下に行く時だけ追いかける（小さなジャンプでは画面がゆれない）
const CAMY = { FOOT: 0.68, TOP: 0.34, BOT: 0.8, K_GROUND: 5, K_AIR: 9 };
function camRange() { return ROWS > 15 ? [0, WH - VIEW_H] : [CAM_Y0, CAM_Y0]; }
// その人の画面の上はしの高さ（ホストがアイテムの待つ高さなどを決める時にも使う。カメラの目標と同じ計算）
function camTargetY(p) {
  const [a, b] = camRange();
  if (a === b || !p) return b;
  return clamp(p.y - VIEW_H * CAMY.FOOT, a, b);
}
function setCamY(v) { const [a, b] = camRange(); CAM_PY = Math.round(clamp(v, a, b) / PXS); CAM_Y = CAM_PY * PXS; }
function updCamY(p, dt, snap) {
  const [a, b] = camRange();
  if (a === b || !p) { G.camYf = b; setCamY(b); return; }
  if (snap || typeof G.camYf !== 'number') G.camYf = camTargetY(p);
  else if (!p.dead) {
    const sy = p.y - G.camYf;   // 画面の中での足の高さ
    let want = G.camYf;
    if (p.onGround || p.emerge > 0) want = camTargetY(p);
    else if (sy < VIEW_H * CAMY.TOP) want = p.y - VIEW_H * CAMY.TOP;
    else if (sy > VIEW_H * CAMY.BOT) want = p.y - VIEW_H * CAMY.BOT;
    want = clamp(want, a, b);
    G.camYf += (want - G.camYf) * Math.min(1, (p.onGround ? CAMY.K_GROUND : CAMY.K_AIR) * dt);
    G.camYf = clamp(G.camYf, p.y - VIEW_H * 0.92, p.y - p.h - VIEW_H * 0.06);   // 速く上がる・落ちる時も、自分が画面の外に出ないように
    G.camYf = clamp(G.camYf, a, b);
  }
  setCamY(G.camYf);
}
// 前のラウンドと同じにならないように、ランダムでステージを選ぶ（コース：ランダム）
function randomStage(prev) {
  const c = ALLOWED.stage.filter((n) => n !== prev);
  return c.length ? c[(Math.random() * c.length) | 0] : 0;
}

// ---- キャラの色 ----
const PAL1 = {
  bodyT: '#49d6c2', bodyB: '#259384', hood: '#2a9d8f', ear: '#ff9fb1', scarf: '#e2453c',
  belt: '#6b4a2e', buckle: '#ffd34a', face: '#ffdcbf', hair: '#7a4a2a', cheek: 'rgba(255,140,150,.55)',
  eye: '#1b1b2a', eyeHi: '#ffffff', mouth: '#7a3a2a',
  armF: '#2fb3a2', armB: '#1f7d72', handF: '#ffd9b8', handB: '#e8bf9e',
  pantF: '#323d66', pantB: '#283152', shoeF: '#6b4429', shoeB: '#4a3020',
};
const PAL2 = Object.assign({}, PAL1, { bodyT: '#ffa86b', bodyB: '#d96a2b', hood: '#e8772e', armF: '#f08a3c', armB: '#b8602a', scarf: '#3d7be0' });
const FIRE_HOOD = '#f4f1ea';

// ============================================================
//  小物
// ============================================================
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const approach = (v, t, d) => (v < t ? Math.min(v + d, t) : Math.max(v - d, t));
const wdx = (a, b) => mod(b - a + WW / 2, WW) - WW / 2; // a→b の横の最短距離（ループ考慮）
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));
const blankIn = () => ({ left: false, right: false, up: false, down: false, jump: false, dash: false, spin: false, stock: false });
const overlap = (a, b) => {
  const dx = Math.abs(wdx(a.cx, b.cx));
  return dx < (a.w + b.w) / 2 && a.t < b.b && b.t < a.b;
};
const boxOf = (cx, bottom, w, h) => ({ cx, w, t: bottom - h, b: bottom, l: cx - w / 2, r: cx + w / 2 });

// ============================================================
//  設定の保存（壊れていても初期値で起動）
// ============================================================
const DEF = { swapAB: false, swapXY: false, airSpin: true, assist: true, bgm: true, se: true, name: '', netPublic: true, cpuLv: 1, stars: 5, wins: 2, lives: 0, stage: 0, course: 0 };
const ALLOWED = { cpuLv: [0, 1, 2], stars: [3, 5, 10], wins: [1, 2, 3], lives: [0, 3, 5], stage: [0, 1, 2, 3], course: [0, 1] };   // course：0 毎回選ぶ / 1 ランダム
function loadSettings() {
  let o = {};
  try { const raw = localStorage.getItem(SAVE_KEY); if (raw) { o = JSON.parse(raw); if (!o || typeof o !== 'object') o = {}; } } catch (e) { o = {}; }
  const s = Object.assign({}, DEF);
  for (const k in DEF) {
    const v = o[k];
    if (typeof DEF[k] === 'boolean' && typeof v === 'boolean') s[k] = v;
    else if (typeof DEF[k] === 'number' && typeof v === 'number' && (!ALLOWED[k] || ALLOWED[k].includes(v))) s[k] = v;
    else if (typeof DEF[k] === 'string' && typeof v === 'string') s[k] = v.slice(0, 10);
  }
  return s;
}
let SET = loadSettings();
function saveSettings() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SET)); } catch (e) { /* 保存できなくても続行 */ } }

// ============================================================
//  サウンド（最初のタップ後に開始）
// ============================================================
const AU = { ctx: null, master: null, se: null, bgm: null, on: false, nextT: 0, step: 0, timer: 0, fast: false };
function audioUnlock() {
  try {
    if (!AU.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      AU.ctx = new AC();
      AU.master = AU.ctx.createGain(); AU.master.gain.value = 0.8; AU.master.connect(AU.ctx.destination);
      AU.se = AU.ctx.createGain(); AU.se.gain.value = 0.5; AU.se.connect(AU.master);
      AU.bgm = AU.ctx.createGain(); AU.bgm.gain.value = 0.2; AU.bgm.connect(AU.master);
      const b = AU.ctx.createBuffer(1, 1, 22050), s = AU.ctx.createBufferSource();
      s.buffer = b; s.connect(AU.ctx.destination); s.start(0);
    }
    if (AU.ctx.state === 'suspended') AU.ctx.resume();
    // 最初のタップでタイトル曲を流す（対戦中ならステージ曲）
    if (!AU.on) bgmPlay(G.running ? STAGE_NO : 'title');
  } catch (e) { /* 音が出せない環境でも続行 */ }
}
function tone(f, d, type, v, f2, delay, dest) {
  const c = AU.ctx; if (!c) return;
  const t = c.currentTime + (delay || 0);
  const o = c.createOscillator(), g = c.createGain();
  o.type = type || 'square';
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + d);
  g.gain.setValueAtTime(v || 0.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + d);
  o.connect(g); g.connect(dest || AU.se);
  o.start(t); o.stop(t + d + 0.03);
}
let noiseBuf = null;
function noise(d, v, freq, delay, dest) {
  const c = AU.ctx; if (!c) return;
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.5, c.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  }
  const t = c.currentTime + (delay || 0);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuf; f.type = 'bandpass'; f.frequency.value = freq || 1200;
  g.gain.setValueAtTime(v || 0.2, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
  s.connect(f); f.connect(g); g.connect(dest || AU.se);
  s.start(t); s.stop(t + d + 0.03);
}
const SFX = {
  jump() { tone(380, 0.12, 'square', 0.16, 760); },
  spin() { tone(900, 0.08, 'triangle', 0.2, 1500); tone(1200, 0.1, 'triangle', 0.14, 1800, 0.05); },
  coin() { tone(988, 0.06, 'square', 0.16); tone(1319, 0.2, 'square', 0.16, 0, 0.06); },
  star() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.16, 'square', 0.17, 0, i * 0.07)); },
  drop() { tone(700, 0.3, 'triangle', 0.26, 160); },
  stomp() { tone(220, 0.1, 'square', 0.24, 90); noise(0.06, 0.2, 800); },
  hurt() { tone(520, 0.3, 'sawtooth', 0.16, 120); },
  power() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.09, 'square', 0.15, 0, i * 0.06)); },
  mini() { [1568, 1175, 1568, 2093, 2637].forEach((f, i) => tone(f, 0.05, 'square', 0.12, 0, i * 0.045)); },
  down() { [784, 659, 523, 392].forEach((f, i) => tone(f, 0.09, 'square', 0.15, 0, i * 0.07)); },
  bump() { tone(160, 0.08, 'square', 0.24, 110); },
  brk() { noise(0.18, 0.3, 600); tone(120, 0.12, 'square', 0.14, 60); },
  item() { tone(330, 0.4, 'triangle', 0.2, 880); },
  fire() { tone(1400, 0.06, 'square', 0.11, 500); },
  pound() { noise(0.25, 0.34, 300); tone(90, 0.2, 'square', 0.24, 45); },
  kick() { tone(300, 0.06, 'square', 0.22, 600); },
  boom() { noise(0.55, 0.5, 180); tone(80, 0.45, 'sawtooth', 0.32, 28); },
  thud() { noise(0.3, 0.42, 110); tone(60, 0.28, 'square', 0.26, 32); },
  die() { [494, 466, 440, 415, 392, 370, 349].forEach((f, i) => tone(f, 0.12, 'square', 0.15, 0, i * 0.09)); },
  pipe() { tone(140, 0.25, 'square', 0.17, 280); },
  appear() { [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.12, 'triangle', 0.14, 0, i * 0.05)); },
  push() { tone(260, 0.08, 'square', 0.2, 180); },
  cannon() { noise(0.22, 0.36, 240); tone(110, 0.16, 'square', 0.22, 50); },
  padspin() { tone(700, 0.06, 'triangle', 0.12, 1100); tone(900, 0.06, 'triangle', 0.1, 1400, 0.06); },
  padjump() { tone(300, 0.3, 'square', 0.16, 1400); tone(600, 0.25, 'triangle', 0.14, 2000, 0.08); },
  spring() { tone(260, 0.18, 'square', 0.18, 1040); tone(520, 0.12, 'triangle', 0.12, 1560, 0.05); },
  grab() { tone(500, 0.05, 'square', 0.16, 700); },
  ready() { tone(523, 0.14, 'square', 0.17); },
  go() { tone(784, 0.12, 'square', 0.2); tone(1568, 0.3, 'square', 0.2, 0, 0.12); },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.16, 'square', 0.17, 0, i * 0.11)); },
  select() { tone(880, 0.05, 'square', 0.1); },
  ok() { tone(660, 0.06, 'square', 0.12); tone(990, 0.1, 'square', 0.12, 0, 0.06); },
  hurry() { [988, 1175, 988, 1175, 1319, 1568].forEach((f, i) => tone(f, 0.08, 'square', 0.14, 0, i * 0.07)); },
};
function sfx(n) { if (!SET.se || !AU.ctx) return; try { SFX[n] && SFX[n](); } catch (e) { /* 無視 */ } }
// ---- BGM（オリジナル曲）----
const MEL = [
  72, 0, 76, 0, 79, 0, 76, 0, 77, 0, 74, 0, 72, 0, 0, 0,
  74, 0, 77, 0, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 0, 0,
  76, 0, 79, 0, 84, 0, 83, 0, 81, 0, 79, 0, 77, 0, 76, 0,
  74, 0, 76, 0, 77, 0, 74, 0, 72, 0, 0, 0, 79, 0, 0, 0];
const BAS = [
  48, 0, 55, 0, 48, 0, 55, 0, 53, 0, 60, 0, 53, 0, 60, 0,
  50, 0, 57, 0, 50, 0, 57, 0, 55, 0, 62, 0, 55, 0, 62, 0,
  48, 0, 55, 0, 52, 0, 59, 0, 53, 0, 60, 0, 57, 0, 64, 0,
  53, 0, 60, 0, 55, 0, 62, 0, 48, 0, 55, 0, 55, 0, 59, 0];
// タイトル：明るいファンファーレ風（ハ長調 C→Am→F→G）
const MEL_TITLE = [
  72, 0, 0, 76, 0, 79, 0, 0, 84, 0, 83, 0, 79, 0, 76, 0,
  76, 0, 0, 72, 0, 76, 0, 0, 81, 0, 79, 0, 76, 0, 72, 0,
  77, 0, 0, 81, 0, 84, 0, 0, 86, 0, 84, 0, 81, 0, 77, 0,
  79, 0, 81, 0, 83, 0, 86, 0, 84, 0, 0, 0, 83, 0, 0, 0];
const BAS_TITLE = [
  48, 0, 60, 0, 55, 0, 60, 0, 48, 0, 60, 0, 55, 0, 60, 0,
  45, 0, 57, 0, 52, 0, 57, 0, 45, 0, 57, 0, 52, 0, 57, 0,
  41, 0, 53, 0, 48, 0, 53, 0, 41, 0, 53, 0, 48, 0, 53, 0,
  43, 0, 55, 0, 50, 0, 55, 0, 43, 0, 55, 0, 47, 0, 50, 0];
// ステージ2 ちか：ちょっと不気味（イ短調。半音でうろうろするベース）
const MEL_UNDER = [
  69, 0, 0, 0, 72, 0, 71, 0, 69, 0, 0, 0, 64, 0, 0, 0,
  65, 0, 0, 0, 69, 0, 68, 0, 65, 0, 0, 0, 64, 0, 0, 0,
  69, 0, 72, 0, 76, 0, 75, 0, 74, 0, 72, 0, 71, 0, 68, 0,
  69, 0, 0, 0, 0, 0, 64, 0, 65, 0, 64, 0, 63, 0, 64, 0];
const BAS_UNDER = [
  45, 0, 45, 0, 52, 0, 45, 0, 45, 0, 45, 0, 52, 0, 51, 0,
  41, 0, 41, 0, 48, 0, 41, 0, 40, 0, 40, 0, 47, 0, 44, 0,
  45, 0, 45, 0, 52, 0, 45, 0, 50, 0, 50, 0, 52, 0, 52, 0,
  45, 0, 0, 0, 40, 0, 0, 0, 41, 0, 40, 0, 39, 0, 40, 0];
// ステージ3 しろ：緊張感（ニ短調。きざむベースと半音のメロディ）
const MEL_CASTLE = [
  74, 0, 0, 74, 0, 0, 77, 0, 76, 0, 74, 0, 73, 0, 0, 0,
  74, 0, 0, 74, 0, 0, 79, 0, 77, 0, 76, 0, 74, 0, 73, 0,
  70, 0, 0, 70, 0, 0, 74, 0, 72, 0, 70, 0, 69, 0, 0, 0,
  69, 0, 70, 0, 72, 0, 73, 0, 74, 0, 0, 0, 81, 0, 0, 0];
const BAS_CASTLE = [
  38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 38, 0, 37, 0, 37, 0,
  38, 0, 38, 0, 38, 0, 38, 0, 36, 0, 36, 0, 37, 0, 37, 0,
  34, 0, 34, 0, 34, 0, 34, 0, 33, 0, 33, 0, 33, 0, 33, 0,
  33, 0, 33, 0, 33, 0, 33, 0, 37, 0, 37, 0, 40, 0, 45, 0];
// ステージ4 アイス：キラキラした明るい曲（ホ長調。三角波のメロディと、はずむベース）
const MEL_ICE = [
  76, 0, 0, 0, 83, 0, 81, 0, 80, 0, 0, 0, 76, 0, 0, 0,
  78, 0, 0, 0, 81, 0, 80, 0, 78, 0, 76, 0, 75, 0, 0, 0,
  76, 0, 80, 0, 83, 0, 88, 0, 87, 0, 85, 0, 83, 0, 81, 0,
  80, 0, 78, 0, 76, 0, 0, 0, 71, 0, 75, 0, 76, 0, 0, 0];
const BAS_ICE = [
  40, 0, 47, 0, 52, 0, 47, 0, 40, 0, 47, 0, 52, 0, 47, 0,
  45, 0, 52, 0, 57, 0, 52, 0, 47, 0, 54, 0, 59, 0, 54, 0,
  40, 0, 47, 0, 52, 0, 47, 0, 49, 0, 56, 0, 61, 0, 56, 0,
  45, 0, 52, 0, 47, 0, 54, 0, 40, 0, 47, 0, 52, 0, 0, 0];
// 曲のリスト：bpm（ふつう / 残りスター1つの速いテンポ）・メロディの音色と大きさ・ドラム（hat：シャカシャカ / kick：ドン）
const SONGS = {
  title: { mel: MEL_TITLE, bas: BAS_TITLE, bpm: 126, fast: 126, mw: 'square', mv: 0.1, hat: [2, 6, 10, 14], kick: [0, 8] },
  0: { mel: MEL, bas: BAS, bpm: 138, fast: 192, mw: 'square', mv: 0.1, hat: [2, 6, 10, 14], kick: [] },
  1: { mel: MEL_UNDER, bas: BAS_UNDER, bpm: 120, fast: 176, mw: 'triangle', mv: 0.18, hat: [4, 12], kick: [0, 8] },
  2: { mel: MEL_CASTLE, bas: BAS_CASTLE, bpm: 144, fast: 196, mw: 'square', mv: 0.085, hat: [2, 6, 10, 14], kick: [0, 4, 8, 12] },
  3: { mel: MEL_ICE, bas: BAS_ICE, bpm: 132, fast: 184, mw: 'triangle', mv: 0.17, hat: [2, 6, 10, 14], kick: [0, 8] },
};
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
function bgmStart() {
  if (!AU.ctx || AU.on) return;
  AU.on = true; AU.step = 0; AU.nextT = AU.ctx.currentTime + 0.1;
  AU.timer = setInterval(bgmTick, 25);
}
function bgmStop() { AU.on = false; clearInterval(AU.timer); }
// 曲を切り替える（'title' かステージ番号）。同じ曲なら何もしない
function bgmPlay(id) {
  if (!SONGS[id]) id = 0;
  if (AU.song !== id) { AU.song = id; AU.step = 0; if (AU.ctx) AU.nextT = AU.ctx.currentTime + 0.1; }
  bgmStart();
}
function bgmTick() {
  const c = AU.ctx; if (!c || !AU.on) return;
  // 残りスター1つで曲を速く（切り替わった瞬間に合図の音）
  if (AU.fast && !AU.wasFast) sfx('hurry');
  AU.wasFast = AU.fast;
  const S = SONGS[AU.song === undefined ? (G.running ? STAGE_NO : 'title') : AU.song] || SONGS[0];
  const spb = 60 / (AU.fast ? S.fast : S.bpm) / 4;
  if (AU.nextT < c.currentTime - 0.5) AU.nextT = c.currentTime + 0.05;   // 画面を切り替えて止まっていた時は、今から続ける
  while (AU.nextT < c.currentTime + 0.12) {
    const s = AU.step % 64, d = AU.nextT - c.currentTime, b = s % 16;
    if (SET.bgm && d >= 0) {
      if (S.mel[s]) tone(midi(S.mel[s]), spb * 1.7, S.mw, S.mv, 0, d, AU.bgm);
      if (S.bas[s]) tone(midi(S.bas[s]), spb * 1.9, 'triangle', 0.3, 0, d, AU.bgm);
      if (S.hat.includes(b)) noise(0.03, 0.07, 7000, d, AU.bgm);
      if (S.kick.includes(b)) tone(110, 0.09, 'sine', 0.22, 45, d, AU.bgm);
    }
    AU.nextT += spb; AU.step++;
  }
}

// ============================================================
//  入力（キーボード / コントローラー / タッチ）
// ============================================================
const KEYS = {
  left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], down: ['ArrowDown', 'KeyS'], up: ['ArrowUp', 'KeyW'],
  jump: ['ArrowUp', 'KeyW', 'Space', 'KeyZ', 'KeyK'], dash: ['ShiftLeft', 'ShiftRight', 'KeyX', 'KeyJ'],
  spin: ['KeyC', 'KeyL'], stock: ['KeyE'],
};
const keyDown = new Set();
const keyTap = blankIn();          // フレーム間の一瞬の押下も拾う
let lastDev = 'key';
const touchIn = blankIn();
const HUM = { held: blankIn(), pressed: blankIn(), prev: blankIn() };
let padPrevBtn = [];
const padMenu = { up: false, down: false, left: false, right: false, a: false, b: false, start: false };

window.addEventListener('keydown', (e) => {
  if (e.target && e.target.tagName === 'INPUT') { if (e.code === 'Enter') e.target.blur(); return; }
  lastDev = 'key';
  audioUnlock();
  if (!e.repeat) {
    for (const k in KEYS) if (KEYS[k].includes(e.code)) keyTap[k] = true;
    menuKey(e);
  }
  keyDown.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
});
window.addEventListener('keyup', (e) => keyDown.delete(e.code));
// PC：ファイア状態のとき、左クリックでファイアボール（WASD移動・Shiftダッシュ・左クリックでファイア）
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || e.button !== 0) return;
  if (typeof G === 'undefined' || !G.running || UI.cur !== 'none') return;
  if (e.target && e.target.closest && e.target.closest('#sub')) return;   // 下画面のアイテム枠はストック
  lastDev = 'key'; audioUnlock();
  HUM.pressed.dash = true;
  e.preventDefault();
});

let padMag = 0;
function readPad(out) {
  padMag = 0;
  let pads = [];
  try { pads = navigator.getGamepads ? navigator.getGamepads() : []; } catch (e) { pads = []; }
  const m = { up: false, down: false, left: false, right: false, a: false, b: false, start: false };
  let any = false;
  for (const gp of pads) {
    if (!gp || !gp.connected) continue;
    const b = (i) => !!(gp.buttons[i] && gp.buttons[i].pressed);
    const ax = gp.axes || [];
    // ボタンの位置（標準配置）：0=下 1=右 2=左 3=上（Switchの B / A / Y / X）
    // ゲーム中：A・B=ジャンプ / Y=ダッシュ・ファイア / X・L・R・ZL・ZR=スピン / −=アイテムストック / ＋=ポーズ
    // A/B入れ替え：メニューの決定・もどる / X/Y入れ替え：ダッシュとスピン
    const A = SET.swapAB ? 1 : 0, B = SET.swapAB ? 0 : 1, PY_ = SET.swapXY ? 3 : 2, PX_ = SET.swapXY ? 2 : 3;
    const lx = ax[0] || 0, ly = ax[1] || 0;
    const L = b(14) || lx < -0.3, R = b(15) || lx > 0.3, U = b(12) || ly < -0.6, D = b(13) || ly > 0.55;
    out.left = out.left || L; out.right = out.right || R; out.up = out.up || U; out.down = out.down || D;
    out.jump = out.jump || b(0) || b(1) || U;
    out.dash = out.dash || b(PY_);
    out.spin = out.spin || b(PX_) || b(4) || b(5) || b(6) || b(7);
    out.stock = out.stock || b(8);
    // スティックの倒し具合で歩く速さ（十字キーは最大）
    if (!b(14) && !b(15) && Math.abs(lx) > 0.3) padMag = Math.max(padMag, clamp((Math.abs(lx) - 0.3) / 0.55, 0, 1));
    else if (L || R) padMag = 1;
    m.up = m.up || U; m.down = m.down || D; m.left = m.left || L; m.right = m.right || R;
    m.a = m.a || b(A); m.b = m.b || b(B); m.start = m.start || b(9);
    for (let i = 0; i < gp.buttons.length; i++) if (b(i) && !padPrevBtn[i]) any = true;
    if (Math.abs(lx) > 0.5 || Math.abs(ly) > 0.5) any = true;
    padPrevBtn = gp.buttons.map((x) => !!(x && x.pressed));
    break;
  }
  if (any) { lastDev = 'pad'; audioUnlock(); }
  // メニュー操作（押した瞬間だけ）
  const edge = (k) => m[k] && !padMenu[k];
  if (edge('start')) onPauseKey();
  if (UI.cur !== 'none') {
    if (edge('up') || edge('left')) menuMove(-1);
    if (edge('down') || edge('right')) menuMove(1);
    if (edge('a')) menuPress();
    if (edge('b')) menuBack();
  }
  Object.assign(padMenu, m);
}

function pollInput() {
  const h = blankIn();
  for (const k in KEYS) for (const c of KEYS[k]) if (keyDown.has(c)) h[k] = true;
  readPad(h);
  for (const k in touchIn) if (touchIn[k]) h[k] = true;
  const p = blankIn();
  for (const k in h) p[k] = (h[k] && !HUM.prev[k]) || keyTap[k];
  for (const k in keyTap) keyTap[k] = false;
  // アナログ（スティックの倒し具合）：mag=歩く速さの割合、run=スマホでスティックを端まで倒したらダッシュ
  let mag = 1, run = false;
  const kb = KEYS.left.concat(KEYS.right).some((c) => keyDown.has(c));
  if (!kb) {
    if (TCH.dpadId !== null && (touchIn.left || touchIn.right)) { mag = touchMag.mag; run = touchMag.run; }
    else if (padMag > 0) mag = padMag;
  }
  HUM.held = h;
  for (const k in p) HUM.pressed[k] = HUM.pressed[k] || p[k];
  HUM.prev = h;
  h.mag = mag; h.run = run;
}

// ---- タッチ（iOS Safari の押しっぱなし対策込み）----
const TCH = { dpadId: null, map: new Map(), snap: [], pads: null, origin: null };
function touchLayout() {
  const get = (id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(); return { el, x: r.left + r.width / 2, y: r.top + r.height / 2, r: r.width / 2 }; };
  TCH.pads = { dpad: get('t-dpad'), jump: get('t-jump'), spin: get('t-spin'), dash: get('t-dash'), stock: get('t-stock'), pause: get('t-pause') };
}
function touchReset() {
  TCH.dpadId = null; TCH.map.clear();
  for (const k in touchIn) touchIn[k] = false;
  touchMag.run = false; touchMag.mag = 1; const dp = $('#t-dpad'); if (dp) dp.classList.remove('run');
  const knob = $('#t-knob'); if (knob) knob.style.transform = '';
  $$('.t-btn').forEach((b) => b.classList.remove('on'));
}
function touchAssign(t) {
  if (!TCH.pads) touchLayout();
  const P = TCH.pads, x = t.clientX, y = t.clientY;
  const dd = Math.hypot(x - P.dpad.x, y - P.dpad.y);
  const z = LAY.dzone, inZone = z && x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1;
  if (TCH.dpadId === null && (dd < P.dpad.r * 1.5 || inZone)) {
    TCH.dpadId = t.identifier; TCH.origin = { x: P.dpad.x, y: P.dpad.y }; touchDpad(t); return;
  }
  // 見た目より少し広い当たり判定（隣と重なる所は近い方）
  let best = null, bd = 1e9;
  for (const k of ['jump', 'spin', 'dash', 'stock', 'pause']) {
    const b = P[k], d = Math.hypot(x - b.x, y - b.y);
    if (d < b.r * 1.35 && d / b.r < bd) { bd = d / b.r; best = k; }
  }
  if (best) {
    if (best === 'pause') { onPauseKey(); return; }
    TCH.map.set(t.identifier, best);
    if (best === 'jump') HUM.pressed.jump = true;
    if (best === 'spin') HUM.pressed.spin = true;
    if (best === 'dash') HUM.pressed.dash = true;
    if (best === 'stock') HUM.pressed.stock = true;
  }
}
const touchMag = { mag: 1, run: false };
function touchDpad(t) {
  const o = TCH.origin, dx = t.clientX - o.x, dy = t.clientY - o.y;
  touchIn.left = dx < -12; touchIn.right = dx > 12;
  // 倒し具合：ゆっくり〜歩き、端の近くまで倒すとダッシュ
  const R = Math.max(30, (TCH.pads ? TCH.pads.dpad.r : 66) * 0.78), ax = Math.abs(dx);
  touchMag.mag = clamp(0.3 + (ax - 12) / (R * 0.7 - 12) * 0.7, 0.3, 1);
  touchMag.run = ax >= R * 0.82;
  const kn = $('#t-dpad'); if (kn) kn.classList.toggle('run', touchMag.run && (touchIn.left || touchIn.right));
  const pd = touchIn.down; touchIn.down = dy > 24 && Math.abs(dy) > Math.abs(dx) * 0.6;
  const pu = touchIn.up; touchIn.up = dy < -30 && Math.abs(dy) > Math.abs(dx) * 0.8;
  if (touchIn.down && !pd) HUM.pressed.down = true;
  if (touchIn.up && !pu) HUM.pressed.up = true;
  const len = Math.min(1, Math.hypot(dx, dy) / (R * 0.86)), ang = Math.atan2(dy, dx), tr = R * 0.7;
  const knob = $('#t-knob'); if (knob) knob.style.transform = `translate(${Math.cos(ang) * len * tr}px,${Math.sin(ang) * len * tr}px)`;
}
function touchRefresh() {
  for (const k of ['jump', 'spin', 'dash', 'stock']) touchIn[k] = false;
  for (const v of TCH.map.values()) touchIn[v] = true;
  for (const k of ['jump', 'spin', 'dash', 'stock']) { const el = document.getElementById('t-' + k); if (el) el.classList.toggle('on', touchIn[k]); }
}
function touchRebuild(list) {
  touchReset();
  for (const t of list) touchAssign(t);
  touchRefresh();
}
function setupTouch() {
  const layer = $('#touch');
  const snap = (e) => { TCH.snap = Array.from(e.touches).map((t) => ({ identifier: t.identifier, clientX: t.clientX, clientY: t.clientY })); };
  layer.addEventListener('touchstart', (e) => {
    e.preventDefault(); lastDev = 'touch'; audioUnlock();
    // 1本目のタッチなら全部リセットしてから割り当て
    if (e.touches.length === e.changedTouches.length) touchReset();
    for (const t of e.changedTouches) touchAssign(t);
    touchRefresh(); snap(e);
  }, { passive: false });
  layer.addEventListener('touchmove', (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === TCH.dpadId) touchDpad(t);
      else if (TCH.map.has(t.identifier)) {
        // ボタン間をスライド
        const P = TCH.pads; let best = null, bd = 1e9;
        for (const k of ['jump', 'spin', 'dash', 'stock']) { const b = P[k], d = Math.hypot(t.clientX - b.x, t.clientY - b.y); if (d < b.r * 1.35 && d / b.r < bd) { bd = d / b.r; best = k; } }
        if (best && best !== TCH.map.get(t.identifier)) { HUM.pressed[best] = true; TCH.map.set(t.identifier, best); }
      }
    }
    touchRefresh(); snap(e);
  }, { passive: false });
  const end = (e) => {
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.identifier === TCH.dpadId) { TCH.dpadId = null; touchIn.left = touchIn.right = touchIn.up = touchIn.down = false; touchMag.run = false; const k = $('#t-knob'); if (k) k.style.transform = ''; const dp = $('#t-dpad'); if (dp) dp.classList.remove('run'); }
      TCH.map.delete(t.identifier);
    }
    if (e.touches.length === 0) touchReset();   // 指が全部離れたら全部リセット
    touchRefresh(); snap(e);
  };
  layer.addEventListener('touchend', end, { passive: false });
  layer.addEventListener('touchcancel', end, { passive: false });
  // 1本目のタッチ（isPrimary）でもリセットして、今触っている指だけ割り当て直す
  layer.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && e.isPrimary) touchRebuild(TCH.snap); });
  window.addEventListener('resize', () => setTimeout(touchLayout, 80));
  window.addEventListener('orientationchange', () => setTimeout(() => { resize(); touchLayout(); }, 300));
}
// どこをタッチしても「タッチ操作中」にする（メニューのボタンを押したときも）
document.addEventListener('touchstart', () => { lastDev = 'touch'; }, { passive: true, capture: true });
document.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') lastDev = 'touch'; }, { passive: true, capture: true });
if (window.matchMedia && matchMedia('(hover: none) and (pointer: coarse)').matches) lastDev = 'touch';
function inputPanic() {
  touchReset(); keyDown.clear();
  for (const k in HUM.held) { HUM.held[k] = false; HUM.prev[k] = false; HUM.pressed[k] = false; }
}
window.addEventListener('blur', () => { inputPanic(); if (isOffline() && G.running && !G.paused) openPause(); });
window.addEventListener('pagehide', inputPanic);
document.addEventListener('visibilitychange', () => { if (document.hidden) { inputPanic(); if (isOffline() && G.running && !G.paused) openPause(); } });
// 拡大・コピペ・メニュー対策
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('gesturechange', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('selectstart', (e) => { if (!(e.target && e.target.tagName === 'INPUT')) e.preventDefault(); });
let lastTouchEnd = 0;
document.addEventListener('touchend', (e) => { const t = Date.now(); if (t - lastTouchEnd < 320 && !(e.target && e.target.closest && e.target.closest('button, input, a'))) e.preventDefault(); lastTouchEnd = t; }, { passive: false });
document.addEventListener('touchmove', (e) => { if (!e.target.closest || !e.target.closest('.rooms, .panel')) e.preventDefault(); }, { passive: false });
// ブラウザのキー操作での拡大（Ctrl + / - / ホイール）もできるだけ止める（画面のマス数はどちらにしても変わらない）
window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
window.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && ['Equal', 'Minus', 'NumpadAdd', 'NumpadSubtract', 'Semicolon'].includes(e.code)) e.preventDefault(); });

// ============================================================
//  ワールド
// ============================================================
const W = {
  orig: [], tiles: [], coins: [], enemies: [], items: [], dstars: [], fbs: [], parts: [], pipes: [], bumps: [],
  points: [], eSpawns: [], springs: [], liftT: 0,
  big: { on: false, x: 0, y: 0, t: 0, idx: -1 },
  score: { stars: [0, 0], coins: [0, 0], wins: [0, 0], lives: [0, 0] },
  nextId: 1, tileVer: 0, state: 'menu', stateT: 0, round: 1, winner: -1,
};
const TILE_CH = '.GB?REP#CI=JhiyXxT';   // 通信で受け取ってよいタイル文字
function parseStage() {
  W.orig = []; W.coins = []; W.points = []; W.eSpawns = []; W.liftCol = null; W.cannons = []; W.pads = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      let ch = STAGE[r][c] || '.';
      if (ch === 'S') {
        if ((STAGE[r][c - 1] !== 'S') && (!STAGE[r - 1] || STAGE[r - 1][c] !== 'S')) W.points.push({ x: (c + 1) * TILE, y: (r + 1) * TILE });
        ch = '.';
      } else if (ch === 'o') { W.coins.push({ x: (c + 0.5) * TILE, y: (r + 0.5) * TILE, taken: false }); ch = '.'; }
      else if (ch === 'K' || ch === 'N' || ch === 'M' || ch === 'O' || ch === 'U') { W.eSpawns.push({ type: ch === 'K' ? 'k' : ch === 'N' ? 'n' : ch === 'O' ? 'b' : ch === 'U' ? 'u' : 'r', x: (c + 0.5) * TILE, y: (r + 1) * TILE }); ch = '.'; }
      else if (ch === 'X') W.cannons.push({ c, r, t: 0 });   // キラー大砲（タイルとしても残す）
      else if (ch === 'T') W.pads.push({ c, r });            // スピンブロック（CPUが使う）
      else if (ch === 'L') { if (!W.liftCol) W.liftCol = { c0: c, w: 0 }; if (c >= W.liftCol.c0) W.liftCol.w = Math.max(W.liftCol.w, c - W.liftCol.c0 + 1); ch = '.'; }
      else if (!TILE_CH.includes(ch)) ch = '.';
      row.push(ch);
    }
    W.orig.push(row);
  }
  W.tiles = W.orig.map((r) => r.slice());
}
function tileAt(c, r) { if (r < 0 || r >= ROWS) return '.'; return W.tiles[r][mod(c, COLS)]; }
function solidTile(c, r) { return tileAt(c, r) !== '.'; }
function solid(c, r) {
  if (r < 0 || r >= ROWS) return false;
  c = mod(c, COLS);
  const ch = W.tiles[r][c];
  if (ch !== '.' && ch !== '=') return true;
  // スタート土管：下からニョキニョキ出てくる途中は、土管の上面より下にあるマスだけ固い（上に立つ人はリフトのように押し上げる）
  for (const p of W.pipes) if (c >= p.col && c < p.col + 2 && r >= PIPE_TOP_ROW && r <= PIPE_TOP_ROW + 2 && r * TILE >= PIPE_TOP_ROW * TILE + pipeOff(p) - 0.5) return true;
  return false;
}
// スタート土管が、出きった位置よりどれだけ下にあるか（0＝出きった）。ゆっくり出始めて、最後はゆっくり止まる
function pipeOff(p) {
  const k = clamp((p.t - (p.d || 0)) / GAME.PIPE_UP, 0, 1), e = k * k * (3 - 2 * k);
  return GAME.PIPE_H * TILE * (1 - e);
}
function pipeOffOf(i) { const p = W.pipes.find((q) => q.i === i); return p ? pipeOff(p) : 0; }
// すり抜け足場（下からは通れて、上には乗れる）
function semi(c, r) { return r >= 0 && r < ROWS && W.tiles[r][mod(c, COLS)] === '='; }
function standable(c, r) { return solid(c, r) || semi(c, r); }
// ミニブロック h はマスの上半分だけが固い（下半分はマメキノコで通れるすき間）
const HALF_T = TILE / 2;
function isHalf(c, r) { return r >= 0 && r < ROWS && W.tiles[r][mod(c, COLS)] === 'h'; }
function colSolid(c, t, b) { const r0 = Math.floor(t / TILE), r1 = Math.floor(b / TILE); for (let r = r0; r <= r1; r++) if (solid(c, r) && !(isHalf(c, r) && t >= r * TILE + HALF_T)) return true; return false; }
// 上から着地：ミニブロックは、前のフレームで足が上半分より上にあった時だけ乗る
function rowLand(r, l, rr, py) { const c0 = Math.floor(l / TILE), c1 = Math.floor(rr / TILE); for (let c = c0; c <= c1; c++) if (solid(c, r) && (!isHalf(c, r) || py <= r * TILE + HALF_T)) return true; return false; }
// 頭をぶつける：ぶつかった面の y（ミニブロックは上半分の下の面）。ぶつからなければ -1
function rowHead(r, l, rr, top) {
  const c0 = Math.floor(l / TILE), c1 = Math.floor(rr / TILE); let y = -1;
  for (let c = c0; c <= c1; c++) {
    if (!solid(c, r)) continue;
    if (isHalf(c, r)) { if (top < r * TILE + HALF_T) y = Math.max(y, r * TILE + HALF_T); }
    else y = Math.max(y, (r + 1) * TILE);
  }
  return y;
}
function rowSolid(r, l, rr) { const c0 = Math.floor(l / TILE), c1 = Math.floor(rr / TILE); for (let c = c0; c <= c1; c++) if (solid(c, r)) return true; return false; }
function rowSemi(r, l, rr) { const c0 = Math.floor(l / TILE), c1 = Math.floor(rr / TILE); for (let c = c0; c <= c1; c++) if (semi(c, r)) return true; return false; }
function boxSolid(l, t, r, b) { for (let row = Math.floor(t / TILE); row <= Math.floor(b / TILE); row++) for (let c = Math.floor(l / TILE); c <= Math.floor(r / TILE); c++) if (solid(c, row) && !(isHalf(c, row) && t >= row * TILE + HALF_T)) return true; return false; }
// 敵・アイテム用の移動
function bodyMove(o, w, h, dt) {
  const res = { hx: false, land: false, head: false };
  o.x += o.vx * dt;
  let l = o.x - w / 2, r = o.x + w / 2;
  const t = o.y - h + 1, b = o.y - 1;
  if (o.vx > 0) { const c = Math.floor(r / TILE); if (colSolid(c, t, b)) { o.x = c * TILE - w / 2 - 0.01; res.hx = true; } }
  else if (o.vx < 0) { const c = Math.floor(l / TILE); if (colSolid(c, t, b)) { o.x = (c + 1) * TILE + w / 2 + 0.01; res.hx = true; } }
  o.x = mod(o.x, WW);
  const py = o.y;
  o.y += o.vy * dt;
  l = o.x - w / 2 + 0.5; r = o.x + w / 2 - 0.5;
  if (o.vy > 0) { const row = Math.floor(o.y / TILE); if (rowLand(row, l, r, py) || (rowSemi(row, l, r) && py <= row * TILE + 0.5)) { o.y = row * TILE; res.land = true; } }
  else if (o.vy < 0) { const row = Math.floor((o.y - h) / TILE), hy = rowHead(row, l, r, o.y - h); if (hy >= 0) { o.y = hy + h; res.head = true; } }
  return res;
}
// 足もとが氷か（i 氷の地面・y 氷ブロック）。氷以外のブロックに少しでも乗っていればすべらない
function onIce(p) {
  if (!p.onGround || p.onLift !== null) return false;
  const r = Math.floor((p.y + 1) / TILE), c0 = Math.floor((p.x - p.w / 2 + 0.5) / TILE), c1 = Math.floor((p.x + p.w / 2 - 0.5) / TILE);
  let ice = false;
  for (let c = c0; c <= c1; c++) { const t = tileAt(c, r); if (t === 'i' || t === 'y') ice = true; else if (t !== '.') return false; }
  return ice;
}
// 足の下（まんなか）がスピンブロックか
function padUnder(p) { return tileAt(Math.floor(p.x / TILE), Math.floor((p.y + 1) / TILE)) === 'T'; }
const groundBelow = (x, y, rows) => { const c = Math.floor(x / TILE), r0 = Math.floor(y / TILE); for (let r = r0; r < r0 + rows; r++) if (standable(c, r)) return true; return false; };

// ---- リフト（下から出てきて上へ消える。時間から位置が決まるので全端末で同じ）----
const LIFT_H = 16;
const DSTAR_R = 15;   // 落ちたスターの半径（当たり判定）
function liftsAt(t) {
  const L = W.liftCol, S = STG.lift;
  if (!L || !S) return [];
  const gap = S.gap * TILE, run = t * S.speed, base = WH + LIFT_H + 8;
  const out = [], k0 = Math.floor(run / gap);
  for (let n = 0; n < 8; n++) {
    const id = k0 - n, y = base - (run - id * gap);
    if (y < -LIFT_H) break;
    if (y <= base) out.push({ id, x0: L.c0 * TILE, x1: (L.c0 + L.w) * TILE, y });
  }
  return out;
}
// ---- ステージ3：下がってくる天井と、上下する柱（リフトと同じく時間から位置が決まるので全端末で同じ）----
// 0〜T秒で 0→1 に進む。最初の ramp 秒でだんだん速く → 一定の速さ → 最後の ramp 秒でだんだん遅くなって止まる
function easeMove(u, T, ramp) {
  const a = Math.min(ramp, T / 2), v = 1 / (T - a);   // 一定の速さ（1秒あたり）
  if (u <= 0) return 0;
  if (u >= T) return 1;
  if (u < a) return 0.5 * v * u * u / a;
  if (u > T - a) { const w = T - u; return 1 - 0.5 * v * w * w / a; }
  return v * (u - a / 2);
}
function mechK(t, M) {   // 0＝上にいる / 1＝下にいる
  const per = M.up + M.down + M.hold + M.rise, ph = mod(t, per), ramp = M.ramp || 0;
  if (ph < M.up) return 0;
  if (ph < M.up + M.down) return easeMove(ph - M.up, M.down, ramp);
  if (ph < M.up + M.down + M.hold) return 1;
  return 1 - easeMove(ph - M.up - M.down - M.hold, M.rise, ramp);
}
function mechAt(t) {
  const M = STG.mech; if (!M) return null;
  const k = mechK(t, M), per = M.up + M.down + M.hold + M.rise, ph = mod(t, per);
  return {
    k, ph,                                           // 下がる前の予告（ガタガタゆれる）はなし
    ceil: (M.ceil0 + k * (M.ceil1 - M.ceil0)) * TILE,
    pil: (M.pil0 + k * (M.pil1 - M.pil0)) * TILE,
    pcx: (M.pc + M.pw / 2) * TILE, pw: M.pw * TILE,
  };
}
// ラウンド開始の時刻：天井は下がった状態で止まっていて、ここから上がり始める（天井のないステージは0）
function mechStartT() { const M = STG.mech; return M ? M.up + M.down + M.hold : 0; }
// ラウンド開始の土管から出てくるまでは、天井を下で止めておく
function mechHolding() { return !!STG.mech && G.running && W.state === 'intro' && W.stateT > GAME.INTRO - GAME.PIPE_UP - GAME.PIPE_WAIT - GAME.EMERGE; }
// 天井の下の面が高さ y まで下りてくるのは何秒後か（12秒先までに来なければ Infinity）
function ceilTimeTo(y) {
  if (!STG.mech || !W.mech) return Infinity;
  if (W.mech.ceil >= y) return 0;
  for (let d = 0.1; d <= 12; d += 0.1) { const m = mechAt(W.liftT + d); if (m.ceil >= y) return d; }
  return Infinity;
}
// 体が柱の横にめりこんでいるか（-1：柱の左 / 1：柱の右 / 0：なし）。足が柱の上面より上なら乗っているだけ
function pillarHit(x, y, w) {
  const m = W.mech; if (!m) return 0;
  const dx = wdx(m.pcx, x);
  if (Math.abs(dx) >= m.pw / 2 + w / 2 || y <= m.pil + 2) return 0;
  return dx < 0 ? -1 : 1;
}
function pillarOut(o, w, side) { o.x = mod(W.mech.pcx + side * (W.mech.pw / 2 + w / 2 + 0.01), WW); }
// 天井より上に体が出ていたら、下へ押す。押した先が地面などで埋まるなら true（つぶされた）
function ceilPush(o, w, h) {
  const m = W.mech; if (!m || o.y - h >= m.ceil) return false;
  const ny = m.ceil + h;
  if (boxSolid(o.x - w / 2 + 0.5, ny - h + 1, o.x + w / 2 - 0.5, ny - 1) || pillarHit(o.x, ny, w)) return true;
  o.y = ny; if (o.vy < 0) o.vy = 0;
  return false;
}
// その位置に乗っているリフト
function liftUnder(x, y, w) {
  for (const l of W.lifts) { if (Math.abs(y - l.y) < 1.5 && Math.abs(wdx((l.x0 + l.x1) / 2, x)) < (l.x1 - l.x0) / 2 + w / 2 - 2) return l; }
  return null;
}
// ---- ワープ土管 ----
function warpAt(x, y) {
  const ws = STG.warps || [];
  for (let k = 0; k < ws.length; k++) {
    const [c, r] = ws[k];
    if (Math.abs(y - r * TILE) < 1.5 && Math.abs(wdx((c + 1) * TILE, x)) < 14) return k;
  }
  return -1;
}

function newEnemy(k, spawn) {
  const s = W.eSpawns[k];
  return { id: W.nextId++, sp: k, type: s.type, x: s.x, y: s.y, vx: 0, vy: 0, face: -1, st: 'walk', t: 0, spawn, grace: 0, kicker: -1, holder: -1, shellT: 0, og: false };
}
function resetEnemies() {
  W.enemies = W.eSpawns.map((s, k) => newEnemy(k, 1.0));
}
// 敵の再出現：たおされた・穴に落ちた・爆発した敵は、出現位置が両方のプレイヤーの画面に映っていない時に、
//  どちらかの画面のはしが出現位置の横1マスまで近づいたら、そこにまた出てくる（転がっている甲羅など、まだステージにいる間は出ない）
// カメラ：右を向いている時は自分が中央よりやや左（左向きはやや右）で固定。向きを変えただけでは動かず、
//  その向きに歩いて（走って）いる間だけ、少しずつそっちへずれていく（一瞬ふり向いただけで画面が変わらない）
const CAM_LEAD = VIEW_W * 0.08, CAM_SHIFT = 0.35;   // ずれの大きさ（画面の幅の8%）／ずれていく速さ（横の速さ×これ）
function updLead(p, dt) {
  const want = p.face * CAM_LEAD;
  if (typeof p.camLead !== 'number') p.camLead = want;
  if (p.camLead !== want && Math.sign(p.vx) === p.face && Math.abs(p.vx) > 8) p.camLead = approach(p.camLead, want, Math.abs(p.vx) * CAM_SHIFT * dt);
}
function viewLeft(p) { return p.x - VIEW_W / 2 + (typeof p.camLead === 'number' ? p.camLead : p.face * CAM_LEAD); }   // その人の画面の左はし（カメラと同じ計算）
function hostRespawnEnemies() {
  const ps = G.players.filter((p) => p && !p.dead && p.emerge <= 0);
  for (let k = 0; k < W.eSpawns.length; k++) {
    if (W.enemies.some((e) => e.sp === k)) continue;
    const sx = W.eSpawns[k].x;
    let seen = false, near = false;
    for (const p of G.players) {
      const d = mod(sx - viewLeft(p), WW);              // 画面の左はしから右へ測った距離
      const out = d < VIEW_W + 14 ? 0 : Math.min(d - VIEW_W - 14, WW - d - 14);   // 画面の外にどれだけ離れているか（敵の半分の幅ぶん余裕）
      if (out <= 0) seen = true;
    }
    if (seen) continue;
    for (const p of ps) {
      const d = mod(sx - viewLeft(p), WW);
      const out = Math.min(d - VIEW_W - 14, WW - d - 14);
      if (out <= GAME.ENEMY_RESPAWN_GAP) near = true;
    }
    if (near) W.enemies.push(newEnemy(k, 0));
  }
}
function resetLevel(keepUnderPlayers) {
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const o = W.orig[r][c];
    if (W.tiles[r][c] === o) continue;
    if (keepUnderPlayers && o !== '.') {
      const bx = { cx: (c + 0.5) * TILE, w: TILE, t: r * TILE, b: (r + 1) * TILE };
      if (G.players.some((p) => !p.dead && overlap(bx, p.box()))) continue; // 人が埋まらないように
    }
    W.tiles[r][c] = o;
  }
  for (const co of W.coins) co.taken = false;
  W.tileVer++;
}
function resetWorld() {
  W.tiles = W.orig.map((r) => r.slice());
  for (const co of W.coins) co.taken = false;
  W.items = []; W.dstars = []; W.fbs = []; W.parts = []; W.pipes = []; W.bumps = []; W.springs = []; W.pcoins = [];
  resetEnemies();
  W.big = { on: false, x: 0, y: 0, t: 0, idx: -1 };
  W.liftT = mechStartT(); W.lifts = liftsAt(W.liftT); W.mech = mechAt(W.liftT);
  for (const cn of W.cannons || []) { cn.t = 0; cn.fired = false; }
  W.tileVer++;
}
function tilesStr() { return W.tiles.map((r) => r.join('')).join(''); }
function setTilesStr(s) {
  if (typeof s !== 'string' || s.length !== ROWS * COLS) return;
  let ch = false;
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const v = s[r * COLS + c]; if (W.tiles[r][c] !== v && TILE_CH.includes(v)) { W.tiles[r][c] = v; ch = true; } }
  if (ch) W.tileVer++;
}

// ---- エフェクト ----
function part(o) { if (W.parts.length < 400) W.parts.push(Object.assign({ t: 0, life: 0.5, vx: 0, vy: 0, g: 0, size: 3, color: '#fff', kind: 'dot' }, o)); }
function dust(x, y, n, dir) { for (let i = 0; i < (n || 3); i++) part({ x: x + rnd(-6, 6), y: y - rnd(0, 3), vx: rnd(-40, 40) + (dir || 0) * 30, vy: rnd(-50, -10), life: rnd(0.25, 0.4), size: rnd(2.5, 4.5), color: 'rgba(235,225,205,.9)', kind: 'dust' }); }
function starsFx(x, y, n) { for (let i = 0; i < (n || 6); i++) { const a = (i / (n || 6)) * Math.PI * 2 + rnd(0, 0.4); part({ x, y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, life: 0.35, size: 4, color: '#fff3a8', kind: 'star' }); } }
function ringFx(x, y) { part({ x, y, life: 0.35, size: 6, color: 'rgba(255,255,255,.9)', kind: 'ring' }); }
function brickFx(x, y) { const col = STG.theme === 'under' ? '#3f8de8' : STG.theme === 'castle' ? '#3a5cd0' : STG.theme === 'ice' ? '#8592a8' : '#c8642c'; for (let i = 0; i < 4; i++) part({ x: x + (i % 2 ? 8 : -8), y: y + (i < 2 ? -8 : 8), vx: (i % 2 ? 1 : -1) * rnd(60, 110), vy: -rnd(260, 420), g: 1400, life: 0.9, size: 7, color: col, kind: 'brick' }); }
function coinPop(x, y) { part({ x, y, vy: -380, g: 1300, life: 0.5, size: 8, kind: 'coin' }); }
function floatText(x, y, s, color) { part({ x, y, vy: -40, life: 0.9, size: 14, color: color || '#fff', kind: 'text', s }); }
function shake(a, t) { G.shakeA = Math.max(G.shakeA, a); G.shakeT = Math.max(G.shakeT, t); }

// ============================================================
//  プレイヤー
// ============================================================
const STOCKS = ['', 'mush', 'flower', 'mini'];
class Player {
  constructor(i) {
    this.i = i; this.local = true; this.cpu = null; this.name = i === 0 ? '1P' : '2P';
    this.full();
  }
  get pal() { return this.i === 0 ? PAL1 : PAL2; }
  get isHuman() { return this.local && !this.cpu && !this.dummy; }   // dummy：テストプレイの動かない2P
  get sc() { return this.power === 0 ? HB.SMALL : 1; }
  get w() { return this.mini ? MINI.W : HB.W * this.sc; }
  get h() { return this.mini ? (this.crouch ? MINI.CH : MINI.H) : (this.crouch ? HB.CH : HB.H) * this.sc; }
  get standH() { return this.mini ? MINI.H : HB.H * this.sc; }   // 立った時の高さ
  box() { return boxOf(this.x, this.y, this.w, this.h); }
  hurtBox() { return boxOf(this.x, this.y, this.w - HB.INSET * 2, this.h); }
  full() {
    this.x = (PIPE_COLS[this.i] + 1) * TILE; this.y = PIPE_TOP_ROW * TILE; this.py = this.y; this.tx = this.x; this.ty = this.y;
    this.vx = 0; this.vy = 0; this.face = 1; this.onGround = true; this.crouch = false;
    this.power = 0; this.stock = ''; this.mini = false; this.safeT = 0;
    this.dead = false; this.deadT = 0; this.deadPit = false; this.respawnAsked = false; this.emerge = 0;
    this.inv = 0; this.starman = 0; this.stun = 0;
    this.tripFly = false; this.crouchAir = false; this.camLead = CAM_LEAD;   // 吹っ飛び中・しゃがみジャンプ中・カメラのずれ
    this.t = 0; this.runPh = 0; this.squash = 1; this.spinT = 0; this.blinkNext = rnd(1.8, 4.2); this.blinkT = 0;
    this.hitCD = 0; this.fireCD = 0; this.spinReadyPrev = true;
    this.carry = 0; this.carryT = 0; this.warp = null; this.warpClip = 0; this.springV = 0; this.dashHeld = false; this.onLift = null;
    this.hurtPose = ''; this.hurtDec = 0;          // ふまれた（stomp）・ずっこけ（trip）の見た目と、すべりの止まり方
    this.emergeWait = 0; this.emergeLen = GAME.EMERGE; this.respawnT = 0;   // 復活の待ち時間・画面が明るくなるまで
    this.clearMotion();
  }
  clearMotion() {
    this.coyote = 0; this.jumpBuf = 0; this.spinBuf = 0; this.downBuf = 0; this.upBuf = 0;
    this.jumpHeld = false; this.forceHold = false; this.jumpBoost = false; this.jumpT = 0; this.jumpY = this.y;
    this.tripleIn = false;   // 3段目のジャンプ中に何か入力したか（何もしなければ着地でぴったり止まる）
    this.wallLock = 0; this.wallDir = 0; this.wallSlide = false;
    this.spinJump = false; this.spinCool = 0; this.spinCD = 0; this.hover = 0; this.recover = 0; this.spinAnim = 0;
    this.gp = 0; this.gpT = 0; this.dashing = false; this.skid = false;
    this.jumpN = 0; this.chainT = 0; this.chainDir = 0; this.flip = false; this.flipT = 0;   // 3段ジャンプ
    this.padT = 0; this.padFly = false; this.drill = false;   // スピンブロック：乗っている時間・大スピンジャンプ中・ドリルスピン中
  }
  // 土管から出てくる（respawn：ミスからの復活。土管の中で少し待ってから出てくる）
  spawnAt(respawn) {
    const keep = this.stock;
    this.full();
    this.stock = keep;
    this.x = (PIPE_COLS[this.i] + 1) * TILE; this.y = PIPE_TOP_ROW * TILE + 34;
    this.emergeLen = respawn ? GAME.EMERGE_R : GAME.EMERGE;
    this.emergeWait = respawn ? GAME.RESPAWN_HOLD : GAME.PIPE_UP + GAME.PIPE_WAIT;   // 土管が下からニョキニョキ出てくる間は中で待つ（ラウンド開始は、出きってから1秒後に出てくる）
    this.emerge = this.emergeLen; this.inv = GAME.INV_RESPAWN + this.emergeWait + this.emergeLen; this.onGround = false;
    this.y = PIPE_TOP_ROW * TILE + 44 + pipeOffOf(this.i);   // 土管の中にかくれて待つ（土管と一緒に上がってくる）
    if (respawn) {
      this.respawnT = GAME.RESPAWN_BLACK;         // 真っ暗のあと、土管のところで画面が明るくなる
      if (this.i === G.me) { G.camX = mod(viewLeft(this), WW); updCamY({ y: PIPE_TOP_ROW * TILE, h: 0 }, 0, true); }
    }
    this.tx = this.x; this.ty = this.y;
    sfx('pipe');
  }
  canAirSpin() { return !this.onGround && !this.spinJump && this.spinCool <= 0 && this.spinCD <= 0 && !this.crouch && this.gp === 0; }
  canStand() { const hh = this.standH; return !boxSolid(this.x - this.w / 2 + 0.5, this.y - hh, this.x + this.w / 2 - 0.5, this.y - 1) && !(W.mech && this.y - hh < W.mech.ceil); }

  // ===== 1ステップの更新（Action Master と同じ順番）=====
  update(dt, held, pr) {
    const assist = SET.assist && this.isHuman && lastDev === 'touch';
    this.t += dt;
    this.squash = approach(this.squash, 1, dt * 3.2);
    this.blinkT = Math.max(0, this.blinkT - dt);
    if (this.t > this.blinkNext) { this.blinkT = 0.13; this.blinkNext = this.t + rnd(1.8, 4.2); }
    // ---- タイマー ----
    const dec = (k) => { if (this[k] > 0) this[k] = Math.max(0, this[k] - dt); };
    ['coyote', 'jumpBuf', 'spinBuf', 'downBuf', 'upBuf', 'wallLock', 'spinCool', 'spinCD', 'inv', 'stun', 'starman', 'hitCD', 'fireCD', 'spinAnim', 'respawnT', 'chainT', 'safeT'].forEach(dec);
    if (this.flip) this.flipT += dt;
    if (this.onGround && this.chainT <= 0) this.jumpN = 0;   // 着地してから時間がたったら3段ジャンプは1段目から
    // ヒップドロップされて倒れている・起き上がっている間は無敵（点滅はしない）。起き上がってから1秒だけ点滅
    if (this.hurtPose === 'trip' && this.stun > 0) this.inv = Math.max(this.inv, GAME.TRIP_BLINK);
    if (this.stun <= 0) { this.hurtPose = ''; this.hurtDec = 0; this.tripFly = false; }
    if (this.hover > 0) { this.hover -= dt; if (this.hover <= 0) { this.hover = 0; this.recover = PH.SPIN_RECOVER; } }
    else if (this.recover > 0) this.recover = Math.max(0, this.recover - dt);
    if (!this.onGround) this.jumpT += dt;
    if (this.spinJump) this.spinT += dt;
    this.py = this.y;

    if (this.dead) {
      this.deadT += dt;
      if (!this.deadPit) { if (this.deadT > 0.45) { this.vy = Math.min(this.vy + PH.G_DOWN * 0.55 * dt, 700); this.y += this.vy * dt; } }
      return;
    }
    if (this.emerge > 0) {
      if (this.emergeWait > 0) {
        // 復活：土管の中で待つ
        this.emergeWait = Math.max(0, this.emergeWait - dt);
        this.y = PIPE_TOP_ROW * TILE + 44 + pipeOffOf(this.i); this.vx = 0; this.vy = 0;
        if (this.emergeWait === 0 && this.local) sfx('pipe');
        return;
      }
      this.emerge = Math.max(0, this.emerge - dt);
      this.y = PIPE_TOP_ROW * TILE + 34 * (this.emerge / (this.emergeLen || GAME.EMERGE));
      this.vx = 0; this.vy = 0;
      if (this.emerge === 0) { this.y = PIPE_TOP_ROW * TILE; this.onGround = true; }
      return;
    }
    // ---- ワープ土管の中 ----
    if (this.warp) { this.warpStep(dt); return; }

    // ---- 入力 ----
    let L = held.left, R = held.right, D = held.down, J = held.jump, DS = held.dash || !!held.run;
    const MAG = typeof held.mag === 'number' ? clamp(held.mag, 0.3, 1) : 1;
    if (this.stun > 0) { L = R = D = J = DS = false; pr = blankIn(); }
    this.jHeldNow = J; this.dHeldNow = D;
    // 3段目のジャンプ中：左右・下・スピン・ダッシュ・ジャンプのどれかを新しく押したら「入力あり」
    if (this.jumpN === 3 && !this.onGround && this.jumpT > 0.05 && (L || R || D || pr.jump || pr.spin || pr.dash)) this.tripleIn = true;
    if (pr.jump) this.jumpBuf = (assist && !this.onGround) ? PH.ASSIST_BUF_AIR : PH.JUMP_BUF;
    if (pr.spin) this.spinBuf = (assist && !this.onGround) ? PH.ASSIST_BUF_AIR : PH.BUF_SPIN;
    if (pr.down) this.downBuf = PH.BUF_DOWN;
    if (pr.up) this.upBuf = PH.BUF_UP;
    if (!J) this.jumpHeld = false;
    // 甲羅を持っている：ダッシュを離すと投げる（ピヨり中は落とさない）
    this.dashHeld = held.dash;
    if (this.carry) {
      this.carryT += dt;
      const e = W.enemies.find((x) => x.id === this.carry);
      if (this.carryT > 0.6 && (!e || e.st !== 'held' || e.holder !== this.i)) { this.carry = 0; }
      else if (!held.dash && this.stun <= 0) this.throwShell();
    }
    if (pr.dash && this.power === 2 && !this.crouch && this.gp === 0 && !this.carry) this.shoot();
    if (pr.stock && this.stock) this.useStock();
    // ---- ワープ土管に入る（土管の上で↓）----
    if (this.onGround && this.downBuf > 0 && this.gp === 0 && !this.carry && W.state === 'play') {
      const k = warpAt(this.x, this.y);
      if (k >= 0) { this.startWarp(k); return; }
    }
    // ---- リフトに乗っていたら一緒に上がる ----
    if (this.onGround && this.onLift !== null) {
      const l = W.lifts.find((q) => q.id === this.onLift);
      if (l) { this.y = l.y; this.py = this.y; }
    }

    // ---- ドリルスピン（スピンブロックの大ジャンプ中に↓）：ためずにすぐ真下へ急降下 ----
    if (!this.onGround && this.padFly && this.downBuf > 0 && this.gp === 0 && !this.carry) {
      this.padFly = false; this.spinJump = false; this.drill = true; this.hover = 0; this.recover = 0;
      this.gp = 2; this.gpT = 0; this.vx = 0; this.vy = PH.DRILL_V * 0.6; this.downBuf = 0;
      if (this.local) sfx('spin');
    }
    // ---- ヒップドロップ開始 ----
    if (!this.onGround && this.downBuf > 0 && this.gp === 0 && !this.spinJump && !this.carry) {
      this.flip = false; this.jumpN = 0;
      if (this.crouch && this.canStand()) this.crouch = false;
      this.crouchAir = false;
      this.gp = 1; this.gpT = 0; this.vx = 0; this.vy = 0; this.downBuf = 0; this.hover = 0; this.recover = 0;
      sfx('spin');
    }
    // ---- しゃがみ ----
    if (this.onGround && D && this.gp === 0) { this.crouch = true; this.crouchAir = false; }
    else if (this.crouchAir && this.crouch && !this.onGround && D && this.gp === 0) { /* しゃがみジャンプ中：下を押している間はしゃがんだまま */ }
    else if (this.crouch && !(this.onGround && D) && this.canStand()) { this.crouch = false; this.crouchAir = false; }   // 下を離したら立つ（もう一度押すとヒップドロップ）

    if (this.gp > 0) {
      if (this.gp === 1) {
        this.vx = 0; this.vy = 0; this.gpT += dt;
        if (this.gpT >= PH.GP_WAIT) { this.gp = 2; this.gpT = 0; }
      } else if (this.gp === 2) {
        this.vx = 0; this.vy = Math.min(this.vy + PH.GP_ACC * dt, this.drill ? PH.DRILL_V : PH.GP_V);
        if (this.drill && Math.random() < 0.6) part({ x: this.x + rnd(-8, 8), y: this.y - rnd(0, this.h), life: 0.2, size: 2, color: 'rgba(200,240,255,.8)', kind: 'trail', len: 14 });
        if (this.upBuf > 0) { // ヒップキャンセル
          this.gp = 0; this.vy = 0; this.spinCool = 0; this.jumpBuf = 0; this.upBuf = 0;
        } else if (Math.random() < 0.5) part({ x: this.x - this.face * 6 + rnd(-4, 4), y: this.y - this.h * 0.6, life: 0.16, size: 2, color: 'rgba(255,255,255,.7)', kind: 'trail', len: 16 });
      } else if (this.gp === 3) {
        this.gpT -= dt; this.vx = approach(this.vx, 0, PH.SKID * dt);
        if (this.gpT <= 0) this.gp = 0;
      }
    } else if (this.tripFly) {
      this.vy = Math.min(this.vy + GAME.TRIP_G * dt, PH.MAX_FALL);   // 吹っ飛び中：ふわっとしたアーチ
    } else {
      this.horizontal(dt, L, R, DS, MAG, !!held.run && !held.dash);
      this.jumpLogic();
      this.spinLogic();
      this.gravity(dt, J, assist);
    }

    // ---- 移動と衝突 ----
    const wasGround = this.onGround, preVy = this.vy;
    this.moveX(this.vx * dt);
    this.moveY(this.vy * dt);
    this.x = mod(this.x, WW);
    // リフトへの着地（上がってくるリフトにも乗れる）
    this.onLift = null;
    if (this.vy >= 0 && W.lifts.length) {
      const sp = STG.lift ? STG.lift.speed * dt : 0;
      for (const l of W.lifts) {
        if (Math.abs(wdx((l.x0 + l.x1) / 2, this.x)) >= (l.x1 - l.x0) / 2 + this.w / 2 - 2) continue;
        if (this.py <= l.y + (l.pad || sp) + 1 && this.y >= l.y - 0.5 && this.y <= l.y + (l.deep || LIFT_H)) { this.y = l.y; this.onLift = l.id; break; }
      }
    }
    // 土管が下からニョキニョキ出てくる時：その上（土管の位置）に立っている人は、リフトのように一緒に押し上げる
    if (this.vy >= 0) {
      for (const pp of W.pipes) {
        if (pp.i === this.i && this.emerge > 0) continue;
        const off = pipeOff(pp); if (off <= 0) continue;
        const top = PIPE_TOP_ROW * TILE + off;
        if (Math.abs(wdx((pp.col + 1) * TILE, this.x)) >= TILE + this.w / 2 - 2) continue;
        if (this.y >= top - 0.5 && this.y <= top + 40) { this.y = top; this.vy = 0; this.onLift = 'pipe' + pp.i; break; }
      }
    }
    const fl = this.x - this.w / 2 + 0.5, fr = this.x + this.w / 2 - 0.5, frow = Math.floor((this.y + 1) / TILE);
    this.onGround = this.vy >= 0 && (rowSolid(frow, fl, fr) || (rowSemi(frow, fl, fr) && Math.abs(this.y - frow * TILE) < 0.6) || this.onLift !== null);
    if (this.onGround && this.tripFly) {
      // 吹っ飛んで着地：そのまま倒れて、そのあと起き上がる
      this.tripFly = false; this.stun = GAME.TRIP_LIE + GAME.TRIP_RISE; this.vx = 0;
      dust(this.x - this.face * 10, this.y, 5, -this.face); dust(this.x + this.face * 6, this.y, 3, this.face);
    }
    if (this.onGround) {
      this.coyote = PH.COYOTE;
      if (!wasGround) this.land(preVy);
      if (this.gpThrough) { this.gpThrough = false; this.onGround = false; this.coyote = 0; this.vy = preVy * 0.75; }
      else if (this.springV) { this.springJump(); }
      else this.vy = 0;
    }
    // スピンブロック：上に乗ってしばらくすると回り出す（回っている間にジャンプすると大スピンジャンプ）
    if (this.onGround && this.onLift === null && padUnder(this)) {
      const was = this.padT; this.padT += dt;
      if (was < PH.PAD_WAIT && this.padT >= PH.PAD_WAIT) { starsFx(this.x, this.y - 6, 5); if (this.local) sfx('padspin'); }
      if (this.padT >= PH.PAD_WAIT && Math.random() < 0.15) part({ x: this.x + rnd(-12, 12), y: this.y - rnd(4, 30), vy: -30, life: 0.3, size: 3, color: '#fff3a8', kind: 'star' });
    } else this.padT = 0;
    this.detectWall(L, R);
    // ステージ3：下がってきた天井に押される。下が地面でにげ場がなければつぶされてミス
    //  立っている所から下へ押し出される時（すり抜け足場の上など）も、すり抜けずにつぶされる
    if (W.mech && W.state === 'play') {
      const y0 = this.y, stand = this.onGround;
      if (ceilPush(this, this.w, this.h) || (stand && this.y > y0 + 0.5)) { this.crushed(); return; }
    }
    if (this.onGround && Math.abs(this.vx) > 1) this.runPh += Math.abs(this.vx) * dt * 0.085;
    // スピン可能になった瞬間（タッチのSPINボタン用）
    const ready = this.onGround || this.canAirSpin();
    if (this.isHuman && ready && !this.spinReadyPrev && !this.onGround) G.spinFlash = 0.3;
    this.spinReadyPrev = ready;
  }
  horizontal(dt, L, R, DS, mag, soft) {
    // ふまれた・ずっこけた直後：自分では動けず、決まった減速ですべる
    if (this.tripFly) return;   // 吹っ飛んでいる間は、横の速さはそのまま
    if (this.stun > 0 && this.hurtDec > 0) {
      if (this.onGround) this.vx = approach(this.vx, 0, this.hurtDec * (onIce(this) ? PH.ICE_HURT : 1) * dt);   // 氷の上だと遠くまですべる
      else this.vx = approach(this.vx, 0, PH.AIR_DRAG * dt);
      this.dashing = false; this.skid = false;
      return;
    }
    let dir = (R ? 1 : 0) - (L ? 1 : 0);
    if (this.wallLock > 0) dir = 0;
    mag = mag === undefined ? 1 : mag;
    // マメは足が少し速い。スター状態はダッシュの最高速が1.2倍
    const RUN = (this.mini ? MINI.RUN : PH.RUN) * (this.starman > 0 ? PH.STAR_RUN_K : 1), WALK = this.mini ? MINI.WALK : PH.WALK, AK = this.mini ? MINI.ACC_K : 1;
    let max = DS ? RUN : WALK * mag;
    if (this.crouchAir && this.crouch && !this.onGround) max = WALK * PH.CROUCH_AIR;   // しゃがみジャンプ中は歩きより少し遅い
    this.dashing = DS; this.skid = false;
    // 氷の上はすべる（止まる・ふり返る・加速するのがにぶい）
    const ice = onIce(this), kD = ice ? PH.ICE_DEC : 1, kS = ice ? PH.ICE_SKID : 1, kA = ice ? PH.ICE_ACC : 1;
    if (this.onGround) {
      if (this.crouch) {
        // 走りながらしゃがむと、しゃがんだままズサーとすべる（速いほど遠くまで。だんだん遅くなる）
        this.vx = approach(this.vx, 0, PH.CROUCH_DEC * (ice ? PH.ICE_CROUCH : 1) * dt);
        if (Math.abs(this.vx) > 60 && Math.random() < 0.4) dust(this.x - Math.sign(this.vx) * 6, this.y, 1, -Math.sign(this.vx));
      }
      else if (dir !== 0) {
        if (this.vx * dir < 0) {
          this.vx += dir * PH.SKID * kS * dt; this.skid = true;
          if (Math.random() < 0.35) dust(this.x - dir * 6, this.y, 1, -dir);
        } else {
          // スマホのスティックで走るとき（soft）は、歩きの速さを超えてからゆっくり最高速へ
          // 歩きの速さまでは今まで通り。そこから最高速までは少しゆっくり（スマホのスティックはさらにゆっくり）
          const fast = Math.abs(this.vx) >= WALK * 0.95;
          const a = (DS ? (fast ? (soft ? PH.ACC_RUN_SOFT : PH.ACC_RUN_HI) : PH.ACC_RUN) : PH.ACC) * AK * kA;
          if (Math.abs(this.vx) <= max) this.vx = dir * Math.min(Math.abs(this.vx) + a * dt, max);
          else this.vx = approach(this.vx, dir * max, PH.DEC * kD * dt);
          if (Math.abs(this.vx) < 40 && Math.random() < 0.06) dust(this.x - dir * 6, this.y, 1, -dir);
        }
      } else {
        this.vx = approach(this.vx, 0, PH.DEC * kD * dt);
        if (ice && Math.abs(this.vx) > 90 && Math.random() < 0.25) part({ x: this.x - Math.sign(this.vx) * 6, y: this.y - 1, vx: -this.vx * 0.2, vy: -rnd(10, 40), life: 0.25, size: 2, color: 'rgba(230,250,255,.9)', kind: 'dust' });   // 氷の上ですべっている
      }
    } else {
      if (dir !== 0) {
        const aa = (soft && Math.abs(this.vx) >= WALK * 0.95 ? Math.min(PH.ACC_AIR, PH.ACC_RUN_SOFT) : PH.ACC_AIR) * AK;
        if (this.vx * dir < max) { this.vx += dir * aa * dt; if (this.vx * dir > max) this.vx = dir * max; }
      } else this.vx = approach(this.vx, 0, PH.AIR_DRAG * dt);
    }
    if (dir !== 0 && (!this.crouch || (this.crouchAir && !this.onGround)) && !this.wallSlide) this.face = dir;
  }
  jumpLogic() {
    if (this.jumpBuf <= 0) return;
    if (this.onGround && this.padT >= PH.PAD_WAIT && !this.carry) { this.padJump(); return; }   // スピンブロックが回っている：大スピンジャンプ
    if (this.onGround || this.coyote > 0) { this.doJump(); return; }
    if (this.wallDir !== 0 && this.vy > -150) { this.wallKick(); return; }
    const airOK = this.cpu ? false : SET.airSpin;
    const nearGround = this.vy > 0 && rowSolid(Math.floor((this.y + 14) / TILE), this.x - 4, this.x + 4);
    if (airOK && this.canAirSpin() && !nearGround) {
      this.airSpin(); this.jumpBuf = 0;
    }
  }
  doJump() {
    const sp = Math.abs(this.vx), dir = Math.sign(this.vx);
    // 3段ジャンプ：前のジャンプの着地からすぐ・同じ向きに走っていれば次の段へ（3段目はダッシュの速さが必要）
    let n = 1;
    if (this.chainT > 0 && this.jumpN > 0 && this.jumpN < 3 && dir !== 0 && dir === this.chainDir && sp >= PH.TRIPLE_MIN && !this.carry && !this.crouch) {
      n = this.jumpN + 1;
      if (n === 3 && sp < PH.TRIPLE_RUN) n = 2;
    }
    // 止まっているときは少し低い（歩きの速さで元の高さ）。マメは走りの上乗せが少なめ（重力が軽いので）
    const still = PH.JUMP_STILL_CUT * Math.max(0, 1 - sp / PH.WALK);
    let v = PH.JUMP_V + sp * (this.mini ? MINI.RUN_BONUS : PH.JUMP_RUN_BONUS) - still;
    if (n === 2) v += PH.TRIPLE_V2;
    else if (n === 3) v += PH.TRIPLE_V3;
    this.vy = -v;
    this.jumpN = n; this.chainT = 0; this.chainDir = dir;
    this.flip = n === 3; this.flipT = 0; this.tripleIn = false;
    if (n === 3) starsFx(this.x, this.y - 10, 5);
    this.jumpHeld = true; this.jumpBoost = true; this.jumpT = 0; this.jumpY = this.y;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.downBuf = 0; this.squash = 1.22;
    if (this.crouch) this.crouchAir = true;   // しゃがんだままジャンプ（着地まで、下を押している間はしゃがみのまま）
    dust(this.x, this.y, 3); if (this.local) sfx('jump');
  }
  wallKick() {
    this.jumpN = 0; this.flip = false;
    this.vx = -this.wallDir * PH.WALL_KICK_VX; this.vy = -PH.WALL_KICK_VY;
    this.wallLock = PH.WALL_LOCK; this.face = -this.wallDir;
    this.spinCool = 0; this.spinJump = false; this.hover = 0; this.recover = 0; this.padFly = false;
    this.jumpHeld = true; this.jumpBoost = true; this.jumpT = 0; this.jumpY = this.y; this.jumpBuf = 0; this.squash = 1.2;
    dust(this.x + this.wallDir * this.w / 2, this.y - 10, 3, -this.wallDir);
    if (this.local) sfx('jump');
  }
  spinLogic() {
    if (this.spinBuf <= 0 || this.spinCD > 0 || this.crouch) return;
    if (this.onGround && this.padT >= PH.PAD_WAIT && !this.carry) { this.padJump(); return; }   // スピンボタンでも大スピンジャンプ
    if (this.onGround) {
      this.jumpN = 0; this.flip = false;
      this.vy = -PH.SPIN_JUMP_V; this.spinJump = true; this.spinT = 0;
      this.onGround = false; this.coyote = 0; this.spinCD = PH.SPIN_CD; this.spinBuf = 0; this.squash = 1.15;
      this.jumpHeld = false; this.jumpBoost = false; this.downBuf = 0;
      starsFx(this.x, this.y - 20, 6); if (this.local) sfx('spin');
      // ファイア状態なら、左右に1発ずつファイア（マリオWii風）
      if (this.power === 2 && !this.carry && this.fireCD <= 0) { this.shoot(-1, true); this.shoot(1, true); }
      return;
    }
    if (!this.spinJump && this.spinCool <= 0) { this.airSpin(); this.spinBuf = 0; }
  }
  // スピンブロックから大きくスピンジャンプ（回りながら高く上がって、ゆっくり落ちる）
  padJump() {
    this.jumpN = 0; this.flip = false; this.crouch = false; this.crouchAir = false;
    this.vy = -PH.PAD_V; this.spinJump = true; this.spinT = 0; this.padFly = true; this.drill = false; this.padT = 0;
    this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.spinBuf = 0; this.downBuf = 0; this.spinCD = PH.SPIN_CD; this.squash = 1.3;
    this.jumpHeld = false; this.jumpBoost = false; this.hover = 0; this.recover = 0;
    const c = Math.floor(this.x / TILE), r = Math.floor((this.y + 1) / TILE);
    W.springs.push({ c: mod(c, COLS), r, t: 0 });   // スピンブロックが少しへこむ
    starsFx(this.x, this.y - 10, 8); dust(this.x, this.y, 4);
    if (this.local) sfx('padjump');
  }
  airSpin() {
    this.flip = false;
    this.hover = PH.SPIN_HOVER; this.recover = 0; this.spinCool = PH.SPIN_COOL; this.spinCD = PH.SPIN_CD; this.spinAnim = PH.SPIN_ANIM;
    if (this.vy > PH.SPIN_FALL) this.vy = PH.SPIN_FALL;
    starsFx(this.x, this.y - 20 * this.sc, 6); if (this.local) sfx('spin');
  }
  gravity(dt, J, assist) {
    // マメは重力が軽い（高く跳んで、ふわっと落ちる）
    const GU = this.mini ? MINI.G_UP : PH.G_UP, GR = this.mini ? MINI.G_UP_RELEASE : PH.G_UP_RELEASE, GD = this.mini ? MINI.G_DOWN : PH.G_DOWN, MF = this.mini ? MINI.MAX_FALL : PH.MAX_FALL;
    let g;
    if (this.spinJump) g = GU;
    else if (this.vy < 0) {
      let hold = (this.jumpHeld && J) || this.forceHold;
      if (!hold && assist && this.jumpBoost && (this.jumpT < PH.ASSIST_GRACE || this.jumpY - this.y < PH.ASSIST_MIN_RISE)) hold = true;
      g = hold ? GU : GR;
    } else { g = GD; this.forceHold = false; }
    // マメ：頂点の近くは重力を弱く（上りは頂点につれてゆっくり、落ちはじめもゆっくり → だんだん速く）
    if (this.mini && !this.spinJump && g !== GR) g *= MINI.APEX_K + (1 - MINI.APEX_K) * clamp(Math.abs(this.vy) / MINI.APEX_V, 0, 1);
    this.vy += g * dt;
    let cap = MF;
    if (this.hover > 0) cap = PH.SPIN_FALL;
    else if (this.recover > 0) cap = PH.SPIN_FALL + (MF - PH.SPIN_FALL) * (1 - this.recover / PH.SPIN_RECOVER);
    if (this.wallSlide) cap = Math.min(cap, PH.WALL_SLIDE);
    if (this.padFly) cap = Math.min(cap, PH.PAD_FALL);   // 大スピンジャンプのあとは、回りながらゆっくり落ちる
    if (this.vy > cap) this.vy = cap;
  }
  moveX(dx) {
    if (!dx) return;
    this.x += dx;
    const t = this.y - this.h + 1, b = this.y - 1;
    if (dx > 0) { const c = Math.floor((this.x + this.w / 2) / TILE); if (colSolid(c, t, b)) { this.x = c * TILE - this.w / 2 - 0.01; this.vx = 0; } }
    else { const c = Math.floor((this.x - this.w / 2) / TILE); if (colSolid(c, t, b)) { this.x = (c + 1) * TILE + this.w / 2 + 0.01; this.vx = 0; } }
    // ステージ3の柱の横はかべ
    const ps = pillarHit(this.x, this.y, this.w);
    if (ps) { pillarOut(this, this.w, ps); this.vx = 0; }
  }
  moveY(dy) {
    if (!dy) return;
    this.y += dy;
    const l = this.x - this.w / 2 + 0.5, r = this.x + this.w / 2 - 0.5;
    if (dy > 0) {
      const row = Math.floor(this.y / TILE);
      if (rowLand(row, l, r, this.py)) { this.y = row * TILE; }
      else if (rowSemi(row, l, r) && this.py <= row * TILE + 0.5) { this.y = row * TILE; }   // すり抜け足場には上からだけ乗る
    } else {
      const row = Math.floor((this.y - this.h) / TILE), hy = rowHead(row, l, r, this.y - this.h);
      if (hy >= 0) {
        this.y = hy + this.h; this.vy = 0;
        let c = Math.floor(this.x / TILE);
        if (!solid(c, row)) c = solid(Math.floor(l / TILE), row) ? Math.floor(l / TILE) : Math.floor(r / TILE);
        this.headBump(mod(c, COLS), row);
      }
      // ステージ3の天井に頭をぶつける
      if (W.mech && this.y - this.h < W.mech.ceil) { this.y = W.mech.ceil + this.h; this.vy = 0; }
    }
  }
  headBump(c, r) {
    if (!this.local) return;
    if (tileAt(c, r) === 'h') { sfx('bump'); return; }   // ミニブロックは叩いても何も起きない
    if (W.state !== 'play') { sfx('bump'); return; }
    W.bumps.push({ c, r, t: 0 });
    sfx('bump');
    request({ t: 'bump', c, r, pw: this.power, i: this.i });
  }
  land(preVy) {
    // ジャンプ台
    const sr = Math.floor((this.y + 1) / TILE);
    const sc = [Math.floor(this.x / TILE), Math.floor((this.x - this.w / 2 + 2) / TILE), Math.floor((this.x + this.w / 2 - 2) / TILE)].find((c) => tileAt(c, sr) === 'J');
    if (sc !== undefined) {
      this.springV = (this.jHeldNow || this.gp === 2) ? PH.SPRING_HOLD_V : PH.SPRING_V;
      this.gp = 0; this.spinJump = false; this.spinCool = 0; this.hover = 0; this.recover = 0; this.padFly = false; this.drill = false;
      W.springs.push({ c: mod(sc, COLS), r: sr, t: 0 });
      if (this.local) sfx('spring');
      return;
    }
    if (this.gp === 2 && this.poundThrough()) {
      // スーパー以上：レンガを壊して、↓を押している間はヒップドロップのまま落ち続ける
      this.gpThrough = true;
      if (this.local) { shake(3, 0.15); sfx('pound'); }
      return;
    }
    if (this.gp === 2) {
      this.gp = 3; this.gpT = PH.GP_STUN; this.squash = 0.6;
      if (this.local) { shake(5, 0.25); sfx('pound'); }
      ringFx(this.x, this.y); starsFx(this.x, this.y - 6, 6); dust(this.x, this.y, 6);
      if (this.local && W.state === 'play') {
        const row = Math.floor((this.y + 1) / TILE);
        request({ t: 'pound', c0: mod(Math.floor((this.x - this.w / 2 + 0.5) / TILE), COLS), c1: mod(Math.floor((this.x + this.w / 2 - 0.5) / TILE), COLS), r: row, pw: this.power, i: this.i });
      }
    } else {
      this.squash = clamp(1 - preVy / 1800, 0.7, 0.92);
      if (preVy > 250) dust(this.x, this.y, 4);
    }
    this.spinJump = false; this.spinCool = 0; this.hover = 0; this.recover = 0; this.forceHold = false; this.jumpBoost = false;
    this.padFly = false; this.drill = false;
    // 3段ジャンプ：3段目のあと何も入力しなければ、着地でその場にぴったり止まる
    if (this.jumpN === 3 && !this.tripleIn && this.gp === 0) { this.vx = 0; this.squash = 0.8; dust(this.x, this.y, 4); }
    // 3段ジャンプ：1段目・2段目のあとに着地したら、少しの間だけ次の段を受け付ける
    this.flip = false;
    if (this.jumpN > 0 && this.jumpN < 3 && this.gp === 0) { this.chainT = PH.TRIPLE_WIN; } else this.jumpN = 0;
  }
  // 足の下がレンガだけ（スーパー以上・↓を押している）なら、壊してそのまま通りぬける
  poundThrough() {
    if (!this.local || (this.power < 1 && !this.drill) || !this.dHeldNow || W.state !== 'play' || this.onLift !== null) return false;   // ドリルスピンはチビでもレンガを壊せる
    const row = Math.floor((this.y + 1) / TILE);
    const c0 = mod(Math.floor((this.x - this.w / 2 + 0.5) / TILE), COLS), c1 = mod(Math.floor((this.x + this.w / 2 - 0.5) / TILE), COLS);
    const cols = c0 === c1 ? [c0] : [c0, c1];
    let brick = false;
    for (const c of cols) {
      const ch = tileAt(c, row);
      if (ch === 'B') brick = true;
      else if (solid(c, row) || semi(c, row)) return false;   // レンガ以外の地面がある
    }
    if (!brick) return false;
    request({ t: 'pound', c0, c1, r: row, pw: this.power, i: this.i, thru: 1 });
    // オンラインの子機：返事を待たずに自分の画面でも壊しておく（ホストが壊して全員に配る）
    if (!G.host) for (const c of cols) if (tileAt(c, row) === 'B') { W.tiles[row][c] = '.'; W.tileVer++; }
    return true;
  }
  detectWall(L, R) {
    this.wallDir = 0; this.wallSlide = false;
    if (this.onGround || this.gp) return;
    const t = this.y - this.h + 4, b = this.y - 6;
    if (boxSolid(this.x + this.w / 2, t, this.x + this.w / 2 + 1.5, b)) this.wallDir = 1;
    else if (boxSolid(this.x - this.w / 2 - 1.5, t, this.x - this.w / 2, b)) this.wallDir = -1;
    if (this.wallDir !== 0 && this.vy > 0 && ((this.wallDir === 1 && R) || (this.wallDir === -1 && L))) {
      this.wallSlide = true; this.face = -this.wallDir;
      if (Math.random() < 0.12) dust(this.x + this.wallDir * this.w / 2, this.y - 8, 1);
    }
  }
  springJump() {
    this.jumpN = 0; this.flip = false;
    this.vy = -this.springV; this.springV = 0; this.onGround = false; this.coyote = 0; this.onLift = null;
    this.jumpHeld = true; this.forceHold = true; this.jumpBoost = true; this.jumpT = 0; this.jumpY = this.y; this.squash = 1.3;
    starsFx(this.x, this.y, 5);
  }
  // ---- ワープ土管 ----
  startWarp(k) {
    const ws = STG.warps; if (!ws || !ws[k]) return;
    this.warp = { k, to: k ^ 1, ph: 0, t: 0 };
    this.vx = 0; this.vy = 0; this.crouch = false; this.downBuf = 0; this.onLift = null;
    this.x = (ws[k][0] + 1) * TILE;
    if (this.local) sfx('pipe');
  }
  warpStep(dt) {
    const w = this.warp, ws = STG.warps, src = ws[w.k], dst = ws[w.to] || src;
    const deep = 56;
    w.t += dt; this.vx = 0; this.vy = 0;
    if (w.ph === 0) {
      this.warpClip = src[1] * TILE;
      this.y = src[1] * TILE + deep * Math.min(1, w.t / GAME.WARP_T);
      if (w.t >= GAME.WARP_T) { w.ph = 1; w.t = 0; this.x = (dst[0] + 1) * TILE; this.y = dst[1] * TILE + deep; this.warpClip = dst[1] * TILE; if (this.local) sfx('pipe'); }
    } else {
      this.warpClip = dst[1] * TILE;
      this.y = dst[1] * TILE + deep * (1 - Math.min(1, w.t / GAME.WARP_T));
      if (w.t >= GAME.WARP_T) { this.y = dst[1] * TILE; this.warp = null; this.warpClip = 0; this.onGround = true; this.inv = Math.max(this.inv, 0.3); }
    }
    this.tx = this.x; this.ty = this.y;
  }
  // ---- 甲羅を持つ・投げる ----
  grabShell(e) {
    this.carry = e.id; this.carryT = 0; e.pend = 0.3;
    request({ t: 'grab', id: e.id, i: this.i });
    if (this.local) sfx('grab');
  }
  throwShell() {
    const id = this.carry; this.carry = 0;
    let x = mod(this.x + this.face * (this.w / 2 + 12), WW);
    const y = this.y - 2;
    if (boxSolid(x - 11, y - 17, x + 11, y - 1)) x = this.x;   // 壁にめり込むときは足元に
    request({ t: 'throw', id, dir: this.face, x, y, i: this.i });
    if (this.local) sfx('kick');
  }
  dropShell() {
    if (!this.carry) return;
    request({ t: 'drop', id: this.carry, x: this.x, y: this.y, i: this.i });
    this.carry = 0;
  }
  stompBounce(J) {
    const assist = SET.assist && this.isHuman && lastDev === 'touch';
    this.vy = -(this.mini ? MINI.STOMP_V : PH.STOMP_V); this.onGround = false; this.jumpN = 0; this.flip = false;
    this.jumpHeld = !!J; this.forceHold = assist; this.jumpBoost = true; this.jumpT = 0; this.jumpY = this.y;
    this.spinJump = false; this.hover = 0; this.recover = 0; this.spinCool = 0; this.gp = 0;
    this.squash = 1.2;
  }
  // dir: 撃つ向き（省略で向いている方）、spin: 地上スピンの左右撃ち（数の上限を少しゆるく）
  shoot(dir, spin) {
    dir = dir === -1 || dir === 1 ? dir : this.face;
    const mine = W.fbs.filter((f) => f.o === this.i).length;
    if (!spin && (this.fireCD > 0 || mine >= GAME.FIRE_MAX)) return;
    if (spin && mine >= GAME.FIRE_MAX * 2) return;
    const f = { o: this.i, x: mod(this.x + dir * 12, WW), y: this.y - this.h * 0.55, vx: dir * GAME.FIRE_V, vy: 60, t: 0 };
    W.fbs.push(f); this.fireCD = 0.18; sfx('fire');
    if (G.mode === 'online') Net.send({ t: 'fb', o: f.o, x: f.x, y: f.y, vx: f.vx, vy: f.vy });
  }
  useStock() {
    if (W.state !== 'play') return;
    request({ t: 'stock', kind: this.stock, i: this.i });
    this.stock = ''; sfx('item');
  }
  setStock(k) { this.stock = k; floatText(this.x, this.y - 50, 'STOCK', '#bff'); sfx('item'); }
  gotItem(kind) {
    if (kind === 'starman') { this.starman = GAME.STARMAN; sfx('power'); floatText(this.x, this.y - 50, 'STAR!', '#ffe14a'); return; }
    if (kind === 'mini') { this.becomeMini(); return; }
    // マメでせまい所（ミニブロックの下など）にいて大きくなれない時は、ストックにしまう
    if ((kind === 'mush' || kind === 'flower') && this.mini && !this.canGrow()) { this.setStock(kind); return; }
    if (kind === 'mush') { if (this.power === 0) this.grow(1); else this.setStock('mush'); return; }
    if (kind === 'flower') { if (this.power < 2) this.grow(2); else this.setStock('flower'); }
  }
  grow(p) { this.mini = false; this.power = p; this.squash = 1.25; sfx('power'); starsFx(this.x, this.y - 20, 8); }
  // 大きくなれるだけの場所があるか（マメ → スーパー・ファイア）
  canGrow() {
    const t = this.y - HB.H;
    return !boxSolid(this.x - HB.W / 2 + 0.5, t, this.x + HB.W / 2 - 0.5, this.y - 1) && !(W.mech && t < W.mech.ceil) && !pillarHit(this.x, this.y, HB.W);
  }
  // マメキノコ：ミニブロック1個ぶんの大きさになる。スーパー・ファイアだった時は、その力をストックにしまう（ストックが空なら）
  becomeMini() {
    if (this.mini) { this.setStock('mini'); return; }
    if (this.power > 0 && !this.stock) this.stock = this.power === 2 ? 'flower' : 'mush';
    this.dropShell();
    this.power = 0; this.mini = true; this.crouch = false; this.squash = 1.3;
    sfx('mini'); starsFx(this.x, this.y - 8, 8); floatText(this.x, this.y - 30, 'MINI!', '#7fc0ff');
  }
  // ---- ダメージ ----
  applyHit(kind, n, fromX) {
    if (this.dead || this.emerge > 0 || this.warp || this.inv > 0 || this.starman > 0 || W.state !== 'play') return false;
    let dir = Math.sign(wdx(fromX, this.x)) || -this.face;
    this.dropShell();
    // スター状態の相手に当たると1段階パワーダウン（チビならミス）
    if (kind === 'star') {
      if (this.power === 0) { this.die(false); return true; }
      this.power = this.power === 2 ? 1 : 0; sfx('down');
    }
    // マメ状態は、ヒップドロップされたり、ファイア（爆風も）に当たるとミス
    if (this.mini && (kind === 'pound' || kind === 'fire' || kind === 'boom')) { this.die(false); return true; }
    // ボム兵の爆風：チビもミス（スーパー・ファイアは、ファイアに当たった時と同じ）
    if (kind === 'boom') { if (this.power === 0) { this.die(false); return true; } kind = 'fire'; }
    const preVx = this.vx;   // ぶつかる直前の自分の速さ（走っていたら遠くまですべる）
    this.jumpN = 0; this.flip = false;
    this.gp = 0; this.hover = 0; this.recover = 0; this.spinJump = false; this.spinAnim = 0; this.padFly = false; this.drill = false;
    if (this.crouch && this.canStand()) this.crouch = false;
    this.hurtPose = ''; this.hurtDec = 0;
    let stun = GAME.STUN;
    if (kind === 'pound') {
      // ヒップドロップされた：ずっこけてすべる。ダッシュ中なら勢いのぶん遠くへ（最大で約5マス）
      const sp = Math.min(Math.abs(preVx), PH.RUN), d = sp > 60 ? Math.sign(preVx) : dir;
      // 虹のアーチみたいに少し浮きながら、水平に4.5マス吹っ飛ぶ（平らな所なら、どんな速さでも同じ距離）
      const vy0 = Math.sqrt(2 * GAME.TRIP_G * GAME.TRIP_ARC), ft = 2 * vy0 / GAME.TRIP_G;
      this.vx = d * GAME.TRIP_FLY / ft; this.face = d;
      this.vy = -vy0; this.onGround = false; this.tripFly = true;
      this.hurtPose = 'trip'; this.hurtDec = GAME.TRIP_DEC; this.squash = 1;
      stun = 9;   // 着地したら「倒れている＋起き上がる」の時間に切り替わる
      dust(this.x - d * 8, this.y, 6, -d); dust(this.x + d * 8, this.y, 4, d);
    } else if (kind === 'stomp' && this.mini) {
      // マメがふまれた：軽いので、ふつうより遠くまで吹っ飛ぶ
      this.hurtDec = GAME.STOMP_DEC; stun = GAME.STOMP_STUN + 0.15;
      this.vx = dir * MINI.KNOCK_VX; this.vy = -MINI.KNOCK_VY; this.onGround = false; this.squash = 0.7;
      dust(this.x, this.y, 4);
    } else if (kind === 'stomp') {
      // ふまれた：つぶれてしゃがんだ見た目のまま少し後ろへすべる
      this.hurtPose = 'stomp'; this.hurtDec = GAME.STOMP_DEC; stun = GAME.STOMP_STUN;
      if (this.onGround) { this.vx = dir * GAME.STOMP_SLIDE; this.vy = 0; this.squash = 0.55; }
      else { this.vx = dir * GAME.KNOCK_VX; this.vy = 260; }
      dust(this.x, this.y, 4);
    } else {
      this.vx = dir * GAME.KNOCK_VX; this.vy = this.onGround ? -220 : -150; this.onGround = false;
    }
    this.stun = stun; this.inv = Math.max(n >= 3 ? GAME.INV_GP : GAME.INV, stun + 0.4);
    if (kind === 'pound') this.inv = GAME.TRIP_BLINK;   // 倒れている間はずっと無敵（毎フレーム保つ）。起き上がってから1秒で切れる
    starsFx(this.x, this.y - 30, 5); sfx('hurt');
    request({ t: 'lose', i: this.i, n, x: this.x, y: this.y - this.h * 0.6 });
    return true;
  }
  hurtEnv(fromX) {
    if (this.dead || this.emerge > 0 || this.warp || this.inv > 0 || this.starman > 0 || W.state !== 'play') return;
    this.dropShell();
    if (this.power === 0) { this.die(false); return; }
    this.power = this.power === 2 ? 1 : 0;
    const dir = Math.sign(wdx(fromX, this.x)) || -this.face;
    this.vx = dir * 160; this.vy = this.onGround ? -200 : this.vy; this.onGround = false;
    this.stun = 0.2; this.inv = GAME.INV_ENV; this.gp = 0; this.squash = 0.8; this.padFly = false; this.drill = false;
    sfx('down');
    request({ t: 'lose', i: this.i, n: 1, x: this.x, y: this.y - this.h * 0.6 });
  }
  // soft：スターを落とさない軽いぶつかり（止まっている相手に歩いてぶつかった時）
  applyPush(dir, soft) {
    if (this.dead || this.emerge > 0) return;
    if (soft) {
      this.vx = dir * 120;
      if (this.local) sfx('bump');
      return;
    }
    this.vx = dir * 210; if (this.onGround) { this.vy = -170; this.onGround = false; }
    this.gp = 0; this.stun = 0.12; sfx('push'); dust(this.x, this.y, 3);
  }
  die(pit) {
    if (this.dead) return;
    this.dropShell(); this.warp = null; this.warpClip = 0;
    this.dead = true; this.deadT = 0; this.deadPit = pit; this.respawnAsked = false;
    this.vx = 0; this.vy = pit ? 0 : -520; this.clearMotion(); this.power = 0; this.mini = false; this.starman = 0; this.inv = 0;
    sfx('die');
    request({ t: 'die', i: this.i, x: this.x, y: this.y, pit });
  }
  crushed() {
    if (this.dead) return;
    this.squash = 0.4; dust(this.x, this.y, 6); if (this.local) shake(5, 0.3);
    this.die(false);   // ふつうのミスと同じ（スターは上へ打ち上がる）
  }
  // ---- 持ち主の端末だけで行う判定 ----
  ownerChecks(dt, opp) {
    if (this.dead) {
      if (!this.respawnAsked && this.deadT > GAME.RESPAWN_WAIT) { this.respawnAsked = true; request({ t: 'respawn', i: this.i }); }
      return;
    }
    if (this.emerge > 0 || this.warp) return;
    if (this.y > WH + 48) { this.die(true); return; }
    const hb = this.hurtBox(), bb = this.box();
    // 敵
    for (const e of W.enemies) {
      if (e.st === 'dead' || e.st === 'flat' || e.spawn > 0 || e.pend > 0) continue;
      // 相手が持っている甲羅に当たる
      if (e.st === 'held') {
        if (e.holder === this.i || e.type === 'b') continue;   // 持たれたボム兵はさわってもだいじょうぶ
        const hp = G.players[e.holder]; if (!hp || hp.dead) continue;
        if (overlap(hb, heldShellBox(hp))) {
          e.pend = 0.4; request({ t: 'kill', id: e.id, how: 'shell', i: this.i });
          if (this.starman <= 0) this.hurtEnv(hp.x);
        }
        continue;
      }
      const eb = enemyBox(e);
      if (!overlap(bb, eb)) continue;
      if (this.starman > 0) { e.pend = 0.4; request({ t: 'kill', id: e.id, how: 'star', i: this.i }); sfx('kick'); continue; }
      const fromAbove = (this.vy > 0 || this.gp === 2) && this.py <= eb.t + 10;
      if (e.st === 'shell' || (e.type === 'b' && e.st === 'kick')) {
        // ダッシュを押したまま触ると持つ。それ以外はける（火がついたボム兵も同じ）
        if (this.dashHeld && !fromAbove && !this.carry && this.gp === 0 && !this.crouch && !this.mini) { this.grabShell(e); continue; }
        // 火がついたボム兵：上からでも横からでも、さわると少し浮いて転がっていく（壁ではね返る＝壁当てラリー）
        //  プレイヤーは跳ねない・ダメージもない。止まっている所に転がってきても、またはね返すだけ
        if (e.type === 'b') {
          if (e.st === 'kick' && e.kicker === this.i && e.grace > 0) continue;
          const dir = Math.sign(wdx(this.x, e.x)) || this.face;
          e.pend = 0.3; request({ t: 'kick', id: e.id, dir, i: this.i }); sfx('kick');
          continue;
        }
        // マメ：甲羅をふんでもけれない。ピョンと跳ねるだけ
        if (this.mini && fromAbove && this.gp !== 2) { this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump); this.safeT = 0.2; sfx('bump'); continue; }
        const dir = Math.sign(wdx(this.x, e.x)) || this.face;
        e.pend = 0.3; request({ t: 'kick', id: e.id, dir, i: this.i }); sfx('kick');
        if (fromAbove) this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump);
        continue;
      }
      if (fromAbove && this.mini) {
        // マメ：ふむだけでは何も起きずにピョンと跳ねる。ヒップドロップなら、ふつうにふんだ時と同じ（カメは甲羅になる）
        if (this.gp === 2) {
          e.pend = 0.35;
          request({ t: 'kill', id: e.id, how: 'pound', i: this.i });   // ふつうのヒップドロップと同じ（ノコノコは甲羅になって転がる）
          sfx('stomp'); starsFx(this.x, this.y, 4);
        } else sfx('bump');
        this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump); this.safeT = 0.2;
        continue;
      }
      if (fromAbove) {
        e.pend = 0.35;
        if (this.gp === 2) { request({ t: 'kill', id: e.id, how: 'pound', i: this.i }); continue; }
        request({ t: e.type !== 'k' && e.type !== 'x' ? 'shell' : 'kill', id: e.id, how: 'stomp', i: this.i, dir: this.face });   // キラーはふむと落ちていく
        this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump);
        sfx('stomp'); starsFx(this.x, this.y, 4);
        continue;
      }
      if (e.st === 'kick' && e.kicker === this.i && e.grace > 0) continue;
      if (this.safeT > 0) continue;   // マメでふんで跳ねた直後は、横から当たってもだいじょうぶ
      if (overlap(hb, eb)) this.hurtEnv(e.x);
    }
    if (!opp || opp.dead || opp.emerge > 0 || opp.warpClip > 0 || this.stun > 0 || this.hitCD > 0) return;
    // 相手への攻撃（攻撃する側が判定）
    const ob = opp.hurtBox();
    const touch = overlap(bb, ob);   // ふむ判定だけ、横に少し広い箱でも見る
    if (!touch && !overlap(boxOf(this.x, this.y, bb.w + GAME.STOMP_WIDE * 2, this.h), ob)) return;
    if (touch && this.starman > 0 && opp.starman <= 0) { sendHit(opp, 'star', 1, this.x); this.hitCD = 0.5; return; }
    const fromAbove = (this.vy > 0 || this.gp === 2) && this.py <= ob.t + 10 && this.y < opp.y - opp.h * 0.35;
    if (!touch && (!fromAbove || this.starman > 0)) return;
    if (fromAbove && this.mini) {
      // マメ：ふんでも何も起きずにピョンと跳ねるだけ。ヒップドロップなら、ふつうのふみつけと同じ
      if (this.gp === 2) { sendHit(opp, 'stomp', 1, this.x); sfx('stomp'); starsFx(this.x, this.y, 5); }
      else sfx('bump');
      this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump);
      this.hitCD = 0.25;
      return;
    }
    if (fromAbove) {
      const pound = this.gp === 2;
      sendHit(opp, pound ? 'pound' : 'stomp', pound ? 3 : 1, this.x);
      this.stompBounce(this.isHuman ? HUM.held.jump : this.cpu && this.cpu.held.jump);
      this.hitCD = 0.25; sfx('stomp'); starsFx(this.x, this.y, 5);
      if (pound) shake(4, 0.2);
    }
  }
  // ---- 通信用 ----
  netState() {
    const f = (this.onGround ? 1 : 0) | (this.crouch ? 2 : 0) | (this.wallSlide ? 4 : 0) | (this.spinJump ? 8 : 0) | (this.dead ? 16 : 0) | (this.dashing ? 32 : 0) | (this.skid ? 64 : 0) | (this.deadPit ? 128 : 0)
      | (this.hurtPose === 'stomp' ? 256 : 0) | (this.hurtPose === 'trip' ? 512 : 0) | (this.mini ? 1024 : 0) | (this.flip ? 2048 : 0);
    const r2 = (v) => Math.round(v * 100) / 100;
    return [Math.round(this.x * 10) / 10, Math.round(this.y * 10) / 10, Math.round(this.vx), Math.round(this.vy), this.face, this.power, f, this.gp, r2(this.gpT), r2(this.inv), r2(this.starman), r2(this.stun), r2(this.emerge), r2(this.squash), r2(this.spinAnim), STOCKS.indexOf(this.stock), r2(this.hover), Math.round(this.warpClip)];
  }
  applyNet(a) {
    if (!Array.isArray(a) || a.length < 18) return;
    this.tx = +a[0] || 0; this.ty = +a[1] || 0; this.vx = +a[2] || 0; this.vy = +a[3] || 0; this.face = a[4] === -1 ? -1 : 1;
    this.power = clamp(a[5] | 0, 0, 2); const f = a[6] | 0;
    this.onGround = !!(f & 1); this.crouch = !!(f & 2); this.wallSlide = !!(f & 4);
    const sj = !!(f & 8); if (sj && !this.spinJump) this.spinT = 0; this.spinJump = sj;
    const dd = !!(f & 16); if (dd && !this.dead) this.deadT = 0; this.dead = dd; this.dashing = !!(f & 32); this.skid = !!(f & 64); this.deadPit = !!(f & 128);
    this.hurtPose = (f & 512) ? 'trip' : (f & 256) ? 'stomp' : '';
    this.mini = !!(f & 1024); const fl = !!(f & 2048); if (fl && !this.flip) this.flipT = 0; this.flip = fl;
    this.gp = a[7] | 0; this.gpT = +a[8] || 0; this.inv = +a[9] || 0; this.starman = +a[10] || 0; this.stun = +a[11] || 0;
    const em = +a[12] || 0; if (em > 0 && this.emerge <= 0) { this.x = this.tx; this.y = this.ty; } this.emerge = em;
    this.squash = +a[13] || 1; const sa = +a[14] || 0; this.spinAnim = sa; this.stock = STOCKS[a[15]] || ''; this.hover = +a[16] || 0;
    const wc = +a[17] || 0; if (wc && !this.warpClip) { this.x = this.tx; this.y = this.ty; } this.warpClip = clamp(wc, 0, WH);
    this.gotNet = true;
  }
  remoteTick(dt) {
    this.t += dt;
    if (this.flip) this.flipT += dt;
    if (this.spinJump) this.spinT += dt;
    if (this.t > this.blinkNext) { this.blinkT = 0.13; this.blinkNext = this.t + rnd(1.8, 4.2); }
    this.blinkT = Math.max(0, this.blinkT - dt);
    // 受信の合間は速度で進めて、受信位置へなめらかに寄せる
    this.tx = mod(this.tx + this.vx * dt, WW); if (!this.onGround && !this.dead) this.ty += this.vy * dt * 0.5;
    const dx = wdx(this.x, this.tx), dy = this.ty - this.y;
    if (Math.abs(dx) > 160 || Math.abs(dy) > 160) { this.x = this.tx; this.y = this.ty; }
    else { const k = Math.min(1, dt * 18); this.x = mod(this.x + dx * k, WW); this.y += dy * k; }
    if (this.onGround && Math.abs(this.vx) > 1) this.runPh += Math.abs(this.vx) * dt * 0.085;
  }
}
function sendHit(o, kind, n, fromX) {
  if (o.local) o.applyHit(kind, n, fromX);
  else Net.send({ t: 'hit', k: kind, n, fx: fromX });
}

// ============================================================
//  敵・アイテム（ホスト側で動かす）
// ============================================================
function enemyBox(e) {
  if (e.type === 'k') return boxOf(e.x, e.y, 22, 20);
  if (e.type === 'x') return boxOf(e.x, e.y, 26, 22);   // キラー
  if (e.st === 'walk') return boxOf(e.x, e.y, 22, 28);
  return boxOf(e.x, e.y, 22, 18);
}
// 持っている甲羅の位置（持ち主の前・手の高さ）
function heldShellPos(p) { return { x: mod(p.x + p.face * (p.w / 2 + 8), WW), y: p.y - (p.power === 0 ? 4 : 10) }; }
function heldShellBox(p) { const s = heldShellPos(p); return boxOf(s.x, s.y, 22, 18); }
function hostEnemies(dt) {
  for (const e of W.enemies) {
    e.t += dt; if (e.grace > 0) e.grace -= dt; if (e.pend > 0) e.pend -= dt;
    if (e.st === 'dead') { e.vy += 1800 * dt; e.y += e.vy * dt; e.x = mod(e.x + e.vx * dt, WW); if (e.y > WH + 60) e.gone = true; continue; }
    if (e.st === 'flat') { if (e.t > 0.45) e.gone = true; continue; }
    if (e.st === 'held') {
      const hp = G.players[e.holder];
      if (!hp || hp.dead) { e.st = 'shell'; e.holder = -1; e.vy = 0; continue; }
      const s = heldShellPos(hp); e.x = s.x; e.y = s.y; e.vx = 0; e.vy = 0; e.face = hp.face;
      e.shellT += dt;
      // ボム兵：持っている間も導火線は進む。時間が来たら持っている人の手元で爆発
      if (e.type === 'b') { if (e.shellT >= GAME.BOMB_FUSE) explodeBomb(e); continue; }
      // しばらく持っていると中から出てきて、持っている人がダメージ
      if (e.shellT > GAME.SHELL_WAKE) {
        e.st = 'walk'; e.shellT = 0; e.y = hp.y; e.x = mod(hp.x + hp.face * 20, WW);
        broadcast({ t: 'wake', i: e.holder, x: Math.round(e.x) }); e.holder = -1;
        continue;
      }
      // 持った甲羅で敵をたおす（甲羅もこわれる）
      for (const o of W.enemies) {
        if (o === e || o.gone || o.st === 'dead' || o.st === 'flat' || o.st === 'held' || o.spawn > 0) continue;
        if (overlap(boxOf(e.x, e.y, 22, 18), enemyBox(o))) { killEnemy(o, 'shell', -1, hp.face); killEnemy(e, 'shell', -1, -hp.face); break; }
      }
      continue;
    }
    if (e.spawn > 0) { e.spawn -= dt; }
    if (e.type === 'x') {
      // キラー：ブロックをすり抜けてまっすぐ飛ぶ。どちらの画面にも映らなくなったら（または時間で）消える
      e.x = mod(e.x + e.face * GAME.BILL_V * dt, WW); e.vx = e.face * GAME.BILL_V; e.vy = 0;
      e.life = (typeof e.life === 'number' ? e.life : GAME.BILL_LIFE) - dt;
      if (e.life <= 0 || (e.t > 0.5 && !billSeen(e))) e.gone = true;
      continue;
    }
    if (e.st === 'walk') {
      // あかカメは足場の端で折り返す
      if (e.type === 'r' && e.og && !groundBelow(e.x + e.face * 13, e.y + 1, 1)) e.face *= -1;
      e.vx = e.face * GAME.ENEMY_V;
    }
    else if (e.type === 'b' && (e.st === 'shell' || e.st === 'kick')) {
      // ボム兵（火がついた）：5秒で爆発。けられた・投げられた時は少しすべって止まる
      e.shellT += dt;
      if (e.shellT >= GAME.BOMB_FUSE) { explodeBomb(e); continue; }
      if (e.st === 'kick') {
        if (e.og) e.kv = Math.max(0, (e.kv || 0) - GAME.BOMB_DEC * dt);
        e.vx = e.face * (e.kv || 0);
        if (e.og && e.kv <= 0) { e.st = 'shell'; e.vx = 0; }
      } else e.vx = 0;
    }
    else if (e.st === 'shell') { e.vx = 0; e.shellT += dt; if (e.shellT > GAME.SHELL_WAKE) { e.st = 'walk'; e.shellT = 0; } }
    else if (e.st === 'kick') e.vx = e.face * GAME.SHELL_V * (e.sk || 1);
    e.vy = Math.min(e.vy + 1800 * dt, 600);
    const bx = enemyBox(e);
    const epy = e.y;
    const r = bodyMove(e, bx.w, bx.b - bx.t, dt);
    e.og = r.land;
    if (r.land) e.vy = 0;
    // ステージ3：柱に乗る・柱の横で折り返す・天井につぶされる
    if (W.mech) {
      const eh = bx.b - bx.t;
      if (liftLand(e, epy, bx.w, dt)) { e.og = true; r.land = true; }
      const ps = pillarHit(e.x, e.y, bx.w); if (ps) { pillarOut(e, bx.w, ps); r.hx = true; }
      if (ceilPush(e, bx.w, eh)) { killEnemy(e, 'crush', -1, e.face); continue; }
      if (r.head) e.vy = Math.max(e.vy, 0);
    }
    if (r.hx) {
      // 転がっている甲羅は、横からぶつかったレンガを壊す（？ブロックはたたく）
      if (e.st === 'kick') { shellHitBlocks(e, bx.w, bx.b - bx.t); if (onScreen(e.x, e.y)) sfx('bump'); }
      e.face *= -1;
    }
    if (e.y > WH + 40) e.gone = true;
    if (e.st === 'kick' && e.type !== 'b') {
      for (const o of W.enemies) {
        if (o === e || o.gone || o.st === 'dead' || o.st === 'flat') continue;
        if (o.st === 'held') continue;
        if (overlap(enemyBox(e), enemyBox(o))) killEnemy(o, 'shell', -1, Math.sign(wdx(e.x, o.x)));
      }
    } else if (e.st === 'walk') {
      for (const o of W.enemies) {
        if (o === e || o.gone || o.st !== 'walk' || o.type === 'x') continue;
        if (overlap(enemyBox(e), enemyBox(o)) && Math.sign(wdx(e.x, o.x)) === e.face) e.face *= -1;
      }
    }
  }
  W.enemies = W.enemies.filter((e) => !e.gone);
}
// キラーがどちらかのプレイヤーの画面（＋少し外）に入っているか
function billSeen(e) {
  for (const p of G.players) {
    if (!p) continue;
    const d = mod(e.x - viewLeft(p) + 3 * TILE, WW), top = camTargetY(p);
    if (d < VIEW_W + 6 * TILE && e.y > top - 3 * TILE && e.y < top + VIEW_H + 4 * TILE) return true;
  }
  return false;
}
// キラー大砲：上のマスから、いちばん近いプレイヤーの方へキラーを撃つ（ホストだけ）
function hostCannons(dt) {
  if (!W.cannons || !W.cannons.length) return;
  for (const cn of W.cannons) {
    if (tileAt(cn.c, cn.r) !== 'X') continue;
    cn.t += dt;
    if (cn.t < (cn.fired ? GAME.BILL_GAP : GAME.BILL_FIRST)) continue;
    const cx = (cn.c + 0.5) * TILE, cy = (cn.r + 0.5) * TILE;
    let best = null, bd = 1e9;
    for (const p of G.players) {
      if (!p || p.dead || p.emerge > 0 || p.warpClip > 0) continue;
      const dx = wdx(cx, p.x), dy = (p.y - p.h / 2) - cy;
      if (Math.abs(dx) > GAME.BILL_FAR_X || Math.abs(dy) > GAME.BILL_FAR_Y) continue;
      const d = Math.hypot(dx, dy); if (d < bd) { bd = d; best = { p, dx }; }
    }
    if (!best || Math.abs(best.dx) < GAME.BILL_NEAR) { cn.t = Math.min(cn.t, GAME.BILL_GAP - 0.4); continue; }   // 近すぎ・だれもいない：少し待ってからまた見る
    const dir = best.dx < 0 ? -1 : 1, nx = mod(cx + dir * (TILE / 2 + 13), WW), ny = (cn.r + 1) * TILE - 5;
    if (W.enemies.filter((e) => e.type === 'x' && e.from === cn.c * 100 + cn.r && e.st === 'walk').length >= GAME.BILL_MAX) { cn.t = GAME.BILL_GAP - 0.5; continue; }
    cn.t = 0; cn.fired = true;
    W.enemies.push({ id: W.nextId++, sp: -1, type: 'x', x: nx, y: ny, vx: dir * GAME.BILL_V, vy: 0, face: dir, st: 'walk', t: 0, spawn: 0, grace: 0, kicker: -1, holder: -1, shellT: 0, og: false, life: GAME.BILL_LIFE, from: cn.c * 100 + cn.r });
    broadcast({ t: 'bill', x: Math.round(cx + dir * TILE / 2), y: Math.round(cy), d: dir });
  }
}
function shellHitBlocks(e, w, h) {
  const dir = e.vx > 0 ? 1 : -1, k = e.kicker === 1 ? 1 : 0, kp = G.players[k];
  const c = mod(Math.floor((e.x + dir * (w / 2 + 1)) / TILE), COLS);
  const r0 = Math.max(0, Math.floor((e.y - h + 1) / TILE)), r1 = Math.min(ROWS - 1, Math.floor((e.y - 1) / TILE));
  for (let r = r0; r <= r1; r++) if ('B?CRI'.includes(tileAt(c, r))) hitBlock(c, r, kp ? kp.power : 1, k, false, true);
}
function killEnemy(e, how, by, dir) {
  if (!e || e.st === 'dead' || e.st === 'flat' || e.gone) return;
  if (e.type === 'b') {
    // ボム兵：ファイア・爆風・天井につぶされる → その場で爆発 / ふむ・ヒップドロップ・下から叩く → 火がつく
    if (how === 'fire') {
      // ファイア：その場では爆発せず、火がつくだけ。当たるたびに少し跳ねる（導火線の残りは変わらない）
      if (e.st === 'held') return;
      if (e.st === 'walk') { e.st = 'shell'; e.shellT = 0; e.t = 0; e.vx = 0; }
      e.vy = -GAME.BOMB_FIRE_HOP;
      broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how: 'shell' });
      return;
    }
    if (how === 'boom' || how === 'crush') { explodeBomb(e); return; }
    if (how === 'stomp' || how === 'pound' || how === 'bump') {
      if (e.st === 'walk') { e.st = 'shell'; e.shellT = 0; e.t = 0; e.vx = 0; if (how === 'bump') e.vy = -300; broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how: 'shell' }); }
      return;
    }
  }
  if (how === 'pound' && (e.type === 'n' || e.type === 'r' || e.type === 'u') && e.st !== 'held') {
    // ノコノコをヒップドロップ：たおさずに甲羅にして、投げた時の1.5倍の速さで転がす（ヒップドロップした人の反対側へ）
    e.st = 'kick'; e.face = dir < 0 ? -1 : 1; e.grace = 0.35; e.kicker = by === 1 ? 1 : 0; e.shellT = 0; e.t = 0; e.vy = 0; e.holder = -1; e.sk = GAME.SHELL_POUND_K;
    broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how: 'shell' });
    return;
  }
  if (how === 'stomp' && e.type === 'k') { e.st = 'flat'; e.t = 0; e.vx = 0; }
  else if (how === 'bump' && e.type !== 'k' && e.type !== 'x' && e.st !== 'held') {
    // カメはブロックの下から叩くと、少し跳ねて甲羅になって残る
    e.st = 'shell'; e.shellT = 0; e.t = 0; e.vx = 0; e.vy = -300; e.holder = -1;
    broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how: 'bump' });
    return;
  } else { e.st = 'dead'; e.t = 0; e.vy = -380; e.vx = (dir || 1) * 60; }
  if (how === 'fire') popCoin(e.x, e.y - 10);   // クリボー・ノコノコをファイアでたおすと、コインが1枚ポップ
  broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how });
}
// ボム兵の爆発：まわりの人にダメージ（ファイアと同じ）、敵をたおす、レンガをこわす
function explodeBomb(e) {
  if (!e || e.gone) return;
  e.gone = true; e.st = 'dead';   // 持っていた人の carry は、各自の端末で自動で外れる
  const cx = e.x, cy = e.y - 10, R = GAME.BOMB_R;
  broadcast({ t: 'boom', x: Math.round(cx), y: Math.round(cy) });
  const area = { cx, w: R * 2, t: cy - R, b: cy + R };
  for (const p of G.players) {
    if (p.dead || p.emerge > 0 || p.warpClip > 0 || p.starman > 0) continue;
    if (overlap(area, p.hurtBox())) sendHit(p, 'boom', 1, cx);   // 爆風：チビ・マメはミス。それ以外はファイアと同じ
  }
  for (const o of W.enemies) {
    if (o === e || o.gone || o.st === 'dead' || o.st === 'flat' || o.spawn > 0) continue;
    if (overlap(area, enemyBox(o))) killEnemy(o, 'boom', -1, Math.sign(wdx(cx, o.x)) || 1);
  }
  const c0 = Math.floor((cx - R) / TILE), c1 = Math.floor((cx + R) / TILE), r0 = Math.max(0, Math.floor((cy - R) / TILE)), r1 = Math.min(ROWS - 1, Math.floor((cy + R) / TILE));
  for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
    const cc = mod(c, COLS);
    if (W.tiles[r][cc] === 'B') { W.tiles[r][cc] = '.'; W.tileVer++; broadcast({ t: 'blk', c: cc, r, ch: '.', k: 'break' }); }
  }
}
// リフトの上に乗せる（上がってくるリフトにも乗る）。乗ったら true
function liftLand(o, py, w, dt) {
  if (o.vy < 0 || !W.lifts || !W.lifts.length) return false;
  const sp = STG.lift ? STG.lift.speed * (dt || STEP) : 0;
  for (const l of W.lifts) {
    if (Math.abs(wdx((l.x0 + l.x1) / 2, o.x)) >= (l.x1 - l.x0) / 2 + w / 2 - 2) continue;
    if (py <= l.y + (l.pad || sp) + 1 && o.y >= l.y - 0.5 && o.y <= l.y + (l.deep || LIFT_H)) { o.y = l.y; o.vy = 0; o.liftId = l.id; return true; }
  }
  return false;
}
function itemLand(it) {
  it.landed = true; it.drop = 0;
  it.vy = it.kind === 'starman' ? -420 : 0;
  if (it.kind === 'starman') it.liftId = null;
}
// アイテムの大きさ（マメキノコは小さいので、ミニブロックの下のすき間も通れる）
function itemW(it) { return it.kind === 'mini' ? 14 : 20; }
function itemH(it) { return it.kind === 'mini' ? 15 : 22; }
function hostItems(dt) {
  for (const it of W.items) {
    const iw = itemW(it), ih = itemH(it);
    it.t += dt; it.life -= dt;
    if (it.life <= 0) { it.gone = true; continue; }
    // 8コイン・ストック：プレイヤーの頭上（画面の上の方）で待つ。プレイヤーが動くと一緒に動く
    if (it.wait > 0) {
      it.wait -= dt;
      const p = G.players[it.follow];
      if (p && !p.dead) it.x = mod(p.x, WW);
      // ステージ3でも天井に押されず、いつもの高さ（天井の手前）で待つ。アイスは、その人の画面の上の方についていく（なめらかに）
      const wy = camTargetY(p) + GAME.ITEM_WAIT_Y;
      it.y = ROWS > 15 && typeof it.y === 'number' ? it.y + (wy - it.y) * Math.min(1, 6 * dt) : wy; it.vx = 0; it.vy = 0;
      // ストックで出したアイテムはブロックをすり抜けない（いちばん上で待っている時にブロックに重なっていた時だけ、抜けるまで通す）
      if (it.wait <= 0) { it.wait = 0; it.drop = 1; it.passY = it.stockDrop ? 0 : p && !p.dead ? p.y - 44 : camTargetY(p) + GAME.ITEM_WAIT_Y; }
      continue;
    }
    if (it.rise > 0) {
      it.rise -= dt;
      if (it.src === 'under') { it.y = it.baseY - ih * Math.max(0, it.rise / 0.6); if (it.rise <= 0) { it.y = it.baseY; it.vy = 0; } continue; }   // 下向きに出てくる
      it.y = it.baseY + 26 * Math.max(0, it.rise / 0.6); if (it.rise <= 0) { it.y = it.baseY; if (it.kind === 'starman') it.vy = -420; } continue;
    }
    // まっすぐ落ちてくる途中：受け取るプレイヤーの頭の高さまでは天井をすり抜ける（リフトには乗る）
    // ステージ3：下がった天井の中はすり抜けて落ちる（地面はすり抜けない）
    const inCeil = !!(W.mech && it.y - ih < W.mech.ceil);
    if (it.drop && (it.y < it.passY || inCeil || boxSolid(it.x - iw / 2 + 1, it.y - ih + 1, it.x + iw / 2 - 1, it.y - 1))) {
      const py = it.y;
      it.vx = 0; it.vy = Math.min(it.vy + 1700 * dt, 480); it.y += it.vy * dt;
      if (liftLand(it, py, iw, dt)) itemLand(it);
      else if (inCeil && it.y >= it.passY) {
        const l = it.x - iw / 2 + 1, r = it.x + iw / 2 - 1, row = Math.floor(it.y / TILE);
        if (py <= row * TILE + 0.5 && rowLand(row, l, r, py) && !boxSolid(l, py - ih + 1, r, py - 1)) { it.y = row * TILE; it.vy = 0; it.drop = 0; itemLand(it); }
      }
      if (it.y > WH + 30) it.gone = true;
      continue;
    }
    // リフトに乗っているあいだは一緒に上がる
    if (it.liftId !== undefined && it.liftId !== null) {
      const l = W.lifts.find((q) => q.id === it.liftId);
      if (l && Math.abs(wdx((l.x0 + l.x1) / 2, it.x)) < (l.x1 - l.x0) / 2 + 8) { it.y = l.y; it.vy = 0; } else it.liftId = null;
    }
    const onLift = it.liftId !== undefined && it.liftId !== null;
    if (it.kind === 'mush' || it.kind === 'mini') it.vx = (it.dir || 1) * 85;
    else if (it.kind === 'starman') it.vx = (it.dir || 1) * 110;
    else it.vx = 0;
    if ((it.kind === 'mush' || it.kind === 'mini') && !it.landed && it.src !== 'block') it.vx = 0;
    if (it.drop) it.vx = 0;          // 落ちている間は横に動かない（垂直落下）
    if (!onLift) it.vy = Math.min(it.vy + 1700 * dt, 480);
    const py = it.y;
    const r = bodyMove(it, iw, ih, dt);
    if (r.hx) it.dir = -(it.dir || 1);
    if (r.land || (!onLift && liftLand(it, py, iw, dt))) itemLand(it);
    if (r.head) it.vy = 0;
    if (W.mech) {
      const ps = pillarHit(it.x, it.y, iw); if (ps) { pillarOut(it, iw, ps); it.dir = ps; }
      if (ceilPush(it, iw, ih)) it.gone = true;
    }
    if (it.y > WH + 30) it.gone = true;
  }
  W.items = W.items.filter((i) => !i.gone);
}
// ファイアでたおした敵から出るコイン：ポンと飛び出して地面に残る。だれでも取れる（8枚あつめるコインに入る）
function popCoin(x, y) {
  if (!W.pcoins) W.pcoins = [];
  W.pcoins.push({ id: W.nextId++, x: mod(x, WW), y, vx: 0, vy: -360, t: 0 });
}
function hostPcoins(dt) {
  if (!W.pcoins) W.pcoins = [];
  for (const c of W.pcoins) {
    c.t += dt;
    if (c.t > GAME.PCOIN_LIFE) { c.gone = true; continue; }
    c.vy = Math.min(c.vy + 1500 * dt, 480);
    const py = c.y, r = bodyMove(c, 14, 16, dt);
    if (r.land || liftLand(c, py, 14, dt)) c.vy = 0;
    if (r.head) c.vy = Math.max(c.vy, 0);
    if (W.mech) { const ps = pillarHit(c.x, c.y, 14); if (ps) pillarOut(c, 14, ps); if (ceilPush(c, 14, 16)) c.gone = true; }
    if (c.y > WH + 30) { c.gone = true; continue; }
    for (const p of G.players) {
      if (p.dead || p.emerge > 0 || p.warpClip > 0 || c.gone) continue;
      if (overlap(p.box(), boxOf(c.x, c.y, 16, 18))) { c.gone = true; addCoins(p.i, 1, c.x, c.y - 8); broadcast({ t: 'coin', k: -1, i: p.i, x: Math.round(c.x), y: Math.round(c.y - 8) }); }
    }
  }
  W.pcoins = W.pcoins.filter((c) => !c.gone);
}
function hostDstars(dt) {
  for (const d of W.dstars) {
    // 死んだときのスター：放物線で画面の上の外まで打ち上がる。上がる間はブロックをすり抜ける（この1回だけ）
    if (d.launch) {
      const py = d.y;
      d.vy += GAME.DSTAR_G * dt; if (d.vy > 640) d.vy = 640;
      d.x = mod(d.x + d.vx * dt, WW); d.y += d.vy * dt;
      // 落ちてきて画面に戻ったら、ふつうのスターになる（ブロックの中にいる間はまだすり抜ける）
      if (d.vy > 0 && d.y > (typeof d.top === 'number' ? d.top : CAM_Y0) - 8 && !boxSolid(d.x - DSTAR_R, d.y - DSTAR_R * 2, d.x + DSTAR_R, d.y - 1) && !(W.mech && (d.y - DSTAR_R * 2 < W.mech.ceil || pillarHit(d.x, d.y, DSTAR_R * 2)))) {
        d.launch = 0; d.t = GAME.DSTAR_PICK;
        if (liftLand(d, py, DSTAR_R * 2, dt)) d.vy = -GAME.DSTAR_BOUNCE;
      }
      if (d.y > WH + 30) d.gone = true;
      continue;
    }
    d.t += dt;
    if (d.t > GAME.DSTAR_LIFE) { d.gone = true; continue; }
    d.vy = Math.min(d.vy + GAME.DSTAR_G * dt, 640);
    const py = d.y;
    const r = bodyMove(d, DSTAR_R * 2, DSTAR_R * 2, dt);
    // はねる高さは毎回同じ。横の速さも落とさず転がり続ける
    if (r.land || liftLand(d, py, DSTAR_R * 2, dt)) { d.bn = (d.bn || 0) + 1; d.vy = -GAME.DSTAR_BOUNCE; d.vx = Math.sign(d.vx || 1) * Math.max(70, Math.abs(d.vx)); }
    if (r.head) d.vy = 60;
    if (r.hx) d.vx = -d.vx;
    // ステージ3：柱の横ではね返る・天井に押される（はさまったら消える）
    if (W.mech) {
      const ps = pillarHit(d.x, d.y, DSTAR_R * 2); if (ps) { pillarOut(d, DSTAR_R * 2, ps); d.vx = ps * Math.abs(d.vx); }
      if (ceilPush(d, DSTAR_R * 2, DSTAR_R * 2)) d.gone = true;
      else if (d.y - DSTAR_R * 2 <= W.mech.ceil + 0.5 && d.vy < 60) d.vy = 60;
    }
    if (d.y > WH + 30) d.gone = true;
  }
  W.dstars = W.dstars.filter((d) => !d.gone);
}
// src: 'block' ブロックから出る / 'sky' 上から落ちる / 'wait' 8コイン・ストック（follow のプレイヤーの頭上で待ってから落ちる）
function spawnItem(kind, x, y, src, dir, follow) {
  const it = { id: W.nextId++, kind, x: mod(x, WW), y, baseY: y, vx: 0, vy: 0, t: 0, life: GAME.ITEM_LIFE, rise: src === 'block' || src === 'under' ? 0.6 : 0, src, dir: dir || 1, landed: false,
    wait: src === 'wait' ? GAME.ITEM_WAIT : 0, follow: follow === 1 ? 1 : 0, drop: 0, passY: 0, liftId: null };
  if (src === 'block') it.y = y + 26;
  if (src === 'under') it.baseY = y + itemH(it);   // ブロックの下面（y）から、アイテムの高さぶん下まで出てくる
  if (src === 'wait') it.y = camTargetY(G.players[it.follow]) + GAME.ITEM_WAIT_Y;
  W.items.push(it);
  broadcast({ t: 'itemfx', src });
  return it;
}
// launch：死んだときのスター（画面の上の外まで打ち上げる）
function loseStars(i, n, x, y, pit, launch) {
  const k = Math.min(n, W.score.stars[i]);
  if (k <= 0) return;
  W.score.stars[i] -= k;
  for (let j = 0; j < k; j++) {
    let d;
    if (launch) {
      // 放物線（y = -x² + 4 のような細い山なり）：真上に近い向きで、頂点が画面より上になる強さ
      // 頂点は、ミスした人の画面の上はしより上（アイスのように縦に長いステージでも、その人の画面の上まで）
      const sy = pit ? WH - 4 : y, top = camTargetY(G.players[i]);
      const vy = -Math.sqrt(2 * GAME.DSTAR_G * Math.max(80, sy - (top + GAME.DSTAR_PEAK - CAM_Y0)));
      const vx = (j - (k - 1) / 2) * 50 + (Math.random() < 0.5 ? -1 : 1) * rnd(40, 75);
      d = { id: W.nextId++, x: mod(x, WW), y: sy, vx, vy, t: 0, from: i, bn: 0, launch: 1, top };
    } else {
      d = { id: W.nextId++, x: mod(x, WW), y: pit ? WH - 4 : y, vx: (j - (k - 1) / 2) * 90 + rnd(-60, 60), vy: pit ? -880 - j * 40 : -430 - rnd(0, 150), t: 0, from: i, bn: 0 };
      if (Math.abs(d.vx) < 40) d.vx = (Math.random() < 0.5 ? -1 : 1) * rnd(50, 120);
    }
    W.dstars.push(d);
  }
  broadcast({ t: 'drop', x: Math.round(x), y: Math.round(y), n: k });
}
// first：ラウンド開始の1個目。両プレイヤーの土管（初期位置）の近くには出さない
function spawnBigStar(first) {
  let cand = W.points.map((_, k) => k);
  if (first) {
    const far = cand.filter((k) => PIPE_COLS.every((c) => Math.abs(wdx(W.points[k].x, (c + 1) * TILE)) >= GAME.STAR_FIRST_GAP));
    if (far.length) cand = far;
  } else if (cand.length > 1) cand = cand.filter((k) => k !== W.big.idx);
  const idx = cand[(Math.random() * cand.length) | 0];
  const p = W.points[idx];
  W.big = { on: true, x: p.x, y: bigStarY(p.x, p.y), by: p.y, t: 0, idx };
  broadcast({ t: 'appear', x: p.x, y: W.big.y });
}
function addCoins(i, n, x, y) {
  W.score.coins[i] += n;
  // 取った人の頭の上に、いまの枚数を出す（相手の画面にも出る）
  broadcast({ t: 'cnum', i, n: Math.min(W.score.coins[i], GAME.COIN_ITEM), x: Math.round(x), y: Math.round(y) });
  if (W.score.coins[i] >= GAME.COIN_ITEM) {
    W.score.coins[i] -= GAME.COIN_ITEM;
    // キノコ・フラワー・スター・マメキノコからランダム（城はマメが出やすい）
    const odds = STG.theme === 'castle' ? GAME.ITEM_ODDS_CASTLE : GAME.ITEM_ODDS;
    let r = Math.random(), kind = 'mush';
    for (const k of ['mush', 'flower', 'starman', 'mini']) { r -= odds[k]; if (r < 0) { kind = k; break; } }
    const p = G.players[i];
    spawnItem(kind, p.x, 0, 'wait', p.face, i);
  }
}
// ---- ブロック ----
// side：転がる甲羅が横からぶつかった（レンガは必ず壊れる。上に乗っている物は突き上げない）
function hitBlock(c, r, pw, i, fromAbove, side) {
  const ch = tileAt(c, r), x = (c + 0.5) * TILE, y = r * TILE;
  if (ch === 'B') {
    if (pw >= 1 || side) { W.tiles[r][c] = '.'; W.tileVer++; broadcast({ t: 'blk', c, r, ch: '.', k: 'break' }); }
    else broadcast({ t: 'blk', c, r, ch: 'B', k: 'bump' });
  } else if (ch === '?' || ch === 'C') {
    W.tiles[r][c] = 'E'; W.tileVer++;
    broadcast({ t: 'blk', c, r, ch: 'E', k: 'coin' });
    addCoins(i, 1, x, y - 20);   // 数字は飛び出すコインの少し上から
  } else if (ch === 'R' || ch === 'I') {
    W.tiles[r][c] = 'E'; W.tileVer++;
    broadcast({ t: 'blk', c, r, ch: 'E', k: 'used' });
    const p = G.players[i];
    if (fromAbove) spawnItem(pw === 0 ? 'mush' : 'flower', x, y + TILE, 'under', p.face);   // 上からヒップドロップ：ブロックの下からニョキニョキ出て、出きったら落ちる
    else spawnItem(pw === 0 ? 'mush' : 'flower', x, y, 'block', p.face);
  } else return;
  if (fromAbove || side) return;
  // ブロックの上にいる物を突き上げ
  const top = { cx: x, w: TILE, t: y - 8, b: y + 1 };
  for (const e of W.enemies) if (e.st !== 'dead' && e.st !== 'flat' && e.st !== 'held' && overlap(top, enemyBox(e))) killEnemy(e, 'bump', i, Math.sign(wdx(x, e.x)) || 1);
  for (const it of W.items) if (overlap(top, boxOf(it.x, it.y, itemW(it), itemH(it)))) { it.vy = -360; it.dir = Math.sign(wdx(x, it.x)) || 1; }
  // ブロックの上にあるコインも取れる（チビでもスーパーでも）
  W.coins.forEach((co, k) => {
    if (co.taken || !overlap(top, { cx: co.x, w: 18, t: co.y - 11, b: co.y + 11 })) return;
    co.taken = true; addCoins(i, 1, co.x, co.y - 6); broadcast({ t: 'coin', k, i });
  });
  for (const d of W.dstars) if (!d.launch && overlap(top, boxOf(d.x, d.y, DSTAR_R * 2, DSTAR_R * 2))) d.vy = -460;
  for (const p of G.players) {
    if (p.i === i || p.dead) continue;
    if (overlap(top, p.box()) && Math.abs(p.y - y) < 4) sendHit(p, 'bump', 1, x);
  }
}

// ============================================================
//  ホストの処理（オフラインは常にホスト）
// ============================================================
function request(m) {
  if (G.host) hostHandle(m);
  else if (Net.conn) Net.send({ t: 'rq', m });
}
function broadcast(e) {
  worldEvent(e);
  if (G.mode === 'online' && G.host) Net.send({ t: 'ev', e });
}
function hostHandle(m) {
  if (!m || typeof m !== 'object') return;
  const i = m.i === 1 ? 1 : 0;
  switch (m.t) {
    case 'bump': if (W.state === 'play' && Number.isInteger(m.c) && Number.isInteger(m.r)) hitBlock(mod(m.c, COLS), clamp(m.r, 0, ROWS - 1), m.pw | 0, i, false); break;
    case 'pound':
      if (W.state !== 'play' || !Number.isInteger(m.r) || m.r < 0 || m.r >= ROWS) break;
      hitBlock(mod(m.c0 | 0, COLS), m.r, m.pw | 0, i, true);
      if ((m.c1 | 0) !== (m.c0 | 0)) hitBlock(mod(m.c1 | 0, COLS), m.r, m.pw | 0, i, true);
      break;
    case 'kill': { const e = W.enemies.find((x) => x.id === m.id); if (e && e.st !== 'dead' && e.st !== 'flat') killEnemy(e, m.how, i, Math.sign(wdx(G.players[i].x, e.x)) || G.players[i].face || 1); break; }
    case 'shell': {
      const e = W.enemies.find((x) => x.id === m.id);
      if (!e || e.st === 'dead' || e.st === 'flat') break;
      e.st = 'shell'; e.shellT = 0; e.vx = 0;
      broadcast({ t: 'kill', x: Math.round(e.x), y: Math.round(e.y), how: 'shell' });
      break;
    }
    case 'kick': {
      const e = W.enemies.find((x) => x.id === m.id);
      if (!e || !(e.st === 'shell' || (e.type === 'b' && e.st === 'kick'))) break;
      e.st = 'kick'; e.face = m.dir < 0 ? -1 : 1; e.grace = 0.3; e.kicker = i; e.sk = 1;
      if (e.type === 'b') { e.kv = GAME.BOMB_KICK; e.vy = -GAME.BOMB_HOP; } else e.shellT = 0;   // ボム兵は少し浮く
      e.x = mod(e.x + e.face * 6, WW);
      break;
    }
    case 'grab': {
      const e = W.enemies.find((x) => x.id === m.id);
      if (!e || !(e.st === 'shell' || (e.type === 'b' && e.st === 'kick')) || W.enemies.some((x) => x.st === 'held' && x.holder === i)) break;
      e.st = 'held'; e.holder = i; e.vx = 0; e.vy = 0;
      break;
    }
    case 'throw': {
      const e = W.enemies.find((x) => x.id === m.id);
      if (!e || e.st !== 'held' || e.holder !== i) break;
      e.st = 'kick'; e.face = m.dir < 0 ? -1 : 1; e.grace = 0.35; e.kicker = i; e.holder = -1; e.vy = 0; e.sk = 1;
      if (e.type === 'b') { e.kv = GAME.BOMB_THROW; e.vy = -330; } else e.shellT = 0;   // ボム兵は山なりに投げる
      e.x = mod(+m.x || e.x, WW); e.y = clamp(+m.y || e.y, 0, WH);
      break;
    }
    case 'drop': {
      const e = W.enemies.find((x) => x.id === m.id);
      if (!e || e.st !== 'held' || e.holder !== i) break;
      e.st = 'shell'; e.holder = -1; e.vy = -200; e.x = mod(+m.x || e.x, WW); e.y = clamp(+m.y || e.y, 0, WH);
      break;
    }
    case 'lose': if (W.state === 'play') loseStars(i, clamp(m.n | 0, 1, 3), +m.x || 0, +m.y || 0, false); break;
    case 'die':
      if (W.state !== 'play') break;
      loseStars(i, 1, +m.x || 0, +m.y || 0, !!m.pit, true);
      if (G.rules.lives > 0) { W.score.lives[i]--; if (W.score.lives[i] <= 0) roundWin(1 - i); }
      break;
    case 'respawn': if (W.state === 'play' && !(G.rules.lives > 0 && W.score.lives[i] <= 0)) broadcast({ t: 'pipe', i }); break;
    case 'stock': if (W.state === 'play' && (m.kind === 'mush' || m.kind === 'flower' || m.kind === 'mini')) { const it = spawnItem(m.kind, G.players[i].x, 0, 'wait', G.players[i].face, i); it.stockDrop = true; } break;
  }
}
function hostUpdate(dt) {
  W.stateT -= dt;
  if (W.state === 'intro') {
    if (W.stateT <= 0) { W.state = 'play'; broadcast({ t: 'go' }); }
  } else if (W.state === 'roundEnd') {
    if (W.stateT <= 0) {
      if (W.score.wins[W.winner] >= G.rules.wins) { W.state = 'matchEnd'; broadcast({ t: 'mend', w: W.winner }); }
      else if (G.rules.course === 1) hostNextRound(randomStage(STAGE_NO), 0);   // ランダム：前のラウンドと同じステージは出ない
      else { W.state = 'select'; W.stateT = 0; broadcast({ t: 'sel', r: W.round + 1 }); }   // 毎回選ぶ：次のステージを選ぶ
    }
  }
  if (W.state !== 'play') return;
  hostEnemies(dt); hostCannons(dt); hostRespawnEnemies(); hostItems(dt); hostDstars(dt); hostPcoins(dt);
  // ビッグスター
  if (!W.big.on) { W.big.t -= dt; if (W.big.t <= 0) spawnBigStar(); } else W.big.t += dt;
  // 拾う判定（ホストが両者ぶん判定）
  for (const p of G.players) {
    if (p.dead || p.emerge > 0 || p.warpClip > 0) continue;
    const b = p.box(), i = p.i;
    for (let k = 0; k < W.coins.length; k++) {
      const co = W.coins[k]; if (co.taken) continue;
      if (overlap(b, { cx: co.x, w: 18, t: co.y - 11, b: co.y + 11 })) { co.taken = true; addCoins(i, 1, co.x, co.y); broadcast({ t: 'coin', k, i }); }
    }
    for (const it of W.items) {
      if (it.gone || it.rise > 0 || it.wait > 0) continue;   // 頭上で待っている間は取れない
      if (overlap(b, boxOf(it.x, it.y, 22, 22))) { it.gone = true; broadcast({ t: 'item', i, kind: it.kind }); }
    }
    if (W.big.on && overlap(b, { cx: W.big.x, w: 54, t: W.big.y - 28, b: W.big.y + 28 })) {
      W.big.on = false; W.big.t = GAME.STAR_RESPAWN;
      W.score.stars[i]++;
      resetLevel(true);   // 敵はスターを取っても復活しない（画面の外で近づいた時に再出現する）
      broadcast({ t: 'star', i, x: W.big.x, y: W.big.y, big: 1, tl: tilesStr() });
      if (checkWin(i)) return;
    }
    for (const d of W.dstars) {
      if (d.gone || d.launch || d.t < (d.from === i ? GAME.DSTAR_PICK_SELF : GAME.DSTAR_PICK)) continue;   // 打ち上がっている間は取れない
      if (overlap(b, boxOf(d.x, d.y + 4, DSTAR_R * 2 + 8, DSTAR_R * 2 + 8))) {
        d.gone = true; W.score.stars[i]++;
        broadcast({ t: 'star', i, x: Math.round(d.x), y: Math.round(d.y), big: 0 });
        if (checkWin(i)) return;
      }
    }
  }
  W.items = W.items.filter((i) => !i.gone);
  W.dstars = W.dstars.filter((d) => !d.gone);
  // 体当たり（同じ高さでぶつかったとき）
  //  ・向かい合って歩いてぶつかった／どちらかが走ってぶつかった → 両方はじかれて、スターを持っていれば1つずつ落とす
  //  ・止まっている相手に歩いてぶつかった → 軽く押し合うだけ（スターは落ちない）
  G.pushCD = Math.max(0, (G.pushCD || 0) - dt);
  G.softCD = Math.max(0, (G.softCD || 0) - dt);
  const [a, b] = G.players;
  if (G.pushCD <= 0 && !a.dead && !b.dead && a.emerge <= 0 && b.emerge <= 0 && a.warpClip <= 0 && b.warpClip <= 0 && a.starman <= 0 && b.starman <= 0 && a.stun <= 0 && b.stun <= 0) {
    if (overlap(a.hurtBox(), b.hurtBox()) && Math.abs(a.y - b.y) < 14) {
      const dir = Math.sign(wdx(a.x, b.x)) || 1;     // a から見た b の向き
      const aTo = a.vx * dir, bTo = -b.vx * dir;      // 相手の方へ向かう速さ
      const aWalk = aTo > GAME.BUMP_WALK, bWalk = bTo > GAME.BUMP_WALK;
      const aRun = aTo > GAME.BUMP_RUN, bRun = bTo > GAME.BUMP_RUN;
      if ((aWalk && bWalk) || aRun || bRun) {
        G.pushCD = GAME.PUSH_CD;
        broadcast({ t: 'push', i: 0, dir: -dir }); broadcast({ t: 'push', i: 1, dir });
        const mx = mod(a.x + wdx(a.x, b.x) / 2, WW), my = Math.min(a.y, b.y) - 30;
        loseStars(0, 1, mx, my, false); loseStars(1, 1, mx, my, false);
      } else if ((aWalk || bWalk) && G.softCD <= 0) {
        G.softCD = 0.3;
        broadcast({ t: 'push', i: 0, dir: -dir, soft: 1 }); broadcast({ t: 'push', i: 1, dir, soft: 1 });
      }
    }
  }
  // ファイアボール × 敵
  for (const f of W.fbs) {
    if (f.gone) continue;
    for (const e of W.enemies) {
      if (e.st === 'dead' || e.st === 'flat') continue;
      if (overlap(boxOf(f.x, f.y + 4, 10, 10), enemyBox(e))) {
        if (e.type === 'x') { f.gone = true; part({ x: f.x, y: f.y - 4, life: 0.2, size: 5, color: '#ffb03a', kind: 'ring' }); break; }   // キラーにファイアはきかない（ファイアが消えるだけ）
        killEnemy(e, 'fire', f.o, Math.sign(f.vx) || 1); f.gone = true; break;
      }
    }
  }
  // 最後の1個のときBGMを速く
  AU.fast = W.score.stars.some((s) => s >= G.rules.stars - 1);
}
function checkWin(i) {
  if (W.score.stars[i] >= G.rules.stars) { roundWin(i); return true; }
  return false;
}
function roundWin(i) {
  if (W.state !== 'play') return;
  W.score.wins[i]++; W.winner = i; W.state = 'roundEnd'; W.stateT = GAME.ROUND_END;
  broadcast({ t: 'rend', w: i, wins: W.score.wins.slice() });
}
// 次のラウンドへ：w秒そのまま → 暗くなる → 真っ暗になったらラウンド開始（READY! 画面から）
function hostNextRound(stage, w) {
  W.state = 'trans';
  broadcast({ t: 'fade', w, d: GAME.FADE_OUT });
  FADE.cb = () => { if (G.running && G.host) hostStartRound(false, stage); };
}
function hostStartRound(first, stage) {
  if (Number.isInteger(stage) && ALLOWED.stage.includes(stage) && stage !== STAGE_NO) loadStage(stage);
  G.rules.stage = STAGE_NO;
  W.round = first ? 1 : W.round + 1;
  resetWorld();
  W.score.stars = [0, 0]; W.score.coins = [0, 0];
  W.score.lives = [G.rules.lives || 0, G.rules.lives || 0];
  if (first) W.score.wins = [0, 0];
  spawnBigStar(true);
  W.state = 'intro'; W.stateT = GAME.INTRO;
  broadcast({ t: 'round', r: W.round, st: STAGE_NO, big: [W.big.x, W.big.by, W.big.idx], wins: W.score.wins.slice(), lives: W.score.lives.slice() });
}

// ============================================================
//  全端末共通のイベント処理
// ============================================================
function worldEvent(e) {
  if (!e || typeof e !== 'object') return;
  const me = G.players[G.me];
  switch (e.t) {
    case 'bill':   // キラー大砲が撃った：けむりと音
      for (let k = 0; k < 4; k++) part({ x: (+e.x || 0) + rnd(-4, 4), y: (+e.y || 0) + rnd(-6, 6), vx: (e.d < 0 ? -1 : 1) * rnd(30, 80), vy: rnd(-40, 10), life: rnd(0.3, 0.5), size: rnd(4, 6), color: 'rgba(225,230,240,.9)', kind: 'dust' });
      if (onScreen(+e.x || 0, +e.y || 0)) sfx('cannon');
      break;
    case 'round':
      if (!G.host) {
        if (Number.isInteger(e.st) && ALLOWED.stage.includes(e.st) && e.st !== STAGE_NO) loadStage(e.st);   // ラウンドごとにステージが変わる
        G.rules.stage = STAGE_NO;
      }
      if (UI.cur === 's-stage') showScreen('none');
      W.readyT = GAME.READY_T;   // 開始前に、自分のキャラの顔と「READY!」を出す
      if (!G.host) { resetWorld(); W.round = e.r; if (Array.isArray(e.big)) W.big = { on: true, x: e.big[0], y: bigStarY(e.big[0], e.big[1]), by: e.big[1], t: 0, idx: e.big[2] }; }
      if (Array.isArray(e.wins)) W.score.wins = e.wins.slice(0, 2);
      if (Array.isArray(e.lives)) W.score.lives = e.lives.slice(0, 2);
      W.score.stars = [0, 0]; W.score.coins = [0, 0];
      W.state = 'intro'; W.stateT = GAME.INTRO; W.winner = -1;
      for (const p of G.players) { p.full(); if (p.cpu) p.cpu.reset(); }
      W.pipes = [{ i: 0, col: PIPE_COLS[0], t: 0, life: GAME.INTRO + 1.2 }, { i: 1, col: PIPE_COLS[1], t: 0, life: GAME.INTRO + 1.2 }];
      for (const p of G.players) if (p.local) p.spawnAt(); else { p.emerge = GAME.EMERGE; p.tx = p.x; p.ty = p.y = PIPE_TOP_ROW * TILE + 34; }
      G.banner = null;   // ROUND・READY・GO の文字は出さない（READY! 画面で知らせる）
      AU.fast = false;
      G.camX = mod(viewLeft(me), WW); updCamY({ y: PIPE_TOP_ROW * TILE, h: 0 }, 0, true);
      clearFade();   // 暗転（DOM）から、キャンバスの真っ暗＋READY! に切り替える
      sfx('ready');
      break;
    case 'wake': { const p = G.players[e.i]; if (p && p.local) { p.carry = 0; p.hurtEnv(+e.x || p.x); } break; }
    case 'sel':
      // 毎回選ぶ：次のラウンドのステージを選ぶ（オンラインはホストが選ぶ）
      W.state = 'select'; G.banner = null;
      if (G.host) openStageSelect(true, e.r | 0);
      break;
    case 'go': W.state = 'play'; G.banner = null; sfx('go'); break;   // プレイヤーが土管から出きったら、すぐ動ける
    case 'fade':
      // 次のラウンドの前の暗転（ホストが合図。ホストはこのあと FADE.cb でラウンドを始める）
      W.state = 'trans'; startFade(+e.w || 0, +e.d || GAME.FADE_OUT);
      break;
    case 'blk':
      if (!G.host && Number.isInteger(e.c) && Number.isInteger(e.r) && e.r >= 0 && e.r < ROWS && TILE_CH.includes(e.ch)) { W.tiles[e.r][mod(e.c, COLS)] = e.ch; W.tileVer++; }
      if (e.k === 'break') { brickFx((e.c + 0.5) * TILE, (e.r + 0.5) * TILE); sfx('brk'); }
      else { if (!W.bumps.some((b) => b.c === e.c && b.r === e.r && b.t < 0.1)) W.bumps.push({ c: e.c, r: e.r, t: 0 }); if (e.k === 'coin') { coinPop((e.c + 0.5) * TILE, e.r * TILE - 8); sfx('coin'); } }
      break;
    case 'coin':
      if (W.coins[e.k]) { W.coins[e.k].taken = true; starsFx(W.coins[e.k].x, W.coins[e.k].y, 4); }
      else if (Number.isFinite(+e.x) && Number.isFinite(+e.y)) starsFx(+e.x, +e.y, 4);   // ファイアで出たコイン
      sfx('coin'); break;
    case 'cnum': {
      // 取ったコインの場所で、オレンジの数字がぴょんと出る（相手の分も見える）
      const ci = e.i === 1 ? 1 : 0, cn = clamp(e.n | 0, 0, 99);
      const cx = Number.isFinite(+e.x) ? +e.x : (G.players[ci] ? G.players[ci].x : 0), cy = Number.isFinite(+e.y) ? +e.y : 0;
      part({ x: cx, y: cy - 4, vy: -230, g: 900, life: GAME.COIN_NUM_LIFE, kind: 'cnum', pi: ci, s: String(cn), color: '#ff8a1e' });
      break;
    }
    case 'boom': {
      const bx = +e.x || 0, by = +e.y || 0;
      part({ x: bx, y: by, life: 0.45, size: 30, kind: 'boom' });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; part({ x: bx, y: by, vx: Math.cos(a) * 220, vy: Math.sin(a) * 220 - 40, g: 300, life: 0.5, size: 6, color: i % 2 ? '#ffb03a' : '#8a8090', kind: 'dust' }); }
      if (onScreen(bx, by)) { sfx('boom'); shake(6, 0.3); }
      break;
    }
    case 'itemfx': sfx('item'); break;
    case 'item': { const p = G.players[e.i]; if (p && p.local) p.gotItem(e.kind); else sfx('item'); break; }
    case 'star': {
      if (e.big) {
        if (!G.host) { W.big.on = false; W.big.t = GAME.STAR_RESPAWN; if (e.tl) setTilesStr(e.tl); for (const co of W.coins) co.taken = false; }
        starsFx(e.x, e.y, 12); ringFx(e.x, e.y);
      } else starsFx(e.x, e.y, 6);
      floatText(e.x, e.y - 20, '+1', e.i === 0 ? '#7ff5e2' : '#ffb27a');
      sfx('star');
      break;
    }
    case 'appear': starsFx(e.x, e.y, 10); ringFx(e.x, e.y); sfx('appear'); break;
    case 'drop': sfx('drop'); break;
    case 'kill':
      if (e.how === 'fire' && !G.host) { const f = W.fbs.find((f) => Math.abs(wdx(f.x, e.x)) < 30); if (f) f.gone = true; }
      starsFx(e.x, e.y - 10, 4);
      if (onScreen(e.x, e.y)) sfx(e.how === 'stomp' || e.how === 'shell' ? 'stomp' : 'kick');
      break;
    case 'push': { const p = G.players[e.i]; if (p && p.local) p.applyPush(e.dir === -1 ? -1 : 1, !!e.soft); break; }
    case 'pipe': {
      W.pipes = W.pipes.filter((p) => p.i !== e.i);
      W.pipes.push({ i: e.i, col: PIPE_COLS[e.i], t: 0, life: GAME.PIPE_TIME_R, d: GAME.PIPE_DELAY_R });   // 画面が明るくなり始めたら下から出てくる
      const p = G.players[e.i];
      if (p && p.local) p.spawnAt(true);
      break;
    }
    case 'rend': {
      W.state = 'roundEnd'; W.stateT = GAME.ROUND_END; W.winner = e.w;
      if (Array.isArray(e.wins)) W.score.wins = e.wins.slice(0, 2);
      G.banner = { text: (e.w === G.me ? 'YOU WIN!' : isOffline() ? 'CPU WIN!' : (e.w === 0 ? '1P' : '2P') + ' WIN!'), sub: 'ROUND ' + W.round, t: 0, life: GAME.ROUND_END, color: e.w === 0 ? '#7ff5e2' : '#ffb27a' };
      sfx('win');
      break;
    }
    case 'mend': endMatch(e.w); break;
  }
}
function nameOf(i) {
  const p = G.players[i];
  return p ? p.name : (i === 0 ? '1P' : '2P');
}

// ============================================================
//  全端末で動かすもの（見た目・ファイアボール・土管）
// ============================================================
function commonUpdate(dt) {
  for (const p of W.parts) {
    p.t += dt; p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.kind === 'dust' || p.kind === 'star') { p.vx *= 0.9; p.vy *= 0.9; }
    if (p.kind === 'cnum' && p.vy > 0) { p.vy = 0; p.g = 0; }   // ぴょんと上がったら、その高さで止まる
  }
  W.parts = W.parts.filter((p) => p.t < p.life);
  for (const b of W.bumps) b.t += dt;
  W.bumps = W.bumps.filter((b) => b.t < 0.2);
  for (const s of W.springs) s.t += dt;
  W.springs = W.springs.filter((s) => s.t < 0.25);
  for (const p of W.pipes) p.t += dt;
  W.pipes = W.pipes.filter((p) => p.t < (p.life || GAME.PIPE_TIME));
  // ファイアボール
  for (const f of W.fbs) {
    if (f.gone) continue;
    f.t += dt; f.vy = Math.min(f.vy + 1500 * dt, 520);
    const r = bodyMove(f, 8, 8, dt);
    if (r.land) f.vy = -270;
    if (W.mech && (f.y - 8 < W.mech.ceil || pillarHit(f.x, f.y, 8))) r.hx = true;   // ステージ3の天井・柱で消える
    if (r.hx || f.t > 2.5 || f.y > WH + 20) { f.gone = true; if (r.hx) part({ x: f.x, y: f.y - 4, life: 0.2, size: 5, color: '#ffb03a', kind: 'ring' }); continue; }
    // 撃った本人の端末で、相手への命中を判定
    const shooter = G.players[f.o], opp = G.players[1 - f.o];
    if (shooter && shooter.local && opp && !opp.dead && opp.emerge <= 0 && opp.warpClip <= 0 && W.state === 'play') {
      if (overlap(boxOf(f.x, f.y + 4, 10, 10), opp.hurtBox())) { f.gone = true; sendHit(opp, 'fire', 1, f.x); }
    }
  }
  W.fbs = W.fbs.filter((f) => !f.gone);
  if (G.banner) { G.banner.t += dt; if (G.banner.t > G.banner.life) G.banner = null; }
  if (G.shakeT > 0) { G.shakeT -= dt; if (G.shakeT <= 0) G.shakeA = 0; }
  if (G.spinFlash > 0) G.spinFlash -= dt;
}
function onScreen(x, y) { const sx = mod(x - G.camX + 64, WW) - 64; return sx > -40 && sx < VIEW_W + 40 && y > CAM_Y - 40 && y < CAM_Y + VIEW_H + 60; }

// ============================================================
//  ゲストの処理（ホストから届いた状態をなめらかに反映）
// ============================================================
function guestUpdate(dt) {
  const k = Math.min(1, dt * 14);
  const lerpE = (o) => {
    if (o.tx === undefined) return;
    const dx = wdx(o.x, o.tx);
    if (Math.abs(dx) > 120 || Math.abs(o.ty - o.y) > 120) { o.x = o.tx; o.y = o.ty; }
    else { o.x = mod(o.x + dx * k, WW); o.y += (o.ty - o.y) * k; }
  };
  for (const e of W.enemies) { lerpE(e); e.t += dt; if (e.pend > 0) e.pend -= dt; }
  for (const it of W.items) { lerpE(it); it.t += dt; if (it.wait > 0) it.wait = Math.max(0, it.wait - dt); }
  for (const d of W.dstars) { lerpE(d); d.t += dt; }
  for (const c of W.pcoins || []) { lerpE(c); c.t += dt; }
  if (W.big.on) W.big.t += dt; else W.big.t = Math.max(0, W.big.t - dt);
  W.stateT -= dt;
  AU.fast = W.state === 'play' && W.score.stars.some((s) => s >= G.rules.stars - 1);
}
const EST = ['walk', 'shell', 'kick', 'dead', 'flat', 'held'];
const ETYPE = ['k', 'n', 'r', 'b', 'u', 'x'];   // u：あおカメ x：キラー
const IKIND = ['mush', 'flower', 'starman', 'mini'];
function hostSnapshot() {
  return {
    t: 'ws',
    p: G.players[0].netState(),
    sc: [W.score.stars[0], W.score.stars[1], W.score.coins[0], W.score.coins[1], W.score.wins[0], W.score.wins[1], W.score.lives[0], W.score.lives[1]],
    gs: W.state, gt: Math.round(W.stateT * 10) / 10, rd: W.round, lt: Math.round(W.liftT * 100) / 100,
    b: W.big.on ? [Math.round(W.big.x), Math.round(W.big.by === undefined ? W.big.y : W.big.by), 1] : [0, 0, 0, Math.round(W.big.t * 10) / 10],
    en: W.enemies.map((e) => [e.id, Math.max(0, ETYPE.indexOf(e.type)), Math.round(e.x), Math.round(e.y), e.face, EST.indexOf(e.st), e.spawn > 0 ? 1 : 0, e.kicker, e.grace > 0 ? 1 : 0, e.holder, Math.round(e.shellT * 10) / 10]),
    it: W.items.map((i) => [i.id, IKIND.indexOf(i.kind), Math.round(i.x), Math.round(i.y), i.rise > 0 ? 1 : 0, i.life < 2.5 ? 1 : 0, Math.round((i.wait || 0) * 20) / 20, i.stockDrop ? 1 : 0]),
    ds: W.dstars.map((d) => [d.id, Math.round(d.x), Math.round(d.y), Math.round(d.t * 10) / 10, d.from]),
    pc: (W.pcoins || []).map((c) => [c.id, Math.round(c.x), Math.round(c.y), Math.round(c.t * 10) / 10]),
    cm: W.coins.map((c) => (c.taken ? 1 : 0)).join(''),
    tl: (G.snapN++ % 40 === 0) ? tilesStr() : undefined,
  };
}
function syncList(list, arr, make, apply) {
  if (!Array.isArray(arr)) return list;
  const map = new Map(list.map((o) => [o.id, o]));
  const out = [];
  for (const a of arr) {
    if (!Array.isArray(a)) continue;
    let o = map.get(a[0]);
    if (!o) { o = make(a); }
    apply(o, a); out.push(o);
  }
  return out;
}
function guestApplySnapshot(m) {
  G.players[0].applyNet(m.p);
  if (Array.isArray(m.sc) && m.sc.length === 8) {
    const prevCoins = W.score.coins[G.me];
    W.score.stars = [m.sc[0] | 0, m.sc[1] | 0]; W.score.coins = [m.sc[2] | 0, m.sc[3] | 0];
    W.score.wins = [m.sc[4] | 0, m.sc[5] | 0]; W.score.lives = [m.sc[6] | 0, m.sc[7] | 0];
    if (W.score.coins[G.me] !== prevCoins) { /* 音はイベント側で鳴らす */ }
  }
  if (typeof m.gs === 'string' && ['intro', 'play', 'roundEnd', 'matchEnd', 'select', 'trans'].includes(m.gs)) {
    if (m.gs === 'play' && W.state === 'intro') worldEvent({ t: 'go' });
    if (W.state !== 'matchEnd') W.state = m.gs;
    W.stateT = +m.gt || 0;
  }
  if (Array.isArray(m.b)) {
    if (m.b[2]) { if (!W.big.on) W.big.t = 0; W.big.on = true; W.big.x = m.b[0]; W.big.by = m.b[1]; W.big.y = bigStarY(m.b[0], m.b[1]); }
    else { W.big.on = false; W.big.t = +m.b[3] || 0; }
  }
  W.enemies = syncList(W.enemies, m.en, (a) => ({ id: a[0], x: a[2], y: a[3], t: 0, vx: 0, vy: 0 }), (o, a) => {
    o.type = ETYPE[a[1]] || 'k'; o.tx = a[2]; o.ty = a[3]; o.face = a[4] === 1 ? 1 : -1;
    const st = EST[a[5]] || 'walk'; if (st !== o.st) o.t = 0; o.st = st; o.spawn = a[6] ? 1 : 0; o.kicker = a[7]; o.grace = a[8] ? 0.1 : 0;
    o.holder = a[9] === 0 || a[9] === 1 ? a[9] : -1; o.shellT = +a[10] || 0;
  });
  if (typeof m.lt === 'number' && Math.abs(m.lt - W.liftT) > 0.15) W.liftT = m.lt;
  W.items = syncList(W.items, m.it, (a) => ({ id: a[0], x: a[2], y: a[3], t: 0 }), (o, a) => {
    o.kind = IKIND[a[1]] || 'mush'; o.tx = a[2]; o.ty = a[3]; o.rise = a[4] ? 0.3 : 0; o.life = a[5] ? 1 : 9;
    const wt = +a[6] || 0; if (Math.abs(wt - (o.wait || 0)) > 0.12) o.wait = wt; o.stockDrop = !!a[7];   // 待ち時間は受信の合間も自分で減らす
  });
  W.dstars = syncList(W.dstars, m.ds, (a) => ({ id: a[0], x: a[1], y: a[2], t: 0 }), (o, a) => { o.tx = a[1]; o.ty = a[2]; o.t = +a[3] || 0; o.from = a[4]; });
  W.pcoins = syncList(W.pcoins || [], m.pc, (a) => ({ id: a[0], x: a[1], y: a[2], t: 0 }), (o, a) => { o.tx = a[1]; o.ty = a[2]; o.t = +a[3] || 0; });
  if (typeof m.cm === 'string' && m.cm.length === W.coins.length) for (let k = 0; k < W.coins.length; k++) W.coins[k].taken = m.cm[k] === '1';
  if (m.tl) setTilesStr(m.tl);
}

// ============================================================
//  CPU（3段階）
// ============================================================
// 難易度ごとの動き方
//  re: 考え直す間隔 / dashFar: これより遠いとダッシュ / chase: 相手を追う気の強さ / stall: あきらめるまでの秒数
//  wall: 壁キック / spin: 空中スピン / grab: 甲羅を持つ / gp: ヒップドロップを狙う確率 / jumpErr: ジャンプの押し時間のブレ
//  hesitate: 一瞬だけ迷う確率 / mistake: 一瞬だけ逆に走る確率 / dodge: 敵をよける確率 / fireT: ファイアの間隔 / stomp: 相手をふみに行く
const CPU_LV = [
  { re: 0.5, dashFar: 200, chase: 0.2, stall: 4.0, wall: false, spin: false, grab: false, gp: 0, jumpErr: 0.25, hesitate: 0.05, mistake: 0.05, dodge: 0.45, fireT: 1.8, stomp: false, coinFirst: false },
  { re: 0.3, dashFar: 90, chase: 0.5, stall: 3.0, wall: true, spin: true, grab: true, gp: 0.04, jumpErr: 0.1, hesitate: 0, mistake: 0.01, dodge: 0.8, fireT: 0.9, stomp: true, coinFirst: false },
  { re: 0.16, dashFar: 0, chase: 1, stall: 2.2, wall: true, spin: true, grab: true, gp: 0.16, jumpErr: 0, hesitate: 0, mistake: 0, dodge: 1, fireT: 0.5, stomp: true, coinFirst: true },
];
class CPU {
  constructor(p, lv) { this.p = p; this.lv = lv; this.L = CPU_LV[lv] || CPU_LV[1]; this.held = blankIn(); this.reset(); }
  reset() {
    this.held = blankIn(); this.prev = blankIn(); this.reT = 0; this.target = null; this.mode = 'none'; this.goal = null;
    this.dist = null; this.jumpHoldT = 0; this.jumpCool = 0; this.idleT = 0; this.fireT = 1; this.fireStep = 0;
    this.stuckT = 0; this.lastX = this.p.x; this.revT = 0; this.revDir = 1; this.spinT = 0; this.kickCool = 0; this.curSpot = null;
    this.graphVer = -1; this.spots = []; this.adj = [];
    this.bestD = 1e9; this.noProgT = 0; this.avoidStarT = 0; this.liftT = 0; this.lastTarget = null;
    this.ignore = new Map(); this.altGoal = false; this.stillT = 0; this.escT = 0; this.escGoal = null; this.wanderT = 0; this.wanderSpot = null; this.avoidOppT = 0;
    this.padMode = 0; this.padLaunched = false; this.skyKey = null;   // スピンブロックを使っている間（ステージ4）
  }
  ignored(o) { const t = this.ignore.get(o); return t !== undefined && t > G.time; }
  // 足場 a から b へ落ちるときに使う列（足場のはしの外側で、下が空いている列）
  dropCol(a, b) {
    const key = a.k + '-' + b.k;
    if (!this.dropCache || this.dropCacheVer !== this.graphVer) { this.dropCache = new Map(); this.dropCacheVer = this.graphVer; }
    if (this.dropCache.has(key)) return this.dropCache.get(key);
    let best = null, bd = 1e9;
    for (const d of [1, -1]) {
      let c = a.c, n = 0;
      while (n++ < 10 && standable(mod(c + d, COLS), a.r)) c = mod(c + d, COLS);
      const col = mod(c + d, COLS);
      if (standable(col, a.r)) continue;
      if (W.liftCol && mod(col - W.liftCol.c0, COLS) < W.liftCol.w) continue;
      let ok = true;
      for (let r = a.r - 1; r <= b.r - 1; r++) if (solid(col, r)) { ok = false; break; }
      if (!ok) continue;
      const dd = Math.abs(wdx(col * TILE, b.x)) + Math.abs(wdx(a.x, col * TILE)) * 0.5;
      if (dd < bd) { bd = dd; best = col; }
    }
    this.dropCache.set(key, best);
    return best;
  }
  // 2点の間にかべ（ブロック）がないか
  sight(x0, y0, x1, y1) {
    const dx = wdx(x0, x1), dy = y1 - y0, n = Math.max(2, Math.ceil(Math.hypot(dx, dy) / 10));
    for (let i = 1; i < n; i++) {
      const x = x0 + dx * i / n, y = y0 + dy * i / n;
      if (solid(mod(Math.floor(x / TILE), COLS), Math.floor(y / TILE))) return false;
    }
    return true;
  }
  // 目標の足場を決める。今いる場所から行けないなら、行ける中でいちばん近い足場にする
  setGoal(g, t) {
    if (!g) return;
    if (g !== this.goal || !this.dist) { this.goal = g; this.computeDist(g); }
    const cur = this.spotUnder();
    this.altGoal = false;
    if (cur && this.spots[cur.k] === cur && this.dist && this.dist[cur.k] >= 1e9) {
      this.altGoal = true;
      const ok = this.reachable(cur);
      let best = null, bc = 1e9;
      for (const sp of this.spots) {
        if (!ok[sp.k] || sp === cur) continue;
        const c = Math.abs(wdx(sp.x, t.x)) + Math.max(0, sp.y - t.y) * 1.2 + Math.max(0, t.y - sp.y) * 0.6;
        if (c < bc) { bc = c; best = sp; }
      }
      if (best) { this.goal = best; this.computeDist(best); }
    }
  }
  // 今いる足場から行ける足場（前向きの辺をたどる）
  reachable(cur) {
    if (this.spots[cur.k] !== cur) return new Array(this.spots.length).fill(false);
    const seen = new Array(this.spots.length).fill(false), q = [cur.k]; seen[cur.k] = true;
    while (q.length) { const u = q.shift(); for (const [v] of this.adj[u]) if (!seen[v]) { seen[v] = true; q.push(v); } }
    return seen;
  }
  // その場で止まってしまったとき：近くの行ける足場へいったん移動する
  escape(t) {
    const p = this.p, cur = this.spotUnder();
    this.escT = 1.1; this.escGoal = null;
    if (cur && this.spots[cur.k] === cur && this.adj[cur.k] && this.adj[cur.k].length) {
      const opts = this.adj[cur.k].map(([v]) => this.spots[v]).filter((sp) => sp !== cur);
      if (opts.length) {
        // 目標に近づく方を選びやすく、たまにランダム
        // 道順の近さ（行けるなら）→ 目標までのまっすぐの近さ の順で選ぶ。たまにランダム
        const D = this.dist, sc = (sp) => (D && D[sp.k] < 1e9 ? D[sp.k] * 64 : 1e6) + Math.abs(wdx(sp.x, t.x)) * 0.2 + Math.abs(sp.y - t.y) * 0.2;
        opts.sort((a, b) => sc(a) - sc(b));
        this.escGoal = Math.random() < 0.6 ? opts[0] : opts[(Math.random() * opts.length) | 0];
      }
    }
    if (!this.escGoal) { this.revT = 0.6; this.revDir = Math.random() < 0.5 ? -1 : 1; }
    if (p.onGround) { this.jumpHoldT = 0.35; this.jumpCool = 0.3; }
  }
  graph() {
    if (this.graphVer === W.tileVer) return;
    this.graphVer = W.tileVer;
    const S = [];
    for (let c = 0; c < COLS; c++) for (let r = 1; r < ROWS; r++) {
      if (solidTile(c, r) && !solidTile(c, r - 1) && !solidTile(c, r - 2)) S.push({ c, r, x: (c + 0.5) * TILE, y: r * TILE, k: S.length });
    }
    this.curSpot = null; this.escGoal = null; this.wanderSpot = null;   // 作り直したら古い足場は使わない
    const adj = S.map(() => []);
    // その列が上下の範囲で空いているか（すり抜け足場は通れる）
    const inLift = (c) => W.liftCol && mod(c - W.liftCol.c0, COLS) < W.liftCol.w;   // リフトの列は上に押し戻されるので落ちる道にしない
    const clearCol = (c, r0, r1) => { for (let r = r0; r <= r1; r++) if (solid(c, r)) return false; return true; };
    const dropOK = (c, r0, r1) => !inLift(c) && clearCol(c, r0, r1);
    const colsBetween = (c0, c1, dir) => { const out = [c0]; let c = c0, n = 0; while (c !== c1 && n++ < 8) { c = mod(c + dir, COLS); out.push(c); } return out; };
    for (const a of S) for (const b of S) {
      if (a === b) continue;
      const adx = Math.abs(wdx(a.x, b.x)), up = a.y - b.y, dir = Math.sign(wdx(a.x, b.x));
      let cost = -1;
      if (up === 0 && adx <= 33) cost = adx / 32;
      else if (up > 0 && up <= 140 && adx <= 150) {
        // 上へジャンプ：天井にぶつからずに上がれる列があるときだけ
        // 真上へ：止まった状態のジャンプは約4マスなので、3マスまで
        if (dir === 0) { if (up <= 100 && clearCol(a.c, b.r - 1, a.r - 1)) cost = 2 + up / 64; }
        else {
          // 跳び上がる列まで横に歩けて、上がったあと着地点まで横に動けるときだけ
          const cs = colsBetween(a.c, mod(b.c + dir, COLS), dir);
          const band = (c, r) => !solid(c, r - 1) && !solid(c, r - 2);
          for (let k = 0; k < cs.length; k++) {
            if (k > 0 && !band(cs[k], a.r)) break;
            if (!clearCol(cs[k], b.r - 1, a.r - 1)) continue;
            let ok = true;
            for (let m = k; m < cs.length - 1; m++) if (!band(cs[m], b.r)) { ok = false; break; }
            if (ok) { cost = 2 + adx / 64 + up / 64; break; }
          }
        }
      } else if (up < 0 && adx <= 170 && -up <= 420) {
        // 下へ落ちる：足場のはしから、落ちる道が空いているときだけ
        const sides = dir === 0 ? [1, -1] : [dir];
        if (sides.some((d) => { const c = mod(a.c + d, COLS); return !standable(c, a.r) && dropOK(c, a.r - 1, b.r - 1); })) cost = 1.5 + adx / 64;
      }
      else if (up === 0 && adx <= 130) {
        // 同じ高さへ跳び移る：間にかべがないときだけ（穴や低い段差はOK）
        const cs = colsBetween(a.c, b.c, dir || 1);
        if (cs.every((c) => !solid(c, a.r - 1) && !solid(c, a.r - 2))) cost = 2.2 + adx / 64;
      }
      if (cost >= 0) adj[a.k].push([b.k, cost]);
    }
    this.spots = S; this.adj = adj; this.dist = null; this.goal = null;
  }
  spotUnder() {
    const p = this.p;
    if (!p.onGround) return this.curSpot;
    let best = null, bd = 1e9;
    for (const s of this.spots) { if (Math.abs(s.y - p.y) > 2) continue; const d = Math.abs(wdx(s.x, p.x)); if (d < bd) { bd = d; best = s; } }
    if (best && bd < 40) this.curSpot = best;
    return this.curSpot;
  }
  bestSpotFor(t) {
    let best = null, bc = 1e9;
    for (const s of this.spots) {
      const dx = Math.abs(wdx(s.x, t.x)), dy = s.y - t.y;
      let c = dx;
      if (dy > 150) c += 1000; else if (dy < -24) c += 260 + (-dy);
      if (c < bc) { bc = c; best = s; }
    }
    return best;
  }
  computeDist(goal) {
    const n = this.spots.length, d = new Array(n).fill(1e9), done = new Array(n).fill(false);
    // 逆向きの辺
    const radj = this.spots.map(() => []);
    this.adj.forEach((list, a) => list.forEach(([b, c]) => radj[b].push([a, c])));
    d[goal.k] = 0;
    for (let it = 0; it < n; it++) {
      let u = -1, ud = 1e9;
      for (let k = 0; k < n; k++) if (!done[k] && d[k] < ud) { ud = d[k]; u = k; }
      if (u < 0) break;
      done[u] = true;
      for (const [v, c] of radj[u]) if (d[u] + c < d[v]) d[v] = d[u] + c;
    }
    this.dist = d;
  }
  nextHop(cur) {
    if (!this.dist || !cur || !this.adj[cur.k] || this.spots[cur.k] !== cur) return null;
    // 道順の上でいちばん近い次の足場（コストが同じでも選べるように少しだけ余裕を持たせる）
    let best = null, bc = this.dist[cur.k] + 0.01;
    if (bc >= 1e9) return null;
    for (const [v, c] of this.adj[cur.k]) { const tc = c + this.dist[v]; if (tc <= bc) { bc = tc - 0.0001; best = this.spots[v]; } }
    return best;
  }
  chooseTarget(opp) {
    const p = this.p, Lv = this.L; let t = null, mode = 'none';
    let bd = 1e9, ds = null;
    for (const d of W.dstars) { if (d.launch || this.ignored(d)) continue; const dd = Math.abs(wdx(p.x, d.x)) + Math.abs(d.y - p.y); if (dd < bd) { bd = dd; ds = d; } }
    if (W.big.on && this.avoidStarT <= 0) { const db = Math.abs(wdx(p.x, W.big.x)) + Math.abs(W.big.y - p.y); t = W.big; mode = 'star'; if (ds && bd < db * (this.lv === 2 ? 1.1 : 0.8)) { t = ds; mode = 'dstar'; } }
    else if (ds) { t = ds; mode = 'dstar'; }
    // 相手を追いかける（スターを持っているとき）
    if (opp && !opp.dead && opp.emerge <= 0 && W.score.stars[opp.i] > 0 && !(this.avoidOppT > 0) && Lv.chase > 0) {
      const od = Math.abs(wdx(p.x, opp.x)) + Math.abs(opp.y - p.y);
      const danger = W.score.stars[opp.i] >= G.rules.stars - 1;
      const near = od < (this.lv === 2 ? 240 : 170);
      const starFar = mode !== 'star' || Math.abs(wdx(p.x, W.big.x)) + Math.abs(W.big.y - p.y) > od * 1.6;
      const behind = W.score.stars[p.i] <= W.score.stars[opp.i];   // 自分が勝っているときはスター集めを優先
      if ((!t && behind) || (near && behind && Math.random() < Lv.chase && starFar) || (danger && od < (this.lv === 2 ? 520 : 320) && Math.random() < Lv.chase + 0.2)) {
        if (!(opp.starman > 0 && this.p.starman <= 0)) { t = opp; mode = 'opp'; }
      }
    }
    // 自分がスター状態なら、近くの相手に体当たりしに行く
    if (opp && !opp.dead && p.starman > 1.2 && this.lv >= 1 && Math.abs(wdx(p.x, opp.x)) + Math.abs(opp.y - p.y) < 320) { t = opp; mode = 'opp'; }
    // スターがないとき：アイテム → コイン（つよいはコインでアイテムを狙う）
    if (!t) {
      for (const it of W.items) { if (it.wait > 0 || this.ignored(it)) continue; const dd = Math.abs(wdx(p.x, it.x)); if (dd < 320) { t = it; mode = 'item'; break; } }
    }
    if (!t) {
      let cb = 1e9;
      for (const co of W.coins) { if (co.taken || this.ignored(co)) continue; const dd = Math.abs(wdx(p.x, co.x)) + Math.abs(co.y - p.y); if (dd < cb) { cb = dd; t = co; mode = 'coin'; } }
    }
    // 何もないときは、立ち止まらずに足場を回る
    if (!t) {
      this.wanderT -= this.L.re;
      if (!this.wanderSpot || this.wanderT <= 0) { this.wanderSpot = this.spots[(Math.random() * this.spots.length) | 0] || W.points[0]; this.wanderT = 3; }
      t = this.wanderSpot; mode = 'wander';
    }
    // ステージ3：天井が自分（目標）の高さまで下りてくる前に、天井が届かない低い足場へ逃げる
    if (W.mech) {
      const safeY = STG.mech.ceil1 * TILE + HB.H + 4, margin = this.lv === 0 ? 1.2 : this.lv === 1 ? 2.0 : 2.6;
      const meDanger = p.y < safeY && ceilTimeTo(p.y - HB.H - 2) < margin;
      const tgDanger = t.y < safeY && ceilTimeTo(t.y - HB.H - 2) < margin + Math.abs(wdx(p.x, t.x)) / PH.RUN;
      if (meDanger || tgDanger) {
        let best = null, bd = 1e9;
        for (const sp of this.spots) { if (sp.y < safeY) continue; const d = Math.abs(wdx(p.x, sp.x)) + Math.abs(sp.y - p.y) * 0.6; if (d < bd) { bd = d; best = sp; } }
        if (best) { t = best; mode = 'safe'; }
      }
    }
    this.target = t; this.mode = mode;
    this.setGoal(this.bestSpotFor({ x: t.x, y: t.y }), t);
  }
  step(dt, opp) {
    const p = this.p, lv = this.lv;
    const H = blankIn();
    this.jumpCool -= dt; this.kickCool -= dt; this.fireT -= dt;
    if (p.dead || p.emerge > 0 || W.state !== 'play') { this.held = H; return this.finish(H); }
    this.graph();
    this.reT -= dt;
    const Lv = this.L;
    if (this.reT <= 0) {
      this.reT = Lv.re * rnd(0.85, 1.15);
      // リフトで上へ向かっている間は、目標（スター）を変えない
      const alive = this.target && ((this.mode === 'star' && W.big.on) || (this.mode === 'dstar' && W.dstars.includes(this.target)));
      const keep = alive && ((this.liftT > 0 && W.liftCol) || this.padMode > 0);   // スピンブロックへ向かっている間も変えない
      if (!keep) this.chooseTarget(opp);
      if (Math.random() < Lv.hesitate) this.idleT = 0.22;          // よわいは一瞬だけ迷う（長くは止まらない）
      if (Math.random() < Lv.mistake && this.revT <= 0) { this.revT = 0.3; this.revDir = Math.random() < 0.5 ? -1 : 1; }
    }
    if (this.idleT > 0) { this.idleT -= dt; this.held = H; return this.finish(H); }
    const t = this.target; if (!t) return this.finish(H);
    // ---- 取れないスターは少しあきらめる／リフトを使う ----
    this.avoidStarT -= dt;
    if (t !== this.lastTarget) { this.lastTarget = t; this.bestD = 1e9; this.noProgT = 0; }
    const dNow = Math.abs(wdx(p.x, t.x)) + Math.abs(t.y - p.y);
    if (dNow < this.bestD - 24) { this.bestD = dNow; this.noProgT = 0; } else this.noProgT += dt;
    this.avoidOppT = (this.avoidOppT || 0) - dt;
    if (this.noProgT > Lv.stall * (this.mode === 'star' ? 1.6 : 1)) {
      this.noProgT = 0; this.bestD = 1e9;
      if (this.mode === 'star') {
        if (W.liftCol && t.y < p.y - 120 && this.liftT <= 0) this.liftT = 14;
        else { this.avoidStarT = 4; this.reT = 0; this.escape(t); }
      } else if (this.mode === 'opp') {
        if (W.liftCol && t.y < p.y - 120 && this.liftT <= 0) this.liftT = 10;
        else { this.avoidOppT = 4; this.reT = 0; }
      } else {
        // 取れないコインやアイテムはしばらく無視（同じ物をずっと狙って止まらない）
        this.ignore.set(t, G.time + 9); this.wanderSpot = null; this.reT = 0;
      }
    }
    // 歩いては行けない高い所のスター：すぐにリフトを使う（ステージ2）
    if (this.altGoal && W.liftCol && this.liftT <= 0 && (this.mode === 'star' || this.mode === 'dstar') && t.y < p.y - 100 && p.onGround) this.liftT = 12;
    if (this.liftT > 0 && W.liftCol) {
      this.liftT -= dt;
      const r = this.liftStep(dt, H, t);
      if (r) return r;
    }
    // 普通のジャンプでは届かない空の上のスター（ステージ4）：スピンブロックの大スピンジャンプで取りに行く
    if (W.pads && W.pads.length && (this.padMode || 0) <= 0 && (this.mode === 'star' || this.mode === 'dstar') && p.onGround && t.y < p.y - 3 * TILE && this.skyTarget(t)) { this.padMode = 20; this.padLaunched = false; }
    if (this.padMode > 0) {
      this.padMode -= dt;
      if (!(this.mode === 'star' || this.mode === 'dstar') || !this.skyTarget(t)) this.padMode = 0;
      else { const r = this.padStep(dt, H, t); if (r) return r; }
    }
    const tx = t.x, ty = t.y;
    const cur = this.spotUnder();
    let aimX = tx, wantUp = false, next = null;
    if (this.escT > 0) {
      // 止まってしまったときの逃げ道
      this.escT -= dt;
      if (this.escGoal) { aimX = this.escGoal.x; wantUp = this.escGoal.y < p.y - 4; if (cur === this.escGoal && p.onGround) this.escT = 0; }
    } else if (cur && this.goal && cur !== this.goal) { next = this.nextHop(cur); if (next) { aimX = next.x; wantUp = next.y < cur.y - 4; } }
    // 目標がすぐ近くなら足場の道順より直接ねらう（穴の上や細いすき間のスターも取りに行く）
    const near = this.mode !== 'opp' && this.mode !== 'wander' && Math.abs(wdx(p.x, tx)) < 110 && ty > p.y - 150 && ty < p.y + 170 && this.sight(p.x, p.y - 16, tx, ty);
    if (near && this.escT <= 0 && (!next || cur === this.goal || !p.onGround)) { aimX = tx; wantUp = ty < p.y - 40; }
    // 下の足場へ降りるとき：まっすぐ行けない（天井や足場がじゃま）なら、足場のはしまで行ってから落ちる
    let dropping = false;
    if (next && cur && next.y > cur.y + 4 && this.escT <= 0 && p.y <= cur.y + 6 && !this.sight(p.x, p.y - 8, next.x, next.y - 8)) {
      const dc = this.dropCol(cur, next);
      if (dc !== null) { aimX = (dc + 0.5) * TILE; dropping = true; }
    }
    let dx = wdx(p.x, aimX);
    let dir = Math.abs(dx) > 6 ? Math.sign(dx) : 0;
    if (dropping && dir === 0) dir = Math.sign(wdx(p.x, (this.dropCol(cur, next) + 0.5) * TILE)) || (wdx(cur.x, aimX) >= 0 ? 1 : -1);
    // 目標の真下で止まらない：目標が上なら跳ぶ、横にずれているなら少し寄る
    if (dir === 0 && !next && Math.abs(wdx(p.x, tx)) > 10 && this.escT <= 0) dir = Math.sign(wdx(p.x, tx));
    if (this.revT > 0) { this.revT -= dt; dir = this.revDir; }
    H.left = dir < 0; H.right = dir > 0;
    H.dash = Math.abs(dx) > Lv.dashFar || (lv === 2 && this.mode === 'opp');
    // 甲羅が近くにあれば持ちに行く（ふつう・つよい）
    if (Lv.grab && !p.carry) for (const e of W.enemies) { if (e.st === 'shell' && !(e.type === 'b' && e.shellT > GAME.BOMB_FUSE - 2.2) && Math.abs(wdx(p.x, e.x)) < 70 && Math.abs(e.y - p.y) < 24) { H.dash = true; break; } }
    // ---- ジャンプ判定 ----
    if (p.onGround && this.jumpCool <= 0) {
      let jump = false, hold = 0.3;
      if (wantUp && Math.abs(dx) < 70 + (p.dashing ? 40 : 0)) { jump = true; hold = 0.4; }
      if (dir !== 0 && boxSolid(p.x + dir * (p.w / 2 + 2), p.y - 28, p.x + dir * (p.w / 2 + 10), p.y - 4)) { jump = true; hold = 0.4; }
      const dropTo = near && ty > p.y + 20 && groundBelow(mod(tx, WW), ty, ROWS) && groundBelow(mod(p.x + dir * 22, WW), p.y + 1, ROWS);   // 目標が下にあり、下に足場があるなら降りる（底なしの穴には落ちない）
      let gap = false;
      if (dir !== 0 && !dropTo && !dropping && !groundBelow(p.x + dir * 22, p.y + 1, 2) && !(next && next.y > p.y + 4 && Math.abs(wdx(p.x, next.x)) < 60)) { jump = true; hold = 0.4; gap = true; }
      for (const e of W.enemies) {
        if (e.st === 'dead' || e.st === 'flat' || e.spawn > 0 || e.st === 'held') continue;
        if (e.st === 'shell' && Lv.grab && e.type !== 'b') continue;   // 甲羅は持ちに行く
        const ex = wdx(p.x, e.x);
        if (Math.sign(ex) === (dir || p.face) && Math.abs(ex) < (e.st === 'kick' ? 110 : 60) && Math.abs(e.y - p.y) < 24 && Math.random() < Lv.dodge) { jump = true; hold = 0.25; }
      }
      if ((cur === this.goal || !cur) && ty < p.y - 20 && Math.abs(wdx(p.x, tx)) < (p.dashing ? 150 : 80)) { jump = true; hold = 0.45; }
      // 相手をふみに行く（ふつう・つよい）
      if (this.mode === 'opp' && opp && Lv.stomp && Math.abs(wdx(p.x, opp.x)) < (lv === 2 ? 110 : 80) && opp.y <= p.y + 8) { jump = true; hold = 0.35; }
      if (jump) { this.jumpHoldT = gap ? Math.max(hold, 0.4) : hold * (1 - Math.random() * Lv.jumpErr); this.jumpCool = 0.28; }
    }
    if (this.jumpHoldT > 0) { this.jumpHoldT -= dt; H.jump = true; }
    // 地面でジャンプを押しっぱなしのままだと跳べないので、一度はなす
    if (p.onGround && H.jump && this.prev.jump) { this.gHoldT = (this.gHoldT || 0) + dt; if (this.gHoldT > 0.1) { H.jump = false; this.gHoldT = 0; this.jumpCool = 0; } }
    else this.gHoldT = 0;
    // ---- 空中 ----
    if (!p.onGround) {
      // 上の足場へ跳ぶ途中で横がかべなら、まっすぐ上がってからよける（細いたて穴から出る）
      if (wantUp && next && p.y > next.y + 2 && dir !== 0 && boxSolid(p.x + dir * (p.w / 2 + 1), p.y - p.h + 2, p.x + dir * (p.w / 2 + 6), p.y - 2)) { H.left = false; H.right = false; if (p.vy < 0) this.jumpHoldT = Math.max(this.jumpHoldT, 0.05); }
      if (p.wallDir !== 0 && Lv.wall && this.kickCool <= 0 && !this.prev.jump && p.vy > -60 && (wantUp || ty < p.y - 40)) { H.jump = true; this.jumpHoldT = 0.25; this.kickCool = 0.35; }
      if (Lv.spin && p.vy > 60 && !groundBelow(p.x, p.y, 7) && p.canAirSpin() && !this.prev.spin) H.spin = true;
      // 相手の真上ならヒップドロップ
      if (opp && !opp.dead && W.score.stars[opp.i] > 0 && Lv.gp > 0 && Math.abs(wdx(p.x, opp.x)) < 14 && opp.y > p.y + 24 && opp.y - p.y < 220 && !p.spinJump && Math.random() < ((p.mini || opp.mini) ? Math.max(Lv.gp, 0.25) : Lv.gp)) H.down = true;   // マメの時・相手がマメの時はヒップドロップを狙いやすい
      // 空中で相手の上に寄せる（つよい）
      if (lv === 2 && this.mode === 'opp' && opp && opp.y > p.y + 10 && p.vy > 0) { const od = wdx(p.x, opp.x); H.left = od < -4; H.right = od > 4; }
    }
    // ---- ファイア ----
    if (p.power === 2 && lv >= 1 && opp && !opp.dead && Math.abs(opp.y - p.y) < 40 && Math.abs(wdx(p.x, opp.x)) < 220 && this.fireT <= 0 && Math.sign(wdx(p.x, opp.x)) === p.face) {
      this.fireStep = 2; this.fireT = Lv.fireT;
    }
    if (this.fireStep === 2) { H.dash = false; this.fireStep = 1; }
    else if (this.fireStep === 1) { H.dash = true; this.fireStep = 0; }
    // ---- 甲羅を持っていたら相手に向けて投げる ----
    if (p.carry) {
      this.carryT = (this.carryT || 0) + dt;
      const aim = opp && !opp.dead && Math.sign(wdx(p.x, opp.x)) === p.face && Math.abs(wdx(p.x, opp.x)) < 240 && Math.abs(opp.y - p.y) < 40;
      const ce = W.enemies.find((e) => e.id === p.carry);
      const bombLate = ce && ce.type === 'b' && ce.shellT > GAME.BOMB_FUSE - 1.3;   // ボム兵は爆発する前に投げる
      H.dash = !(aim || this.carryT > 2.2 || bombLate);
    } else this.carryT = 0;
    // ---- ストック ----
    if (p.stock && ((p.stock === 'mush' && p.power === 0) || (p.stock === 'flower' && p.power < 2)) && !this.prev.stock) H.stock = true;
    // ---- 立ち止まり対策：地面で止まったままなら、すぐに別の動きをする ----
    if (p.onGround && Math.abs(p.vx) < 12 && !p.carry && this.jumpHoldT <= 0) this.stillT += dt; else this.stillT = 0;
    if (this.stillT > 0.5) { this.stillT = 0; this.escape(t); this.reT = Math.min(this.reT, 0.05); }
    // ---- 詰まり対策 ----
    this.stuckT += dt;
    if (this.stuckT > 0.8) {
      if (dir !== 0 && Math.abs(wdx(this.lastX, p.x)) < 10) { this.jumpHoldT = 0.4; this.jumpCool = 0.3; if (Math.random() < 0.5) { this.revT = 0.6; this.revDir = -dir; } }
      this.stuckT = 0; this.lastX = p.x;
    }
    this.held = H;
    return this.finish(H);
  }
  // 足場から普通のジャンプで届かない高さか（まわりに、すぐ下の足場がない）
  skyTarget(t) {
    if (!W.pads || !W.pads.length || !t) return false;
    if (this.skyKey !== t || this.skyVer !== this.graphVer || Math.abs((this.skyY || 0) - t.y) > 40) {
      this.skyKey = t; this.skyVer = this.graphVer; this.skyY = t.y;
      this.skyVal = !this.spots.some((s) => s.y > t.y - 8 && s.y <= t.y + 4.5 * TILE && Math.abs(wdx(s.x, t.x)) < 4 * TILE);
    }
    return this.skyVal;
  }
  // スピンブロックで大スピンジャンプ（ステージ4）：ブロックの上へ行く → 回り出したらジャンプ → 空中で目標の方へ寄せる
  padStep(dt, H, t) {
    const p = this.p;
    let pad = W.pads[0], bd = 1e9;
    for (const q of W.pads) { const d = Math.abs(wdx((q.c + 0.5) * TILE, t.x)); if (d < bd) { bd = d; pad = q; } }
    const px = (pad.c + 0.5) * TILE, py = pad.r * TILE;
    if (this.padLaunched) {
      if (p.onGround) { this.padMode = 0; this.padLaunched = false; return null; }   // 着地したら普段の動きにもどる
      const d = wdx(p.x, t.x); H.left = d < -6; H.right = d > 6;
      this.held = H; return this.finish(H);
    }
    if (p.onGround && padUnder(p)) {
      const d = wdx(p.x, px); H.left = d < -5; H.right = d > 5;
      if (p.padT >= PH.PAD_WAIT && !this.prev.jump) { H.jump = true; this.padLaunched = true; }
      this.held = H; return this.finish(H);
    }
    const sp = this.spots.find((s) => s.c === pad.c && s.r === pad.r);
    if (sp && sp !== this.goal) this.setGoal(sp, { x: px, y: py });
    return null;
  }
  // リフトに乗って上へ（ステージ2）
  liftStep(dt, H, t) {
    const p = this.p, L = W.liftCol, lx = (L.c0 + L.w / 2) * TILE;
    if (p.onLift !== null) {
      // 目標の高さまで来たら、目標の方へ跳び移る
      if (p.y <= t.y + 40 || p.y < 2.5 * TILE) {
        const dir = Math.sign(wdx(p.x, t.x)) || 1;
        H.left = dir < 0; H.right = dir > 0; H.dash = true;
        if (this.jumpCool <= 0) { this.jumpHoldT = 0.45; this.jumpCool = 0.5; }
        H.jump = this.jumpHoldT > 0; if (this.jumpHoldT > 0) this.jumpHoldT -= dt;
        this.liftT = Math.min(this.liftT, 1.2);
      }
      this.held = H; return this.finish(H);
    }
    if (!p.onGround) {
      // 空中ではリフトの真ん中へ寄せる
      const d = wdx(p.x, lx); H.left = d < -6; H.right = d > 6; H.jump = this.jumpHoldT > 0; if (this.jumpHoldT > 0) this.jumpHoldT -= dt;
      this.held = H; return this.finish(H);
    }
    // 地面：リフトの近くまで行って、ちょうどいい高さのリフトが来たら跳び乗る
    const d = wdx(p.x, lx);
    if (Math.abs(d) > 110) {   // まだ遠いときは、リフトの横の足場を目標にして普段の移動で向かう
      const g2 = this.bestSpotFor({ x: lx, y: WH - TILE });
      if (g2 && g2 !== this.goal) this.setGoal(g2, { x: lx, y: WH - TILE });
      return null;
    }
    const ok = W.lifts.some((l) => l.y < p.y - 30 && l.y > p.y - 130);
    if (ok && this.jumpCool <= 0) { this.jumpHoldT = 0.5; this.jumpCool = 0.6; }
    if (this.jumpHoldT > 0) { this.jumpHoldT -= dt; H.jump = true; H.left = d < 0; H.right = d > 0; H.dash = Math.abs(d) > 40; }
    else { const side = d > 0 ? lx - (L.w / 2 + 1.2) * TILE : lx + (L.w / 2 + 1.2) * TILE; const sd = wdx(p.x, side); H.left = sd < -6; H.right = sd > 6; }
    this.held = H; return this.finish(H);
  }
  finish(H) {
    const pr = blankIn();
    for (const k in H) pr[k] = H[k] && !this.prev[k];
    this.prev = Object.assign({}, H);
    return { held: H, pressed: pr };
  }
}

// ============================================================
//  ゲーム全体
// ============================================================
const G = {
  mode: 'menu', host: true, me: 0, rules: { stars: 5, wins: 2, lives: 0 }, players: [new Player(0), new Player(1)],
  running: false, paused: false, camX: 0, camYf: CAM_Y0, shakeA: 0, shakeT: 0, time: 0, banner: null, pushCD: 0, spinFlash: 0,
  sendT: 0, snapN: 0,
};
function startMatch(mode, rules, host) {
  G.mode = mode; G.rules = Object.assign({}, rules); G.host = host; G.me = host ? 0 : 1;
  G.players = [new Player(0), new Player(1)];
  if (mode === 'cpu') {
    G.players[0].name = 'あなた'; G.players[1].name = 'CPU';
    G.players[1].cpu = new CPU(G.players[1], SET.cpuLv);
  } else if (mode === 'test') {
    // テストプレイ：2Pは動かないCPU（ふまれたりすると、ふつうにスターを落としたりミスしたりする）
    G.players[0].name = 'あなた'; G.players[1].name = 'CPU';
    G.players[1].dummy = true;
  } else {
    G.players[0].name = host ? (SET.name || '名無し') : (Net.oppName || 'ホスト');
    G.players[1].name = host ? (Net.oppName || 'ゲスト') : (SET.name || '名無し');
    G.players[0].local = host; G.players[1].local = !host;
  }
  G.running = true; G.paused = false; G.banner = null; HUM.pressed = blankIn();
  if (!ALLOWED.course.includes(G.rules.course)) G.rules.course = 0;
  loadStage(ALLOWED.stage.includes(G.rules.stage) ? G.rules.stage : 0);
  W.score.wins = [0, 0]; W.readyT = 0;
  showScreen('none');
  audioUnlock(); bgmPlay(STAGE_NO);
  if (host) hostStartRound(true);
  else { resetWorld(); W.state = 'intro'; }
}
function endMatch(w) {
  W.state = 'matchEnd';
  const youWin = w === G.me;
  $('#result-title').textContent = isOffline() ? (youWin ? 'YOU WIN!' : 'CPU WIN…') : (youWin ? 'YOU WIN!' : nameOf(w) + ' WIN!');
  $('#result-sub').textContent = `${nameOf(0)} ${W.score.wins[0]} - ${W.score.wins[1]} ${nameOf(1)}`;
  const again = $('#result-again');
  if (G.mode === 'online') { again.textContent = G.host ? 'もう一度（ロビーへ）' : 'ロビーへ戻る'; }
  else again.textContent = 'もう一度';
  setTimeout(() => { if (W.state === 'matchEnd' && G.running) showScreen('s-result'); }, 900);
  AU.fast = false;
}
function quitToTitle() {
  G.running = false; G.paused = false; G.mode = 'menu'; W.state = 'menu'; W.readyT = 0;
  clearFade();
  if (Net.peer || Net.conn) Net.leave(true);
  resetWorld();
  showScreen('s-title');
  bgmPlay('title');
}
// CPU戦・テストプレイ（自分の端末だけで遊ぶ）
function isOffline() { return G.mode === 'cpu' || G.mode === 'test'; }
function openPause() {
  if (!G.running || UI.cur === 's-stage' || FADE.on) return;   // ステージを選んでいる間・暗転中は開かない
  if (isOffline()) G.paused = true;
  $('#pause-title').textContent = isOffline() ? 'ポーズ' : 'メニュー（対戦は続いています）';
  showScreen('s-pause');
}
function onPauseKey() {
  if (!G.running) return;
  if (UI.cur === 's-pause') { resume(); return; }
  if (UI.cur === 'none') openPause();
}
function resume() { G.paused = false; HUM.pressed = blankIn(); showScreen('none'); }

function advanceLifts(dt) {
  if (!mechHolding()) W.liftT += dt;   // ステージ3の天井と柱もこの時間で動く（ラウンド開始は土管から出るまで止まっている）
  W.lifts = W.liftCol ? liftsAt(W.liftT) : [];
  const prevK = W.mech ? W.mech.k : 0;
  W.mech = mechAt(W.liftT);
  if (W.mech) {
    const m = W.mech;
    // 柱の上の面はリフトとして乗れる（上がる時は乗っている物を持ち上げる）
    W.lifts.push({ id: 'pil', x0: m.pcx - m.pw / 2, x1: m.pcx + m.pw / 2, y: m.pil, pad: 6, deep: 40 });
    if (m.k >= 1 && prevK < 1 && G.running) { sfx('thud'); shake(4, 0.25); }
  }
  // ビッグスター：天井に押される・柱に乗る
  if (W.big.on) W.big.y = bigStarY(W.big.x, W.big.by === undefined ? W.big.y : W.big.by);
}
function bigStarY(x, by) {
  const m = W.mech; if (!m) return by;
  // 天井にも柱にも押されない：出た高さにずっととどまる（柱や天井より手前に描く）
  //  右下の柱の上に出たスターは、柱が沈み込むまで取れない
  return by;
}
// 画面の暗転（DOMの黒い幕）：ステージを選んだ時・次のラウンドの前。w秒そのまま → d秒で真っ暗 → cb
const FADE = { on: false, t: 0, w: 0, d: 1, cb: null, hold: 0 };
function startFade(w, d, cb) { FADE.on = true; FADE.t = 0; FADE.w = w || 0; FADE.d = d || 1; FADE.cb = cb || null; FADE.hold = 0; }
function clearFade() {
  FADE.on = false; FADE.cb = null;
  const f = $('#fader'); if (f) { f.style.opacity = '0'; f.classList.remove('on'); }
}
function fadeTick(dt) {
  if (!FADE.on) return;
  FADE.t += dt;
  const a = clamp((FADE.t - FADE.w) / FADE.d, 0, 1);
  const f = $('#fader'); if (f) { f.style.opacity = String(a); f.classList.add('on'); }
  if (a < 1) return;
  if (FADE.cb) { const cb = FADE.cb; FADE.cb = null; cb(); }
  else { FADE.hold += dt; if (FADE.hold > 4) clearFade(); }   // 子機：ホストから開始が来なかった時は戻す
}
function update(dt) {
  G.time += dt;
  if (!G.paused) fadeTick(dt);
  if (!G.running) { HUM.pressed = blankIn(); G.camX = mod(G.camX + 26 * dt, WW); advanceLifts(dt); commonUpdate(dt); return; }
  if (G.paused) return;
  // ラウンド開始前の「READY!」画面：この間は世界を止めておく（通信は続ける）
  if (W.readyT > 0) { W.readyT = Math.max(0, W.readyT - dt); HUM.pressed = blankIn(); netSend(dt); return; }
  advanceLifts(dt);
  const live = W.state === 'play';
  for (const p of G.players) {
    const opp = G.players[1 - p.i];
    if (p.local) {
      let inp;
      if (p.cpu) inp = p.cpu.step(dt, opp);
      else if (p.dummy) inp = { held: blankIn(), pressed: blankIn() };   // テストプレイの2Pは動かない
      else {
        const menuOpen = UI.cur !== 'none';
        inp = { held: menuOpen ? blankIn() : HUM.held, pressed: menuOpen ? blankIn() : HUM.pressed };
        HUM.pressed = blankIn();
      }
      if (!live && W.state !== 'roundEnd') inp = { held: blankIn(), pressed: blankIn() };
      if (W.state === 'roundEnd') inp = { held: blankIn(), pressed: blankIn() };
      p.update(dt, inp.held, inp.pressed);
      if (live) p.ownerChecks(dt, opp);
    } else p.remoteTick(dt);
    updLead(p, dt);
  }
  if (G.host) hostUpdate(dt); else guestUpdate(dt);
  commonUpdate(dt);
  // カメラ（自分を追う。縦は15行のステージでは固定、アイスは上下にも追う）
  const me = G.players[G.me];
  G.camX = mod(viewLeft(me), WW);   // 自分の位置にぴったり（画面の中の自分の位置は、向きのずれぶんだけ）
  updCamY(me, dt);
  // 通信
  netSend(dt);
}
function netSend(dt) {
  if (G.mode === 'online' && Net.conn) {
    G.sendT -= dt;
    if (G.sendT <= 0) {
      if (G.host) { Net.send(hostSnapshot()); G.sendT = 0.05; }
      else { Net.send({ t: 'ps', p: G.players[1].netState() }); G.sendT = 0.033; }
    }
  }
}

// ============================================================
//  描画（ドット絵：240×240ドットの小さいキャンバスに描いて、くっきり拡大）
// ============================================================
const cv = $('#game'), g0 = cv.getContext('2d');
const sv = $('#sub'), s0 = sv.getContext('2d');
const buf = document.createElement('canvas'); buf.width = BW; buf.height = BH;
const g = buf.getContext('2d');
const subW = document.createElement('canvas'); subW.width = SUBW; subW.height = SUBH;     // 横長（PC・縦持ち）
const subT = document.createElement('canvas'); subT.width = 120; subT.height = 132;       // 縦長（横持ちスマホ）
const LAY = { mode: 'stack', gs: 1, ss: 1, game: { x: 0, y: 0, w: BW, h: BH }, sub: { x: 0, y: BH, w: SUBW, h: SUBH, tall: false }, dzone: null };
let DPR = 1, bgCache = null;
const OUT = '#1a1626';          // ドット絵のふち色

// ---------- 画面の配置（どの端末でも 15×15マス。余白は黒）----------
// セーフエリア（iPhoneのノッチなど）の大きさを、見えない要素の余白から読む
let saProbe = null;
function safeArea() {
  if (!saProbe) {
    saProbe = document.createElement('div');
    saProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    document.body.appendChild(saProbe);
  }
  const cs = getComputedStyle(saProbe), n = (v) => { const x = parseFloat(v); return isFinite(x) ? x : 0; };
  return { t: n(cs.paddingTop), r: n(cs.paddingRight), b: n(cs.paddingBottom), l: n(cs.paddingLeft) };
}
function crisp(scale) {
  // 実際の画素で整数倍に近いときは整数倍にして、ドットの太さをそろえる
  const d = scale * DPR;
  if (d >= 2) { const f = Math.floor(d); if ((d - f) / d < 0.14) return f / DPR; }
  return scale;
}
function place(c, r) {
  c.style.left = Math.round(r.x) + 'px'; c.style.top = Math.round(r.y) + 'px';
  c.style.width = Math.round(r.w) + 'px'; c.style.height = Math.round(r.h) + 'px';
  const w2 = Math.max(1, Math.round(Math.round(r.w) * DPR)), h2 = Math.max(1, Math.round(Math.round(r.h) * DPR));
  if (c.width !== w2 || c.height !== h2) { c.width = w2; c.height = h2; }
}
function slotInfo() { return LAY.sub.tall ? { x: 60, y: 108, r: 22 } : { x: 224, y: 40, r: 27 }; }
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 3);
  const vw = window.innerWidth, vh = window.innerHeight;
  const sa = safeArea();
  const aw = Math.max(100, vw - sa.l - sa.r), ah = Math.max(100, vh - sa.t - sa.b);
  const coarse = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || lastDev === 'touch';
  const portraitTouch = coarse && ah > aw;
  const stackS = Math.min(aw / BW, (ah - (portraitTouch ? 170 : 0)) / (BH + SUBH));
  const sideS = Math.min(ah / BH, (aw - 2 * 165) / BW);
  if (coarse && !portraitTouch && sideS > stackS * 1.1) {
    // 横持ちスマホ：ゲーム画面を真ん中に大きく、位置表示は左上
    LAY.mode = 'side';
    const gs = crisp(sideS), gw = BW * gs, gh = BH * gs;
    const gx = sa.l + (aw - gw) / 2, gy = sa.t + (ah - gh) / 2;
    const sideW = Math.max(60, gx - sa.l - 8);
    const ss = Math.min(gs, sideW / 120, (ah * 0.55) / 132);
    LAY.gs = gs; LAY.ss = ss;
    LAY.game = { x: gx, y: gy, w: gw, h: gh };
    LAY.sub = { x: sa.l + 4 + (sideW - 120 * ss) / 2, y: sa.t + 4, w: 120 * ss, h: 132 * ss, tall: true };
    LAY.dzone = { x0: 0, x1: gx, y0: LAY.sub.y + LAY.sub.h, y1: vh };
  } else {
    // PC・縦持ち：ゲーム画面の下に位置表示
    LAY.mode = 'stack';
    const gs = crisp(Math.max(0.4, stackS)), gw = BW * gs, gh = BH * gs, sh = SUBH * gs;
    const gx = sa.l + (aw - gw) / 2;
    const gy = portraitTouch ? sa.t + 4 : sa.t + (ah - gh - sh) / 2;
    LAY.gs = gs; LAY.ss = gs;
    LAY.game = { x: gx, y: gy, w: gw, h: gh };
    LAY.sub = { x: gx, y: gy + gh, w: gw, h: sh, tall: false };
    LAY.dzone = portraitTouch ? { x0: 0, x1: vw * 0.5, y0: LAY.sub.y + LAY.sub.h, y1: vh } : { x0: 0, x1: vw * 0.4, y0: vh * 0.35, y1: vh };
  }
  place(cv, LAY.game); place(sv, LAY.sub);
  // タッチボタンの大きさ
  const k = LAY.mode === 'side' ? clamp(Math.min((LAY.game.x - sa.l) / 185, vh / 360), 0.68, 1.15)
    : portraitTouch ? clamp((vh - sa.b - (LAY.sub.y + LAY.sub.h)) / 180, 0.68, 1.15) : 1;
  document.documentElement.style.setProperty('--tk', k.toFixed(3));
  // アイテム（ストック）ボタンを位置表示の丸い枠に重ねる
  const s = slotInfo(), st = $('#t-stock');
  if (st) {
    const r = s.r * LAY.ss;
    Object.assign(st.style, { left: (LAY.sub.x + s.x * LAY.ss - r) + 'px', top: (LAY.sub.y + s.y * LAY.ss - r) + 'px', width: (r * 2) + 'px', height: (r * 2) + 'px', right: 'auto', bottom: 'auto' });
  }
  const pz = $('#t-pause');
  if (pz) {
    const top = LAY.mode === 'side' ? sa.t + 8 : (portraitTouch ? LAY.sub.y + LAY.sub.h + 8 : sa.t + 8);
    Object.assign(pz.style, { top: top + 'px', right: (sa.r + 12) + 'px', left: 'auto', bottom: 'auto' });
  }
  setTimeout(touchLayout, 30);
}
window.addEventListener('resize', resize);

// ---------- ドット描画の道具 ----------
const hexRGB = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
function shade(hex, k) {
  if (hex[0] !== '#') return hex;
  const [r, gg, b] = hexRGB(hex), f = (v) => clamp(Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k), 0, 255);
  return '#' + [f(r), f(gg), f(b)].map((v) => v.toString(16).padStart(2, '0')).join('');
}
function rect(c, x, y, w, h, col) { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// 塗りつぶしの楕円（行ごとに四角を並べるので、ぼやけない）
function pxEllipse(c, cx, cy, rx, ry, col) {
  c.fillStyle = col;
  for (let y = Math.ceil(-ry); y <= Math.floor(ry); y++) {
    const w = Math.round(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
    c.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 1);
  }
}
// 太さのあるドットの線（手足など）
function pxLine(c, x0, y0, x1, y1, size, col) {
  c.fillStyle = col;
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    c.fillRect(Math.round(x0 + (x1 - x0) * t - size / 2), Math.round(y0 + (y1 - y0) * t - size / 2), size, size);
  }
}
// 透明でないドットのまわりにふちを付ける
function addOutline(c, w, h, col) {
  const id = c.getImageData(0, 0, w, h), d = id.data, a = new Uint8Array(w * h);
  for (let k = 0; k < w * h; k++) a[k] = d[k * 4 + 3] > 40 ? 1 : 0;
  const [r, gg, b] = hexRGB(col);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = y * w + x; if (a[k]) continue;
    if ((x > 0 && a[k - 1]) || (x < w - 1 && a[k + 1]) || (y > 0 && a[k - w]) || (y < h - 1 && a[k + w])) {
      d[k * 4] = r; d[k * 4 + 1] = gg; d[k * 4 + 2] = b; d[k * 4 + 3] = 255;
    }
  }
  c.putImageData(id, 0, 0);
}
function blitRows(c, rows, pal, ox, oy) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j];
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]; if (ch === '.' || !pal[ch]) continue;
      c.fillStyle = pal[ch]; c.fillRect(ox + i, oy + j, 1, 1);
    }
  }
}
const SPR_CACHE = new Map();
function sprite(key, rows, pal, outline) {
  let s = SPR_CACHE.get(key);
  if (s) return s;
  const o = outline ? 1 : 0, w = rows[0].length + o * 2, h = rows.length + o * 2;
  s = document.createElement('canvas'); s.width = w; s.height = h;
  const c = s.getContext('2d');
  blitRows(c, rows, pal, o, o);
  if (outline) addOutline(c, w, h, OUT);
  SPR_CACHE.set(key, s);
  return s;
}
// 足元の真ん中を基準に描く（左向きは反転）
function drawSpr(s, x, y, face, ax, c) {
  c = c || g;
  const w = s.width, h = s.height, cx = ax === undefined ? Math.floor(w / 2) : ax;
  if (face === -1) { c.save(); c.translate(Math.round(x), 0); c.scale(-1, 1); c.drawImage(s, -(w - cx), Math.round(y) - h); c.restore(); }
  else c.drawImage(s, Math.round(x) - cx, Math.round(y) - h);
}

// ---------- ドットの文字（3×5） ----------
const FONT = {
  '0': '111101101101111', '1': '010110010010111', '2': '111001111100111', '3': '111001111001111', '4': '101101111001001',
  '5': '111100111001111', '6': '111100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001111',
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', '!': '010010010000010', '?': '110001010000010', '/': '001001010100100', '-': '000000111000000',
  '+': '000010111010000', ':': '000010000010000', '.': '000000000000010', 'x': '000101010101000', ' ': '000000000000000',
};
const FONT5 = { // 5×5 の記号
  '★': '0010001110111110111001010', '♥': '0101011111111110111000100', '●': '0111011111111111111101110',
};
function textW(s, sc) { sc = sc || 1; let w = 0; for (const ch of s) w += (FONT5[ch] ? 6 : 4) * sc; return Math.max(0, w - sc); }
function pxText(c, s, x, y, col, sc, align, outline) {
  sc = sc || 1; s = String(s).toUpperCase().replace(/×/g, 'x');
  const w = textW(s, sc);
  let cx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
  y = Math.round(y);
  const draw = (ox, oy, color) => {
    c.fillStyle = color; let px = cx + ox;
    for (const ch of s) {
      const f5 = FONT5[ch], f = f5 || FONT[ch] || FONT[' '], gw = f5 ? 5 : 3;
      for (let k = 0; k < f.length && k < gw * 5; k++) if (f[k] === '1') c.fillRect(px + (k % gw) * sc, y + oy + Math.floor(k / gw) * sc, sc, sc);
      px += (gw + 1) * sc;
    }
  };
  if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) draw(ox * Math.max(1, sc / 2 | 0), oy * Math.max(1, sc / 2 | 0), outline);
  draw(0, 0, col);
  return w;
}

// ---------- キャラ（ねこフードの冒険者）のドット ----------
// 大きい状態：頭 12×13（x -6〜5, y -26〜-14）、胴 8×8（x -4〜3, y -14〜-7）
const HEAD_B = [
  '..HH....HH..',
  '..HEH..HEH..',
  '.HHEHHHHEHH.',
  '.HHHHHHHHHHH',
  'HHHHRRRRRRRH',
  'HHHRRRFRRFRR',
  'HHhRFFFFFFFF',
  'HHhFFFFeFFeF',
  'HHhFFFFeFFeF',
  'HHhFFFFFFFcc',
  '.HhFFFFFFmF.',
  '.HHhFFFFFF..',
  '..HHH.......',
];
const TORSO_B = [
  '.SSSSSS.',
  'SSSSSSSS',
  'BBBBBBBB',
  'bBBBBBBB',
  'bBBBBBBB',
  'LLLLLYLL',
  'bbBBBBbb',
  'bbbbbbbb',
];
// チビ：頭 10×10（x -5〜4, y -17〜-8）、胴 6×5（x -3〜2, y -9〜-5）
const HEAD_S = [
  '.HH...HH..',
  '.HEH.HEH..',
  'HHHHHHHHH.',
  'HHHRRRRRRH',
  'HHRRFRRFRR',
  'HhFFFeFFeF',
  'HhFFFeFFeF',
  'HhFFFFFFcc',
  '.HhFFFFmF.',
  '..HH......',
];
const TORSO_S = [
  '.SSSS.',
  'SSSSSS',
  'BBBBBB',
  'LLLYLL',
  'bBBBBb',
];
const HERO_GEO = {
  big: { head: HEAD_B, hx: -6, hy: -26, torso: TORSO_B, tx: -4, ty: -14, hip: -6.5, leg: 4.6, legW: 2, xB: -1.5, xF: 1.5, sh: -12, arm: 3.6, aB: -2.5, aF: 1.5, tail: -13, eyeRow: 7, mouthRow: 10, mouthCol: 9 },
  small: { head: HEAD_S, hx: -5, hy: -17, torso: TORSO_S, tx: -3, ty: -9, hip: -4, leg: 2.6, legW: 2, xB: -1.2, xF: 1, sh: -7.5, arm: 2.4, aB: -2, aF: 1, tail: -8, eyeRow: 5, mouthRow: 8, mouthCol: 7 },
};
// 頭の表情（目・口）を差し替えた行を作る
const HEAD_CACHE = new Map();
function headRows(geo, eye, mouth) {
  const key = (geo === HERO_GEO.big ? 'b' : 's') + eye + mouth;
  let r = HEAD_CACHE.get(key); if (r) return r;
  r = geo.head.map((s) => s.split(''));
  const er = geo.eyeRow;
  if (eye === 'blink') { r[er] = r[er].map((ch) => (ch === 'e' ? 'F' : ch)); }
  else if (eye === 'dead') {
    r[er] = r[er].map((ch) => (ch === 'e' ? 'F' : ch));
    const row = r[er + 1]; for (let i = 0; i < row.length - 1; i++) if (row[i] === 'e') { row[i - 1] = 'e'; }
  }
  const mr = geo.mouthRow, mc = geo.mouthCol;
  if (mouth === 'open' && r[mr + 1]) { r[mr][mc] = 'm'; if (r[mr + 1][mc] === 'F') r[mr + 1][mc] = 'm'; }
  else if (mouth === 'flat') { r[mr][mc] = 'm'; if (r[mr][mc - 1] === 'F') r[mr][mc - 1] = 'm'; }
  else if (mouth === 'o') { r[mr][mc] = 'm'; }
  r = r.map((a) => a.join(''));
  HEAD_CACHE.set(key, r);
  return r;
}
function heroPal(p) {
  const P = p.pal;
  const hood = p.power === 2 ? FIRE_HOOD : P.hood;
  let pal = {
    H: hood, h: shade(hood, -0.22), E: P.ear, F: P.face, R: P.hair, e: '#1b1b2a', c: '#ff8c96', m: '#7a2a2a',
    S: P.scarf, B: P.bodyT, b: P.bodyB, L: P.belt, Y: P.buckle, P: P.pantF, p: P.pantB, O: P.shoeF, o: P.shoeB, A: P.armF, a: P.armB,
  };
  if (p.starman > 0) {
    const hh = Math.floor((G.time * 10) % 6), hues = [0, 45, 120, 190, 260, 310];
    const h1 = hues[hh], h2 = hues[(hh + 2) % 6];
    pal = Object.assign({}, pal, { H: `hsl(${h1},90%,62%)`, h: `hsl(${h1},80%,45%)`, B: `hsl(${h2},90%,66%)`, b: `hsl(${h2},80%,46%)`, A: `hsl(${h2},85%,56%)`, a: `hsl(${h2},70%,40%)`, S: `hsl(${(h1 + 180) % 360},90%,55%)` });
  }
  return pal;
}
// 1フレームぶんのキャラを小さいキャンバスに組み立てる（手足は角度で描くので、走り・ジャンプ・スピンがなめらか）
const HCV = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = 32; c.height = 36; return c; });
const HOX = 16, HOY = 34;   // 足元の位置
function composeHero(slot, p, o) {
  const c = HCV[slot].getContext('2d');
  c.clearRect(0, 0, 32, 36);
  const geo = p.power === 0 ? HERO_GEO.small : HERO_GEO.big, pal = heroPal(p);
  const ox = HOX, oy = HOY + Math.round(o.bob);
  const leg = (x, a, colL, colS) => {
    const ex = x + Math.sin(a) * geo.leg, ey = geo.hip + Math.cos(a) * geo.leg;
    pxLine(c, ox + x, oy + geo.hip, ox + ex, oy + ey, geo.legW, colL);
    rect(c, ox + ex - 1, oy + ey - 1, 3, 2, colS);
  };
  const arm = (x, a, col) => {
    const ex = x + Math.sin(a) * geo.arm, ey = geo.sh + Math.cos(a) * geo.arm;
    pxLine(c, ox + x, oy + geo.sh, ox + ex, oy + ey, 2, col);
    rect(c, ox + ex - 1, oy + ey - 1, 2, 2, pal.F);
  };
  // 奥の脚・奥の腕
  leg(geo.xB, o.legB, pal.p, pal.o);
  arm(geo.aB, o.armB, pal.a);
  // マフラーのしっぽ
  const len = (p.power === 0 ? 2 : 3) + o.spd * 4 + (o.air ? 2 : 0), lift = clamp(o.vy * 0.004, -2, 2);
  c.fillStyle = pal.S;
  for (let i = 0; i <= 4; i++) {
    const k = i / 4, px = -1 - len * k, py = geo.tail + Math.sin(o.t * 13 - i * 1.1) * k * 1.2 + lift * k;
    c.fillRect(Math.round(ox + px - 1), Math.round(oy + py), 2, i === 4 ? 1 : 2);
  }
  // 胴・手前の脚・頭・手前の腕
  blitRows(c, geo.torso, pal, ox + geo.tx, oy + geo.ty);
  leg(geo.xF, o.legF, pal.P, pal.O);
  blitRows(c, headRows(geo, o.dead ? 'dead' : o.blink ? 'blink' : 'n', o.mouth), pal, ox + geo.hx, oy + geo.hy);
  arm(geo.aF, o.armF, pal.A);
  addOutline(c, 32, 36, OUT);
  return HCV[slot];
}

// ---------- 敵・アイテムのドット ----------
// ボム兵（黒い爆弾に足と目。せなかにネジ）。右向きで描く
const BOMB_PAL = { B: '#4a4a68', L: '#b4b4d8', K: '#a8a8b8', f: '#d8c8a0', W: '#ffffff', e: '#10101a', k: '#d8b850', F: '#f0902a' };
const BOMB_LIT = Object.assign({}, BOMB_PAL, { B: '#e8362a', L: '#ffb09a' });
const BOMB = [[
  '.......f.....',
  '......f......',
  '.....KKK.....',
  '...BBBBBBB...',
  '..BLLBBBBBB..',
  '.BLLBBBWBWBB.',
  'kBLBBBBWBWBB.',
  'kkBBBBBeBeBB.',
  'kBBBBBBBBBBB.',
  '.BBBBBBBBBBB.',
  '..BBBBBBBBB..',
  '...BBBBBBB...',
  '..FFF..FFF...',
], [
  '.......f.....',
  '......f......',
  '.....KKK.....',
  '...BBBBBBB...',
  '..BLLBBBBBB..',
  '.BLLBBBWBWBB.',
  'kBLBBBBWBWBB.',
  'kkBBBBBeBeBB.',
  'kBBBBBBBBBBB.',
  '.BBBBBBBBBBB.',
  '..BBBBBBBBB..',
  '...BBBBBBB...',
  '....FFF.FFF..',
]];
// 火がついたボム兵は赤く点滅（爆発が近いほど速く）。導火線の先に火花
function drawBomb(e, x, y, held) {
  const lit = e.st !== 'walk' && e.st !== 'dead';
  const left = GAME.BOMB_FUSE - (e.shellT || 0);
  const red = lit && Math.floor(G.time * (left < 1.5 ? 18 : left < 3 ? 9 : 5)) % 2 === 0;
  const step = e.st === 'walk' ? Math.floor(e.t * 6) % 2 : 0;
  drawSpr(sprite('bomb' + step + (red ? 'r' : ''), BOMB[step], red ? BOMB_LIT : BOMB_PAL, true), x, y, held ? 1 : e.face);
  if (lit) {
    const fx = x + ((held ? 1 : e.face) === -1 ? -1 : 1) * 1, fy = y - 14;
    rect(g, fx - 1, fy - 1, 2, 2, Math.floor(G.time * 24) % 2 ? '#fff3a0' : '#ff8a2a');
    if (Math.random() < 0.5) rect(g, fx + Math.round(rnd(-2, 2)), fy + Math.round(rnd(-3, 0)), 1, 1, '#ffd23f');
  }
}
const PUNI_PAL = { P: '#8a5cd6', L: '#b48cf0', D: '#4b2f7a', W: '#ffffff', e: '#20132e' };
const PUNI = [[
  '...PPPPPP...',
  '.PPLLPPPPPP.',
  '.PLLPPPPPPPP',
  'PPLPPWWPPWWP',
  'PPPPPWePPWeP',
  'PPPPPWePPWeP',
  'PPPPPPPPPPPP',
  '.PPPPPPPPPP.',
  '..DDD..DDD..',
  '.DDDD..DDDD.',
], [
  '...PPPPPP...',
  '.PPLLPPPPPP.',
  '.PLLPPPPPPPP',
  'PPLPPWWPPWWP',
  'PPPPPWePPWeP',
  'PPPPPWePPWeP',
  'PPPPPPPPPPPP',
  '.PPPPPPPPPP.',
  '...DDDDDD...',
  '..DDD..DDD..',
]];
const PUNI_FLAT = [
  '..PPPPPPPP..',
  '.PPPWePWePP.',
  'PPPPPPPPPPPP',
  '.DDD....DDD.',
];
const KOOPA = [[
  '.........YYY.',
  '........YYYYY',
  '........YwwYY',
  '........YweYY',
  '........YYYYY',
  '....GGG..YYY.',
  '..GGgGGG.YY..',
  '.GgGGGgGGYY..',
  '.GGGgGGGGY...',
  'GgGGGGGgGG...',
  'GGGgGGGGGG...',
  'WWWWWWWWWW...',
  '.YY....YY....',
  'YYY...YYY....',
], null];
KOOPA[1] = KOOPA[0].slice(0, 12).concat(['..YY..YY.....', '.YYY.YYY.....']);
const SHELL = [[
  '...GGGGGG...',
  '..GgGGWGgG..',
  '.GGgGGGGgGG.',
  '.GgGGGGGGgG.',
  'GGGgGGGGgGGG',
  'GgGGgggGGGgG',
  'WWWWWWWWWWWW',
  '.WWWWWWWWWW.',
], [
  '...GGGGGG...',
  '..GGgGGgGW..',
  '.GGGgGGgGGG.',
  '.GGgGGGGgGG.',
  'GGgGGGGGGgGG',
  'GGGGgggGGGGG',
  'WWWWWWWWWWWW',
  '.WWWWWWWWWW.',
]];
const KOOPA_PAL = {
  n: { Y: '#f2d36b', G: '#3fae49', g: '#2b7c33', W: '#f0f6d0', e: '#1b1b2a', w: '#ffffff' },
  r: { Y: '#f2d36b', G: '#e0433a', g: '#9c241e', W: '#f8efd8', e: '#1b1b2a', w: '#ffffff' },
  u: { Y: '#f2d36b', G: '#3a7be0', g: '#1f4a9e', W: '#eaf2ff', e: '#1b1b2a', w: '#ffffff' },   // あおカメ（あとで「青甲羅」を落とす予定）
};
// キラー（右向きの絵。左へ飛ぶ時は反転）
const BILL = [
  '.D.KKKKKKKK...',
  'DDDKKLLLLKKKK.',
  'DDDKKKKKKWWKKK',
  'DDDKKKKKWWeKKK',
  'DDDKKKKKKWWKKK',
  'DDDKKKKKKKKKKK',
  'DDDKKHHKKKKKKK',
  'DDDKKKHHKKKKKK',
  'DDDKKKKKKKKKKK',
  'DDDKKKKKKKKKK.',
  '.D.KKKKKKKK...',
];
const BILL_PAL = { K: '#1c1c28', L: '#4a4a5e', D: '#3a3a4c', W: '#ffffff', e: '#101018', H: '#f2f2f2' };
const MUSH = [
  '.....RRRR.....',
  '...RRRWWRRR...',
  '..RRRWWWWRRR..',
  '.RWWRRWWRRRRR.',
  '.WWWWRRRRRWWR.',
  'RWWWWRRRRWWWWR',
  'RRWWRRRRRWWWWR',
  'RRRRRRRRRRWWRR',
  '.RRRRRRRRRRRR.',
  '...SSeSSeSS...',
  '...SSeSSeSS...',
  '...SSSSSSSS...',
  '....SSSSSS....',
];
const MUSH_PAL = { R: '#ff6b3d', W: '#fff1c7', S: '#f8e3c1', e: '#1b1b2a' };
// マメキノコ（青いキノコ。大きさはミニブロック1個ぶん＝8ドット）
const MINI_MUSH = [
  '..BBBB..',
  '.BBWWBB.',
  'BWBWWBWB',
  'BBBBBBBB',
  '.SSSSSS.',
  '.SeSSeS.',
  '.SSSSSS.',
  '..SSSS..',
];
const MINI_MUSH_PAL = { B: '#3a7bff', W: '#e8f2ff', S: '#f8e3c1', e: '#1b1b2a' };
// マメ状態のキャラ（右向き・8ドット）。0 立ち / 1 走り / 2 ジャンプ / 3 しゃがみ・丸まり
const MINI_HERO = [
  ['..HHHH..', '.HHHHHH.', '.HFFeFe.', '.HFFFFF.', '..SBBB..', '.ABBBBA.', '..PPPP..', '..O..O..'],
  ['..HHHH..', '.HHHHHH.', '.HFFeFe.', '.HFFFFF.', '..SBBB..', '.ABBBBA.', '.PP..PP.', '.O....O.'],
  ['A.HHHH.A', 'AHHHHHHA', '.HFFeFe.', '.HFFFFF.', '..SBBB..', '..BBBB..', '..PP.PP.', '..O...O.'],
  ['........', '..HHHH..', '.HHHHHH.', '.HFFeFe.', '.HFFFFF.', '.ASBBBA.', '..PPPP..', '..OOOO..'],
];
const FLOWER = [
  '....OOOOOO....',
  '..OOYYYYYYOO..',
  '.OYYWWWWWWYYO.',
  'OYYWWeWWeWWYYO',
  '.OYYWWWWWWYYO.',
  '..OOYYYYYYOO..',
  '....OOOOOO....',
  '......Gg......',
  '.GGG..Gg..GGG.',
  '..GGG.Gg.GGG..',
  '...GGGGgGGG...',
  '.....GGgG.....',
  '......Gg......',
];
const FLOWER_PAL = { O: '#ff8a1f', Y: '#ffd23f', W: '#fff7c0', e: '#7a2a10', G: '#3fbf4c', g: '#2f9e3b' };
const STARMAN = [
  '......XX......',
  '.....XXXX.....',
  '.....XWXX.....',
  'XXXXXXXXXXXXXX',
  '.XXXXXXXXXXXX.',
  '..XXXeXXeXXX..',
  '...XXeXXeXX...',
  '...XXXXXXXX...',
  '..XXXXXXXXXX..',
  '..XXXX..XXXX..',
  '.XXX......XXX.',
  '.XX........XX.',
];
const BIGSTAR = [
  '.......YY.......',
  '......YYYY......',
  '......YWYY......',
  '.....YWYYYY.....',
  'YYYYYYYYYYYYYYYY',
  '.YYYYYYYYYYYYYY.',
  '..YYYYeYYeYYYY..',
  '...YYYeYYeYYY...',
  '....YYYYYYYY....',
  '....YYYYYYYY....',
  '...YYYYYYYYYY...',
  '...YYYYooYYYY...',
  '..YYYoo..ooYYY..',
  '..YYo......oYY..',
  '.Yo..........oY.',
];
const BIGSTAR_PAL = { Y: '#ffd23f', o: '#e09a00', W: '#ffffff', e: '#6a4200' };
// 好きな大きさのドット絵スター（2×2マスの大スター・落ちたスター・HUD用）
// 小さいスターは手描きのドット（自動だとトゲトゲになるため）
const STAR_S = {
  // HUD用（ふち込み13ドット＝残機の顔アイコンとほぼ同じ大きさ）
  11: [
    '.....Y.....',
    '....YYY....',
    '....YWY....',
    'YYYYYYYYYYY',
    '.YYYeYeYYY.',
    '..YYeYeYY..',
    '...YYYYY...',
    '..YYYYYYY..',
    '..YYYYYYY..',
    '.YYo...oYY.',
    '.Yo.....oY.',
  ],
  9: [
    '....Y....',
    '...YYY...',
    '...YWY...',
    'YYYYYYYYY',
    '.YYeYeYY.',
    '..YYYYY..',
    '..YYoYY..',
    '.YYo.oYY.',
    '.Yo...oY.',
  ],
  13: [
    '......Y......',
    '.....YYY.....',
    '.....YWY.....',
    '....YWYYY....',
    'YYYYYYYYYYYYY',
    '.YYYYYYYYYYY.',
    '..YYYeYeYYY..',
    '...YYeYeYY...',
    '...YYYYYYY...',
    '..YYYYYYYYY..',
    '..YYYoooYYY..',
    '.YYoo...ooYY.',
    '.Yo.......oY.',
  ],
};
function starSprite(size, dim) {
  const key = 'pstar' + size + (dim ? 'd' : '');
  let s = SPR_CACHE.get(key);
  if (s) return s;
  if (STAR_S[size]) {
    const pal = dim ? { Y: '#5a6488', W: '#7a86aa', e: '#2a3048', o: '#3e4668' } : { Y: '#ffd23f', W: '#ffffff', e: '#6a4200', o: '#e09a00' };
    const rows = STAR_S[size], w = rows[0].length + 2, h = rows.length + 2;
    s = document.createElement('canvas'); s.width = w; s.height = h;
    const c = s.getContext('2d'); blitRows(c, rows, pal, 1, 1); addOutline(c, w, h, dim ? '#1c2038' : OUT);
    SPR_CACHE.set(key, s); return s;
  }
  const W2 = size, core = size - 2;
  s = document.createElement('canvas'); s.width = W2; s.height = W2;
  const c = s.getContext('2d');
  const cx = W2 / 2, cy = W2 / 2 + core * 0.04, R = core / 2, r = R * 0.5;
  const pts = [];
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r : R; pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
  const inside = (x, y) => {
    let on = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) on = !on;
    }
    return on;
  };
  const m = [];
  for (let y = 0; y < W2; y++) { m.push([]); for (let x = 0; x < W2; x++) m[y].push(x > 0 && y > 0 && x < W2 - 1 && y < W2 - 1 && inside(x + 0.5, y + 0.5)); }
  const col = dim ? { base: '#5a6488', hi: '#7a86aa', lo: '#3e4668', eye: '#2a3048' } : { base: '#ffd23f', hi: '#fff3a0', lo: '#e09a00', eye: '#6a4200' };
  for (let y = 0; y < W2; y++) for (let x = 0; x < W2; x++) {
    if (!m[y][x]) continue;
    let k = col.base;
    const nb = (dx, dy) => (m[y + dy] && m[y + dy][x + dx]);
    if (!nb(1, 1) || !nb(0, 1)) k = col.lo;                   // 右下のかげ
    else if (!nb(-1, -1) || !nb(-1, 0)) k = col.hi;           // 左上の光
    c.fillStyle = k; c.fillRect(x, y, 1, 1);
  }
  // 目（小さいときは点だけ）
  if (size >= 12) {
    const ew = size >= 24 ? 2 : 1, eh = Math.max(2, Math.round(size * 0.16)), ex = Math.max(2, Math.round(size * 0.11)), ey = Math.round(cy - eh * 0.35);
    c.fillStyle = col.eye;
    c.fillRect(Math.round(cx - ex - ew / 2), ey, ew, eh); c.fillRect(Math.round(cx + ex - ew / 2), ey, ew, eh);
    if (size >= 24 && !dim) { c.fillStyle = '#ffffff'; c.fillRect(Math.round(cx - ex - ew / 2), ey, 1, 1); c.fillRect(Math.round(cx + ex - ew / 2), ey, 1, 1); }
  }
  if (size >= 20 && !dim) { c.fillStyle = '#ffffff'; c.fillRect(Math.round(cx - R * 0.18), Math.round(cy - R * 0.62), 1, Math.max(2, Math.round(size * 0.08))); }
  addOutline(c, W2, W2, dim ? '#1c2038' : OUT);
  SPR_CACHE.set(key, s);
  return s;
}
function itemSprite(kind) {
  if (kind === 'mush') return sprite('mush', MUSH, MUSH_PAL, true);
  if (kind === 'mini') return sprite('minimush', MINI_MUSH, MINI_MUSH_PAL, true);
  if (kind === 'flower') return sprite('flower', FLOWER, FLOWER_PAL, true);
  const hues = ['#ff5a5a', '#ffb02e', '#ffe14a', '#5adf6a', '#4ab8ff', '#c070ff'], k = Math.floor(G.time * 12) % 6;
  return sprite('starman' + k, STARMAN, { X: hues[k], W: '#ffffff', e: '#1b1b2a' }, true);
}
function coinSprite(ph) {
  const ws = [8, 6, 2, 6], w = ws[ph & 3];
  return SPR_CACHE.get('coin' + w) || (() => {
    const s = document.createElement('canvas'); s.width = 8; s.height = 12;
    const c = s.getContext('2d'), x0 = (8 - w) / 2;
    if (w > 2) { rect(c, x0 + 1, 0, w - 2, 12, '#b97800'); rect(c, x0, 1, w, 10, '#b97800'); rect(c, x0 + 1, 1, w - 2, 10, '#ffd23f'); rect(c, x0 + (w > 6 ? 3 : 2), 2, 1, 8, '#fff3b0'); }
    else { rect(c, x0, 0, 2, 12, '#b97800'); rect(c, x0 + 1, 1, 1, 10, '#ffd23f'); }
    SPR_CACHE.set('coin' + w, s); return s;
  })();
}

// ---------- タイル（16×16ドット、ステージの雰囲気ごと）----------
const THEME = {
  ground: { dirt: '#b8743c', dirtD: '#94552a', dirtL: '#d08a4c', grass: '#4cc04a', grassD: '#35a03c', grassL: '#8ae070', brick: '#c8642c', brickD: '#7a3412', brickL: '#e8935a', semi: '#e0433a', semiL: '#ff8a80', stem: '#f0e0c0' },
  under: { dirt: '#5a6a8c', dirtD: '#3a4664', dirtL: '#8d9ab8', grass: '#9aa6c0', grassD: '#6a7894', grassL: '#d0d8ea', brick: '#3f8de8', brickD: '#163a80', brickL: '#8cc4ff', semi: '#3fae49', semiL: '#8ae070', stem: '#c8d0e8' },
  castle: { dirt: '#8f97aa', dirtD: '#454c62', dirtL: '#c6ccd8', grass: '#b4bccc', grassD: '#5a6278', grassL: '#e2e6ee', brick: '#3a5cd0', brickD: '#16267a', brickL: '#8aa4ff', semi: '#8c3a24', semiL: '#c86a46', stem: '#c8d0e8', ceil: '#8a9570', ceilD: '#4a5238', ceilL: '#b8c29a' },
  ice: { dirt: '#c97a44', dirtD: '#9a5228', dirtL: '#e4a066', grass: '#ffffff', grassD: '#b4d4ee', grassL: '#e8f4ff', brick: '#8592a8', brickD: '#3c4558', brickL: '#c2ccdc', semi: '#5aa8e8', semiL: '#b8e0ff', stem: '#e8f2ff' },
  sunset: { dirt: '#a0583a', dirtD: '#7a3c26', dirtL: '#c47450', grass: '#8cc84a', grassD: '#5f9a34', grassL: '#c8ec7a', brick: '#d0703a', brickD: '#7a3412', brickL: '#f0a060', semi: '#e0433a', semiL: '#ffb0a0', stem: '#f8e8c8' },
};
const TILE_CACHE = new Map();
function tileCanvas(key, paint) {
  let t = TILE_CACHE.get(key); if (t) return t;
  t = document.createElement('canvas'); t.width = 16; t.height = 16;
  paint(t.getContext('2d')); TILE_CACHE.set(key, t); return t;
}
function paintBrick(c, T) {
  rect(c, 0, 0, 16, 16, T.brick);
  rect(c, 0, 0, 16, 1, T.brickL);
  c.fillStyle = T.brickD;
  c.fillRect(0, 7, 16, 1); c.fillRect(0, 15, 16, 1);
  c.fillRect(7, 0, 1, 7); c.fillRect(15, 0, 1, 7); c.fillRect(3, 8, 1, 7); c.fillRect(11, 8, 1, 7);
  c.fillStyle = T.brickL; c.fillRect(0, 8, 3, 1); c.fillRect(4, 8, 7, 1); c.fillRect(12, 8, 4, 1); c.fillRect(8, 1, 7, 1);
}
function paintQ(c, f, blue) {
  const lv = [0, 0.1, 0.22, 0.1][f & 3];
  // 城のステージは、レンガと同じ青の？ブロック。アイスはグレーの？ブロック
  const Q0 = blue === 'gray' ? { d: '#3c4558', m: '#98a6bc', l: '#d4dcea', s: '#6c7a92', sh: '#4a5468' } : blue ? { d: '#16267a', m: '#3a6ae8', l: '#8ab0ff', s: '#2448b0', sh: '#1a3488' } : { d: '#8a4e08', m: '#f2a51f', l: '#ffd86a', s: '#c27a10', sh: '#a86010' };
  rect(c, 0, 0, 16, 16, Q0.d);
  rect(c, 1, 1, 14, 14, shade(Q0.m, lv));
  rect(c, 1, 1, 14, 1, shade(Q0.l, lv)); rect(c, 1, 1, 1, 14, shade(Q0.l, lv));
  rect(c, 1, 14, 14, 1, Q0.s); rect(c, 14, 1, 1, 14, Q0.s);
  c.fillStyle = Q0.d; [[2, 2], [13, 2], [2, 13], [13, 13]].forEach(([x, y]) => c.fillRect(x, y, 1, 1));
  const Q = ['.WWWW.', 'WW..WW', '....WW', '...WW.', '..WW..', '..WW..', '......', '..WW..'];
  for (let j = 0; j < Q.length; j++) for (let i = 0; i < 6; i++) if (Q[j][i] === 'W') { rect(c, 5 + i + 1, 4 + j + 1, 1, 1, Q0.sh); rect(c, 5 + i, 4 + j, 1, 1, '#ffffff'); }
}
// ミニブロック（上半分だけの青いブロック。下のすき間はマメキノコで通る道）
function paintMini(c, T) {
  const B = T.brick || '#3a5cd0', D = T.brickD || '#16267a', L = T.brickL || '#8aa4ff';
  rect(c, 0, 0, 16, 8, D);
  rect(c, 1, 0, 6, 7, B); rect(c, 9, 0, 6, 7, B);
  rect(c, 1, 0, 6, 1, L); rect(c, 9, 0, 6, 1, L); rect(c, 1, 0, 1, 6, L); rect(c, 9, 0, 1, 6, L);
  rect(c, 0, 7, 16, 1, shade(D, -0.3));
}
// 城の通りぬけ足場（下からは通れて、上には乗れる）：青い丸っこい板が並んだ、うすい足場
function paintSemiCastle(c, T) {
  for (const x of [0, 8]) {
    rect(c, x + 1, 0, 6, 8, '#1c3a9c');               // ふち
    rect(c, x, 1, 8, 6, '#1c3a9c');
    rect(c, x + 1, 1, 6, 6, '#3f78f0');               // まんなか
    rect(c, x + 1, 1, 6, 2, '#9cc4ff');               // 上がつるっと光る
    rect(c, x + 2, 1, 2, 1, '#e4f0ff');
    rect(c, x + 1, 5, 6, 1, '#2a58cc');               // 下のかげ
  }
}
// 城の動く天井・柱の石
function paintMech(c, T, edge) {
  rect(c, 0, 0, 16, 16, T.ceilD); rect(c, 1, 1, 14, 14, T.ceil);
  rect(c, 1, 1, 14, 1, T.ceilL); rect(c, 1, 1, 1, 14, T.ceilL);
  rect(c, 2, 14, 13, 1, shade(T.ceil, -0.2)); rect(c, 14, 2, 1, 13, shade(T.ceil, -0.2));
  c.fillStyle = T.ceilD; [[4, 4], [11, 4], [4, 11], [11, 11]].forEach(([x, y]) => c.fillRect(x, y, 2, 2));
  if (edge === 'b') { rect(c, 0, 12, 16, 4, T.ceilD); rect(c, 0, 12, 16, 1, shade(T.ceilD, -0.3)); for (let x = 1; x < 16; x += 4) rect(c, x, 14, 2, 2, '#2c3220'); }
  if (edge === 't') { rect(c, 0, 0, 16, 3, T.ceilL); rect(c, 0, 3, 16, 1, T.ceilD); }
}
function paintUsed(c) {
  rect(c, 0, 0, 16, 16, '#5a3820'); rect(c, 1, 1, 14, 14, '#9c6b3e');
  rect(c, 1, 1, 14, 1, '#b8885a'); rect(c, 1, 1, 1, 14, '#b8885a');
  c.fillStyle = '#5a3820'; [[3, 3], [12, 3], [3, 12], [12, 12]].forEach(([x, y]) => c.fillRect(x, y, 1, 1));
}
function paintHard(c) {
  rect(c, 0, 0, 16, 16, '#7a5226'); rect(c, 1, 1, 14, 14, '#d2a05a');
  rect(c, 1, 1, 14, 2, '#ecc888'); rect(c, 1, 1, 2, 14, '#ecc888');
  rect(c, 1, 13, 14, 2, '#a87838'); rect(c, 13, 1, 2, 14, '#a87838');
  rect(c, 5, 5, 6, 6, '#c08c48'); rect(c, 5, 5, 6, 1, '#a87838'); rect(c, 5, 5, 1, 6, '#a87838');
}
function paintGround(c, T, top, theme) {
  if (theme === 'ice') {
    // アイスの地面：オレンジっぽい土に波もよう。いちばん上の段は雪が積もっている
    rect(c, 0, 0, 16, 16, T.dirt);
    c.fillStyle = T.dirtD; for (let x = 0; x < 16; x++) { const y = 6 + Math.round(Math.sin(x / 16 * Math.PI * 2) * 1.5); c.fillRect(x, y, 1, 1); c.fillRect(x, y + 7, 1, 1); }
    c.fillStyle = T.dirtL; for (let x = 0; x < 16; x++) { const y = 5 + Math.round(Math.sin(x / 16 * Math.PI * 2) * 1.5); c.fillRect(x, y, 1, 1); c.fillRect(x, y + 7, 1, 1); }
    if (top) {
      rect(c, 0, 0, 16, 4, T.grass); rect(c, 0, 4, 16, 1, T.grassD);
      c.fillStyle = T.grass; [[1, 4, 3, 2], [7, 4, 2, 3], [12, 4, 3, 2]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
      c.fillStyle = T.grassD; [[1, 6, 3, 1], [7, 7, 2, 1], [12, 6, 3, 1]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
      c.fillStyle = T.grassL; c.fillRect(0, 0, 16, 1);
    }
    return;
  }
  if (theme === 'castle') {
    // 城の石のブロック
    rect(c, 0, 0, 16, 16, T.dirtD);
    const st = [[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 4, 8], [4, 8, 8, 8], [12, 8, 4, 8]];
    for (const [x, y, w, h] of st) { rect(c, x, y, w - 1, h - 1, T.dirt); rect(c, x, y, w - 1, 1, T.dirtL); rect(c, x, y, 1, h - 1, shade(T.dirt, 0.1)); }
    if (top) { rect(c, 0, 0, 16, 3, T.grassL); rect(c, 0, 3, 16, 1, T.grass); rect(c, 0, 4, 16, 1, T.grassD); }
    return;
  }
  if (theme === 'under') {
    // 地下の石の床
    rect(c, 0, 0, 16, 16, T.dirtD);
    const st = [[0, 0, 7, 6], [8, 0, 8, 5], [0, 7, 5, 9], [6, 6, 6, 5], [12, 6, 4, 6], [6, 12, 10, 4]];
    for (const [x, y, w, h] of st) { rect(c, x, y, w - 1, h - 1, T.dirt); rect(c, x, y, w - 1, 1, T.dirtL); rect(c, x, y, 1, h - 1, T.dirtL); }
    if (top) { rect(c, 0, 0, 16, 2, T.grassL); rect(c, 0, 2, 16, 1, T.grass); }
    return;
  }
  rect(c, 0, 0, 16, 16, T.dirt);
  c.fillStyle = T.dirtD; [[3, 8, 2, 2], [10, 11, 3, 2], [7, 5, 2, 1], [12, 3, 2, 2], [1, 13, 2, 1]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
  c.fillStyle = T.dirtL; [[4, 8, 1, 1], [11, 11, 1, 1], [13, 3, 1, 1]].forEach(([x, y, w, h]) => c.fillRect(x, y, w, h));
  if (top) {
    rect(c, 0, 0, 16, 5, T.grass); rect(c, 0, 0, 16, 1, T.grassL);
    c.fillStyle = T.grass; [[1, 5], [5, 5], [6, 6], [10, 5], [13, 5], [14, 6]].forEach(([x, y]) => c.fillRect(x, y, 2, 1));
    c.fillStyle = T.grassD; [[0, 4], [4, 4], [9, 4], [12, 4]].forEach(([x, y]) => c.fillRect(x, y, 2, 1));
  }
}
// 氷の地面（すべる）：となり同士がつながって見えるように、ななめの光のすじを世界の位置でそろえる。外側のふちだけ明るく・暗く
function paintIceGround(c, open, sx, sy) {
  rect(c, 0, 0, 16, 16, '#86dcf2');
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
    const d = mod(x + sx + y + sy, 24), e = mod(x + sx - y - sy, 32);
    if (d === 3 || d === 4) rect(c, x, y, 1, 1, '#bdf2fc');
    else if (e === 9) rect(c, x, y, 1, 1, '#6cc8e6');
  }
  if (open.t) { rect(c, 0, 0, 16, 2, '#effdff'); rect(c, 0, 2, 16, 1, '#bdf2fc'); }
  if (open.l) rect(c, 0, 0, 1, 16, '#d6f8ff');
  if (open.r) rect(c, 15, 0, 1, 16, '#4aa8cc');
  if (open.b) rect(c, 0, 15, 16, 1, '#4aa8cc');
}
// 氷ブロック（すべる）：1個ずつ区切りがわかる
function paintIceBlock(c) {
  rect(c, 0, 0, 16, 16, '#1d6fae');
  rect(c, 1, 1, 14, 14, '#3cb6ee');
  rect(c, 1, 1, 14, 2, '#a8e8ff'); rect(c, 1, 1, 2, 14, '#a8e8ff');
  rect(c, 3, 13, 12, 2, '#2690cc'); rect(c, 13, 3, 2, 12, '#2690cc');
  for (let k = 0; k < 4; k++) rect(c, 5 + k, 8 - k, 1, 1, '#e4f8ff');   // 光のすじ
  rect(c, 10, 10, 2, 1, '#e4f8ff');
}
// キラー大砲：上（X）は黒い砲身、下（x）は台
function paintCannon(c, top) {
  if (top) {
    rect(c, 0, 1, 16, 14, '#101018'); rect(c, 1, 2, 14, 12, '#24242e');
    rect(c, 2, 3, 2, 10, '#4c4c5c'); rect(c, 0, 1, 16, 1, '#3a3a48');
    rect(c, 0, 3, 1, 10, '#000000'); rect(c, 15, 3, 1, 10, '#000000');   // 左右の撃ち口
    pxEllipse(c, 8, 8, 3.5, 3.5, '#f4f4f4'); rect(c, 7, 7, 2, 2, '#101018'); rect(c, 6, 10, 4, 1, '#101018');   // ドクロのしるし
  } else {
    rect(c, 2, 0, 12, 16, '#2a2a36'); rect(c, 3, 0, 2, 16, '#4a4a5a'); rect(c, 12, 0, 2, 16, '#18181f');
    rect(c, 1, 11, 14, 5, '#3a3a48'); rect(c, 1, 11, 14, 1, '#5c5c70');
    rect(c, 4, 13, 2, 2, '#8a8a9c'); rect(c, 10, 13, 2, 2, '#8a8a9c');
  }
}
// スピンブロック：うく半分の丸＋上にばね付きの台。回っている時は、もようが横に流れる。sq：ジャンプした瞬間に少しへこむ
function paintSpinPad(c, f, sq) {
  const tp = sq ? 3 : 0;
  rect(c, 1, tp, 14, 3, '#1f3f9e'); rect(c, 2, tp, 12, 2, '#5c8cf0'); rect(c, 3, tp, 10, 1, '#b8d0ff');
  for (let y = tp + 3; y < 8; y += 2) { rect(c, 5, y, 6, 1, '#f0f4fc'); rect(c, 6, y + 1, 4, 1, '#8a96ac'); }
  const rows = [[0, 16], [0, 16], [1, 14], [1, 14], [2, 12], [3, 10], [5, 6], [6, 4]];
  for (let k = 0; k < rows.length; k++) {
    const [x0, w] = rows[k], y = 8 + k;
    rect(c, x0, y, w, 1, k < 2 ? '#2a5ad8' : k < 5 ? '#f08a2a' : '#c0601a');
    for (let x = x0; x < x0 + w; x++) if (mod(x + f * 2, 8) === 0) rect(c, x, y, 1, 1, k < 2 ? '#8fb4ff' : '#ffd08a');   // 回っている時に流れるもよう
  }
  rect(c, 0, 8, 16, 1, '#8fb4ff');
}
function paintPipe(c, part, blue) {
  const P = blue ? { d: '#183f96', m: '#3d75e8', l: '#8fb4ff', s: '#2459c4' } : { d: '#1d6a30', m: '#3cbf5a', l: '#9af0a8', s: '#2a9a45' };
  const top = part[0] === 't', left = part[1] === 'l';
  if (top) {
    rect(c, 0, 0, 16, 16, P.d);
    rect(c, left ? 1 : 0, 1, left ? 15 : 15, 13, P.m);
    if (left) { rect(c, 3, 2, 2, 11, P.l); rect(c, 6, 2, 1, 11, P.l); } else { rect(c, 10, 2, 2, 11, P.s); rect(c, 13, 2, 1, 11, P.d); }
  } else {
    rect(c, left ? 2 : 0, 0, left ? 14 : 14, 16, P.d);
    rect(c, left ? 3 : 0, 0, left ? 13 : 13, 16, P.m);
    if (left) { rect(c, 5, 0, 2, 16, P.l); rect(c, 8, 0, 1, 16, P.l); } else { rect(c, 8, 0, 2, 16, P.s); rect(c, 11, 0, 1, 16, P.d); }
  }
}
function paintSemi(c, T, part) {
  // キノコの足場（左はし・まんなか・右はし）
  rect(c, 0, 2, 16, 7, T.semi);
  rect(c, 0, 2, 16, 1, T.semiL);
  rect(c, 0, 8, 16, 1, shade(T.semi, -0.35));
  c.fillStyle = '#fff4e0'; if (part === 'm') { c.fillRect(4, 4, 3, 2); c.fillRect(11, 5, 2, 2); } else c.fillRect(part === 'l' ? 8 : 4, 4, 3, 2);
  if (part === 'l') { c.clearRect(0, 2, 2, 1); c.clearRect(0, 8, 1, 1); rect(c, 0, 3, 1, 5, shade(T.semi, -0.2)); }
  if (part === 'r') { c.clearRect(14, 2, 2, 1); c.clearRect(15, 8, 1, 1); rect(c, 15, 3, 1, 5, shade(T.semi, -0.2)); }
}
function paintSpring(c, squash) {
  const top = squash ? 6 : 2;
  rect(c, 1, 12, 14, 4, '#7a2a1a'); rect(c, 2, 12, 12, 3, '#d04a32'); rect(c, 2, 12, 12, 1, '#ff8a6a');
  for (let y = top + 3; y < 12; y += 2) { rect(c, 4, y, 8, 1, '#c8ccd8'); rect(c, 5, y + 1, 6, 1, '#7a808c'); }
  rect(c, 1, top, 14, 3, '#7a2a1a'); rect(c, 2, top, 12, 2, '#ffd23f'); rect(c, 2, top, 12, 1, '#fff3a8');
}
function drawTileAt(ch, x, y, c, r) {
  const th = STG.theme, T = THEME[th] || THEME.ground;
  let t;
  if (ch === 'G') { const top = tileAt(c, r - 1) !== 'G'; t = tileCanvas('g' + th + top, (k) => paintGround(k, T, top, th)); }
  else if (ch === 'B' || ch === 'C' || ch === 'I') t = tileCanvas('b' + th, (k) => paintBrick(k, T));
  else if (ch === '?' || ch === 'R') { const f = Math.floor(G.time * 6 + 0) % 4, bl = th === 'castle' ? true : th === 'ice' ? 'gray' : false; t = tileCanvas('q' + f + bl, (k) => paintQ(k, f, bl)); }
  else if (ch === 'i') {
    const ic = (cc, rr) => { const q = tileAt(cc, rr); return q === 'i'; };
    const open = { t: !ic(c, r - 1), b: r < ROWS - 1 && !ic(c, r + 1), l: !ic(c - 1, r), r: !ic(c + 1, r) };
    const sx = mod(c, 3) * 16, sy = mod(r, 3) * 16;   // 光のすじが3マスでひとまわり（となりとつながる）
    t = tileCanvas('ice' + (open.t ? 1 : 0) + (open.b ? 1 : 0) + (open.l ? 1 : 0) + (open.r ? 1 : 0) + '_' + sx + '_' + sy, (k) => paintIceGround(k, open, sx, sy));
  }
  else if (ch === 'y') t = tileCanvas('iceblock', paintIceBlock);
  else if (ch === 'X' || ch === 'x') t = tileCanvas('cannon' + ch, (k) => paintCannon(k, ch === 'X'));
  else if (ch === 'T') {
    const spin = G.players.some((p) => p && !p.dead && p.onGround && padUnder(p) && Math.floor(p.x / TILE) === c);
    const f = spin ? Math.floor(G.time * 14) % 4 : 0, sq = W.springs.some((s) => s.c === c && s.r === r && s.t < 0.18);
    t = tileCanvas('pad' + f + sq, (k) => paintSpinPad(k, f, sq));
  }
  else if (ch === 'h') t = tileCanvas('mini' + th, (k) => paintMini(k, T));
  else if (ch === 'E') t = tileCanvas('used', paintUsed);
  else if (ch === '#') t = tileCanvas('hard', paintHard);
  else if (ch === 'P') {
    const left = tileAt(c + 1, r) === 'P' && tileAt(c - 1, r) !== 'P' ? 'l' : 'r', top = tileAt(c, r - 1) !== 'P' ? 't' : 'b';
    t = tileCanvas('p' + top + left, (k) => paintPipe(k, top + left, false));
  } else if (ch === '=' && th === 'castle') {
    t = tileCanvas('semicastle', (k) => paintSemiCastle(k, T));
  } else if (ch === '=') {
    const part = tileAt(c - 1, r) !== '=' ? 'l' : tileAt(c + 1, r) !== '=' ? 'r' : 'm';
    t = tileCanvas('s' + th + part, (k) => paintSemi(k, T, part));
  } else if (ch === 'J') {
    const sq = W.springs.some((s) => s.c === c && s.r === r && s.t < 0.18);
    t = tileCanvas('j' + sq, (k) => paintSpring(k, sq));
  }
  if (t) g.drawImage(t, x, y);
}
// キノコ足場の柄（背景の飾り）
function drawStems(x0c, nCols) {
  if (STG.theme === 'castle') return;
  const T = THEME[STG.theme] || THEME.ground;
  for (let k = 0; k < nCols; k++) {
    const cu = x0c + k, c = mod(cu, COLS);
    for (let r = 0; r < ROWS; r++) {
      if (W.orig[r][c] !== '=' || W.orig[r][mod(c - 1, COLS)] === '=') continue;
      let w = 0; while (w < COLS && W.orig[r][mod(c + w, COLS)] === '=') w++;
      if (w < 3) continue;
      const mid = cu + w / 2;
      const sx = Math.round(mid * 16 - G.camX / PXS) - 6;
      let rb = r + 1; while (rb < ROWS && !standable(Math.floor(mid), rb)) rb++;
      const y0 = r * 16 + 9 - CAM_PY, y1 = rb * 16 - CAM_PY, hh = y1 - y0;
      if (hh <= 0) continue;
      rect(g, sx, y0, 12, hh, T.stem);
      rect(g, sx, y0, 2, hh, shade(T.stem, -0.12)); rect(g, sx + 10, y0, 2, hh, shade(T.stem, -0.25));
      for (let y = y0 + 6; y < y1 - 2; y += 12) rect(g, sx + 5, y, 2, 3, shade(T.stem, -0.1));
    }
  }
}

// ---------- 背景 ----------
function buildBg() {
  const th = STG.theme, mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const hh = th === 'ice' ? BH + ICE_BG_EX : BH;   // アイスは縦にも動くので、背景を少し縦長に作る
  const far = mk(480, hh), near = mk(480, hh);
  const f = far.getContext('2d'), n = near.getContext('2d');
  if (th === 'under') {
    const rocks = [['#141c38', 0.9], ['#1b2546', 1]];
    let seed = 7; const rr = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (const [col] of rocks) for (let i = 0; i < 26; i++) {
      const x = rr() * 480, y = rr() * BH, w = 10 + rr() * 22, h = 7 + rr() * 14;
      pxEllipse(f, x, y, w, h, col); pxEllipse(f, x - 3, y - 3, w * 0.6, h * 0.5, shade(col, 0.12));
      if (x < 40) pxEllipse(f, x + 480, y, w, h, col); if (x > 440) pxEllipse(f, x - 480, y, w, h, col);
    }
  } else if (th === 'castle') {
    // 城の中：青いレンガのかべ・アーチの窓（遠く）と、石の柱（近く）
    rect(f, 0, 0, 480, BH, '#18265a');
    for (let y = 0; y < BH; y += 8) {
      rect(f, 0, y + 7, 480, 1, '#111c46');
      const off = (y / 8) % 2 ? 12 : 0;
      for (let x = off; x < 480; x += 24) { rect(f, x, y, 1, 7, '#111c46'); rect(f, x + 1, y, 22, 1, '#22327030'); }
    }
    for (let i = 0; i < 4; i++) {
      const x = i * 120 + 90, top = 70, w = 26, h = 60;
      rect(f, x - w / 2 - 2, top, w + 4, h + 2, '#2c3e7c');
      pxEllipse(f, x, top, w / 2 + 2, 14, '#2c3e7c');
      rect(f, x - w / 2, top, w, h, '#0a1232'); pxEllipse(f, x, top, w / 2, 12, '#0a1232');
      rect(f, x - 1, top - 10, 2, h + 10, '#2c3e7c'); rect(f, x - w / 2, top + 26, w, 2, '#2c3e7c');
    }
    for (let i = 0; i < 4; i++) {
      const x = i * 120 + 30, w = 22;
      for (const ox of [0, 480, -480]) {
        const px = x + ox - w / 2;
        rect(n, px, 0, w, BH, '#55658f'); rect(n, px, 0, 4, BH, '#7888b4'); rect(n, px + w - 5, 0, 5, BH, '#3a4870');
        for (let y = 12; y < BH; y += 22) rect(n, px, y, w, 1, '#3a4870');
        rect(n, px - 3, BH * 0.45 - 2, w + 6, 4, '#3a2a1a');   // たいまつの台
        rect(n, x + ox - 3, BH * 0.45 - 10, 6, 8, '#5a3a20');
      }
    }
  } else if (th === 'sunset') {
    // 遠くの山
    for (let i = 0; i < 4; i++) {
      const x = i * 120 + 40, h = 60 + (i % 2) * 26;
      for (let y = 0; y < h; y++) { const w = Math.round((y / h) * 70); rect(f, x - w, BH - 58 - h + y, w * 2, 1, '#9a4a7a'); if (x - w < 0) rect(f, x - w + 480, BH - 58 - h + y, w * 2, 1, '#9a4a7a'); if (x + w > 480) rect(f, x - w - 480, BH - 58 - h + y, w * 2, 1, '#9a4a7a'); }
    }
    rect(f, 0, BH - 58, 480, 58, '#9a4a7a');
    // 近くの大きなキノコの影
    for (let i = 0; i < 3; i++) {
      const x = i * 160 + 60, top = 110 + (i % 2) * 24;
      rect(n, x - 5, top, 10, BH - top, '#6a3060');
      pxEllipse(n, x, top, 28, 12, '#7a3470'); rect(n, x - 28, top, 56, 2, '#6a3060');
      pxEllipse(n, x - 9, top - 4, 4, 2, '#8a4a80');
    }
  } else if (th === 'ice') {
    // アイス：濃い青から明るい水色の空・横に流れるすじ雲・遠くの氷の柱・手前の雪をかぶった氷の柱
    const bands = ['#1b4a8e', '#225a9e', '#2b6aae', '#3678be', '#4386ca', '#5294d4', '#62a2dc', '#74b0e4', '#88beea', '#9ccaf0'];
    for (let i = 0; i < bands.length; i++) rect(f, 0, Math.round(i * hh / bands.length), 480, Math.ceil(hh / bands.length) + 1, bands[i]);
    let seed = 11; const rr = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    for (let i = 0; i < 22; i++) {
      const x = rr() * 480, y = 8 + rr() * (hh * 0.55), w = 20 + rr() * 40, c1 = rr() < 0.5 ? '#6ea6de' : '#8cbcea';
      for (const ox of [0, -480, 480]) { pxEllipse(f, x + ox, y, w, 2.5, c1); rect(f, x + ox - w * 0.6, y + 3, w * 0.9, 1, shade(c1, 0.15)); }
    }
    // 遠くの白っぽい氷の柱（丸い頭）と雪の丘
    for (let i = 0; i < 8; i++) {
      const x = i * 60 + 24, top = hh - 120 + (i % 3) * 18, w = 18;
      for (const ox of [0, -480, 480]) { rect(f, x + ox - w, top, w * 2, hh - top, '#b4d8f2'); pxEllipse(f, x + ox, top, w, 10, '#d4ecfa'); rect(f, x + ox - w, top + 6, 3, hh - top, '#c8e4f6'); }
    }
    for (let i = 0; i < 6; i++) for (const ox of [0, -480, 480]) pxEllipse(f, i * 80 + 40 + ox, hh - 18, 46, 30, '#dceefa');
    // 手前の氷の柱（ひし形もよう＋雪のぼうし）
    for (let i = 0; i < 3; i++) {
      const x = i * 160 + 70, top = 70 + (i % 2) * 30, w = 26;
      for (const ox of [0, -480, 480]) {
        const x0 = Math.round(x + ox - w);
        rect(n, x0, top, w * 2, hh - top, '#2a7fd6');
        for (let y = top; y < hh; y++) for (let xx = 0; xx < w * 2; xx++) { const d = (xx + y) % 12, e = (xx - y + 1200) % 12; if (d === 0 || e === 0) rect(n, x0 + xx, y, 1, 1, '#4fa2ec'); }
        rect(n, x0, top, 3, hh - top, '#6cb8f2'); rect(n, x0 + w * 2 - 4, top, 4, hh - top, '#1f68b8');
        pxEllipse(n, x + ox, top, w + 3, 14, '#ffffff'); pxEllipse(n, x + ox + 6, top + 6, w - 4, 7, '#d6ecfa');
        for (let k = -2; k <= 2; k++) rect(n, x + ox + k * 9, top + 9, 4, 6 + ((k + 3) % 3) * 3, '#ffffff');   // つらら風の雪
      }
    }
    for (let i = 0; i < 5; i++) for (const ox of [0, -480, 480]) { pxEllipse(n, i * 96 + 30 + ox, hh + 4, 50, 22, '#eef7ff'); pxEllipse(n, i * 96 + 22 + ox, hh - 8, 20, 6, '#ffffff'); }
  } else {
    // 雲
    const cloud = (c, x, y) => {
      pxEllipse(c, x, y, 16, 7, '#ffffff'); pxEllipse(c, x + 12, y - 4, 11, 8, '#ffffff'); pxEllipse(c, x + 24, y, 14, 6, '#ffffff');
      rect(c, x - 14, y + 4, 52, 2, '#d8eeff');
    };
    for (let i = 0; i < 4; i++) { const x = i * 120 + 20, y = 22 + (i % 2) * 22; cloud(f, x, y); if (x > 430) cloud(f, x - 480, y); }
    // 丘
    for (let i = 0; i < 4; i++) {
      const x = i * 120 + 50, rx = i % 2 ? 62 : 74, ry = i % 2 ? 46 : 62, col = i % 2 ? '#8ed37a' : '#79c66a';
      for (const ox of [0, -480, 480]) {
        pxEllipse(n, x + ox, BH - 8, rx, ry, col);
        pxEllipse(n, x + ox - rx * 0.35, BH - 8 - ry * 0.55, 8, 3, '#a8e496');
        rect(n, x + ox - 2, BH - 8 - ry * 0.3, 2, 2, shade(col, -0.15)); rect(n, x + ox + 14, BH - 8 - ry * 0.15, 2, 2, shade(col, -0.15));
      }
    }
  }
  bgCache = { th, far, near };
}
const BGCAM = { last: null, acc: 0 };
const ICE_BG_EX = 72;   // アイスの背景：画面より縦にこれだけ長く作って、カメラの上下で少しずらす
function drawBack() {
  if (!bgCache || bgCache.th !== STG.theme) buildBg();
  const th = STG.theme;
  if (th === 'under') rect(g, 0, 0, BW, BH, '#0c1024');
  else if (th === 'castle') rect(g, 0, 0, BW, BH, '#18265a');
  else if (th === 'ice') rect(g, 0, 0, BW, BH, '#1b4a8e');
  else if (th === 'sunset') {
    const bands = ['#4a3a8a', '#7a4a9a', '#b85a8a', '#e8706a', '#ff9a5a', '#ffbf6a'];
    for (let i = 0; i < bands.length; i++) rect(g, 0, Math.round(i * BH / bands.length), BW, Math.ceil(BH / bands.length), bands[i]);
    pxEllipse(g, 168, BH - 160, 22, 22, '#ffe08a'); pxEllipse(g, 168, BH - 160, 18, 18, '#fff3c0');
  } else {
    const bands = ['#5fb2ff', '#74beff', '#8acaff', '#a2d6ff', '#bce2ff'];
    for (let i = 0; i < bands.length; i++) rect(g, 0, Math.round(i * BH / bands.length), BW, Math.ceil(BH / bands.length), bands[i]);
  }
  // ループの境目でカメラ位置が WW→0 に飛んでも背景がずれないよう、つながった移動量で動かす
  const dc = BGCAM.last === null ? 0 : wdx(BGCAM.last, G.camX);
  if (Math.abs(dc) > VIEW_W * 2) BGCAM.acc = G.camX; else BGCAM.acc += dc;
  BGCAM.last = G.camX;
  const cam = BGCAM.acc / PXS;
  const fo = Math.round(mod(cam * (th === 'under' ? 0.5 : 0.2) + (th === 'ground' || th === 'ice' ? G.time * 3 : 0), 480));
  // 縦に動くステージ：カメラが上にいるほど背景の上の方（空）が見える
  const [ca, cb] = camRange(), ky = cb > ca ? (CAM_Y - ca) / (cb - ca) : 1;
  const ex = bgCache.far.height - BH, oy = -Math.round(ex * ky), oyN = -Math.round((bgCache.near.height - BH) * ky);
  g.drawImage(bgCache.far, -fo, oy); g.drawImage(bgCache.far, 480 - fo, oy);
  if (th !== 'under') { const no = Math.round(mod(cam * 0.45, 480)); g.drawImage(bgCache.near, -no, oyN); g.drawImage(bgCache.near, 480 - no, oyN);
    // 城：たいまつの火（ゆらゆら）
    if (th === 'castle') for (let i = 0; i < 4; i++) for (const ox of [0, 480]) {
      const x = i * 120 + 30 + ox - no, y = Math.round(BH * 0.45 - 12), fl = Math.sin(G.time * 11 + i * 1.7);
      if (x < -10 || x > BW + 10) continue;
      pxEllipse(g, x, y - 3, 4, 6 + fl, '#e8501a'); pxEllipse(g, x, y - 2, 3, 4 + fl * 0.6, '#ffa02a'); pxEllipse(g, x, y, 1.5, 2, '#fff0a0');
    }
  }
}

// ---------- ワールドの描画 ----------
const SX = (x) => mod(x - G.camX + 64, WW) - 64;
const SY = (y) => y - CAM_Y;
const PX = (x) => Math.round(SX(x) / PXS);
const PY = (y) => Math.round(SY(y) / PXS);
function drawTiles() {
  const c0 = Math.floor(G.camX / TILE) - 1, n = 18;
  drawStems(c0 - 10, n + 10);   // 足場の左はしが画面外でも柄は描く
  for (let k = 0; k < n; k++) {
    const cu = c0 + k, c = mod(cu, COLS);
    const x = Math.round(cu * 16 - G.camX / PXS);
    const r0 = Math.max(0, Math.floor(CAM_Y / TILE) - 1), r1 = Math.min(ROWS - 1, Math.floor((CAM_Y + VIEW_H) / TILE) + 1);   // 画面に映る行だけ描く（縦に長いステージ用）
    for (let r = r0; r <= r1; r++) {
      const ch = W.tiles[r][c];
      if (ch === '.') continue;
      let y = r * 16 - CAM_PY;
      const b = W.bumps.find((b) => b.c === c && b.r === r);
      if (b) y -= Math.round(Math.sin((b.t / 0.2) * Math.PI) * 4);
      drawTileAt(ch, x, y, c, r);
    }
  }
}
function drawStartPipe(p, front) {
  const blink = p.t > (p.life || GAME.PIPE_TIME) - 0.8 && Math.floor(p.t * 12) % 2 === 0;
  if (blink) return;
  // 下からニョキニョキ出てくる（地面より下の部分は描かない。出てくる間は少し左右にゆれる）
  const off = Math.round(pipeOff(p) / PXS);
  if (off >= GAME.PIPE_H * 16) return;
  const rising = off > 0;
  const x = PX(p.col * TILE) + (rising && Math.floor(p.t * 30) % 2 ? 1 : 0), y = PIPE_TOP_ROW * 16 - CAM_PY + off;
  const gy = (PIPE_TOP_ROW + GAME.PIPE_H) * 16 - CAM_PY;
  const tl = tileCanvas('pbtl', (k) => paintPipe(k, 'tl', true)), tr = tileCanvas('pbtr', (k) => paintPipe(k, 'tr', true));
  const bl = tileCanvas('pbbl', (k) => paintPipe(k, 'bl', true)), br = tileCanvas('pbbr', (k) => paintPipe(k, 'br', true));
  g.save();
  if (rising) { g.beginPath(); g.rect(x - 4, -64, 40, gy + 64); g.clip(); }
  if (!front) { for (let r = 1; r < GAME.PIPE_H; r++) { g.drawImage(bl, x, y + r * 16); g.drawImage(br, x + 16, y + r * 16); } }
  g.drawImage(tl, x, y); g.drawImage(tr, x + 16, y);
  if (front) { for (let r = 1; r < GAME.PIPE_H; r++) { g.drawImage(bl, x, y + r * 16); g.drawImage(br, x + 16, y + r * 16); } }
  g.restore();
  if (rising && Math.random() < 0.3) dust((p.col + 1) * TILE + rnd(-24, 24), (PIPE_TOP_ROW + GAME.PIPE_H) * TILE, 1);
}
// ステージ3の天井（上から下の面まで石がつまっている）と柱（上の面から下まで）
function drawMech() {
  const m = W.mech; if (!m) return;
  const T = THEME.castle;
  const body = tileCanvas('mech', (k) => paintMech(k, T, '')), bot = tileCanvas('mechb', (k) => paintMech(k, T, 'b')), top = tileCanvas('mecht', (k) => paintMech(k, T, 't'));
  const yb = Math.round(m.ceil / PXS) - CAM_PY;
  const c0 = Math.floor(G.camX / TILE) - 1;
  for (let k = 0; k < 18; k++) {
    const x = Math.round((c0 + k) * 16 - G.camX / PXS);
    for (let y = yb - 16, n = 0; y > -16; y -= 16, n++) g.drawImage(n === 0 ? bot : body, x, y);
  }
  const px = PX(m.pcx - m.pw / 2), pt = PY(m.pil);
  if (px > -40 && px < BW + 8) for (let y = pt, n = 0; y < BH; y += 16, n++) for (let i = 0; i < m.pw / TILE; i++) g.drawImage(n === 0 ? top : body, px + i * 16, y);
}
function drawLifts() {
  for (const l of W.lifts) {
    if (l.id === 'pil') continue;
    const x = PX(l.x0), y = PY(l.y), w = Math.round((l.x1 - l.x0) / PXS);
    if (x > BW + 8 || x + w < -8) continue;
    rect(g, x, y, w, 8, '#6a3c14'); rect(g, x + 1, y, w - 2, 6, '#d0893c'); rect(g, x + 1, y, w - 2, 1, '#f4c070');
    for (let i = 4; i < w; i += 16) { rect(g, x + i, y + 2, 2, 2, '#8a5020'); rect(g, x + i + 8, y + 2, 2, 2, '#8a5020'); }
  }
}
function drawCoins() {
  const ph = Math.floor(G.time * 8);
  for (const co of W.coins) {
    if (co.taken) continue;
    const x = PX(co.x), y = PY(co.y);
    if (x < -10 || x > BW + 10) continue;
    g.drawImage(coinSprite(ph + Math.floor(co.x / 40)), x - 4, y - 6);
  }
}
// ファイアで出たコイン（7秒から点滅、10秒で消える）
function drawPcoins() {
  const ph = Math.floor(G.time * 8);
  for (const c of W.pcoins || []) {
    if (c.t > GAME.PCOIN_BLINK && Math.floor(G.time * 12) % 2 === 0) continue;
    const x = PX(c.x), y = PY(c.y);
    if (x < -10 || x > BW + 10) continue;
    g.drawImage(coinSprite(ph + (c.id % 4)), x - 4, y - 12);
  }
}
function drawStars() {
  // 大スター：ちゃんと2×2マス（32×32ドット）
  if (W.big.on) {
    const big = starSprite(32);
    const x = PX(W.big.x), y = PY(W.big.y);
    // 浮き沈みはせず、心臓の鼓動みたいに大きくなったり小さくなったり（キラキラのオーラ・丸い光はなし）
    const k = (G.time % GAME.STAR_BEAT) / GAME.STAR_BEAT, sc = 1 + 0.14 * Math.sin(Math.PI * k);
    g.save(); g.translate(x, y); g.scale(sc, sc); g.drawImage(big, -16, -16); g.restore();
  }
  // 落ちたスター：大きめで、転がる向きに回転
  const ds = starSprite(22);
  for (const d of W.dstars) {
    const blink = d.t > GAME.DSTAR_LIFE - 2 && Math.floor(d.t * 14) % 2 === 0;
    if (blink) continue;
    const x = PX(d.x), y = PY(d.y - DSTAR_R);
    if (x < -20 || x > BW + 20) continue;
    const ang = Math.round((d.x / (DSTAR_R * 0.9)) / (Math.PI / 8)) * (Math.PI / 8);   // ドット絵らしく16段階
    g.save(); g.translate(x, y); g.rotate(ang); g.drawImage(ds, -11, -11); g.restore();
  }
}
function drawItem(it) {
  const x = PX(it.x), y = PY(it.y);
  if (x < -16 || x > BW + 16) return;
  if (it.life < 2.5 && Math.floor(G.time * 12) % 2 === 0) return;
  // 頭上で待つアイテム（ストック・8コイン）：出た瞬間から落ち始めるまで、心臓の鼓動みたいに大きくなったり小さくなったり
  const pulseT = GAME.STOCK_PULSE * GAME.STOCK_PULSE_N;
  if (it.wait > 0) {
    const k = (Math.max(0, pulseT - it.wait) % GAME.STOCK_PULSE) / GAME.STOCK_PULSE, sc = 1 + 0.4 * Math.sin(Math.PI * k);
    const spr = itemSprite(it.kind), h = spr.height;
    g.save(); g.translate(x, y + 1 - h / 2); g.scale(sc, sc); drawSpr(spr, 0, h / 2, 1); g.restore();
    return;
  }
  drawSpr(itemSprite(it.kind), x, y + 1, 1);
}
// 天井（ステージ3）の手前に描くアイテム：頭上で待っている物と、天井の中を落ちてくる物
function itemFront(it) { return it.wait > 0 || !!(W.mech && it.y - itemH(it) < W.mech.ceil); }
function shellSprite(type, frame) {
  return sprite('shell' + type + frame, SHELL[frame & 1], KOOPA_PAL[type] || KOOPA_PAL.n, true);
}
function drawEnemy(e) {
  if (e.st === 'held') return;    // 持たれている甲羅はプレイヤーと一緒に描く
  const x = PX(e.x), y = PY(e.y) + 1;
  if (x < -20 || x > BW + 20) return;
  g.save();
  if (e.spawn > 0 && Math.floor(G.time * 14) % 2 === 0) g.globalAlpha = 0.35;
  if (e.st === 'dead') { g.translate(x, y - 8); g.scale(1, -1); g.translate(-x, -(y - 8)); }
  const step = Math.floor(e.t * 6) % 2;
  if (e.type === 'b') drawBomb(e, x, y, false);
  else if (e.type === 'x') {
    drawSpr(sprite('bill', BILL, BILL_PAL, true), x, y, e.face);
    if (e.st === 'walk' && Math.floor(G.time * 10) % 2 === 0) rect(g, x - e.face * 9 - 1, y - 7, 2, 2, 'rgba(230,230,240,.7)');   // うしろのけむり
  }
  else if (e.type === 'k') {
    if (e.st === 'flat') drawSpr(sprite('puniF', PUNI_FLAT, PUNI_PAL, true), x, y, e.face);
    else drawSpr(sprite('puni' + step, PUNI[step], PUNI_PAL, true), x, y, e.face);
  } else {
    const pal = KOOPA_PAL[e.type] || KOOPA_PAL.n;
    if (e.st === 'walk') drawSpr(sprite('koopa' + e.type + step, KOOPA[step], pal, true), x, y, e.face, 6);
    else {
      const fr = e.st === 'kick' ? Math.floor(e.t * 16) : 0;
      drawSpr(shellSprite(e.type, fr), x, y, fr & 2 ? -1 : 1);
      // もうすぐ出てくる
      if ((e.st === 'shell') && e.shellT > GAME.SHELL_WAKE - 1.5) { rect(g, x - 2 + (Math.floor(G.time * 20) % 2), y - 4, 2, 2, pal.Y); rect(g, x + 2, y - 4, 2, 2, pal.Y); }
    }
  }
  g.restore();
}
function drawHeldShell(p) {
  const e = W.enemies.find((q) => q.st === 'held' && q.holder === p.i);
  if (!e) return;
  const s = heldShellPos(p);
  const x = PX(s.x), y = PY(s.y) + 1;
  if (e.type === 'b') { drawBomb(e, x, y + 2, true); return; }
  drawSpr(shellSprite(e.type, 0), x, y, 1);
  if (e.shellT > GAME.SHELL_WAKE - 1.5 && Math.floor(G.time * 10) % 2 === 0) rect(g, x - 1, y - 9, 2, 2, '#f2d36b');
}
function drawFireballs() {
  for (const f of W.fbs) {
    const x = PX(f.x), y = PY(f.y - 4), k = Math.floor(f.t * 20) % 4;
    pxEllipse(g, x, y, 4, 4, '#ff7a1a'); pxEllipse(g, x, y, 3, 3, '#ffb03a');
    rect(g, x - 1 + (k === 1 ? 1 : k === 3 ? -1 : 0), y - 1 + (k === 0 ? -1 : k === 2 ? 1 : 0), 2, 2, '#fff3b0');
  }
}
function drawParts() {
  for (const p of W.parts) {
    const k = p.t / p.life, x = PX(p.x), y = PY(p.y);
    if (p.kind === 'star') {
      const s = k < 0.5 ? 1 : 0;
      g.fillStyle = p.color; g.fillRect(x, y - 1 - s, 1, 3 + s * 2); g.fillRect(x - 1 - s, y, 3 + s * 2, 1);
    } else if (p.kind === 'boom') {
      // 爆発：白→オレンジ→けむりの色に変わりながら広がる
      const r = Math.round(4 + k * p.size);
      pxEllipse(g, x, y, r, r, k < 0.25 ? '#fff6d0' : k < 0.55 ? '#ff9a2a' : '#7a7080');
      if (k < 0.55) pxEllipse(g, x, y, r * 0.6, r * 0.6, k < 0.25 ? '#ffffff' : '#ffd25a');
    } else if (p.kind === 'ring') {
      const r = Math.round(4 + k * 20);
      g.fillStyle = p.color;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.4), 2, 1); }
    } else if (p.kind === 'brick') {
      const s = 4; g.fillStyle = p.color; g.fillRect(x - 2, y - 2, s, s); g.fillStyle = shade(p.color, -0.4); g.fillRect(x - 2 + (Math.floor(p.t * 12) % 2) * 2, y, 2, 2);
    } else if (p.kind === 'coin') {
      g.drawImage(coinSprite(Math.floor(p.t * 20)), x - 4, y - 6);
    } else if (p.kind === 'text') {
      pxText(g, p.s, x, y - 3, p.color, 1, 'center', OUT);
    } else if (p.kind === 'cnum') {
      // コイン枚数：取った場所でぴょんと跳ねて、消える前に点滅
      if (k > 0.75 && Math.floor(p.t * 20) % 2) continue;
      pxText(g, p.s, x, y - 5, p.color, 2, 'center', OUT);
    } else if (p.kind === 'trail') {
      g.fillStyle = p.color; g.fillRect(x, y - Math.round(p.len / PXS), 1, Math.round(p.len / PXS));
    } else {
      const s = Math.max(1, Math.round((p.size * (1 - k * 0.5)) / PXS));
      g.fillStyle = p.color; g.fillRect(x - (s >> 1), y - (s >> 1), s, s);
    }
  }
}

// ---------- プレイヤーの描画 ----------
function poseOf(p) {
  if (p.dead) return 'dead';
  if (p.stun > 0 && p.hurtPose === 'trip') return 'trip';
  if (p.stun > 0 && p.hurtPose === 'stomp') return 'crouch';
  if (p.gp === 1) return 'ball';
  if (p.gp === 2) return 'pound';
  if (p.gp === 3 || p.crouch) return 'crouch';
  if ((W.state === 'roundEnd' || W.state === 'trans') && W.winner === p.i) return 'win';
  if (p.emerge > 0 || p.warpClip > 0) return 'stand';
  if (p.wallSlide) return 'slide';
  if (!p.onGround) return p.vy < 0 ? 'jump' : 'fall';
  if (Math.abs(p.vx) > 8) return 'run';
  return 'stand';
}
function spinPhase(p) {
  if (p.spinJump) return p.spinT * 28;
  if (p.spinAnim > 0) { const k = 1 - p.spinAnim / PH.SPIN_ANIM; return (1 - (1 - k) * (1 - k)) * Math.PI * 2; }
  return null;
}
// マメ状態のキャラのドット（色はふだんのキャラと同じ。スター中は色が変わる）
function miniHeroSprite(p, pose, flipping) {
  const fr = flipping || pose === 'crouch' || pose === 'ball' || pose === 'pound' || pose === 'trip' ? 3 : pose === 'jump' || pose === 'fall' || pose === 'win' || pose === 'dead' || pose === 'slide' ? 2 : pose === 'run' ? (Math.floor(p.runPh * 0.7) % 2 ? 1 : 0) : 0;
  const pal = heroPal(p), blink = p.blinkT > 0 || pose === 'dead';
  const key = 'mh' + p.i + fr + (blink ? 'b' : '') + (p.starman > 0 ? 's' + Math.floor((G.time * 10) % 6) : '');
  const rows = blink ? MINI_HERO[fr].map((r) => r.replace(/e/g, 'F')) : MINI_HERO[fr];
  return sprite(key, rows, { H: pal.H, F: pal.F, e: pal.e, S: pal.S, B: pal.B, A: pal.A, P: pal.P, O: pal.O }, true);
}
function isCarrying(p) { return W.enemies.some((e) => e.st === 'held' && e.holder === p.i); }
function drawPlayer(p, labelText) {
  const x = PX(p.x), y = PY(p.y);
  if (x < -30 || x > BW + 30) return;
  const pose = poseOf(p), spd = clamp(Math.abs(p.vx) / PH.RUN, 0, 1), t = p.t;
  const o = { legF: 0, legB: 0, armF: 0.25, armB: -0.25, mouth: 'smile', bob: 0, spd, air: !p.onGround, vy: p.vy, t, blink: p.blinkT > 0, dead: false };
  let crouchSq = false;
  switch (pose) {
    case 'stand': o.bob = Math.sin(t * 3.2) > 0.7 ? -0.6 : 0; break;
    case 'run': {
      const ph = p.runPh, amp = 0.6 + spd * 0.5;
      o.legF = Math.sin(ph) * amp; o.legB = -o.legF; o.armF = -0.9 * o.legF; o.armB = -0.9 * o.legB; o.bob = -Math.abs(Math.cos(ph)) > -0.5 ? -1 : 0;
      if (p.skid) { o.legF = -0.6; o.legB = -0.3; o.mouth = 'o'; }
      break;
    }
    case 'jump': o.legF = 0.9; o.legB = -0.5; o.armF = 2.6; o.armB = -0.7; o.mouth = 'open'; break;
    case 'fall': o.legF = 0.35; o.legB = -0.35; o.armF = 1.9; o.armB = -1.9; o.mouth = 'o'; break;
    case 'slide': o.legF = 0.6; o.legB = 1.1; o.armF = 0.6; o.armB = -2.2; o.mouth = 'flat'; break;
    case 'crouch': case 'ball': case 'pound': o.legF = 1.3; o.legB = -1.0; o.armF = 0.9; o.armB = -0.9; o.mouth = 'flat'; crouchSq = true; break;
    case 'win': o.bob = Math.sin(t * 6) > 0 ? -2 : 0; o.armF = 2.9; o.armB = -2.9; o.mouth = 'open'; break;
    case 'dead': o.armF = 2.6; o.armB = -2.6; o.legF = 0.4; o.legB = -0.4; o.mouth = 'o'; o.dead = true; break;
    case 'trip': o.armF = 2.9; o.armB = 2.5; o.legF = -0.25; o.legB = 0.35; o.mouth = 'o'; o.blink = true; break;
  }
  if (p.stun > 0 && pose !== 'dead') o.mouth = 'o';
  // 3段ジャンプの3段目：体を丸めて前に宙返り
  const flipping = p.flip && !p.dead && p.flipT < PH.FLIP_T && (pose === 'jump' || pose === 'fall');
  if (flipping) { o.legF = 1.3; o.legB = -1.0; o.armF = 0.9; o.armB = -0.9; o.mouth = 'open'; }
  const carry = isCarrying(p) || (p.local && p.carry);
  if (carry && pose !== 'dead') { o.armF = 1.5; o.armB = 1.3; }
  const spr = p.mini ? miniHeroSprite(p, pose, flipping) : composeHero(p.i, p, o);
  g.save();
  const tripping = p.hurtPose === 'trip' && p.stun > 0;   // 倒れている・起き上がっている間は無敵でも点滅しない
  if (p.inv > 0 && p.starman <= 0 && !p.dead && !tripping && Math.floor(G.time * 16) % 2 === 0) g.globalAlpha = 0.35;
  // 土管の中に入っている部分は隠す
  const clipY = p.emerge > 0 ? PIPE_TOP_ROW * 16 - CAM_PY + Math.round(pipeOffOf(p.i) / PXS) : p.warpClip > 0 ? Math.round(p.warpClip / PXS) - CAM_PY : null;
  if (clipY !== null) { g.beginPath(); g.rect(x - 20, -40, 40, clipY + 40); g.clip(); }
  g.translate(x, y);
  let fx = p.face;
  const sp = spinPhase(p);
  if (pose === 'trip') {
    // ずっこけ：すべる向きに頭を向けて、うつぶせに倒れる
    const d = p.face, len = p.mini ? 8 : p.power === 0 ? 18 : 27;
    // 起き上がり（最後の1.5秒）：寝た姿勢から、だんだん体を起こす（ドット絵らしく8段階）
    const up = p.onGround && p.stun < GAME.TRIP_RISE ? 1 - p.stun / GAME.TRIP_RISE : 0;
    const k = Math.round(up * up * (3 - 2 * up) * 8) / 8, lay = 1 - k;
    g.translate(-d * Math.round(len / 2 * lay), -Math.round(6 * lay));
    g.rotate(d * Math.PI / 2 * lay);
    g.scale(d, 1);
  } else {
    if (sp !== null && !p.dead) { const c = Math.cos(sp); fx *= (c >= 0 ? 1 : -1) * Math.max(Math.abs(c), 0.2); }
    const sq = p.squash, sxs = 1 + (1 - sq) * 0.55;
    g.scale(fx * sxs, sq);
    if (crouchSq) g.scale(1.08, p.hurtPose === 'stomp' && p.stun > 0 ? 0.6 : 0.72);
    if (pose === 'ball') { const h = p.mini ? 4 : p.power === 0 ? 7 : 10; g.translate(0, -h); g.rotate(Math.round(clamp(p.gpT / PH.GP_WAIT, 0, 1) * 8) * Math.PI / 4); g.translate(0, h); }
    if (flipping) { const h = p.mini ? 4 : p.power === 0 ? 8 : 12, a = clamp(p.flipT / PH.FLIP_T, 0, 1); g.translate(0, -h); g.rotate(Math.round(a * 16) * Math.PI / 8); g.translate(0, h); }
  }
  if (p.mini) g.drawImage(spr, -Math.floor(spr.width / 2), -spr.height + 1);
  else g.drawImage(spr, -HOX, -HOY);
  g.restore();
  if (carry && !p.dead && clipY === null) drawHeldShell(p);
  const hgt = pose === 'trip' ? (p.mini ? 5 : 10) : p.mini ? 9 : p.power === 0 ? 18 : 27;   // ずっこけ中は寝ているぶん低く
  // スピンのきらめき
  if (sp !== null && !p.dead) {
    g.fillStyle = 'rgba(170,255,240,.85)';
    for (let i = 0; i < 3; i++) { const a = sp + i * 0.5; g.fillRect(Math.round(x + Math.cos(a) * 9), Math.round(y - hgt * 0.45 + Math.sin(a) * 3), 2, 1); }
  }
  if (p.starman > 0 && Math.random() < 0.4) part({ x: p.x + rnd(-12, 12), y: p.y - rnd(0, hgt * 2), vy: -30, life: 0.4, size: 2.5, color: '#fff7c0', kind: 'star' });
  // ピヨり
  if (p.stun > 0 && !p.dead) {
    for (let k = 0; k < 3; k++) { const a = G.time * 8 + k * 2.1; g.fillStyle = '#ffe14a'; g.fillRect(Math.round(x + Math.cos(a) * 6), Math.round(y - hgt - 3 + Math.sin(a) * 2), 2, 2); }
  }
  // ラベル
  const inPipe = p.emerge > 0 && p.y > PIPE_TOP_ROW * TILE + 30;   // 土管の中で待っている間は名前も出さない
  if (labelText && !p.dead && !inPipe) {
    const ly = Math.max(2, y - hgt - 9), w = textW(labelText) + 4;
    rect(g, x - w / 2, ly, w, 7, p.i === 0 ? '#147a6e' : '#aa5014');
    pxText(g, labelText, x, ly + 1, '#ffffff', 1, 'center');
    rect(g, x - 1, ly + 7, 2, 1, p.i === 0 ? '#147a6e' : '#aa5014');
  }
  // 画面より上にいるときの目印
  if (y - hgt < 0 && !p.dead) {
    const col = p.i === 0 ? '#2fd8c0' : '#ff8a3c';
    for (let i = 0; i < 4; i++) rect(g, x - i, 2 + i, i * 2 + 1, 1, col);
  }
}

// ---------- 自分がミスしたとき：画面が丸くしぼんで真っ暗 → 土管のところで丸く明るくなる ----------
function drawIris() {
  if (!G.running) return;
  const me = G.players[G.me];
  if (!me || !me.local || me.cpu) return;
  let k = 0, cx = PX(me.x), cy = PY(me.y) - 12;
  const canRespawn = W.state === 'play' && !(G.rules.lives > 0 && W.score.lives[me.i] <= 0);
  if (me.dead && canRespawn) k = clamp((me.deadT - GAME.IRIS_T0) / GAME.IRIS_CLOSE, 0, 1);
  else if (!me.dead && me.respawnT > 0) {
    k = clamp(me.respawnT / GAME.IRIS_OPEN, 0, 1);
    cx = PX((PIPE_COLS[me.i] + 1) * TILE); cy = PIPE_TOP_ROW * 16 - CAM_PY - 6;
  }
  if (k <= 0) return;
  cx = clamp(cx, 0, BW); cy = clamp(cy, 8, BH - 8);
  const R = (1 - k) * 200;
  g.fillStyle = '#000';
  // 1行ずつ四角で塗って、ドット絵らしいくっきりした丸にする
  for (let y = 0; y < BH; y++) {
    const dy = y + 0.5 - cy;
    if (Math.abs(dy) >= R) { g.fillRect(0, y, BW, 1); continue; }
    const hw = Math.sqrt(R * R - dy * dy), l = Math.round(cx - hw), r = Math.round(cx + hw);
    if (l > 0) g.fillRect(0, y, l, 1);
    if (r < BW) g.fillRect(r, y, BW - r, 1);
  }
}
// ---------- ラウンド開始前：真っ暗な画面に、自分のキャラの顔と「READY!」（原作風） ----------
// READY! のあと、ゲーム画面にかぶせる黒の濃さ（READY! が出ている間は1）
function readyBlack() {
  const e = GAME.READY_T - W.readyT, a3 = GAME.READY_IN + GAME.READY_HOLD + GAME.READY_OUT;
  return e < a3 ? 1 : clamp(W.readyT / GAME.GAME_IN, 0, 1);
}
function drawReady() {
  const e = GAME.READY_T - W.readyT, a1 = GAME.READY_IN, a2 = a1 + GAME.READY_HOLD, a3 = a2 + GAME.READY_OUT;
  if (e >= a3) { g.fillStyle = `rgba(0,0,0,${readyBlack()})`; g.fillRect(0, 0, BW, BH); return; }   // 1秒かけてゲーム画面が出てくる
  g.fillStyle = '#000'; g.fillRect(0, 0, BW, BH);
  const al = e < a1 ? e / a1 : e < a2 ? 1 : (a3 - e) / GAME.READY_OUT;   // 0.5秒で出て、2秒出して、0.5秒で消える
  g.save(); g.globalAlpha = clamp(al, 0, 1);
  const fi = faceIcon(G.me, 0), s = 3, w = fi.width * s, h = fi.height * s;
  g.imageSmoothingEnabled = false;
  g.drawImage(fi, Math.round(BW / 2 - w / 2), Math.round(BH / 2 - h - 4), w, h);
  // READY! の文字：上から赤→オレンジ→黄→白→水色のしま
  const txt = 'READY!', sc = 3, th = 5 * sc, y0 = Math.round(BH / 2 + 8);
  pxText(g, txt, BW / 2, y0, '#ffffff', sc, 'center', OUT);
  const cols = ['#ff4a3a', '#ff9a2a', '#ffd23f', '#ffffff', '#8ad8ff'];
  for (let k = 0; k < cols.length; k++) {
    g.save(); g.beginPath(); g.rect(0, y0 + k * 3, BW, 3); g.clip();
    pxText(g, txt, BW / 2, y0, cols[k], sc, 'center');
    g.restore();
  }
  g.restore();
}
// 次のステージをほかの人が選んでいる間（オンラインの子機）
function drawSelectWait() {
  g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(0, BH / 2 - 16, BW, 32);
  pxText(g, 'NEXT STAGE...', BW / 2, BH / 2 - 9, '#ffe27a', 2, 'center', OUT);
}
// ---------- ゲーム画面の上に重ねる表示 ----------
function drawViewHUD() {
  // 画面外のスターの方向表示はなし（スターの場所は下の位置表示で見る）
  drawTopHUD();
  // バナー
  if (G.banner) {
    const b = G.banner, fade = b.t > b.life - 0.3 ? (b.life - b.t) / 0.3 : 1, k = Math.min(1, b.t / 0.15);
    g.save(); g.globalAlpha = clamp(fade, 0, 1);
    const sc = k < 1 ? 2 : 3;
    pxText(g, b.text, BW / 2, BH / 2 - 26, b.color, sc, 'center', OUT);
    if (b.sub) pxText(g, b.sub, BW / 2, BH / 2 - 4, '#ffffff', 2, 'center', OUT);
    g.restore();
  }
}
// ---------- 画面上のHUD（どの画面レイアウトでも同じ）----------
//  左上 1P / 右上 2P：上の段にスター、下の段に残機（キャラアイコン）
//  上の真ん中：自分のコイン枚数（1P・2Pそれぞれ自分の分だけ）
function lastStar(i) { return G.running && W.state === 'play' && W.score.stars[i] >= G.rules.stars - 1; }
// 「5」入りのスター（目標10個で6個目を取ったら左はし・右はしに出す）
function star5Badge() {
  let s = SPR_CACHE.get('star5badge');
  if (s) return s;
  const base = starSprite(13);
  s = document.createElement('canvas'); s.width = base.width; s.height = base.height;
  const c = s.getContext('2d');
  c.drawImage(base, 0, 0);
  pxText(c, '5', Math.floor(base.width / 2) + 1, 5, '#ffffff', 1, 'center', OUT);
  SPR_CACHE.set('star5badge', s);
  return s;
}
function drawTopHUD() {
  if (!G.running || W.state === 'menu') return;
  const sc = W.score;
  const on = starSprite(11), bigS = starSprite(13), badge = star5Badge();
  const STEP_X = 12;
  for (const i of [0, 1]) {
    const right = i === 1;
    const wave = lastStar(i);
    // ---- スター：取ったぶんだけ並べる（空きの灰色スターは出さない）----
    //  目標10個のときは、5個目で「★5（5入りのバッジ）」にまとめて、そのあと残りを並べる
    const have = Math.max(0, sc.stars[i] | 0);
    const icons = [];
    if (have >= 5 && G.rules.stars > 5) { icons.push('badge'); for (let k = 5; k < have; k++) icons.push('star'); }
    else for (let k = 0; k < have; k++) icons.push('star');
    for (let k = 0; k < icons.length; k++) {
      const isBadge = icons[k] === 'badge';
      const spr = isBadge ? badge : on;
      // 左上は左から、右上は右はしから左へ（バッジがいちばん外側）
      let sx = right ? BW - 2 - spr.width - k * STEP_X : 2 + k * STEP_X;
      if (isBadge) sx += right ? 1 : -1;
      let sy = isBadge ? 2 : 3;
      if (wave) {
        // 残り1つ：左から右へ大きく波打つ
        const ph = G.time * 9 - (right ? icons.length - 1 - k : k) * 0.75, up = Math.max(0, Math.sin(ph));
        sy -= Math.round(up * 2);
        if (!isBadge && up > 0.5) { g.drawImage(bigS, sx - 1, sy - 1); continue; }
      }
      g.drawImage(spr, sx, sy);
    }
    // ---- 残機 ----
    const p = G.players[i], fi = faceIcon(i, p ? p.power : 0);
    if (G.rules.lives > 0) {
      const lv = Math.max(0, sc.lives[i]);
      for (let k = 0; k < lv; k++) { const fx = right ? BW - 2 - 12 - k * STEP_X : 2 + k * STEP_X; g.drawImage(fi, fx, 17); }
      if (lv === 0) pxText(g, '0', right ? BW - 4 : 4, 20, '#ff8a8a', 1, right ? 'right' : 'left', OUT);
    } else {
      const fx = right ? BW - 2 - 12 : 2;
      g.drawImage(fi, fx, 17);
      pxText(g, 'x', right ? fx - 7 : fx + 14, 21, '#ffffff', 1, 'left', OUT);
      // ∞ は ドットで描く
      const ix = right ? fx - 18 : fx + 19;
      for (const [ox, oy] of [[1, 0], [2, 0], [0, 1], [3, 1], [1, 2], [2, 2], [5, 0], [6, 0], [4, 1], [7, 1], [5, 2], [6, 2]]) { g.fillStyle = OUT; g.fillRect(ix + ox - 1, 21 + oy, 3, 3); }
      for (const [ox, oy] of [[1, 0], [2, 0], [0, 1], [3, 1], [1, 2], [2, 2], [5, 0], [6, 0], [4, 1], [7, 1], [5, 2], [6, 2]]) { g.fillStyle = '#ffffff'; g.fillRect(ix + ox, 22 + oy, 1, 1); }
    }
  }
  // ---- コイン（自分の分だけ） ----
  const me = G.me, coin = coinSprite(Math.floor(G.time * 8));
  const str = sc.coins[me] + '/' + GAME.COIN_ITEM, tw = textW(str, 2), total = 8 + 4 + tw, cx0 = Math.round(BW / 2 - total / 2);
  g.drawImage(coin, cx0, 4);
  pxText(g, str, cx0 + 12, 5, '#ffffff', 2, 'left', OUT);
  // ---- 先取ラウンド（コインの下に小さく） ----
  if (G.rules.wins > 1) {
    for (let k = 0; k < G.rules.wins; k++) {
      rect(g, BW / 2 - 6 - k * 6 - 1, 18, 6, 6, OUT); rect(g, BW / 2 - 6 - k * 6, 19, 4, 4, k < sc.wins[0] ? '#2fd8c0' : '#3a4678');
      rect(g, BW / 2 + 2 + k * 6 - 1, 18, 6, 6, OUT); rect(g, BW / 2 + 2 + k * 6, 19, 4, 4, k < sc.wins[1] ? '#ff8a3c' : '#3a4678');
    }
  }
}
function render() {
  const sh = G.shakeT > 0 ? Math.round(G.shakeA / PXS) : 0;
  g.imageSmoothingEnabled = false;
  g.save();
  if (sh) g.translate(Math.round(rnd(-sh, sh)), Math.round(rnd(-sh, sh)));
  drawBack();
  const emerging = new Set(G.running ? G.players.filter((p) => p.emerge > 0).map((p) => p.i) : []);
  for (const p of W.pipes) if (!emerging.has(p.i)) drawStartPipe(p, false);
  for (const it of W.items) if (it.rise > 0) drawItem(it);
  drawTiles();
  drawLifts();
  for (const it of W.items) if (!(it.rise > 0) && !itemFront(it)) drawItem(it);
  drawCoins();
  drawPcoins();
  drawMech();
  for (const it of W.items) if (!(it.rise > 0) && itemFront(it)) drawItem(it);
  for (const e of W.enemies) drawEnemy(e);
  drawStars();
  if (G.running) {
    const me = G.me;
    for (const p of G.players) if (p.i !== me) drawPlayer(p, isOffline() ? 'CPU' : (p.i === 0 ? '1P' : '2P'));
    drawPlayer(G.players[me], isOffline() ? '1P' : '');
  }
  for (const p of W.pipes) if (emerging.has(p.i)) drawStartPipe(p, true);
  drawFireballs();
  drawParts();
  g.restore();
  drawIris();
  drawViewHUD();
  if (G.running && W.readyT > 0) drawReady();
  else if (G.running && W.state === 'select' && UI.cur !== 's-stage') drawSelectWait();
  // 拡大して画面へ
  g0.imageSmoothingEnabled = false;
  g0.setTransform(1, 0, 0, 1, 0, 0);
  g0.drawImage(buf, 0, 0, cv.width, cv.height);
  drawSub();
  updateTouchUI();
}

// ---------- タイトルのロゴ（ドット文字）----------
function drawLogo() {
  const cvs = document.getElementById('logo'); if (!cvs) return;
  const c = cvs.getContext('2d'), w = cvs.width, h = cvs.height;
  c.clearRect(0, 0, w, h); c.imageSmoothingEnabled = false;
  const big = (s, y, col, shadow) => {
    pxText(c, s, w / 2 + 2, y + 2, OUT, 3, 'center');          // 影
    pxText(c, s, w / 2 + 1, y + 1, shadow, 3, 'center', OUT);   // 厚み
    pxText(c, s, w / 2, y, col, 3, 'center');
  };
  big('STAR RUSH', 6, '#ffd34a', '#b8600e');
  big('BATTLE', 30, '#6ff0dc', '#1f6f66');
  // 光のすじ
  const st = starSprite(17);
  c.drawImage(st, 2, 30); c.drawImage(st, w - 19, 30);
  c.drawImage(starSprite(9), 14, 51); c.drawImage(starSprite(9), w - 25, 51);
  rect(c, 30, 56, w - 60, 2, '#ffd34a'); rect(c, 30, 58, w - 60, 1, '#b8600e');
}
// ---------- 下の位置表示（DSの下画面ふう）----------
function faceIcon(i, power) {
  const p = G.players[i] || { i, power: 0, starman: 0, pal: i === 0 ? PAL1 : PAL2 };
  const fake = { power: power === 2 ? 2 : 0, starman: 0, pal: p.pal || (i === 0 ? PAL1 : PAL2) };
  return sprite('face' + i + (power === 2 ? 'f' : ''), headRows(HERO_GEO.small, 'n', 'smile'), heroPal(fake), true);
}
function miniStar(c, x, y, on) { pxText(c, '★', x, y, on ? '#ffd23f' : '#5a6488', 1); }
function drawSub() {
  const tall = LAY.sub.tall, sb = tall ? subT : subW, c = sb.getContext('2d');
  const w = sb.width, h = sb.height;
  c.imageSmoothingEnabled = false;
  // 背景（明るいレンガもよう）
  rect(c, 0, 0, w, h, '#d9d3c7');
  c.fillStyle = '#cbc3b4';
  for (let y = 0; y < h; y += 8) { c.fillRect(0, y, w, 1); for (let x = (y / 8) % 2 ? 0 : 8; x < w; x += 16) c.fillRect(x, y, 1, 8); }
  const running = G.running, me = G.players[G.me];
  // ---- 位置のライン（名前・ラウンドの枠はなし。スター等はゲーム画面の上に出す）----
  const mp = tall ? { x: 3, y: 4, w: w - 6, h: 74 } : { x: 3, y: 4, w: 190, h: 72 };
  rect(c, mp.x + 1, mp.y, mp.w - 2, mp.h, '#8c919c'); rect(c, mp.x, mp.y + 1, mp.w, mp.h - 2, '#8c919c');
  rect(c, mp.x + 2, mp.y + 1, mp.w - 4, mp.h - 2, '#b4b9c4'); rect(c, mp.x + 1, mp.y + 2, mp.w - 2, mp.h - 4, '#b4b9c4');
  const ly = mp.y + Math.round(mp.h / 2), lx0 = mp.x + 8, lx1 = mp.x + mp.w - 8, len = lx1 - lx0;
  rect(c, lx0, ly, len + 1, 1, '#24308a');
  for (let x = lx0; x <= lx1; x += 4) rect(c, x, ly + 1, 1, 1, '#24308a');
  rect(c, lx0 - 1, ly - 4, 2, 9, '#24308a'); rect(c, lx1, ly - 4, 2, 9, '#24308a');
  const mx = (wx) => Math.round(lx0 + (mod(wx, WW) / WW) * len);
  if (running) {
    const small = starSprite(9);
    for (const d of W.dstars) c.drawImage(small, mx(d.x) - 5, ly - 5);
    if (W.big.on) {
      const bs = starSprite(17);
      c.drawImage(bs, mx(W.big.x) - 8, ly - 8);
    }
    for (const p of G.players) {
      const px = mx(p.x), up = p.i === 0;
      const fi = faceIcon(p.i, p.power), col = '#ffd23f';
      const blink = p.dead && Math.floor(G.time * 6) % 2;
      if (blink) continue;
      if (up) {
        c.drawImage(fi, px - 6, ly - 25);
        for (let i = 0; i < 4; i++) rect(c, px - 3 + i, ly - 12 + i, 7 - i * 2, 1, col);
        rect(c, px - 4, ly - 13, 9, 1, '#8a6a00');
      } else {
        for (let i = 0; i < 4; i++) rect(c, px - 3 + i, ly + 11 - i, 7 - i * 2, 1, col);
        rect(c, px - 4, ly + 12, 9, 1, '#8a6a00');
        c.drawImage(fi, px - 6, ly + 13);
      }
    }
  }
  // ---- アイテムの丸い枠 ----
  const sl = slotInfo();
  pxEllipse(c, sl.x, sl.y, sl.r, sl.r, '#2a9a5c'); pxEllipse(c, sl.x, sl.y, sl.r - 3, sl.r - 3, '#ffffff');
  const stock = running && me ? me.stock : '';
  if (stock) {
    // 絵の高さの半分だけ下げて、丸枠のちょうど真ん中に置く（2倍で描く）
    const isp = itemSprite(stock);
    c.save(); c.translate(sl.x, sl.y + isp.height + 3); c.scale(2, 2); drawSpr(isp, 0, 0, 1, undefined, c); c.restore();
  }
  else { pxText(c, 'NO', sl.x, sl.y - 6, '#a07850', 1, 'center'); pxText(c, 'ITEM', sl.x, sl.y + 1, '#a07850', 1, 'center'); }
  // 拡大して画面へ
  s0.imageSmoothingEnabled = false;
  s0.setTransform(1, 0, 0, 1, 0, 0);
  // READY! の間は下の位置表示も真っ暗（ゲーム画面と一緒に明るくなる）
  if (G.running && W.readyT > 0) { c.fillStyle = `rgba(0,0,0,${readyBlack()})`; c.fillRect(0, 0, w, h); }
  s0.drawImage(sb, 0, 0, sv.width, sv.height);
}
function updateTouchUI() {
  const show = G.running && UI.cur === 'none' && lastDev === 'touch';
  const el = $('#touch');
  if (el.classList.contains('show') !== show) { el.classList.toggle('show', show); if (show) { resize(); setTimeout(touchLayout, 30); } else touchReset(); }
  if (!show) return;
  const me = G.players[G.me];
  const spinEl = $('#t-spin');
  const can = me.onGround ? !me.crouch : me.canAirSpin();
  const dim = SET.assist && !can && !me.dead;
  spinEl.classList.toggle('dim', dim);
  if (SET.assist && G.spinFlash > 0.28 && !spinEl.classList.contains('flash')) { spinEl.classList.add('flash'); setTimeout(() => spinEl.classList.remove('flash'), 360); }
}
// PCではアイテムの丸い枠をクリックしても使える
function setupSubClick() {
  sv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch') return;
    const r = sv.getBoundingClientRect(), k = (LAY.sub.tall ? 120 : SUBW) / r.width;
    const x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k, s = slotInfo();
    if (Math.hypot(x - s.x, y - s.y) <= s.r && G.running) HUM.pressed.stock = true;
  });
}

// ============================================================
//  オンライン（PeerJS + 共用サーバーの公開ルーム掲示板）
// ============================================================
const Net = {
  peer: null, conn: null, code: '', isHost: false, isPublic: true, token: '', oppName: '', inGame: false,
  boardTimer: 0, pollTimer: 0, lastRx: 0, hbTimer: 0, awake: false, waking: null, joinTimer: 0,
  send(m) { try { if (this.conn && this.conn.open) this.conn.send(m); } catch (e) { /* 無視 */ } },
  setStatus(s) { const el = $('#net-status'); if (el) el.textContent = s; },
  turn: null, turnLoading: null,
  // Metered から中継サーバーの情報をもらう（1回もらえたら使い回す。失敗しても今までどおり直接つなぐ）
  async loadTurn() {
    if (this.turn || !TURN_KEY || !TURN_APP) return;
    if (this.turnLoading) return this.turnLoading;
    this.turnLoading = (async () => {
      try {
        const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
        const tm = setTimeout(() => { if (ctrl) ctrl.abort(); }, 4000);
        const r = await fetch('https://' + TURN_APP + '.metered.live/api/v1/turn/credentials?apiKey=' + encodeURIComponent(TURN_KEY), ctrl ? { signal: ctrl.signal } : {});
        clearTimeout(tm);
        if (r.ok) {
          const list = await r.json();
          if (Array.isArray(list)) { const ok = list.filter((v) => v && v.urls); if (ok.length) this.turn = ok; }
        }
      } catch (e) { /* もらえなくても遊べる */ }
      this.turnLoading = null;
    })();
    return this.turnLoading;
  },
  peerOpts() {
    const config = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }].concat(this.turn || []) };
    if (!USE_RENDER_SERVER) return { debug: 0, config };    // PeerJS公式の無料サーバー
    return { host: SERVER_HOST, port: 443, secure: true, path: NET_PATH, debug: 0, config };
  },
  async wake() {
    if (!USE_RENDER_SERVER) return true;   // Render を使わないときは起こす必要なし
    if (this.awake) return true;
    if (this.waking) return this.waking;
    this.waking = (async () => {
      const t0 = Date.now();
      while (Date.now() - t0 < 70000) {
        try {
          const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
          const tm = setTimeout(() => ctrl && ctrl.abort(), 8000);
          const res = await fetch(SERVER_URL + '/health?t=' + Date.now(), { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
          clearTimeout(tm);
          if (res.ok) { this.awake = true; return true; }
        } catch (e) { /* 起動待ち */ }
        this.setStatus('サーバーを起こしています…（最大1分ほど）');
        await new Promise((r) => setTimeout(r, 2500));
      }
      return false;
    })();
    const ok = await this.waking; this.waking = null;
    return ok;
  },
  roomsUrl() { return SERVER_URL + NET_PATH + '/rooms'; },
  async fetchRooms() {
    if (!USE_RENDER_SERVER) return this.probeRooms();
    try {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const tm = setTimeout(() => ctrl && ctrl.abort(), 8000);
      const res = await fetch(this.roomsUrl() + '?t=' + Date.now(), { cache: 'no-store', credentials: 'omit', signal: ctrl ? ctrl.signal : undefined });
      clearTimeout(tm);
      if (!res.ok) return null;
      const d = await res.json();
      if (!d || !Array.isArray(d.rooms)) return null;
      return d.rooms.filter((r) => r && /^[0-9]{4}$/.test(String(r.code)));
    } catch (e) { return null; }
  },
  // ---- 公開ルームさがし（Renderなし）：公開ルーム用の番号に順番につないで、中の様子を聞く ----
  async probePeer() {
    if (this.probe && !this.probe.destroyed && this.probeOpen) return this.probe;
    if (this.probeWaiting) return this.probeWaiting;
    await this.loadTurn();
    if (this.probe && !this.probe.destroyed && this.probeOpen) return this.probe;
    if (this.probeWaiting) return this.probeWaiting;
    this.probeWaiting = new Promise((resolve) => {
      try { if (this.probe) this.probe.destroy(); } catch (e) { /* 無視 */ }
      this.probeOpen = false;
      let pr;
      try { pr = new Peer(this.peerOpts()); } catch (e) { this.probeWaiting = null; resolve(null); return; }
      this.probe = pr; this.probeWait = new Map();
      const tm = setTimeout(() => { this.probeWaiting = null; resolve(null); }, 10000);
      pr.on('open', () => { clearTimeout(tm); this.probeOpen = true; this.probeWaiting = null; resolve(pr); });
      pr.on('error', (err) => {
        // 「その番号の部屋はない」というエラーから、どの番号か調べる
        const m = err && err.type === 'peer-unavailable' && String(err.message || '').match(/(\d{4})\s*$/);
        if (m && this.probeWait.has(m[1])) { this.probeWait.get(m[1])(); }
      });
      pr.on('disconnected', () => { this.probeOpen = false; });
    });
    return this.probeWaiting;
  },
  closeProbe() {
    try { if (this.probe) this.probe.destroy(); } catch (e) { /* 無視 */ }
    this.probe = null; this.probeOpen = false; this.probeWaiting = null;
  },
  async probeRooms() {
    if (!this.ensurePeerLib()) return null;
    if (this.probing) return this.probing;
    this.probing = (async () => {
      const pr = await this.probePeer();
      if (!pr) return null;
      const one = (code) => new Promise((res) => {
        let done = false, c = null;
        const fin = (v) => { if (done) return; done = true; this.probeWait.delete(code); try { if (c) c.close(); } catch (e) { /* 無視 */ } res(v); };
        this.probeWait.set(code, () => fin(null));
        try { c = pr.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json', metadata: { probe: 1 } }); } catch (e) { fin(null); return; }
        c.on('open', () => { try { c.send({ t: 'info?' }); } catch (e) { fin(null); } });
        c.on('data', (d) => {
          if (d && d.t === 'info' && d.v === NET_VER) fin({ code, name: String(d.name || '名無し').slice(0, 10), players: d.players | 0, max: 2, status: d.status === 'race' ? 'race' : 'wait', stage: ALLOWED.stage.includes(d.stage) ? d.stage : 0, course: typeof d.course === 'string' ? d.course.slice(0, 8) : '' });
          else if (d && d.t === 'info') fin(null);
        });
        c.on('error', () => fin(null));
        c.on('close', () => fin(null));
        setTimeout(() => fin(null), 7000);
      });
      const list = await Promise.all(PUB_SLOTS.map(one));
      return list.filter(Boolean);
    })();
    const r = await this.probing; this.probing = null;
    return r;
  },
  async postRoom(close) {
    if (!USE_RENDER_SERVER) return;
    if (!this.isHost || !this.isPublic || !this.code) return;
    const info = { code: this.code, token: this.token, v: NET_VER };
    if (close) info.close = true;
    else Object.assign(info, { name: SET.name || '名無し', players: this.conn && this.conn.open ? 2 : 1, max: 2, course: courseLabel(), status: this.inGame ? 'race' : 'wait' });
    try { await fetch(this.roomsUrl(), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(info), credentials: 'omit', keepalive: !!close }); } catch (e) { /* 無視 */ }
  },
  startBoard() { this.stopBoard(false); if (!this.isPublic) return; this.postRoom(false); this.boardTimer = setInterval(() => this.postRoom(false), ROOM_POST_MS); },
  stopBoard(close) { clearInterval(this.boardTimer); this.boardTimer = 0; if (close) this.postRoom(true); },
  randToken() {
    const a = new Uint8Array(18);
    try { crypto.getRandomValues(a); } catch (e) { for (let i = 0; i < a.length; i++) a[i] = (Math.random() * 256) | 0; }
    return Array.from(a, (b) => (b % 36).toString(36)).join('') + Date.now().toString(36);
  },
  ensurePeerLib() { if (typeof window.Peer !== 'function') { this.setStatus('通信ライブラリを読み込めませんでした。通信環境を確認してね'); return false; } return true; },
  async host(pub) {
    if (!this.ensurePeerLib()) return;
    this.leave(false);
    this.setStatus('サーバーに接続中…');
    if (!(await this.wake())) { this.setStatus('サーバーに接続できませんでした。少し待ってもう一度試してね'); return; }
    await this.loadTurn();
    this.isHost = true; this.isPublic = !!pub; this.token = this.randToken();
    this.closeProbe();
    // Renderなしの公開ルームは 9001〜9008 番を使う（空いている番号を順番に試す）
    const slots = (!USE_RENDER_SERVER && pub) ? PUB_SLOTS.slice() : null;
    const tryMax = slots ? slots.length : 6;
    for (let tries = 0; tries < tryMax; tries++) {
      const code = slots ? slots[tries] : String(1000 + ((Math.random() * 8000) | 0));
      if (slots) this.setStatus(`公開ルーム ${code} 番をつくっています…`);
      const ok = await new Promise((resolve) => {
        const peer = new Peer(PEER_PREFIX + code, this.peerOpts());
        let done = false;
        const fin = (v) => { if (!done) { done = true; resolve(v); } };
        peer.on('open', () => { this.peer = peer; this.code = code; fin(true); });
        peer.on('error', (err) => {
          if (!done) { try { peer.destroy(); } catch (e) { /* 無視 */ } fin(err && err.type === 'unavailable-id' ? 'retry' : false); }
          else this.onPeerError(err);
        });
        setTimeout(() => { if (!done) { try { peer.destroy(); } catch (e) { /* 無視 */ } fin(false); } }, 12000);
      });
      if (ok === true) break;
      if (ok === false) { this.setStatus('部屋を作れませんでした。もう一度試してね'); this.leave(false); return; }
    }
    if (!this.peer) {
      if (slots) { this.setStatus('公開ルームがいっぱいなので、プライベートで作ります…'); return this.host(false); }
      this.setStatus('部屋を作れませんでした'); return;
    }
    this.peer.on('connection', (c) => this.onIncoming(c));
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch (e) { /* 無視 */ } });
    openLobby();
    this.startBoard();
  },
  onIncoming(c) {
    // 部屋さがしの問い合わせには、部屋の様子だけ答えて切る
    if (c.metadata && c.metadata.probe) {
      c.on('data', (d) => {
        if (d && d.t === 'info?') { try { c.send({ t: 'info', v: NET_VER, name: SET.name || '名無し', players: this.conn && this.conn.open ? 2 : 1, status: this.inGame ? 'race' : 'wait', stage: SET.stage, course: courseLabel() }); } catch (e) { /* 無視 */ } }
        setTimeout(() => { try { c.close(); } catch (e) { /* 無視 */ } }, 800);
      });
      setTimeout(() => { try { c.close(); } catch (e) { /* 無視 */ } }, 8000);
      return;
    }
    if (this.conn && this.conn.open) { c.on('open', () => { try { c.send({ t: 'full' }); } catch (e) { /* 無視 */ } setTimeout(() => c.close(), 300); }); return; }
    if (this.inGame) { c.on('open', () => { try { c.send({ t: 'full', busy: 1 }); } catch (e) { /* 無視 */ } setTimeout(() => c.close(), 300); }); return; }
    this.bindConn(c);
  },
  bindConn(c) {
    this.conn = c;
    c.on('open', () => {
      this.lastRx = Date.now();
      if (!this.isHost) this.send({ t: 'hello', name: SET.name || '名無し', v: NET_VER });
      this.startHeartbeat();
    });
    c.on('data', (d) => { this.lastRx = Date.now(); onNetMsg(d); });
    c.on('close', () => this.onClosed());
    c.on('error', () => this.onClosed());
  },
  startHeartbeat() {
    clearInterval(this.hbTimer);
    this.hbTimer = setInterval(() => {
      this.send({ t: 'ping' });
      if (this.conn && Date.now() - this.lastRx > 9000) this.onClosed();
    }, 1500);
  },
  onClosed() {
    if (!this.conn) return;
    try { this.conn.close(); } catch (e) { /* 無視 */ }
    this.conn = null; clearInterval(this.hbTimer);
    if (G.running && G.mode === 'online') {
      G.running = false; G.mode = 'menu'; W.state = 'menu'; this.inGame = false;
      toast('相手との接続が切れました');
      if (this.isHost) { openLobby(); this.postRoom(false); } else { this.leave(true); showScreen('s-online'); onlineEnter(); }
      resetWorld();
      return;
    }
    if (this.isHost) { renderLobby(); this.postRoom(false); toast('ゲストが退出しました'); }
    else { this.leave(true); showScreen('s-online'); onlineEnter(); toast('ホストとの接続が切れました'); }
  },
  onPeerError(err) {
    const t = err && err.type;
    if (t === 'peer-unavailable') { this.setStatus('その部屋は見つかりませんでした'); clearTimeout(this.joinTimer); this.leave(false); if (this.onJoinFail) this.onJoinFail(); }
    else if (t === 'network' || t === 'server-error' || t === 'socket-error') this.setStatus('サーバーとの通信でエラーが起きました');
  },
  async join(code, quiet) {
    if (!this.ensurePeerLib()) return false;
    code = String(code || '').replace(/\D/g, '');
    if (!/^[0-9]{4}$/.test(code)) { this.setStatus('部屋番号は4桁の数字だよ'); return false; }
    this.leave(false);
    if (!quiet) this.setStatus('サーバーに接続中…');
    if (!(await this.wake())) { this.setStatus('サーバーに接続できませんでした'); return false; }
    await this.loadTurn();
    this.isHost = false; this.code = code;
    return new Promise((resolve) => {
      let done = false;
      const fin = (v) => { if (!done) { done = true; clearTimeout(this.joinTimer); this.onJoinFail = null; resolve(v); } };
      this.onJoinFail = () => fin(false);
      const peer = new Peer(this.peerOpts());
      this.peer = peer;
      peer.on('open', () => {
        this.setStatus(`部屋 ${code} に接続中…`);
        const c = peer.connect(PEER_PREFIX + code, { reliable: true, serialization: 'json' });
        this.bindConn(c);
        this.onWelcome = (ok) => fin(ok);
      });
      peer.on('error', (err) => { this.onPeerError(err); fin(false); });
      this.joinTimer = setTimeout(() => { if (!done) { this.setStatus('接続できませんでした（部屋が見つからないか、満員です）'); this.leave(false); fin(false); } }, 12000);
    });
  },
  async quick() {
    this.setStatus('空いている部屋を探しています…');
    if (!(await this.wake())) { this.setStatus('サーバーに接続できませんでした'); return; }
    const rooms = (await this.fetchRooms()) || [];
    const cand = rooms.filter((r) => r.status !== 'race' && (r.players | 0) < (r.max | 0 || 2)).slice(0, 6);
    for (const r of cand) {
      this.setStatus(`部屋 ${r.code} に入ってみます…`);
      if (await this.join(r.code, true)) return;
    }
    this.setStatus('空いている部屋がないので、公開ルームを作りました');
    await this.host(true);
  },
  leave(sendBye) {
    clearTimeout(this.joinTimer); clearInterval(this.hbTimer);
    if (this.isHost) this.stopBoard(true);
    if (sendBye) this.send({ t: 'bye' });
    try { if (this.conn) this.conn.close(); } catch (e) { /* 無視 */ }
    try { if (this.peer) this.peer.destroy(); } catch (e) { /* 無視 */ }
    this.conn = null; this.peer = null; this.code = ''; this.inGame = false; this.oppName = '';
    this.closeProbe();
  },
  inviteUrl() { const base = INVITE_URL || (location.origin + location.pathname); return base + '?room=' + this.code; },
};
function onNetMsg(m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  switch (m.t) {
    case 'ping': break;
    case 'hello':
      if (!Net.isHost) break;
      Net.oppName = String(m.name || 'ゲスト').slice(0, 10);
      if (m.v !== NET_VER) { Net.send({ t: 'full', ver: 1 }); break; }
      Net.send({ t: 'welcome', name: SET.name || '名無し', rules: lobbyRules(), code: Net.code, pub: Net.isPublic });
      renderLobby(); Net.postRoom(false); sfx('ok');
      break;
    case 'welcome':
      Net.oppName = String(m.name || 'ホスト').slice(0, 10);
      Net.isPublic = !!m.pub;
      if (m.rules) applyLobbyRules(m.rules);
      openLobby(); sfx('ok');
      if (Net.onWelcome) { Net.onWelcome(true); Net.onWelcome = null; }
      break;
    case 'full':
      Net.setStatus(m.ver ? 'バージョンが違うため入れませんでした（ページを再読み込みしてね）' : m.busy ? 'その部屋は対戦中です' : 'その部屋は満員です');
      Net.leave(false);
      if (Net.onWelcome) { Net.onWelcome(false); Net.onWelcome = null; }
      break;
    case 'rules': if (!Net.isHost && m.rules) { applyLobbyRules(m.rules); renderLobby(); } break;
    case 'start':
      if (Net.isHost) break;
      if (m.rules) applyLobbyRules(m.rules);
      Net.inGame = true;
      startMatch('online', lobbyRules(), false);
      break;
    case 'lobby':
      if (!Net.isHost) { G.running = false; G.mode = 'menu'; W.state = 'menu'; Net.inGame = false; resetWorld(); openLobby(); bgmPlay('title'); }
      break;
    case 'fade':
      // ホストがステージを選んだ（試合の前）：一緒に暗くなる。真っ暗のまま、ホストからの開始を待つ
      if (!Net.isHost && !G.running) startFade(+m.w || 0, +m.d || GAME.FADE_OUT);
      break;
    case 'picking':
      // ホストが最初のステージを選んでいる
      if (!Net.isHost && UI.cur === 's-lobby') { const msg = $('#lobby-msg'); if (msg) msg.textContent = m.off ? '' : 'ホストがステージを選んでいます…'; }
      break;
    case 'ps': if (Net.isHost && G.running) G.players[1].applyNet(m.p); break;
    case 'ws': if (!Net.isHost && G.running) guestApplySnapshot(m); break;
    case 'ev': if (!Net.isHost && G.running) worldEvent(m.e); break;
    case 'rq': if (Net.isHost && G.running && m.m && typeof m.m === 'object') { m.m.i = 1; hostHandle(m.m); } break;
    case 'hit': if (G.running) { const me = G.players[G.me]; if (me && me.local && ['stomp', 'pound', 'fire', 'boom', 'star', 'bump'].includes(m.k)) me.applyHit(m.k, clamp(m.n | 0, 1, 3), +m.fx || 0); } break;
    case 'fb': if (G.running) { const o = m.o === 1 ? 1 : 0; if (!G.players[o].local) W.fbs.push({ o, x: +m.x || 0, y: +m.y || 0, vx: +m.vx || 0, vy: +m.vy || 0, t: 0 }); } break;
    case 'bye': Net.onClosed(); break;
  }
}
function lobbyRules() { return { stars: SET.stars, wins: SET.wins, lives: SET.lives, stage: SET.stage, course: SET.course }; }
function applyLobbyRules(r) {
  if (ALLOWED.course.includes(r.course)) SET.course = r.course;
  if (ALLOWED.stars.includes(r.stars)) SET.stars = r.stars;
  if (ALLOWED.wins.includes(r.wins)) SET.wins = r.wins;
  if (ALLOWED.lives.includes(r.lives)) SET.lives = r.lives;
  if (ALLOWED.stage.includes(r.stage)) SET.stage = r.stage;
  refreshSegs();
  if (!G.running && STAGE_NO !== SET.stage) loadStage(SET.stage);
}

// ============================================================
//  画面（メニュー）
// ============================================================
const UI = { cur: 's-title', back: [], focus: -1 };
function showScreen(id) {
  $$('.screen').forEach((s) => s.classList.remove('active'));
  if (id !== 'none') { const el = document.getElementById(id); if (el) el.classList.add('active'); }
  UI.cur = id; UI.focus = -1;
  const ae = document.activeElement; if (ae && ae.tagName === 'BUTTON') ae.blur();
  $$('.focus').forEach((e) => e.classList.remove('focus'));
  if (id !== 's-online') { clearInterval(Net.pollTimer); Net.pollTimer = 0; if (!Net.peer) Net.closeProbe(); }
}
function go(id) { UI.back.push(UI.cur); showScreen(id); }
function menuBack() {
  if (FADE.on) return;   // 暗転中は何もしない
  if (UI.cur === 's-pause') { resume(); return; }
  if (UI.cur === 's-lobby') { leaveLobby(); return; }
  if (UI.cur === 's-result') return;
  if (UI.cur === 's-stage' && STAGE_SEL.inGame) return;   // 試合の途中のステージ選択はもどれない
  const b = document.querySelector(`#${UI.cur} [data-back]`);
  if (b) b.click();
}
function focusables() {
  if (UI.cur === 'none') return [];
  return $$(`#${UI.cur} button, #${UI.cur} input`).filter((e) => !e.disabled && e.offsetParent !== null);
}
function menuMove(d) {
  const f = focusables(); if (!f.length) return;
  UI.focus = (UI.focus + d + f.length) % f.length;
  f.forEach((e) => e.classList.remove('focus'));
  const el = f[UI.focus]; el.classList.add('focus');
  try { el.scrollIntoView({ block: 'nearest' }); } catch (e) { /* 無視 */ }
  sfx('select');
}
function menuPress() {
  if (FADE.on) return;
  const f = focusables(); const el = f[UI.focus];
  if (!el) { menuMove(1); return; }
  if (el.tagName === 'INPUT') el.focus(); else el.click();
}
function menuKey(e) {
  if (UI.cur === 'none') { if (e.code === 'Escape' || e.code === 'KeyP') onPauseKey(); return; }
  if (e.code === 'ArrowDown' || e.code === 'ArrowRight') { menuMove(1); e.preventDefault(); }
  else if (e.code === 'ArrowUp' || e.code === 'ArrowLeft') { menuMove(-1); e.preventDefault(); }
  else if ((e.code === 'Enter' || e.code === 'Space') && UI.focus >= 0) { menuPress(); e.preventDefault(); }
  else if (e.code === 'Escape') menuBack();
}
function toast(s) {
  const t = $('#toast'); t.textContent = s; t.classList.add('show');
  clearTimeout(toast.tm); toast.tm = setTimeout(() => t.classList.remove('show'), 2400);
}
// ルールの選びかた（◀ ▶ で切り替える。値と表示）
const OPTS = {
  cpuLv: { name: 'CPUの強さ', list: [[0, '弱い'], [1, '普通'], [2, '強い']] },
  wins: { name: '先取ラウンド', list: [[1, '1回'], [2, '2回'], [3, '3回']] },
  stars: { name: '勝利に必要なスター', list: [[3, '3個'], [5, '5個'], [10, '10個']] },
  lives: { name: '残機', list: [[0, '∞'], [3, '3'], [5, '5']] },
  course: { name: 'コース', list: [[0, '毎回選ぶ'], [1, 'ランダム']] },
};
function courseLabel() { return SET.course === 1 ? 'ランダム' : '毎回選ぶ'; }
// ルールの切り替え（CPU・テストプレイ・ロビーで共通。CPUのつよさはCPU戦だけ）
function buildRules() {
  const row = (k) => `<div class="opt" data-key="${k}"><span class="lbl">${OPTS[k].name}</span><button class="arr" data-d="-1" aria-label="まえ">◀</button><span class="val"></span><button class="arr" data-d="1" aria-label="つぎ">▶</button></div>`;
  $$('.rules').forEach((r) => {
    const keys = (r.dataset.scope === 'cpu' ? ['cpuLv'] : []).concat(['wins', 'stars', 'lives', 'course']);
    r.innerHTML = keys.map(row).join('');
  });
}
// ステージ選択のアイコン（ステージの絵を小さくしたもの。起動時に1回だけ作る）
const STAGE_THUMBS = [];
function makeStageThumbs() {
  const keep = STAGE_NO;
  for (let n = 0; n < STAGES.length; n++) {
    loadStage(n);
    W.liftT = 0; W.mech = mechAt(0);
    G.camX = mod(((PIPE_COLS[0] + PIPE_COLS[1]) / 2 + 1) * TILE - VIEW_W / 2, WW);
    try { render(); } catch (e) { /* 絵が作れなくても続行 */ }
    const c = document.createElement('canvas'); c.width = 128; c.height = 104;
    const x = c.getContext('2d'); x.imageSmoothingEnabled = true; x.drawImage(buf, 0, 0, BW, BH, 0, 0, 128, 104);
    let url = ''; try { url = c.toDataURL(); } catch (e) { url = ''; }
    STAGE_THUMBS[n] = url;
  }
  loadStage(keep);
}
// ステージ選択画面：inGame＝試合の途中（次のラウンドのステージを選ぶ。もどれない）
const STAGE_SEL = { mode: 'cpu', inGame: false };
function buildStageList() {
  $('#stage-list').innerHTML = STAGES.map((st, n) => `<button class="stage-pick" data-stage="${n}">${STAGE_THUMBS[n] ? `<img src="${STAGE_THUMBS[n]}" alt="" draggable="false">` : '<span class="noimg"></span>'}<span class="snm">${st.name}<br>${st.sub}</span></button>`).join('');
}
function openStageSelect(inGame, round) {
  STAGE_SEL.inGame = !!inGame;
  if (inGame) STAGE_SEL.mode = G.mode;
  buildStageList();
  $('#stage-title').textContent = inGame ? 'ROUND ' + (round || W.round + 1) : 'ステージを選ぶ';
  $('#stage-back').style.display = inGame ? 'none' : '';
  $$('#stage-list .stage-pick').forEach((b) => b.classList.toggle('last', Number(b.dataset.stage) === STAGE_NO && !!inGame));
  if (inGame) showScreen('s-stage'); else go('s-stage');
}
// コースに合わせて始める（ランダムならすぐ。毎回選ぶならステージ選択へ）
function beginMatch(mode) {
  STAGE_SEL.mode = mode; STAGE_SEL.inGame = false;
  if (SET.course === 1) { pickStage(randomStage(-1), true); return; }   // ランダム：待たずにすぐ暗くなる
  if (mode === 'online') Net.send({ t: 'picking' });
  openStageSelect(false);
}
// ステージを選んだら：1秒そのまま → 1秒で暗くなる → 真っ暗になったら始める（READY! 画面へ）
//  noWait：ランダムの時は待たずに暗くなり始める
function pickStage(n, noWait) {
  if (!ALLOWED.stage.includes(n) || FADE.on) return;
  SET.stage = n; saveSettings();
  $$('#stage-list .stage-pick').forEach((b) => b.classList.toggle('picked', Number(b.dataset.stage) === n));
  const w = noWait ? 0 : GAME.FADE_WAIT;
  if (STAGE_SEL.inGame) {
    if (G.running && G.host && W.state === 'select') hostNextRound(n, w);   // ステージ選択の画面は、真っ暗になってから閉じる
    return;
  }
  const rules = Object.assign(lobbyRules(), { stage: n });
  if (STAGE_SEL.mode === 'online') {
    if (!Net.isHost || !Net.conn || !Net.conn.open) { openLobby(); return; }
    Net.send({ t: 'fade', w, d: GAME.FADE_OUT });   // 子機も一緒に暗くする
    startFade(w, GAME.FADE_OUT, () => {
      if (!Net.isHost || !Net.conn || !Net.conn.open) { clearFade(); openLobby(); return; }
      UI.back = [];
      Net.inGame = true; Net.postRoom(false);
      Net.send({ t: 'start', rules });
      startMatch('online', rules, true);
    });
  } else {
    const mode = STAGE_SEL.mode;
    startFade(w, GAME.FADE_OUT, () => { UI.back = []; startMatch(mode, rules, true); });
  }
}
function refreshSegs() {
  $$('.seg[data-key]').forEach((seg) => {
    const k = seg.dataset.key, v = SET[k];
    seg.querySelectorAll('button').forEach((b) => {
      const bv = typeof DEF[k] === 'boolean' ? b.dataset.v === '1' : Number(b.dataset.v);
      b.classList.toggle('on', bv === v);
    });
  });
  const pub = $('#net-pub');
  if (pub) pub.querySelectorAll('button').forEach((b) => b.classList.toggle('on', (b.dataset.v === '1') === SET.netPublic));
  // ◀ ▶ のルール
  $$('.opt[data-key]').forEach((o) => {
    const k = o.dataset.key, it = OPTS[k] && OPTS[k].list.find((a) => a[0] === SET[k]);
    o.querySelector('.val').textContent = it ? it[1] : '';
  });
}
function setupMenus() {
  buildRules();
  document.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    audioUnlock();
    // ◀ ▶ でルールを切り替える
    const opt = b.closest('.opt[data-key]');
    if (opt) {
      if (opt.classList.contains('locked') || !b.dataset.d) return;
      const k = opt.dataset.key, list = OPTS[k].list.map((a) => a[0]);
      let ix = list.indexOf(SET[k]); if (ix < 0) ix = 0;
      ix = (ix + (b.dataset.d === '-1' ? -1 : 1) + list.length) % list.length;
      SET[k] = list[ix]; saveSettings(); refreshSegs(); sfx('select');
      if (opt.closest('#s-lobby') && Net.isHost) { Net.send({ t: 'rules', rules: lobbyRules() }); Net.postRoom(false); }
      return;
    }
    // ステージ選択
    const sp = b.closest('.stage-pick');
    if (sp) { sfx('ok'); pickStage(Number(sp.dataset.stage)); return; }
    const seg = b.closest('.seg[data-key]');
    if (seg) {
      if (seg.classList.contains('locked')) return;
      const k = seg.dataset.key;
      SET[k] = typeof DEF[k] === 'boolean' ? b.dataset.v === '1' : Number(b.dataset.v);
      saveSettings(); refreshSegs(); sfx('select');
      if (k === 'stage' && !G.running) loadStage(SET.stage);   // うしろの背景もそのステージに
      if (seg.closest('#s-lobby') && Net.isHost) { Net.send({ t: 'rules', rules: lobbyRules() }); Net.postRoom(false); }
      return;
    }
    if (b.closest('#net-pub')) { SET.netPublic = b.dataset.v === '1'; saveSettings(); refreshSegs(); sfx('select'); return; }
    if (b.hasAttribute('data-back')) {
      sfx('select'); const prev = UI.back.pop() || 's-title';
      if (UI.cur === 's-online') Net.leave(false);
      if (UI.cur === 's-stage' && STAGE_SEL.mode === 'online') { Net.send({ t: 'picking', off: 1 }); openLobby(); return; }
      showScreen(prev); return;
    }
    const act = b.dataset.act;
    if (!act) return;
    sfx('ok');
    switch (act) {
      case 'cpu': go('s-cpu'); break;
      case 'online': go('s-online'); onlineEnter(); break;
      case 'settings': go('s-settings'); break;
      case 'howto': go('s-howto'); break;
      case 'test': go('s-test'); break;
      case 'cpu-start': beginMatch('cpu'); break;
      case 'test-start': beginMatch('test'); break;
      case 'resume': resume(); break;
      case 'quit': UI.back = []; quitToTitle(); break;
      case 'again':
        if (isOffline()) { const md = G.mode; G.running = false; W.state = 'menu'; UI.back = ['s-title']; showScreen(md === 'test' ? 's-test' : 's-cpu'); beginMatch(md); }
        else { G.running = false; G.mode = 'menu'; W.state = 'menu'; Net.inGame = false; resetWorld(); if (Net.isHost) { Net.send({ t: 'lobby' }); Net.postRoom(false); } openLobby(); bgmPlay('title'); }
        break;
    }
  });
  // オンライン画面
  const nm = $('#net-name'); nm.value = SET.name;
  nm.addEventListener('change', () => { SET.name = nm.value.replace(/[<>]/g, '').trim().slice(0, 10); nm.value = SET.name; saveSettings(); });
  $('#net-quick').addEventListener('click', () => { saveName(); Net.quick(); });
  $('#net-host').addEventListener('click', () => { saveName(); Net.host(SET.netPublic); });
  $('#net-join').addEventListener('click', () => { saveName(); Net.join($('#net-code').value); });
  $('#net-refresh').addEventListener('click', () => refreshRooms());
  $('#net-code').addEventListener('input', (e) => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); });
  $('#net-rooms').addEventListener('click', (e) => { const r = e.target.closest('.room'); if (r && !r.disabled) { saveName(); Net.join(r.dataset.code); } });
  // ロビー
  $('#lobby-start').addEventListener('click', () => {
    if (!Net.isHost || !Net.conn || !Net.conn.open) return;
    UI.back = ['s-lobby'];
    beginMatch('online');   // ランダムならすぐ始まる。毎回選ぶならホストがステージを選ぶ
  });
  $('#lobby-leave').addEventListener('click', () => leaveLobby());
  $('#lobby-copy').addEventListener('click', async () => {
    const url = Net.inviteUrl();
    try { await navigator.clipboard.writeText(url); toast('招待リンクをコピーしました'); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = url; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); toast('招待リンクをコピーしました'); } catch (e2) { toast(url); } ta.remove(); }
  });
  refreshSegs();
}
function saveName() { const nm = $('#net-name'); SET.name = nm.value.replace(/[<>]/g, '').trim().slice(0, 10); nm.value = SET.name; saveSettings(); }
async function onlineEnter() {
  refreshSegs();
  Net.setStatus(USE_RENDER_SERVER ? 'サーバーを確認中…' : '公開ルームを探しています…');
  const ok = await Net.wake();
  if (UI.cur !== 's-online') return;
  if (USE_RENDER_SERVER) Net.setStatus(ok ? 'サーバーに繋がりました！' : 'サーバーに接続できませんでした。もう一度開いてね');
  if (!ok) return;
  await refreshRooms();
  if (!USE_RENDER_SERVER && UI.cur === 's-online' && !Net.peer) Net.setStatus('部屋を作るか、番号・公開ルームから入ってね');
  clearInterval(Net.pollTimer);
  Net.pollTimer = setInterval(() => { if (UI.cur === 's-online' && !Net.peer) refreshRooms(); }, ROOM_POLL_MS);
}
async function refreshRooms() {
  const box = $('#net-rooms');
  const rooms = await Net.fetchRooms();
  if (UI.cur !== 's-online') return;
  if (!rooms) { box.innerHTML = '<p class="empty">一覧を取得できませんでした</p>'; return; }
  if (!rooms.length) { box.innerHTML = '<p class="empty">公開ルームはまだありません</p>'; return; }
  box.innerHTML = '';
  for (const r of rooms) {
    const busy = r.status === 'race', full = (r.players | 0) >= (r.max | 0 || 2);
    const b = document.createElement('button');
    b.className = 'room'; b.dataset.code = r.code; b.disabled = busy || full;
    const stg = r.course ? String(r.course) : (typeof r.stage === 'number' && STAGES[r.stage] ? STAGES[r.stage].name : '');
    const nm = document.createElement('span'); nm.textContent = `${String(r.name || '名無し').slice(0, 16)}  ${r.players | 0}/${r.max | 0 || 2}  ${String(stg).slice(0, 8)}`;
    const st = document.createElement('span'); st.className = 'st' + (busy || full ? ' busy' : ''); st.textContent = busy ? '対戦中' : full ? '満員' : '待機中';
    b.appendChild(nm); b.appendChild(st); box.appendChild(b);
  }
}
function openLobby() { showScreen('s-lobby'); renderLobby(); }
function renderLobby() {
  $('#lobby-code').textContent = Net.code || '----';
  const kind = $('#lobby-kind'); kind.textContent = Net.isPublic ? '公開' : 'プライベート'; kind.classList.toggle('priv', !Net.isPublic);
  const connected = !!(Net.conn && Net.conn.open);
  const hostName = Net.isHost ? (SET.name || '名無し') : (Net.oppName || 'ホスト');
  const guestName = Net.isHost ? (connected ? Net.oppName || 'ゲスト' : '') : (SET.name || '名無し');
  const list = $('#lobby-list'); list.innerHTML = '';
  const li1 = document.createElement('li'); li1.innerHTML = '<span></span><span>1P・ホスト</span>'; li1.firstChild.textContent = hostName; list.appendChild(li1);
  const li2 = document.createElement('li');
  if (guestName) { li2.innerHTML = '<span></span><span>2P</span>'; li2.firstChild.textContent = guestName; }
  else { li2.className = 'empty'; li2.textContent = '相手を待っています…'; }
  list.appendChild(li2);
  $$('#s-lobby .seg, #s-lobby .opt').forEach((s) => s.classList.toggle('locked', !Net.isHost));
  const start = $('#lobby-start');
  start.style.display = Net.isHost ? '' : 'none';
  start.disabled = !connected;
  $('#lobby-msg').textContent = Net.isHost ? (connected ? '揃いました！スタートを押してね' : '部屋番号か招待リンクを相手に送ってね') : 'ホストのスタートを待っています…';
  refreshSegs();
}
function leaveLobby() {
  Net.leave(true);
  UI.back = ['s-title'];
  showScreen('s-online'); onlineEnter();
}
function checkInvite() {
  let code = '';
  try { const u = new URL(location.href); code = (u.searchParams.get('room') || '').replace(/\D/g, ''); if (code) { u.searchParams.delete('room'); history.replaceState(null, '', u.pathname + (u.search || '') + u.hash); } } catch (e) { code = ''; }
  if (/^[0-9]{4}$/.test(code)) {
    UI.back = ['s-title']; showScreen('s-online');
    $('#net-code').value = code;
    Net.setStatus('招待リンクの部屋に入ります…');
    Net.join(code);
  }
}

// ============================================================
//  起動
// ============================================================
function frame(ts) {
  const t = ts / 1000;
  let dt = frame.last ? t - frame.last : 0; frame.last = t;
  if (dt > 0.1) dt = 0.1;
  pollInput();
  frame.acc += dt;
  let n = 0;
  while (frame.acc >= STEP && n < 14) { update(STEP); frame.acc -= STEP; n++; }
  if (n >= 14) frame.acc = 0;
  render();
  requestAnimationFrame(frame);
}
frame.acc = 0; frame.last = 0;
function boot() {
  loadStage(SET.stage);
  makeStageThumbs();
  resize(); setupTouch(); setupMenus(); setupSubClick(); drawLogo();
  document.addEventListener('pointerdown', () => audioUnlock(), { passive: true });
  checkInvite();
  requestAnimationFrame(frame);
}
boot();
