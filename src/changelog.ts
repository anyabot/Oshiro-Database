// Hand-written change log: new castle girls and site features only (no fixes, no data refreshes).
// Add a release at the top; `date` is its identity and what the once-per-update popup remembers.
import type { Lang } from "./i18n";

export type ChangeKind = "unit" | "feature";
type Localized = Record<Lang, string>;

export interface ChangeEntry {
  kind: ChangeKind;
  text: Localized;
}

export interface Release {
  /** ISO date, newest first. */
  date: string;
  title: Localized;
  entries: ChangeEntry[];
}

const unit = (en: string, ja: string): ChangeEntry => ({ kind: "unit", text: { en, ja } });
const feature = (en: string, ja: string): ChangeEntry => ({ kind: "feature", text: { en, ja } });

export const RELEASES: Release[] = [
  {
    date: "2026-12-29",
    title: { en: "Five New Year castle girls and Kinoshita Tokichiro", ja: "正月の新城娘5人と木下藤吉郎" },
    entries: [
      unit("[New Year] Echizen-Ono Castle", "[正月]越前大野城"),
      unit("[New Year] Nijo Palace", "[正月]二条御所"),
      unit("[New Year] Naval Port Maizuru", "[正月]軍港 舞鶴"),
      unit("[New Year] Hachigamine Castle", "[正月]蜂ヶ峰城"),
      unit("[New Year] Kyoto Shinjo", "[正月]京都新城"),
      unit("Kinoshita Tokichiro", "木下藤吉郎"),
    ],
  },
  {
    date: "2026-12-22",
    title: { en: "Three new castle girls and what a transformation changes", ja: "新城娘3人と変身による変化" },
    entries: [
      unit("Ganjaku Castle", "岩石城"),
      unit("Otomo Clan Residence", "大友氏館"),
      unit("Kokokuji Castle", "興国寺城"),
      feature("Castle girls who transform now show only what the transformation adds and removes, for the renovation you are viewing.",
        "変身する城娘のページで、選択中の改築段階ごとに、変身で追加される効果となくなる効果だけを表示するようにしました。"),
      feature("Hits per attack are shown for stratagems, transformed states and ambush units.",
        "計略・変身後・伏兵の「1回の攻撃のヒット数」を表示するようにしました。"),
      feature("Gun'yū Kakkyo lists every battle separately, each with its own name, dates and banner.",
        "群雄割拠を合戦ごとに分け、それぞれの名前・開催期間・バナーを表示するようにしました。"),
    ],
  },
  {
    date: "2026-12-11",
    title: { en: "Battle sprites", ja: "戦闘ドット" },
    entries: [
      feature("Each castle girl's Images tab shows her battle sprite, moving: standing, attacking and walking, plus her switched-weapon form and her Kai Ni sprite where she has them.",
        "城娘ページの「画像」タブに戦闘ドットを追加。待機・攻撃・歩きのアニメーションを表示し、武器切替後や改弐でドットが変わる城娘はそれも表示します。"),
    ],
  },
  {
    date: "2026-12-10",
    title: { en: "Japanese pages have their own address", ja: "日本語ページのアドレス" },
    entries: [
      feature("The Japanese site now lives under /ja/ (for example /ja/units/1), so a shared link opens in the language it was sent in.",
        "日本語版は /ja/ 以下のアドレスになりました（例: /ja/units/1）。共有したリンクは同じ言語で開きます。"),
      feature("On a first visit the site follows your browser's language; if it prefers the other one, a line under the bar offers to switch, once.",
        "初回はブラウザの言語に合わせて表示します。別の言語が優先されている場合は、上部に一度だけ切り替えの案内が出ます。"),
      feature("Settings (the gear in the bar) holds the language, plus motion, high contrast and a switch to hide internal IDs; these apply on every hub site.",
        "設定 (上部の歯車) に言語、アニメーション、ハイコントラスト、内部IDの表示切り替え。アニメーションなどの設定は他のハブサイトと共通です。"),
      feature("Castle girl list: Rarity and Weapon come first; the other filters are under More filters, which opens by itself when one of them is set. On phones the filters start closed, so the list is on the first screen.",
        "城娘一覧: レア度と武器を先に表示し、他の絞り込みは「その他の絞り込み」にまとめました (使用中は自動で開きます)。スマホでは絞り込みが閉じた状態で始まり、一覧がすぐ見えます。"),
      feature("A castle girl opened from the list has Previous / Next (and the ← → keys) through that list in its order, and a way back to where you left it.",
        "一覧から開いた城娘ページに「前へ・次へ」(← → キー) と一覧へ戻るリンク。一覧の並び順のまま移動できます。"),
      feature("Castle girls added in the last 14 days carry a New ribbon in the list, and the menu marks updates you have not read.",
        "追加から14日以内の城娘に「新着」リボン。未読の更新があるとメニューに印が付きます。"),
      feature("English titles use a serif typeface, and the game's art sits faintly under the top of each page (off with High contrast).",
        "各ページの上部にゲームの絵をうっすら表示します (ハイコントラストではオフ)。"),
    ],
  },
  {
    date: "2026-12-03",
    title: { en: "Christmas castle girls, the Aigis warriors and a new home page", ja: "聖夜の城娘・アイギス戦士と新しいホーム" },
    entries: [
      unit("[Christmas] Neuschwanstein Castle", "[聖夜]ノイシュヴァンシュタイン城"),
      unit("[Christmas] Château d'Ussé", "[聖夜]ユッセ城"),
      unit("Imlau, Singer of Life", "生命を謳う者 イムラウ"),
      unit("[Frost Drake Girl] Furis", "【フロストドレイク娘】フリス"),
      unit("R'lyeh, Stone City", "石造都市ルルイエ"),
      feature("New home page with story art, current events over their stage maps, and a picture card for every section.",
        "ストーリーの絵を使った新しいホーム。開催中のイベントはステージマップ付き、各コンテンツは画像カードに。"),
      feature("On wide screens, every page is in a sidebar that can be folded to icons.",
        "ワイド画面では全ページをサイドバーに表示 (アイコンだけに畳めます)。"),
      feature("Quick search (Ctrl+K or /) for castle girls, equipment, stages and pages, in English or Japanese.",
        "クイック検索 (Ctrl+K または /): 城娘・武器・ステージ・ページを英語でも日本語でも。"),
      feature("Castle girls: the search box takes keywords, e.g. w:bow r>=6 t:summer buff:atk>=50 for ★6+ Bow summer castle girls that give 50+ ATK. Weapon, rarity, tag, terrain, region, renovation, cost, date added, voice actor and effects (who they reach, from skill or stratagem), with - to leave out and or / brackets to combine. \"Search syntax\" under the box lists every keyword, and quick search lists the matching castle girls in its popup.",
        "城娘一覧の検索欄でキーワード検索ができるように。例: w:弓 r>=6 t:夏 buff:atk>=50 で攻撃50以上を与える★6以上の弓の夏城娘。武器・レア度・特性・城属性・地域・改築・コスト・追加日・声優・効果 (対象、特技・計略の別) に対応し、- で除外、or と括弧で組み合わせ。検索欄の下の「検索構文」に全キーワード、クイック検索でも一致する城娘を表示。"),
      feature("Hovering a link to a castle girl or a piece of equipment shows a small card with its main facts.",
        "城娘や武器へのリンクにマウスを乗せると、主な情報を小さなカードで表示。"),
      feature("Equipment is shown the way the game's equipment screen shows it: animated, held by the stand-in figure of its weapon type. Each weapon also lists the castle girl it comes with or gives a bonus to.",
        "武器はゲームの装備画面と同じく、武器種ごとの確認用キャラが持ったアニメーションで表示。入手元の城娘や特効対象の城娘も表示。"),
      feature("Castle girl hover cards show the weapon and castle-type icons.",
        "城娘のホバーカードに武器種と城属性のアイコンを表示。"),
    ],
  },
  {
    date: "2026-11-29",
    title: { en: "Phone menu and castle girl list", ja: "スマホメニューと城娘一覧" },
    entries: [
      feature("On phones, the site's pages open from a menu button instead of a sideways-scrolling bar.",
        "スマホでは、ページ一覧をメニューボタンから開けるように。"),
      feature("Castle girl list: new tiles with the ID beside the name, and a sort menu (newest first / by ID).",
        "城娘一覧: 名前の横にIDを表示する新しいカードと、並び順メニュー(新しい順・ID順)。"),
    ],
  },
  {
    date: "2026-11-25",
    title: { en: "Buff stacking", ja: "バフの重複" },
    entries: [
      feature("Buff ranking and team builder follow the game's stacking groups: plain % buffs compete only within one group (equipment abilities, formation specialties, possession, giantification, everything else) and multiply across groups.",
        "バフランキングと編成がゲームの重複グループに対応: 単純な%バフは同じグループ内(装備効果・編成特技・所持・巨大化・その他)では最大値のみ、グループ間では乗算。"),
    ],
  },
  {
    date: "2026-11-24",
    title: { en: "Wild Serpent Oka Castle and the update list", ja: "[荒蛇]岡城と更新履歴" },
    entries: [
      unit("[Wild Serpent] Oka Castle", "[荒蛇]岡城"),
      feature("This update list, with a short note of what's new after each update.", "更新履歴ページと、更新後に一度だけ出る新着情報。"),
      feature("Castle girl page: her ambush units with their sprites, stats and effects.", "城娘ページ: 伏兵ユニットのドット絵・ステータス・効果。"),
      feature("Buff ranking now covers special attacks, stratagem special attacks, ambush units and weapons.", "バフランキングに特殊攻撃・計略の特殊攻撃・伏兵・武器の効果を追加。"),
      feature("Buff ranking: equipment abilities (enemy debuffs such as range or ATK down, and the wielder's own buffs) as their own source.",
        "バフランキング: 装備の効果 (敵の射程・攻撃低下などの弱体と、装備した城娘自身の強化) を出典「装備」で追加。"),
    ],
  },
  {
    date: "2026-11-22",
    title: { en: "Voice actors", ja: "声優" },
    entries: [
      feature("Voice actor filter on the castle girl list, buff ranking and team builder; the CV on a castle girl's page lists her voice actor's other castle girls.",
        "城娘一覧・バフランキング・編成で声優の絞り込み。城娘ページのCVから同じ声優の城娘へ。"),
      feature("Buff ranking: DEF-ignoring attacks (防御無視) from special attacks, stratagems and skills.",
        "バフランキング: 特殊攻撃・計略・特技の防御無視攻撃。"),
    ],
  },
  {
    date: "2026-11-18",
    title: { en: "Team builder and collection", ja: "編成と所持城娘" },
    entries: [
      feature("Team builder: pick a castle girl and see who buffs her most (attack, defence and utility such as Ki and cooldowns).",
        "編成: 城娘を選ぶと、攻撃・防御・気や再使用時間などのバフが大きい城娘を提案。"),
      feature("Collection tracker: mark the castle girls you own and their renovation, or import them from screenshots.",
        "所持城娘: 所持と改築段階を記録。スクリーンショットからの読み込みにも対応。"),
      feature("Battle dialogue of 111 stages, shown with the stage story.", "111ステージの戦闘中会話をステージのストーリーと一緒に表示。"),
    ],
  },
  {
    date: "2026-11-17",
    title: { en: "Story", ja: "ストーリー" },
    entries: [
      unit("[Spirit Guard] Dazaifu", "[霊衛]大宰府"),
      unit("[Ruin Dance] Nobeoka Castle", "[崩舞]延岡城"),
      unit("[Loyal Blade] Sawayama Castle", "[忠刃]佐和山城"),
      unit("[Un'yo] Kagoshima Castle", "[雲耀]鹿児島城"),
      feature("Story page with a scene player: quest stories, event cutscenes (Tenma, voyage, hells, palaces), skits and bond stories.",
        "ストーリーページとシーン再生: クエスト・イベント(天魔大乱・航海・地獄・御殿)・寸劇・絆ストーリー。"),
      feature("Castle girl page: card art for every renovation tier.", "城娘ページ: 改築段階ごとのカードイラスト。"),
      feature("Possession buffs, placement filter (melee / ranged / water / boat) and a newest-first castle girl list.",
        "所持効果、配置の絞り込み(近接・遠隔・水上・船)、新着順の城娘一覧。"),
      feature("Stage map: enemy paths and the route abilities they pick up.", "ステージマップ: 敵の進路と経路効果。"),
      feature("Stage pages: enemy immunities, why enemies take less damage (damage-taken auras), and map effects wave by wave.",
        "ステージページ: 敵の耐性、敵の被ダメージ軽減の理由(被ダメージ軽減オーラ)、ウェーブごとのマップ効果。"),
      feature("Buff ranking: filter by stacking (stacks / strongest only).", "バフランキング: 重複の有無で絞り込み(重複可・最大値のみ)。"),
      feature("Story reader: collapse scenes to skip them when playing.", "ストーリー: シーンを折りたたむと再生時にスキップ。"),
    ],
  },
  {
    date: "2026-11-16",
    title: { en: "Equipment, lord outfits and the home page", ja: "装備・殿の装束・ホーム" },
    entries: [
      feature("Equipment pages: every weapon with stats, abilities, castle girl bonuses and where it comes from.",
        "装備ページ: 全武器のステータス・効果・城娘ボーナス・入手方法。"),
      feature("Lord outfits (殿の装束): stats at any level and their effects.", "殿の装束: 任意レベルのステータスと効果。"),
      feature("Home page: current events, the game's banners and the newest castle girls and equipment.",
        "ホーム: 開催中イベント、ゲーム内バナー、新着の城娘と装備。"),
      feature("Stat simulator on castle girl pages: level, renovation, limit breaks and giantification.",
        "城娘ページのステータス計算: レベル・改築・限界突破・巨大化。"),
      feature("Stage list laid out like the game's sortie menu, and deployment maps with every placement spot.",
        "ゲームの出陣画面と同じ並びのステージ一覧と、配置マス付きのマップ。"),
      feature("Buff ranking: utility effects (can't be targeted, skill activation, placement spot changes) and hits per attack.",
        "バフランキング: 補助効果(攻撃対象外・特技発動・配置マス変化)と攻撃回数。"),
    ],
  },
  {
    date: "2026-11-15",
    title: { en: "Japanese", ja: "日本語表示" },
    entries: [
      feature("Japanese language option for the whole site, effect texts included.", "サイト全体の日本語表示(効果文を含む)。"),
      feature("Weapon and terrain filters use the game's own icons.", "武器種・地形の絞り込みにゲーム内アイコン。"),
    ],
  },
  {
    date: "2026-11-10",
    title: { en: "Oshiro Database opens", ja: "公開" },
    entries: [
      unit("改弐 for Orange Castle, Fort Zeelandia, Alcázar of Segovia, Tateyama Castle and Acropolis of Athens",
        "オレンジ城・ゼーランディア城・ｾｺﾞﾋﾞｱのｱﾙｶｻﾙ・館山城・アテナイ･アクロポリスの改弐"),
      feature("Castle girls with every renovation tier, stages with enemies and deliberations, and the buff ranking.",
        "城娘(全改築段階)、敵と審議付きのステージ、バフランキング。"),
      feature("Effects as plain sentences, alike effects grouped into one line, with combined totals under each ability.",
        "効果を読みやすい文で表示。同じ種類の効果は1行にまとめ、能力ごとに合計値も表示。"),
      feature("English names, with the Japanese name shown beneath and searchable.", "英語名表示(日本語名も併記・検索可)。"),
    ],
  },
];

export const latestRelease = () => RELEASES[0]?.date ?? "";
