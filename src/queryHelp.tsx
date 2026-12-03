// The castle girl list's search keywords: the query as it was read, its errors, and the syntax help.
import { QueryStatus, QuerySyntax, type QueryReading } from "@altterisk/game-hub";
import { pick, useLang } from "./i18n";
import { IS_VALUES } from "./unitQuery";

/** [example, English, Japanese] */
const ROWS: [string, string, string][] = [
  ["kumamoto", "Name, reading, id or voice actor contains the words", "名前・読み・ID・声優に含む"],
  ["r>=6  r:5", "Rarity ★1 to ★9; compare with > >= < <=", "レア度 ★1〜★9 (比較も可)"],
  ["w:bow  w:鉄砲", "Weapon (English or Japanese; w=bow for the exact name)", "武器 (英語・日本語、w=弓 で完全一致)"],
  ["t:summer  t:夏", "Tag: the name prefix the game groups castle girls by ([夏], [聖夜] …), or its id", "特性: 名前の[夏]・[聖夜]などのタグ、またはID"],
  ["ter:water  reg:kyushu", "Castle terrain (plain, hill, mountain, water, hell, none) and region", "城属性 (平・平山・山・水・地獄・無属性)・地域"],
  ["cat:城娘  place:ranged", "Category; placement (melee, ranged, both, water, boat)", "分類・配置 (近接・遠隔・両方・水上・舟)"],
  ["kai:2  cost<=10", "Renovation (0 none, 1 Kai, 2 Kai Ni); deploy cost", "改築 (0 なし・1 改壱・2 改弐)・コスト"],
  ["year:2026  date>=2026-11", "Date added (from the game files; 2026-11 is any day that month)", "追加日 (2026-11 はその月の全日)"],
  ["cv:\"risa matsuda\"", "Voice actor", "声優"],
  ["buff:atk  debuff:def", "Gives the effect to allies / puts it on enemies (atk, def, hp, range, speed, dmg, taken, cd, stealth …)", "味方への効果・敵への効果"],
  ["buff:atk>=50  buff:atk>=20%","Effect amount (×1.3 counts as 30); add % to count only percentages", "効果量 (×1.3 は 30)、% を付けると割合のみ"],
  ["buff:\"damage taken-\"", "A trailing + or - picks raised or lowered", "末尾の + / - で上昇・低下を指定"],
  ["self:atk  team:atk", "Only on herself / only on others", "自身のみ・他の味方のみ"],
  ["skill:atk  strat:atk", "Only from her skill / only from her stratagem", "特技のみ・計略のみ"],
  ["fx:\"in range\"", "Skill or stratagem name, or who the effect reaches", "特技・計略名、または効果の対象"],
  ["-t:夏  (a or b)", "\"-\" leaves out, \"or\" and brackets combine; terms side by side must all match", "「-」で除外、「or」と括弧で組み合わせ、並べた条件はすべて一致"],
];

const EXAMPLES = ["w:bow r>=6 buff:range", "t:正月 or t:聖夜", "strat:atk>=50 -is:collab", "ter:water debuff:def kai:2"];

export function QueryHelp({ query, loading, onPick }: {
  query: QueryReading; loading: boolean; onPick: (q: string) => void;
}) {
  const lang = useLang();
  const L = (en: string, ja: string) => pick(en, ja, lang);
  const isRow = Object.entries(IS_VALUES).map(([k, v]) => `${k} (${L(v.en, v.ja)})`).join(", ");
  return (
    <>
      <QueryStatus query={query} loading={loading}
        labels={{ searchingFor: L("Searching for:", "検索条件:"), ignored: L("(ignored)", "(無視しました)"), loading: L("Loading effects…", "効果データを読み込み中…") }} />
      <QuerySyntax
        rows={[...ROWS.map(([code, en, ja]) => ({ code, text: L(en, ja) })), { code: "is:kaini", text: isRow }]}
        examples={EXAMPLES} onPick={onPick} labels={{ summary: L("Search syntax", "検索構文"), examples: L("Examples:", "例:") }} />
    </>
  );
}
